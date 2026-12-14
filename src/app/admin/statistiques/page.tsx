import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { PRO_COUNTER_THRESHOLD, PRO_OFFERS, type ProInterval } from "@/lib/plans";

export const metadata = { title: "Statistiques", robots: { index: false } };

type Stats = {
  members: number;
  members_this_month: number;
  pro_active: number;
  pro_by_interval: Record<string, number>;
  revenue_total: number;
  revenue_this_month: number;
  paid_count: number;
  revenue_by_product: Record<string, number>;
  revenue_by_method: Record<string, number>;
  revenue_by_month: { month: string; pro: number; templates: number }[];
  pending_requests: number;
  unfinished_payments: number;
};

const fcfa = (n: number) => `${Number(n).toLocaleString("fr-FR")} FCFA`;
const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
};
const PRODUCT_LABELS: Record<string, string> = { pro: "Abonnements Pro", template: "Modèles de CV à l'unité", template_pack: "Packs de modèles" };
const METHOD_LABELS: Record<string, string> = { wave: "Wave", orange_money: "Orange Money", autre: "Autre" };

/** Règle 5 : réservé aux admins, vérifié côté serveur. Un non-admin voit une 404. */
export default async function AdminStatistiquesPage() {
  const user = await currentUser();
  if (!user || user.role !== "admin") notFound();

  // Tout est calculé en base (une seule requête, fonction réservée au service_role).
  const { data, error } = await supabaseAdmin().rpc("admin_business_stats", { p_months: 12 });
  const s = data as Stats | null;

  return (
    <main className="container stack">
      <p style={{ margin: 0 }}>
        <Link href="/admin">← Administration</Link>
      </p>
      <h1 style={{ margin: 0 }}>Statistiques</h1>
      {(error || !s) && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          Statistiques indisponibles : la migration « statistiques » n&apos;est peut-être pas encore appliquée sur Supabase.
        </p>
      )}
      {s && (
        <>
          <div className="row">
            <div className="card stack" style={{ gap: 4 }}>
              <span className="muted">Abonnés Pro actifs</span>
              <strong style={{ fontSize: "1.6rem" }}>{s.pro_active}</strong>
            </div>
            <div className="card stack" style={{ gap: 4 }}>
              <span className="muted">CA encaissé ce mois</span>
              <strong style={{ fontSize: "1.6rem" }}>{fcfa(s.revenue_this_month)}</strong>
            </div>
            <div className="card stack" style={{ gap: 4 }}>
              <span className="muted">CA encaissé depuis le lancement</span>
              <strong style={{ fontSize: "1.6rem" }}>{fcfa(s.revenue_total)}</strong>
              <span className="muted">{s.paid_count} paiement{s.paid_count > 1 ? "s" : ""}</span>
            </div>
            <div className="card stack" style={{ gap: 4 }}>
              <span className="muted">Membres inscrits</span>
              <strong style={{ fontSize: "1.6rem" }}>{s.members}</strong>
              <span className="muted">dont {s.members_this_month} ce mois</span>
            </div>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            Les comptes admin ne sont pas comptés dans les membres ni les abonnés. Le CA ne compte que les paiements
            encaissés. Compteur visible par les membres :{" "}
            {s.pro_active >= PRO_COUNTER_THRESHOLD
              ? "affiché"
              : `masqué tant qu'il y a moins de ${PRO_COUNTER_THRESHOLD} abonnés (encore ${PRO_COUNTER_THRESHOLD - s.pro_active})`}
            .
          </p>

          <div className="row" style={{ alignItems: "stretch" }}>
            <section className="card stack">
              <strong>Abonnés par formule</strong>
              {Object.keys(s.pro_by_interval).length === 0 && <span className="muted">Aucun abonné.</span>}
              {Object.entries(s.pro_by_interval).map(([k, n]) => (
                <span key={k}>{PRO_OFFERS[k as ProInterval]?.name ?? "Formule inconnue"} : <strong>{n}</strong></span>
              ))}
            </section>
            <section className="card stack">
              <strong>CA par produit</strong>
              {Object.entries(s.revenue_by_product).map(([k, v]) => (
                <span key={k}>{PRODUCT_LABELS[k] ?? k} : <strong>{fcfa(v)}</strong></span>
              ))}
              {Object.keys(s.revenue_by_product).length === 0 && <span className="muted">Aucun encaissement.</span>}
            </section>
            <section className="card stack">
              <strong>CA par moyen de paiement</strong>
              {Object.entries(s.revenue_by_method).map(([k, v]) => (
                <span key={k}>{METHOD_LABELS[k] ?? k} : <strong>{fcfa(v)}</strong></span>
              ))}
              {Object.keys(s.revenue_by_method).length === 0 && <span className="muted">Aucun encaissement.</span>}
            </section>
          </div>

          <section className="card stack">
            <strong>CA encaissé par mois (12 derniers mois)</strong>
            <div className="table-scroll">
              <table className="legal-table">
                <thead>
                  <tr><th>Mois</th><th>Abonnements Pro</th><th>Modèles de CV</th><th>Total</th></tr>
                </thead>
                <tbody>
                  {s.revenue_by_month.map((r) => (
                    <tr key={r.month}>
                      <td>{monthLabel(r.month)}</td>
                      <td>{fcfa(r.pro)}</td>
                      <td>{fcfa(r.templates)}</td>
                      <td><strong>{fcfa(r.pro + r.templates)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="row">
            <Link href="/admin/paiements" className="card" style={{ textDecoration: "none" }}>
              Paiements Wave / Orange Money à vérifier : <strong>{s.pending_requests}</strong> →
            </Link>
            <div className="card muted">
              Paiements commencés mais jamais finalisés (non comptés) : {s.unfinished_payments}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
