import { requireUserPage } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { BillingButtons } from "./BillingButtons";
import { PRO_OFFERS } from "@/lib/plans";

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

export const metadata = { title: "Abonnement" };

export default async function AbonnementPage({ searchParams }: { searchParams: Promise<{ ok?: string; annule?: string }> }) {
  await requireUserPage();
  const [{ ok, annule }, supabase] = await Promise.all([searchParams, supabaseServer()]);
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("plan,status,current_period_end")
    .maybeSingle<{ plan: string; status: string; current_period_end: string | null }>();
  const isPro =
    sub?.plan === "pro" &&
    ["active", "trialing", "past_due"].includes(sub.status) &&
    (!sub.current_period_end || new Date(sub.current_period_end) > new Date());

  return (
    <main className="container stack" style={{ maxWidth: 640 }}>
      <h1 style={{ margin: 0 }}>Abonnement</h1>
      {ok && <p className="success">Paiement reçu. Ton plan s&apos;active dans quelques secondes (recharge la page).</p>}
      {annule && <p className="muted">Paiement annulé. Aucun montant n&apos;a été débité.</p>}
      <div className="card stack">
        <strong>Plan actuel : {isPro ? "Pro" : "Gratuit"}</strong>
        {sub?.current_period_end && isPro && (
          <span className="muted">Pro actif jusqu&apos;au {new Date(sub.current_period_end).toLocaleDateString("fr-FR")}</span>
        )}
        <span className="muted">Gratuit : 3 candidatures / mois. Pro : candidatures illimitées dans la limite d&apos;un usage normal.</span>
        <span className="muted">
          Pro : {fcfa(PRO_OFFERS.month.priceXof)} / mois, ou {fcfa(PRO_OFFERS.year.priceXof)} / an (2 mois offerts). Sans
          renouvellement automatique.
        </span>
        <BillingButtons
          isPro={isPro}
          month={{ interval: "month", price: fcfa(PRO_OFFERS.month.priceXof) }}
          year={{ interval: "year", price: fcfa(PRO_OFFERS.year.priceXof) }}
        />
      </div>
    </main>
  );
}
