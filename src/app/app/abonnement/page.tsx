import { requireUserPage } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { BillingProvider, PlanButton } from "./BillingButtons";
import {
  PLANS,
  PRO_INTERVALS,
  PRO_COUNTER_THRESHOLD,
  PRO_OFFERS,
  TEMPLATE_OFFERS,
  type ProInterval,
} from "@/lib/plans";
import { PAYMENT_METHOD_LABELS, paymentProvider, type ManualMethod } from "@/lib/payment-provider";

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const day = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Africa/Dakar" });

type PaymentRequest = {
  id: string;
  billing_interval: ProInterval;
  amount_xof: number;
  method: ManualMethod;
  reference: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  pro_until: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export const metadata = { title: "Abonnement" };

const FREE = [
  `${PLANS.free.applicationsPerMonth} candidatures par mois`,
  "Offres du Sénégal, de Côte d'Ivoire et du Mali, mises à jour toutes les 3 heures",
  "CV adapté à chaque offre, lettre de motivation et préparation à l'entretien par l'IA",
  "2 modèles de CV : Sobre ATS et Classique",
  "Export en PDF et en Word",
  `Modèles Premium à l'unité : ${fcfa(TEMPLATE_OFFERS.single.priceXof)}`,
];
const PRO = [
  "Tout ce que comprend le plan Gratuit",
  `Candidatures illimitées (usage normal, jusqu'à ${PLANS.pro.applicationsPerMonth} par mois)`,
  "Les 8 modèles de CV inclus, dont 6 Premium : Banque & Finance, ONG & Institutions, Jeune diplômé, Commercial, Tech, Cadre dirigeant",
  `Génération par l'IA ${Math.round(PLANS.pro.aiCapMicroEur / PLANS.free.aiCapMicroEur)} fois plus large`,
  "Sans renouvellement automatique : tu prolonges quand tu veux",
];

function Features({ items }: { items: string[] }) {
  return (
    <ul className="plan-features">
      {items.map((f) => (
        <li key={f}>
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M3 8.5l3 3 7-7" />
          </svg>
          <span>{f}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function AbonnementPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; annule?: string }>;
}) {
  await requireUserPage();
  const [{ ok, annule }, supabase] = await Promise.all([
    searchParams,
    supabaseServer(),
  ]);
  const [{ data: sub }, { data: requests }, { data: proCount }] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("plan,status,current_period_end")
      .maybeSingle<{
        plan: string;
        status: string;
        current_period_end: string | null;
      }>(),
    // RLS : l'utilisateur ne lit que ses propres demandes de paiement.
    supabase
      .from("payment_requests")
      .select("id,billing_interval,amount_xof,method,reference,status,rejection_reason,pro_until,reviewed_at,created_at")
      .order("created_at", { ascending: false })
      .limit(10)
      .returns<PaymentRequest[]>(),
    // Un seul nombre (aucun nom ni montant) : abonnés Pro actifs, hors comptes admin.
    supabase.rpc("pro_subscriber_count"),
  ]);
  const proSubscribers = typeof proCount === "number" ? proCount : 0;
  const provider = paymentProvider();
  const pending = (requests ?? []).filter((r) => r.status === "pending");
  // Dernière demande traitée, affichée quelques jours (validée : 14 j ; refusée : 30 j).
  const lastDone = (requests ?? []).find((r) => r.status !== "pending");
  const recent = (r: PaymentRequest | undefined, days: number) =>
    Boolean(r?.reviewed_at && new Date().getTime() - new Date(r.reviewed_at).getTime() < days * 864e5);
  const approved = lastDone?.status === "approved" && recent(lastDone, 14) ? lastDone : null;
  const rejected = lastDone?.status === "rejected" && recent(lastDone, 30) ? lastDone : null;
  const isPro =
    sub?.plan === "pro" &&
    ["active", "trialing", "past_due"].includes(sub.status) &&
    (!sub.current_period_end || new Date(sub.current_period_end) > new Date());
  const monthly = PRO_OFFERS.month.priceXof;
  const extendLabel: Record<ProInterval, string> = {
    month: "Prolonger d'un mois",
    quarter: "Prolonger de 3 mois",
    semester: "Prolonger de 6 mois",
    year: "Prolonger d'un an",
  };
  const extras: Record<ProInterval, string[]> = {
    month: PRO,
    quarter: [
      "Tout ce que comprend le Pro mensuel",
      "Le temps d'une recherche d'emploi complète",
    ],
    semester: [
      "Tout ce que comprend le Pro mensuel",
      "Idéal pour une recherche longue ou une reconversion",
    ],
    year: [
      "Tout ce que comprend le Pro mensuel",
      "Un an de tranquillité, sans penser à renouveler",
    ],
  };

  return (
    <main className="container stack" style={{ maxWidth: 1040 }}>
      <h1 style={{ margin: 0 }}>Abonnement</h1>
      {ok && (
        <p className="success">
          Paiement reçu. Ton plan s&apos;active dans quelques secondes (recharge
          la page).
        </p>
      )}
      {annule && (
        <p className="muted">
          Paiement annulé. Aucun montant n&apos;a été débité.
        </p>
      )}
      {pending.map((r) => (
        <div key={r.id} className="card pay-status" role="status">
          <strong>Paiement en cours de vérification</strong>
          <p style={{ margin: "4px 0 0" }}>
            {PRO_OFFERS[r.billing_interval]?.name ?? "Pro"} · {fcfa(r.amount_xof)} via{" "}
            {PAYMENT_METHOD_LABELS[r.method] ?? r.method} (réf. {r.reference}), déclaré le {day(r.created_at)}. Ton
            accès Pro est activé dès que le paiement est validé, en général sous 24 h.
          </p>
        </div>
      ))}
      {approved && isPro && sub?.current_period_end && (
        <div className="card pay-status ok" role="status">
          <strong>Pro activé jusqu&apos;au {day(sub.current_period_end)}</strong>
          <p style={{ margin: "4px 0 0" }}>
            Ton paiement {PAYMENT_METHOD_LABELS[approved.method] ?? ""} de {fcfa(approved.amount_xof)} (réf.{" "}
            {approved.reference}) a été validé. Merci !
          </p>
        </div>
      )}
      {rejected && (
        <div className="card pay-status ko" role="status">
          <strong>Paiement refusé</strong>
          <p style={{ margin: "4px 0 0" }}>
            Ta déclaration de {fcfa(rejected.amount_xof)} via {PAYMENT_METHOD_LABELS[rejected.method] ?? rejected.method}{" "}
            (réf. {rejected.reference}) n&apos;a pas pu être validée
            {rejected.rejection_reason ? <> : « {rejected.rejection_reason} »</> : ""}. Si tu as bien payé, déclare à
            nouveau ton paiement avec la bonne référence.
          </p>
        </div>
      )}
      <p style={{ margin: 0 }}>
        <strong>Plan actuel : {isPro ? "Pro" : "Gratuit"}</strong>
        {sub?.current_period_end && isPro && (
          <span className="muted">
            {" "}
            · actif jusqu&apos;au{" "}
            {new Date(sub.current_period_end).toLocaleDateString("fr-FR")}
          </span>
        )}
      </p>

      {proSubscribers >= PRO_COUNTER_THRESHOLD && (
        <p className="card pro-counter" style={{ margin: 0 }}>
          <strong>{proSubscribers.toLocaleString("fr-FR")} professionnels</strong> sont déjà abonnés à Jaar Jaarou Pro.
          {!isPro && " Rejoins-les !"}
        </p>
      )}

      <BillingProvider>
        <div className="plan-grid">
          <section className="card stack plan-card">
            <h2 className="plan-name">Gratuit</h2>
            <p className="plan-price">0 FCFA</p>
            <Features items={FREE} />
            {!isPro && <span className="plan-current">Ton plan actuel</span>}
          </section>

          {PRO_INTERVALS.map((key) => {
            const o = PRO_OFFERS[key];
            const perMonth = Math.round(o.priceXof / o.months);
            const saved = monthly * o.months - o.priceXof;
            // Badge sur la formule au prix mensuel le plus bas (la plus longue en cas d'égalité).
            const best =
              key ===
              [...PRO_INTERVALS].sort(
                (a, b) =>
                  PRO_OFFERS[a].priceXof / PRO_OFFERS[a].months -
                    PRO_OFFERS[b].priceXof / PRO_OFFERS[b].months ||
                  PRO_OFFERS[b].months - PRO_OFFERS[a].months,
              )[0];
            const freeMonths = saved % monthly === 0 ? saved / monthly : 0;
            const freeLabel = `${freeMonths} mois offert${freeMonths > 1 ? "s" : ""}`;
            return (
              <section
                key={key}
                className={`card stack plan-card${best ? " plan-best" : ""}`}
              >
                {best && <span className="plan-badge">Le plus avantageux</span>}
                <h2 className="plan-name">{o.name}</h2>
                <p className="plan-price">
                  {fcfa(o.priceXof)}{" "}
                  <span className="muted">
                    {o.months === 1
                      ? "/ mois"
                      : o.months === 12
                        ? "/ an"
                        : `/ ${o.months} mois`}
                  </span>
                </p>
                {o.months > 1 && (
                  <p className="muted" style={{ margin: 0 }}>
                    Soit {fcfa(perMonth)} par mois
                    {saved > 0 && (
                      <>
                        {" "}
                        :{" "}
                        {freeMonths > 0
                          ? freeLabel
                          : `${fcfa(saved)} économisés`}
                      </>
                    )}
                  </p>
                )}
                <Features
                  items={
                    o.months > 1 && saved > 0
                      ? [
                          ...extras[key],
                          freeMonths > 0
                            ? `${freeLabel} par rapport au mensuel`
                            : `${fcfa(saved)} de moins qu'en mensuel`,
                        ]
                      : extras[key]
                  }
                />
                <PlanButton
                  interval={key}
                  label={isPro ? extendLabel[key] : `Passer ${o.name}`}
                  primary
                />
              </section>
            );
          })}
        </div>
      </BillingProvider>
      <p className="muted" style={{ margin: 0 }}>
        {provider === "paytech"
          ? "Paiement par Wave, Orange Money, Free Money ou carte bancaire via PayTech."
          : provider === "wave"
            ? "Paiement par Wave (accès Pro activé automatiquement) ou par Orange Money (déclare ton paiement avec la référence de la transaction : accès activé dès qu'il est vérifié, en général sous 24 h)."
            : "Paiement par Wave ou Orange Money. Après ton paiement, déclare-le avec la référence de la transaction : ton accès Pro est activé dès qu'il est vérifié, en général sous 24 h."}{" "}
        Un paiement en cours d&apos;abonnement prolonge ta date de fin, sans
        rien perdre.
      </p>
    </main>
  );
}
