import "server-only";
import { env, requireEnv } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { HttpError } from "@/lib/http";
import { callWithFailover, type AiProvider, type FailoverOptions } from "@/lib/ai-failover";
import { PLANS, planOf, startOfMonthUtc } from "@/lib/plans";
import { log } from "@/lib/log";
import { TOOLS, type AgentDeps, type ModelMessage } from "@/lib/support/agent";

type Msg = { role: "system" | "user"; content: string };

/**
 * Modèles « qui réfléchissent » (gpt-oss, qwen3…) : effort de réflexion bas et réflexion non renvoyée,
 * plus une marge de jetons car la réflexion est décomptée dans max_tokens.
 */
function modelParams(model: string, maxTokens: number) {
  const reasoning = /gpt-oss|qwen3/i.test(model);
  return reasoning
    ? { max_tokens: maxTokens + 1024, reasoning_effort: "low", include_reasoning: false }
    : { max_tokens: maxTokens };
}
type Usage = { input: number; output: number };

/**
 * Règle sécurité 16 : plafond de dépense IA, vérifié AVANT chaque appel.
 *  - plafond par utilisateur (selon le plan, et jamais au-dessus de celui du profil)
 *  - plafond global du mois pour toute l'appli (AI_GLOBAL_MONTHLY_CAP_EUR)
 */
export async function assertAiBudget(userId: string) {
  const db = supabaseAdmin();
  const since = startOfMonthUtc();
  const [plan, profile, mine, all] = await Promise.all([
    planOf(userId),
    db.from("profiles").select("ai_monthly_cap_microeur").eq("id", userId).single<{ ai_monthly_cap_microeur: number }>(),
    db.rpc("ai_spend_microeur", { p_user: userId, p_since: since }),
    db.rpc("ai_spend_microeur", { p_user: null, p_since: since }),
  ]);
  const userCap = Math.min(PLANS[plan].aiCapMicroEur, profile.data?.ai_monthly_cap_microeur ?? 0) || PLANS[plan].aiCapMicroEur;
  if (Number(mine.data ?? 0) >= userCap) {
    throw new HttpError(402, plan === "free" ? "Quota IA du mois atteint. Passe au plan Pro pour continuer." : "Quota IA du mois atteint.");
  }
  if (Number(all.data ?? 0) >= env().AI_GLOBAL_MONTHLY_CAP_EUR * 1_000_000) {
    log.warn("ai.global_cap_reached");
    throw new HttpError(503, "Le service de génération est en pause. Réessaie plus tard.");
  }
}

/** Fournisseur principal, puis secours si sa clé est configurée. */
function providers(): AiProvider[] {
  const e = env();
  const list: AiProvider[] = [
    {
      name: "principal",
      baseUrl: e.AI_BASE_URL,
      apiKey: requireEnv("AI_API_KEY"),
      model: e.AI_MODEL,
      priceInput: e.AI_PRICE_INPUT_MICROEUR_PER_MTOK,
      priceOutput: e.AI_PRICE_OUTPUT_MICROEUR_PER_MTOK,
    },
  ];
  if (e.AI_FALLBACK_API_KEY) {
    list.push({
      name: "secours",
      baseUrl: e.AI_FALLBACK_BASE_URL,
      apiKey: e.AI_FALLBACK_API_KEY,
      model: e.AI_FALLBACK_MODEL,
      priceInput: e.AI_FALLBACK_PRICE_INPUT_MICROEUR_PER_MTOK,
      priceOutput: e.AI_FALLBACK_PRICE_OUTPUT_MICROEUR_PER_MTOK,
    });
  }
  return list;
}

/** Avec un secours, le principal a 20 s pour commencer à répondre : il reste du temps au secours (fonction limitée à 60 s). */
async function callAi(feature: string, body: FailoverOptions["body"], timeoutMs: number, retryWaitMs = 0) {
  const list = providers();
  const withFallback = list.length > 1;
  const { res, provider } = await callWithFailover(list, {
    body,
    startTimeoutMs: withFallback ? Math.min(timeoutMs, 20_000) : timeoutMs,
    totalTimeoutMs: timeoutMs,
    retryWaitMs,
    onFailure: (f) => log.warn("ai.provider_failed", { feature, ...f }),
  });
  if (provider !== list[0]) log.info("ai.fallback_used", { feature, model: provider.model });
  return { res, provider };
}

async function recordUsage(userId: string | null, feature: string, p: AiProvider, u: Usage) {
  await supabaseAdmin().from("ai_usage").insert({
    user_id: userId,
    feature,
    model: p.model,
    input_tokens: u.input,
    output_tokens: u.output,
    cost_microeur: Math.ceil((u.input * p.priceInput + u.output * p.priceOutput) / 1_000_000),
  } as never);
}

/**
 * Perf 13 : réponse en streaming, token par token.
 * `onDone` reçoit le texte complet pour l'enregistrer en base une fois la génération terminée.
 */
export async function streamCompletion(opts: {
  userId: string;
  feature: string;
  messages: Msg[];
  maxTokens?: number;
  onDone: (text: string) => Promise<void>;
}): Promise<ReadableStream<Uint8Array>> {
  const maxTokens = Math.min(opts.maxTokens ?? 1500, 3000); // plafond dur par appel
  const { res, provider } = await callAi(
    opts.feature,
    (p, isFallback) => ({
      model: p.model,
      messages: opts.messages,
      ...modelParams(p.model, maxTokens),
      temperature: 0.4,
      stream: true,
      // Mistral renvoie déjà la consommation dans le dernier fragment et peut refuser cette option.
      ...(isFallback ? {} : { stream_options: { include_usage: true } }),
    }),
    55_000,
  ).catch((err) => {
    log.error("ai.upstream", err);
    throw new HttpError(502, "Le service de génération ne répond pas. Réessaie.");
  });
  if (!res.body) throw new HttpError(502, "Le service de génération ne répond pas. Réessaie.");

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = res.body.getReader();
  let full = "";
  let usage: Usage | null = null;
  let buffer = "";
  const inputChars = opts.messages.reduce((n, m) => n + m.content.length, 0);

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        const u = usage ?? { input: Math.ceil(inputChars / 4), output: Math.ceil(full.length / 4) };
        try {
          await Promise.all([recordUsage(opts.userId, opts.feature, provider, u), opts.onDone(full)]);
        } catch (err) {
          log.error("ai.persist", err);
        }
        controller.close();
        return;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const payload = t.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const chunk = JSON.parse(payload);
          const delta: string | undefined = chunk.choices?.[0]?.delta?.content;
          if (delta) {
            full += delta;
            controller.enqueue(encoder.encode(delta));
          }
          const u = chunk.usage ?? chunk.x_groq?.usage;
          if (u) usage = { input: u.prompt_tokens ?? 0, output: u.completion_tokens ?? 0 };
        } catch {
          /* fragment incomplet : ignoré */
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}

/** Agent de support : plafond mensuel propre (SUPPORT_MONTHLY_CAP_EUR), puis plafond global. */
export async function assertSupportBudget() {
  const db = supabaseAdmin();
  const since = startOfMonthUtc();
  const [support, all] = await Promise.all([
    db.rpc("support_spend_microeur", { p_since: since }),
    db.rpc("ai_spend_microeur", { p_user: null, p_since: since }),
  ]);
  if (support.error || all.error) throw support.error ?? all.error;
  if (
    Number(support.data ?? 0) >= env().SUPPORT_MONTHLY_CAP_EUR * 1_000_000 ||
    Number(all.data ?? 0) >= env().AI_GLOBAL_MONTHLY_CAP_EUR * 1_000_000
  ) {
    log.warn("support.cap_reached");
    throw new HttpError(503, "L'assistant est en pause.");
  }
}

/** Un tour de l'agent de support, avec ou sans outils. Dépense enregistrée sans identifiant client. */
export async function completeSupport(messages: ModelMessage[], opts: { tools: boolean }) {
  const { res, provider } = await callAi(
    "support",
    (p) => ({
      model: p.model,
      messages,
      ...modelParams(p.model, 400),
      max_tokens: 900, // Groq décompte ce plafond de la limite par minute : le garder bas
      temperature: 0.2,
      ...(opts.tools ? { tools: TOOLS, tool_choice: "auto" } : {}),
    }),
    12_000,
    10_000, // sans secours : un nouvel essai si l'attente demandée est courte, sinon repli par mots-clés
  );
  const json = (await res.json()) as {
    choices?: { message?: Awaited<ReturnType<AgentDeps["complete"]>> }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  await recordUsage(null, "support", provider, {
    input: json.usage?.prompt_tokens ?? Math.ceil(JSON.stringify(messages).length / 4),
    output: json.usage?.completion_tokens ?? 400,
  });
  return json.choices?.[0]?.message ?? { content: null };
}

/** Appel court non streamé (jobs en arrière-plan : résumé du CV). */
export async function completeJson<T>(userId: string | null, feature: string, messages: Msg[], maxTokens = 800): Promise<T> {
  const { res, provider } = await callAi(
    feature,
    (p) => ({
      model: p.model,
      messages,
      ...modelParams(p.model, maxTokens),
      temperature: 0,
      response_format: { type: "json_object" },
    }),
    35_000,
  );
  const body = await res.json();
  await recordUsage(userId, feature, provider, {
    input: body.usage?.prompt_tokens ?? 0,
    output: body.usage?.completion_tokens ?? 0,
  });
  return JSON.parse(body.choices?.[0]?.message?.content ?? "{}") as T;
}
