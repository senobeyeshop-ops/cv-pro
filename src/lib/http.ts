import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { log } from "@/lib/log";

export class HttpError extends Error {
  constructor(public status: number, public publicMessage: string) {
    super(publicMessage);
  }
}

/**
 * Règle sécurité 17 : l'utilisateur reçoit un message court, jamais la pile d'erreur,
 * le SQL ou le nom d'une table. Le détail part dans les logs (déjà nettoyés).
 */
export function handleError(event: string, err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.publicMessage }, { status: err.status });
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Données invalides", champs: err.issues.map((i) => i.path.join(".")).filter(Boolean) },
      { status: 400 },
    );
  }
  const ref = crypto.randomUUID().slice(0, 8);
  log.error(`${event} ref=${ref}`, err);
  return NextResponse.json({ error: "Une erreur est survenue. Réessaie dans un instant.", ref }, { status: 500 });
}

/** Perf 12 : toute API externe a un délai maximum. Une API lente ne bloque jamais la page. */
export async function fetchWithTimeout(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const { timeoutMs = 8_000, ...rest } = init;
  const signal = rest.signal ? AbortSignal.any([rest.signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs);
  return fetch(url, { ...rest, signal });
}

export function clientIp(req: Request) {
  return (
    req.headers.get("x-nf-client-connection-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}
