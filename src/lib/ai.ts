import "server-only";
import { env, requireEnv } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { HttpError, fetchWithTimeout } from "@/lib/http";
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

function costMicroEur(u: Usage) {
  const e = env();
  return Math.ceil((u.input * e.AI_PRICE_INPUT_MICROEUR_PER_MTOK + u.output * e.AI_PRICE_OUTPUT_MICROEUR_PER_MTOK) / 1_000_000);
}

async function recordUsage(userId: string | null, feature: string, u: Usage) {
  await supabaseAdmin().from("ai_usage").insert({
    user_id: userId,
    feature,
    model: env().AI_MODEL,
    input_tokens: u.input,
    output_tokens: u.output,
    cost_microeur: costMicroEur(u),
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
  const e = env();
  const res = await fetchWithTimeout(`${e.AI_BASE_URL}/chat/completions`, {
    method: "POST",
    timeoutMs: 60_000,
    headers: { Authorization: `Bearer ${requireEnv("AI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: e.AI_MODEL,
      messages: opts.messages,
      ...modelParams(e.AI_MODEL, Math.min(opts.maxTokens ?? 1500, 3000)), // plafond dur par appel
      temperature: 0.4,
      stream: true,
      stream_options: { include_usage: true },
    }),
  });
  if (!res.ok || !res.body) {
    log.error("ai.upstream", { status: res.status, model: e.AI_MODEL, detail: (await res.text().catch(() => "")).slice(0, 300) });
    throw new HttpError(502, "Le service de génération ne répond pas. Réessaie.");
  }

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
          await Promise.all([recordUsage(opts.userId, opts.feature, u), opts.onDone(full)]);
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
  const e = env();
  const body = JSON.stringify({
    model: e.AI_MODEL,
    messages,
    ...modelParams(e.AI_MODEL, 400),
    max_tokens: 900, // Groq décompte ce plafond de la limite par minute : le garder bas
    temperature: 0.2,
    ...(opts.tools ? { tools: TOOLS, tool_choice: "auto" } : {}),
  });
  // Un seul nouvel essai : le modèle produit parfois un appel d'outil mal formé (HTTP 400) ou échoue (5xx).
  // Limite par minute atteinte (429) : on attend le délai demandé s'il est court, sinon repli par mots-clés.
  for (let attempt = 0; ; attempt++) {
    const res = await fetchWithTimeout(`${e.AI_BASE_URL}/chat/completions`, {
      method: "POST",
      timeoutMs: 12_000,
      headers: { Authorization: `Bearer ${requireEnv("AI_API_KEY")}`, "Content-Type": "application/json" },
      body,
    });
    if (!res.ok) {
      const wait = res.status === 429 ? Number(res.headers.get("retry-after") ?? 60) : 0.3;
      if (attempt === 0 && wait <= 10) {
        await new Promise((r) => setTimeout(r, wait * 1000));
        continue;
      }
      throw new Error(`IA support HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      choices?: { message?: Awaited<ReturnType<AgentDeps["complete"]>> }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    await recordUsage(null, "support", {
      input: json.usage?.prompt_tokens ?? Math.ceil(body.length / 4),
      output: json.usage?.completion_tokens ?? 400,
    });
    return json.choices?.[0]?.message ?? { content: null };
  }
}

/** Appel court non streamé (jobs en arrière-plan : résumé du CV). */
export async function completeJson<T>(userId: string | null, feature: string, messages: Msg[], maxTokens = 800): Promise<T> {
  const e = env();
  const res = await fetchWithTimeout(`${e.AI_BASE_URL}/chat/completions`, {
    method: "POST",
    timeoutMs: 45_000,
    headers: { Authorization: `Bearer ${requireEnv("AI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: e.AI_MODEL,
      messages,
      ...modelParams(e.AI_MODEL, maxTokens),
      temperature: 0,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`IA HTTP ${res.status}`);
  const body = await res.json();
  await recordUsage(userId, feature, {
    input: body.usage?.prompt_tokens ?? 0,
    output: body.usage?.completion_tokens ?? 0,
  });
  return JSON.parse(body.choices?.[0]?.message?.content ?? "{}") as T;
}
