import "server-only";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/server";
import { HttpError } from "@/lib/http";

/** Règle sécurité 7 : limites par action. La clé est hachée (pas d'IP ni d'email en clair en base). */
export const LIMITS = {
  login: { limit: 5, windowSec: 15 * 60 },
  signup: { limit: 3, windowSec: 60 * 60 },
  magicLink: { limit: 3, windowSec: 15 * 60 },
  passwordReset: { limit: 3, windowSec: 60 * 60 },
  upload: { limit: 10, windowSec: 60 * 60 },
  ai: { limit: 30, windowSec: 60 * 60 },
  // Large pour un usage normal (comparer les formules, réessayer après une coupure PayTech), assez bas contre les abus.
  checkout: { limit: 20, windowSec: 60 * 60 },
  // Déclarations « J'ai payé » (paiement manuel Wave / Orange Money).
  paymentRequest: { limit: 6, windowSec: 60 * 60 },
  // Agent de support : messages, puis tickets envoyés à un humain.
  support: { limit: 20, windowSec: 60 * 60 },
  supportTicket: { limit: 5, windowSec: 60 * 60 },
  api: { limit: 120, windowSec: 60 },
} as const;

export async function enforceRateLimit(action: keyof typeof LIMITS, ...identity: string[]) {
  const { limit, windowSec } = LIMITS[action];
  const key = `${action}:${createHash("sha256").update(identity.join("|").toLowerCase()).digest("hex").slice(0, 32)}`;
  const { data, error } = await supabaseAdmin().rpc("rate_limit_hit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSec,
  });
  if (error) throw error;
  if (data === false) throw new HttpError(429, "Trop de tentatives. Réessaie un peu plus tard.");
}
