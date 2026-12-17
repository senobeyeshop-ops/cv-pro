import "server-only";

/**
 * Règle sécurité 18 : aucune donnée personnelle dans les logs.
 * Les emails, numéros de téléphone, jetons et clés sont masqués avant écriture.
 */
const PATTERNS: [RegExp, string][] = [
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, "[jwt]"],
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]"],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"],
  [/\+?\d[\d\s.-]{7,}\d/g, "[tel]"],
  [/\b(sk|pk|rk|whsec|re|gsk)_[A-Za-z0-9_]{8,}/g, "[clé]"],
  [/\bwave_[a-z]{2}_[A-Za-z0-9_-]{8,}/g, "[clé]"],
];

export function redact(input: unknown): string {
  let s = typeof input === "string" ? input : input instanceof Error ? `${input.name}: ${input.message}` : safeJson(input);
  for (const [re, rep] of PATTERNS) s = s.replace(re, rep);
  return s.slice(0, 2000);
}

function safeJson(v: unknown) {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

export const log = {
  info: (event: string, data?: Record<string, unknown>) => console.info(`[${event}]`, data ? redact(data) : ""),
  warn: (event: string, data?: unknown) => console.warn(`[${event}]`, data ? redact(data) : ""),
  error: (event: string, err?: unknown) => console.error(`[${event}]`, err ? redact(err) : ""),
};
