import "server-only";
import { requireEnv } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Règle sécurité 14 : les prix et les droits sont décidés ici, côté serveur.
 * Le navigateur envoie seulement « mensuel » ou « annuel » ; jamais un montant ni un price_id.
 */
export const PLANS = {
  free: { applicationsPerMonth: 3, aiCapMicroEur: 2_000_000 },
  pro: { applicationsPerMonth: 200, aiCapMicroEur: 60_000_000 },
} as const;

export function stripePriceFor(interval: "month" | "year") {
  return interval === "month" ? requireEnv("STRIPE_PRICE_PRO_MONTH") : requireEnv("STRIPE_PRICE_PRO_YEAR");
}

export async function planOf(userId: string): Promise<keyof typeof PLANS> {
  const { data } = await supabaseAdmin()
    .from("subscriptions")
    .select("plan,status,current_period_end")
    .eq("user_id", userId)
    .maybeSingle<{ plan: string; status: string; current_period_end: string | null }>();
  const active =
    data?.plan === "pro" &&
    ["active", "trialing"].includes(data.status) &&
    (!data.current_period_end || new Date(data.current_period_end) > new Date());
  return active ? "pro" : "free";
}

export function startOfMonthUtc() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
}
