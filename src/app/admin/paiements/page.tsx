import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { PRO_OFFERS, type ProInterval } from "@/lib/plans";
import { PAYMENT_METHOD_LABELS, paymentProvider, type ManualMethod } from "@/lib/payment-provider";
import { DecisionButtons } from "./DecisionButtons";

export const metadata = { title: "Paiements à vérifier", robots: { index: false } };

type Row = {
  id: string;
  user_id: string;
  billing_interval: ProInterval;
  amount_xof: number;
  method: ManualMethod;
  phone: string;
  reference: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  reviewed_at: string | null;
  pro_until: string | null;
  created_at: string;
};

const COLS = "id,user_id,billing_interval,amount_xof,method,phone,reference,status,rejection_reason,reviewed_at,pro_until,created_at";
type WaveRow = {
  ref_command: string;
  user_id: string;
  billing_interval: ProInterval | null;
  amount_xof: number;
  status: "pending" | "paid" | "canceled";
  provider_token: string | null;
  created_at: string;
  paid_at: string | null;
};
const WAVE_COLS = "ref_command,user_id,billing_interval,amount_xof,status,provider_token,created_at,paid_at";
const WAVE_STATUS: Record<WaveRow["status"], string> = { paid: "Payé · Pro activé", pending: "Non finalisé", canceled: "Annulé / échoué" };
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const dateTime = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Africa/Dakar", dateStyle: "short", timeStyle: "short" });
const date = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Africa/Dakar" });

/** Règle 5 : réservé aux admins, vérifié côté serveur. Un non-admin voit une 404. */
export default async function AdminPaiementsPage() {
  const user = await currentUser();
  if (!user || user.role !== "admin") notFound();

  const db = supabaseAdmin();
  const [pendingRes, doneRes, waveRes] = await Promise.all([
    db.from("payment_requests").select(COLS).eq("status", "pending").order("created_at", { ascending: true }).limit(100).returns<Row[]>(),
    db.from("payment_requests").select(COLS).neq("status", "pending").order("reviewed_at", { ascending: false }).limit(20).returns<Row[]>(),
    // Paiements Wave automatiques (API Wave Checkout) : activés par le webhook, rien à valider.
    db.from("payments").select(WAVE_COLS).like("ref_command", "WAV-%").order("created_at", { ascending: false }).limit(20).returns<WaveRow[]>(),
  ]);
  const wavePayments = waveRes.data ?? [];
  const missingTable = Boolean(pendingRes.error);
  const pending = pendingRes.data ?? [];
  const done = doneRes.data ?? [];

  // Infos client : nom (profil), e-mail (auth) et fin de l'abonnement actuel.
  const userIds = [...new Set([...pending, ...done, ...wavePayments].map((r) => r.user_id))];
  const [profiles, subs, emails] = await Promise.all([
    userIds.length
      ? db.from("profiles").select("id,full_name").in("id", userIds).returns<{ id: string; full_name: string | null }[]>()
      : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
    userIds.length
      ? db.from("subscriptions").select("user_id,plan,status,current_period_end").in("user_id", userIds)
          .returns<{ user_id: string; plan: string; status: string; current_period_end: string | null }[]>()
      : Promise.resolve({ data: [] as { user_id: string; plan: string; status: string; current_period_end: string | null }[] }),
    Promise.all(
      [...new Set(pending.map((r) => r.user_id))].map(async (id) => {
        const { data } = await db.auth.admin.getUserById(id);
        return [id, data.user?.email ?? null] as const;
      }),
    ),
  ]);
  const nameOf = new Map((profiles.data ?? []).map((p) => [p.id, p.full_name]));
  const subOf = new Map((subs.data ?? []).map((s) => [s.user_id, s]));
  const emailOf = new Map(emails);

  const proEnd = (uid: string) => {
    const s = subOf.get(uid);
    if (!s || s.plan !== "pro" || !s.current_period_end || new Date(s.current_period_end) <= new Date()) return "Gratuit (Pro inactif)";
    return `Pro jusqu'au ${date(s.current_period_end)}`;
  };

  return (
    <main className="container stack">
      <p style={{ margin: 0 }}>
        <Link href="/admin">← Administration</Link>
      </p>
      <h1 style={{ margin: 0 }}>
        Paiements à vérifier <span className="badge">{pending.length}</span>
      </h1>
      <p className="muted" style={{ margin: 0 }}>
        Pour chaque demande, vérifie dans ton application Wave ou Orange Money Business qu&apos;une transaction avec cette
        référence, ce montant et ce numéro a bien été reçue, puis valide ou refuse. Valider prolonge l&apos;abonnement Pro de
        la durée de la formule, à partir de la date de fin actuelle si le client est encore Pro, sinon d&apos;aujourd&apos;hui.
        {paymentProvider() === "paytech" && " (Le paiement manuel est actuellement désactivé : PAYMENT_PROVIDER n'est pas « manual ».)"}
      </p>
      {missingTable && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          La table des demandes de paiement est introuvable : la migration « paiements manuels » n&apos;a pas encore été appliquée sur Supabase.
        </p>
      )}

      {!missingTable && pending.length === 0 && <div className="card muted">Aucune demande en attente.</div>}
      {pending.map((r) => {
        const offer = PRO_OFFERS[r.billing_interval];
        const method = PAYMENT_METHOD_LABELS[r.method] ?? r.method;
        return (
          <section key={r.id} className="card stack">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>
                {offer?.name ?? r.billing_interval} · {fcfa(r.amount_xof)} · {method}
              </strong>
              <span className="muted">Déclaré le {dateTime(r.created_at)}</span>
            </div>
            <dl className="data-list">
              <div><dt>Client</dt><dd>{nameOf.get(r.user_id) || "—"}{emailOf.get(r.user_id) ? ` · ${emailOf.get(r.user_id)}` : ""}</dd></div>
              <div><dt>Abonnement actuel</dt><dd>{proEnd(r.user_id)}</dd></div>
              <div><dt>Moyen</dt><dd>{method}</dd></div>
              <div><dt>Téléphone utilisé</dt><dd>{r.phone}</dd></div>
              <div><dt>Référence de transaction</dt><dd style={{ fontFamily: "monospace" }}>{r.reference}</dd></div>
              <div><dt>Montant attendu</dt><dd>{fcfa(r.amount_xof)}</dd></div>
            </dl>
            <DecisionButtons
              id={r.id}
              summary={`${offer?.name ?? r.billing_interval} — ${fcfa(r.amount_xof)} via ${method}, réf. ${r.reference}`}
            />
          </section>
        );
      })}

      {wavePayments.length > 0 && (
        <section className="card stack">
          <strong>Paiements Wave automatiques (API Wave)</strong>
          <p className="muted" style={{ margin: 0 }}>
            Confirmés par Wave et activés automatiquement : aucune validation à faire. « Non finalisé » = page Wave ouverte
            mais paiement pas (encore) fait.
          </p>
          <div className="table-scroll">
            <table className="legal-table">
              <thead>
                <tr><th>Date</th><th>Client</th><th>Formule</th><th>Statut</th><th>Transaction Wave</th></tr>
              </thead>
              <tbody>
                {wavePayments.map((p) => (
                  <tr key={p.ref_command}>
                    <td>{dateTime(p.paid_at ?? p.created_at)}</td>
                    <td>{nameOf.get(p.user_id) || "—"}</td>
                    <td>{(p.billing_interval && PRO_OFFERS[p.billing_interval]?.name) ?? "Pro"} · {fcfa(p.amount_xof)}</td>
                    <td>{WAVE_STATUS[p.status] ?? p.status}</td>
                    <td style={{ fontFamily: "monospace" }}>{p.status === "paid" ? p.provider_token ?? "—" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {done.length > 0 && (
        <section className="card stack">
          <strong>Dernières demandes traitées</strong>
          <div className="table-scroll">
            <table className="legal-table">
              <thead>
                <tr><th>Traitée le</th><th>Client</th><th>Formule</th><th>Moyen / réf.</th><th>Décision</th></tr>
              </thead>
              <tbody>
                {done.map((r) => (
                  <tr key={r.id}>
                    <td>{r.reviewed_at ? dateTime(r.reviewed_at) : "—"}</td>
                    <td>{nameOf.get(r.user_id) || "—"}</td>
                    <td>{PRO_OFFERS[r.billing_interval]?.name ?? r.billing_interval} · {fcfa(r.amount_xof)}</td>
                    <td>{PAYMENT_METHOD_LABELS[r.method] ?? r.method} · {r.reference}</td>
                    <td>
                      {r.status === "approved"
                        ? `Validée${r.pro_until ? ` (Pro jusqu'au ${date(r.pro_until)})` : ""}`
                        : `Refusée : ${r.rejection_reason ?? ""}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
