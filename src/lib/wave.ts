import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { requireEnv } from "@/lib/env";
import { fetchWithTimeout, HttpError } from "@/lib/http";
import { log } from "@/lib/log";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Paiement Wave via la Checkout API (PAYMENT_PROVIDER=wave).
 *
 * L'API Wave n'accepte que des adresses IP déclarées sur la clé (liste blanche). Les fonctions Netlify
 * n'ont pas d'IP fixe : la requête passe donc par un relais n8n Cloud (workflow n8n/wave-relay.json),
 * dont les IP de sortie sont dans la liste blanche.
 *
 *  site ── POST {signature, body} + X-Relay-Secret ──▶ n8n ── POST /v1/checkout/sessions ──▶ Wave
 *
 * - Le corps envoyé à Wave est signé ICI (WAVE_SIGNING_SECRET) : n8n le transmet tel quel, il ne peut pas le modifier.
 * - La clé API Wave (Bearer) n'est stockée que dans n8n.
 * - Le paiement n'est confirmé que par le webhook Wave signé (WAVE_WEBHOOK_SECRET), jamais par le retour navigateur.
 */

const UNAVAILABLE =
  "Le paiement Wave est momentanément indisponible. Aucun montant n'a été débité. Réessaie dans quelques minutes ou paie avec Orange Money.";
const REFUSED =
  "Wave n'a pas pu ouvrir la page de paiement. Aucun montant n'a été débité. Réessaie plus tard ou paie avec Orange Money.";

/** En-tête Wave-Signature : t=<horodatage>,v1=<HMAC-SHA256(secret, horodatage + corps)>. */
export function signWaveBody(secret: string, body: string, timestamp = Math.floor(Date.now() / 1000)) {
  const sig = createHmac("sha256", secret).update(`${timestamp}${body}`).digest("hex");
  return `t=${timestamp},v1=${sig}`;
}

type WaveSession = { id?: string; wave_launch_url?: string; checkout_status?: string; code?: string; message?: string };
type RelayResponse = { status?: number; body?: unknown };

/**
 * Crée une session Wave Checkout et renvoie l'URL de paiement Wave.
 * En cas d'échec, le statut et le code d'erreur Wave partent dans les logs (jamais les clés).
 */
export async function createWaveCheckout(p: {
  ref: string;
  amountXof: number;
  successUrl: string;
  errorUrl: string;
}): Promise<{ url: string; sessionId: string | null }> {
  const body = JSON.stringify({
    amount: String(Math.round(p.amountXof)),
    currency: "XOF",
    client_reference: p.ref,
    success_url: p.successUrl,
    error_url: p.errorUrl,
  });
  const signature = signWaveBody(requireEnv("WAVE_SIGNING_SECRET"), body);
  const ctx = { ref: p.ref, amount: p.amountXof };

  let res: Response;
  try {
    res = await fetchWithTimeout(requireEnv("WAVE_RELAY_URL"), {
      method: "POST",
      timeoutMs: 20_000,
      headers: {
        "Content-Type": "application/json",
        "X-Relay-Secret": requireEnv("WAVE_RELAY_SECRET"),
      },
      body: JSON.stringify({ signature, body }),
    });
  } catch (err) {
    log.error("wave.checkout.network", { ...ctx, error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
    throw new HttpError(503, UNAVAILABLE);
  }

  // Réponse du relais : { status: <statut HTTP Wave>, body: <réponse Wave> }.
  let relay: RelayResponse | null = null;
  try {
    relay = (await res.json()) as RelayResponse;
  } catch {
    relay = null;
  }
  if (!res.ok || !relay) {
    // 403 = secret du relais incorrect ; 404 = workflow n8n inactif ou mauvaise URL.
    log.error("wave.checkout.relay", { ...ctx, relayStatus: res.status });
    throw new HttpError(503, UNAVAILABLE);
  }

  const waveStatus = relay.status ?? 0;
  let session: WaveSession | null = null;
  try {
    session = (typeof relay.body === "string" ? JSON.parse(relay.body) : relay.body) as WaveSession | null;
  } catch {
    session = null;
  }
  const url = session?.wave_launch_url;
  if (waveStatus >= 200 && waveStatus < 300 && url && url.startsWith("https://")) {
    return { url, sessionId: session?.id ?? null };
  }

  // Ex. : 401 clé invalide, 403 IP non autorisée, 400 signature invalide.
  log.error("wave.checkout.refused", {
    ...ctx,
    waveStatus,
    code: session?.code ?? null,
    message: session?.message?.slice(0, 200) ?? null,
  });
  throw waveStatus >= 500 ? new HttpError(503, UNAVAILABLE) : new HttpError(502, REFUSED);
}

/**
 * Vérifie l'en-tête Wave-Signature d'un webhook : t=<horodatage>,v1=<sig>[,v1=<sig>…].
 * Refuse un horodatage de plus de 5 minutes (rejeu).
 */
export function verifyWaveWebhook(header: string | null, rawBody: string, secret: string, now = Date.now()): boolean {
  if (!header) return false;
  const parts = header.split(",").map((s) => s.trim());
  const t = parts.find((s) => s.startsWith("t="))?.slice(2);
  const sigs = parts.filter((s) => s.startsWith("v1=")).map((s) => s.slice(3).toLowerCase());
  if (!t || !/^\d+$/.test(t) || !sigs.length) return false;
  if (Math.abs(now / 1000 - Number(t)) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}${rawBody}`).digest("hex"));
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), expected));
}

/** Si Wave n'a pas ouvert la page de paiement, le paiement « pending » créé juste avant est annulé. */
export async function cancelPendingWavePayment(ref: string) {
  const { error } = await supabaseAdmin()
    .from("payments")
    .update({ status: "canceled" } as never)
    .eq("ref_command", ref)
    .eq("status", "pending");
  if (error) log.warn("wave.cancel_pending", { ref, error: error.message });
}
