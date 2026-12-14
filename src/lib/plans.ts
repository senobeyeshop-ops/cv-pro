import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Règle sécurité 14 : les prix et les droits sont décidés ici, côté serveur.
 * Le navigateur envoie seulement la durée choisie (mois, 3 mois, 6 mois, an) ; jamais un montant.
 */
export const PLANS = {
  free: { applicationsPerMonth: 3, aiCapMicroEur: 2_000_000 },
  pro: { applicationsPerMonth: 200, aiCapMicroEur: 60_000_000 },
} as const;

/**
 * Prix Pro en FCFA (XOF), adaptés au pouvoir d'achat ouest-africain.
 * Tarifs : 1 000 / mois, 2 000 / 3 mois, 4 000 / 6 mois, 10 000 / an.
 * La durée accordée après paiement est décidée en base (apply_paytech_payment), d'après la clé.
 */
export const PRO_OFFERS = {
  month: { months: 1, priceXof: 1_000, name: "Pro mensuel", label: "Jaar Jaarou Pro — abonnement mensuel" },
  quarter: { months: 3, priceXof: 2_000, name: "Pro 3 mois", label: "Jaar Jaarou Pro — abonnement 3 mois" },
  semester: { months: 6, priceXof: 4_000, name: "Pro 6 mois", label: "Jaar Jaarou Pro — abonnement 6 mois" },
  year: { months: 12, priceXof: 10_000, name: "Pro annuel", label: "Jaar Jaarou Pro — abonnement annuel" },
} as const;

export type ProInterval = keyof typeof PRO_OFFERS;
export const PRO_INTERVALS = Object.keys(PRO_OFFERS) as ProInterval[];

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

/** Le compteur « X professionnels déjà Pro » n'est montré aux membres qu'à partir de ce nombre. */
export const PRO_COUNTER_THRESHOLD = 50;
