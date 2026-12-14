import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env, requireEnv } from "@/lib/env";
import { fetchWithTimeout, HttpError } from "@/lib/http";
import { log } from "@/lib/log";
import { supabaseAdmin } from "@/lib/supabase/server";

const API = "https://paytech.sn/api/payment/request-payment";

/** Messages montrés à l'utilisateur : courts, en français, sans détail technique (règle 17). */
const UNAVAILABLE =
  "Le service de paiement PayTech est momentanément indisponible. Aucun montant n'a été débité. Réessaie dans quelques minutes.";
const REFUSED =
  "PayTech n'a pas pu ouvrir la page de paiement. Aucun montant n'a été débité. Réessaie plus tard ou contacte-nous si le problème continue.";

/** Extrait court et lisible de la réponse PayTech pour les logs (HTML retiré, jetons masqués). */
function snippet(text: string) {
  return text
    .replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/("?token"?\s*[:=]\s*"?)[^",}\s]+/gi, "$1[masqué]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

/**
 * Crée une demande de paiement PayTech et renvoie l'URL de la page de paiement (Wave, Orange Money, carte…).
 * En cas d'échec, le statut HTTP réel et un extrait de la réponse PayTech partent dans les logs serveur
 * (jamais les clés), et l'utilisateur reçoit un message clair via HttpError.
 */
export async function requestPayment(p: {
  itemName: string;
  priceXof: number;
  ref: string;
  commandName: string;
  ipnUrl: string;
  successUrl: string;
  cancelUrl: string;
  customField: Record<string, string>;
}): Promise<string> {
  const paytechEnv = env().PAYTECH_ENV;
  const ctx = { ref: p.ref, env: paytechEnv, price: p.priceXof };

  let res: Response;
  try {
    res = await fetchWithTimeout(API, {
      method: "POST",
      timeoutMs: 15_000,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        API_KEY: requireEnv("PAYTECH_API_KEY"),
        API_SECRET: requireEnv("PAYTECH_API_SECRET"),
      },
      body: JSON.stringify({
        item_name: p.itemName,
        item_price: Math.round(p.priceXof),
        currency: "XOF",
        ref_command: p.ref,
        command_name: p.commandName,
        env: paytechEnv,
        ipn_url: p.ipnUrl,
        success_url: p.successUrl,
        cancel_url: p.cancelUrl,
        custom_field: JSON.stringify(p.customField),
      }),
    });
  } catch (err) {
    // Délai dépassé ou serveur PayTech injoignable.
    log.error("paytech.request.network", { ...ctx, error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
    throw new HttpError(503, UNAVAILABLE);
  }

  const text = await res.text().catch(() => "");
  let data: { success?: number | string; redirect_url?: string; redirectUrl?: string; message?: string; error?: unknown } | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }

  const url = data?.redirect_url ?? data?.redirectUrl;
  if (res.ok && Number(data?.success) === 1 && url && url.startsWith("https://paytech.sn/")) return url;

  // Statut HTTP réel renvoyé par PayTech (ou par son proxy), avec un extrait de la réponse.
  const detail = {
    ...ctx,
    status: res.status,
    contentType: res.headers.get("content-type"),
    server: res.headers.get("server"),
    body: snippet(text),
  };
  if (res.status >= 500 || !data) {
    // Réponse non JSON ou 5xx : PayTech est en panne (ex. page « NGINX 502 / CapRover »), notre requête n'a pas été traitée.
    log.error("paytech.request.unavailable", detail);
    throw new HttpError(503, UNAVAILABLE);
  }
  log.error("paytech.request.refused", { ...detail, message: data.message ?? data.error ?? null });
  throw new HttpError(502, REFUSED);
}

function sameHex(a: string | undefined, b: string) {
  if (!a || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a.toLowerCase()), Buffer.from(b));
}

/**
 * Règle sécurité 15 : un IPN n'est accepté que s'il est signé avec nos clés.
 * HMAC-SHA256 (recommandé par PayTech) si présent, sinon comparaison des SHA256 des clés.
 */
export function verifyIpn(f: Record<string, string>): boolean {
  const key = requireEnv("PAYTECH_API_KEY");
  const secret = requireEnv("PAYTECH_API_SECRET");
  if (f.hmac_compute) {
    const expected = createHmac("sha256", secret).update(`${f.item_price}|${f.ref_command}|${key}`).digest("hex");
    return sameHex(f.hmac_compute, expected);
  }
  const keyHash = createHash("sha256").update(key).digest("hex");
  const secretHash = createHash("sha256").update(secret).digest("hex");
  return sameHex(f.api_key_sha256, keyHash) && sameHex(f.api_secret_sha256, secretHash);
}

/** Si PayTech n'a pas ouvert la page de paiement, le paiement « pending » créé juste avant est annulé. */
export async function cancelPendingPayment(ref: string) {
  const { error } = await supabaseAdmin()
    .from("payments")
    .update({ status: "canceled" } as never)
    .eq("ref_command", ref)
    .eq("status", "pending");
  if (error) log.warn("paytech.cancel_pending", { ref, error: error.message });
}
