import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Règle sécurité 14 : les prix et les droits sont décidés ici, côté serveur.
 * Le navigateur envoie seulement « mensuel » ou « annuel » ; jamais un montant.
 */
export const PLANS = {
  free: { applicationsPerMonth: 3, aiCapMicroEur: 2_000_000 },
  pro: { applicationsPerMonth: 200, aiCapMicroEur: 60_000_000 },
} as const;

/** Prix Pro en FCFA (XOF), adaptés au pouvoir d'achat ouest-africain. L'annuel offre 2 mois. */
export const PRO_OFFERS = {
  month: { priceXof: 2_000, label: "Jaar Jaarou Pro — abonnement mensuel" },
  year: { priceXof: 20_000, label: "Jaar Jaarou Pro — abonnement annuel" },
} as const;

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

/** Achat de modèles de CV Premium sans abonnement (accès définitif). */
export const TEMPLATE_OFFERS = {
  single: { priceXof: 1_000, label: "Modèle de CV Premium" },
  pack: { priceXof: 3_500, label: "Pack des 6 modèles de CV Premium" },
} as const;
