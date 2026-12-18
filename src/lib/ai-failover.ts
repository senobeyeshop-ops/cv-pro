/**
 * Bascule entre fournisseurs d'IA compatibles avec l'API OpenAI.
 * Le premier est essayé d'abord ; s'il refuse (limite atteinte, panne, délai dépassé), le suivant prend le relais.
 * Aucune dépendance au reste de l'appli : testé par scripts/test-ai-failover.ts.
 */
export type AiProvider = {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  priceInput: number; // micro-euros par million de jetons
  priceOutput: number;
};

/** Fournisseurs en pause (limite atteinte) : on ne les rappelle pas avant l'heure indiquée. Mémoire de l'instance seulement. */
const pausedUntil = new Map<string, number>();
const MAX_PAUSE_MS = 10 * 60_000;
export const resetPauses = () => pausedUntil.clear();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** `retry-after` : secondes, ou date HTTP. 30 s si l'en-tête manque. */
function retryAfterMs(res: Response) {
  const raw = res.headers.get("retry-after");
  const n = raw ? Number(raw) : NaN;
  const ms = Number.isFinite(n) ? n * 1000 : raw ? Date.parse(raw) - Date.now() : NaN;
  return Number.isFinite(ms) ? Math.max(0, ms) : 30_000;
}

export type FailoverOptions = {
  /** Corps de la requête, adapté à chaque fournisseur. */
  body: (p: AiProvider, isFallback: boolean) => Record<string, unknown>;
  /** Délai pour obtenir le début de la réponse (toute la réponse si elle n'est pas en streaming). */
  startTimeoutMs: number;
  /** Délai total, lecture du flux comprise. */
  totalTimeoutMs: number;
  /** Sans secours possible : attente maximale avant un unique nouvel essai. 0 = pas de nouvel essai. */
  retryWaitMs?: number;
  onFailure?: (info: { provider: string; model: string; status: number | null; detail: string }) => void;
};

/** Renvoie la première réponse valide. Lève une erreur si tous les fournisseurs ont échoué. */
export async function callWithFailover(providers: AiProvider[], opts: FailoverOptions): Promise<{ res: Response; provider: AiProvider }> {
  if (!providers.length) throw new Error("Aucun fournisseur d'IA configuré");
  const ready = providers.filter((p) => (pausedUntil.get(p.name) ?? 0) <= Date.now());
  const queue = ready.length ? ready : providers; // tous en pause : on tente quand même
  let last = "";

  async function attempt(p: AiProvider): Promise<{ res: Response | null; waitMs: number }> {
    const ctrl = new AbortController();
    // Le dernier recours dispose de tout le délai : après lui, il n'y a plus personne.
    const timer = setTimeout(() => ctrl.abort(), p === queue.at(-1) ? opts.totalTimeoutMs : opts.startTimeoutMs);
    try {
      const res = await fetch(`${p.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${p.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(opts.body(p, p !== providers[0])),
        signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(opts.totalTimeoutMs)]),
      });
      if (res.ok) return { res, waitMs: 0 };
      const waitMs = res.status === 429 ? retryAfterMs(res) : 300;
      if (res.status === 429) pausedUntil.set(p.name, Date.now() + Math.min(waitMs, MAX_PAUSE_MS));
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      last = `${p.name} HTTP ${res.status}`;
      opts.onFailure?.({ provider: p.name, model: p.model, status: res.status, detail });
      return { res: null, waitMs };
    } catch (err) {
      last = `${p.name} ${err instanceof Error ? err.name : "erreur réseau"}`;
      opts.onFailure?.({ provider: p.name, model: p.model, status: null, detail: last });
      return { res: null, waitMs: 300 };
    } finally {
      clearTimeout(timer);
    }
  }

  let lastWait = 0;
  for (const p of queue) {
    const r = await attempt(p);
    if (r.res) return { res: r.res, provider: p };
    lastWait = r.waitMs;
  }
  if (queue.length === 1 && opts.retryWaitMs && lastWait <= opts.retryWaitMs) {
    await sleep(lastWait);
    const r = await attempt(queue[0]);
    if (r.res) return { res: r.res, provider: queue[0] };
  }
  throw new Error(`IA indisponible : ${last}`);
}
