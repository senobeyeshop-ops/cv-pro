import { requireUserPage } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { BillingButtons } from "./BillingButtons";

export const metadata = { title: "Abonnement" };

export default async function AbonnementPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await requireUserPage();
  const [{ ok }, supabase] = await Promise.all([searchParams, supabaseServer()]);
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("plan,status,current_period_end")
    .maybeSingle<{ plan: string; status: string; current_period_end: string | null }>();
  const isPro = sub?.plan === "pro" && ["active", "trialing", "past_due"].includes(sub.status);

  return (
    <main className="container stack" style={{ maxWidth: 640 }}>
      <h1 style={{ margin: 0 }}>Abonnement</h1>
      {ok && <p className="success">Paiement reçu. Ton plan s&apos;active dans quelques secondes.</p>}
      <div className="card stack">
        <strong>Plan actuel : {isPro ? "Pro" : "Gratuit"}</strong>
        {sub?.current_period_end && isPro && (
          <span className="muted">Renouvellement le {new Date(sub.current_period_end).toLocaleDateString("fr-FR")}</span>
        )}
        <span className="muted">Gratuit : 3 candidatures / mois. Pro : candidatures illimitées dans la limite d&apos;un usage normal.</span>
        <BillingButtons isPro={isPro} />
      </div>
    </main>
  );
}
