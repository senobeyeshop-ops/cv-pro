import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { startOfMonthUtc } from "@/lib/plans";

export const metadata = { title: "Admin", robots: { index: false } };

/** Règle 5 : réservé aux admins, vérifié côté serveur. Un non-admin voit une 404 (la page « n'existe pas »). */
export default async function AdminPage() {
  const user = await currentUser();
  if (!user || user.role !== "admin") notFound();

  const db = supabaseAdmin();
  // Perf 16 : requêtes indépendantes lancées en parallèle
  const [users, spend, dead, vitals, payReqs, tickets] = await Promise.all([
    db.from("profiles").select("id", { count: "exact", head: true }),
    db.rpc("ai_spend_microeur", { p_user: null, p_since: startOfMonthUtc() }),
    db.from("jobs").select("id,kind,attempts,last_error,created_at").eq("status", "dead").order("created_at", { ascending: false }).limit(20),
    db.rpc("web_vitals_p75", { p_days: 28 }),
    db.from("payment_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);

  return (
    <main className="container stack">
      <h1 style={{ margin: 0 }}>Administration</h1>
      <div className="row">
        <div className="card">Utilisateurs : <strong>{users.count ?? 0}</strong></div>
        <Link href="/admin/statistiques" className="card" style={{ textDecoration: "none" }}>
          Abonnés et chiffre d&apos;affaires →
        </Link>
        <Link href="/admin/paiements" className="card" style={{ textDecoration: "none" }}>
          Paiements à vérifier : <strong>{payReqs.count ?? 0}</strong> →
        </Link>
        <Link href="/admin/support" className="card" style={{ textDecoration: "none" }}>
          Tickets de support : <strong>{tickets.count ?? 0}</strong> →
        </Link>
        <div className="card">Dépense IA du mois : <strong>{(Number(spend.data ?? 0) / 1_000_000).toFixed(2)} €</strong></div>
      </div>
      <div className="card stack">
        <strong>Vitesse réelle (p75, 28 jours)</strong>
        {((vitals.data ?? []) as { name: string; p75: number; samples: number }[]).map((v) => (
          <span key={v.name}>{v.name} : {v.name === "CLS" ? v.p75.toFixed(3) : `${Math.round(v.p75)} ms`} ({v.samples} mesures)</span>
        ))}
      </div>
      <div className="card stack">
        <strong>Jobs en échec définitif (dead-letter)</strong>
        {(dead.data ?? []).length === 0 && <span className="muted">Aucun.</span>}
        {(dead.data ?? []).map((j) => (
          <span key={j.id}>#{j.id} {j.kind} — {j.attempts} essais — {j.last_error}</span>
        ))}
      </div>
    </main>
  );
}
