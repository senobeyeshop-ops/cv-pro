import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env, requireEnv } from "@/lib/env";
import { fetchWithTimeout } from "@/lib/http";

const API = "https://paytech.sn/api/payment/request-payment";

/** Crée une demande de paiement PayTech et renvoie l'URL de la page de paiement (Wave, Orange Money, carte…). */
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
  const res = await fetchWithTimeout(API, {
    method: "POST",
    timeoutMs: 10_000,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      API_KEY: requireEnv("PAYTECH_API_KEY"),
      API_SECRET: requireEnv("PAYTECH_API_SECRET"),
    },
    body: JSON.stringify({
      item_name: p.itemName,
      item_price: p.priceXof,
      currency: "XOF",
      ref_command: p.ref,
      command_name: p.commandName,
      env: env().PAYTECH_ENV,
      ipn_url: p.ipnUrl,
      success_url: p.successUrl,
      cancel_url: p.cancelUrl,
      custom_field: JSON.stringify(p.customField),
    }),
  });
  const data = (await res.json().catch(() => null)) as
    | { success?: number | string; redirect_url?: string; redirectUrl?: string; message?: string }
    | null;
  const url = data?.redirect_url ?? data?.redirectUrl;
  if (!res.ok || Number(data?.success) !== 1 || !url || !url.startsWith("https://paytech.sn/")) {
    throw new Error(`PayTech a refusé la demande de paiement (HTTP ${res.status}) ${data?.message ?? ""}`.trim());
  }
  return url;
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
