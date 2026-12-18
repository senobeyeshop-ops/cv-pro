import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { Motif, Urgence } from "@/lib/support/types";
import { setTicketStatus } from "./actions";

export const metadata = { title: "Support", robots: { index: false } };

const MOTIF_LABELS: Record<Motif, string> = {
  paiement: "Paiement",
  remboursement: "Remboursement",
  compte: "Compte",
  bug: "Bug",
  offre_suspecte: "Offre suspecte",
  reclamation: "Réclamation",
  autre: "Autre",
};
type Ticket = {
  id: string;
  number: number;
  user_id: string | null;
  contact_email: string | null;
  motif: Motif;
  urgence: Urgence;
  resume: string;
  status: "open" | "closed";
  created_at: string;
};
const COLS = "id,number,user_id,contact_email,motif,urgence,resume,status,created_at";
const dateTime = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Africa/Dakar", dateStyle: "short", timeStyle: "short" });

/** Règle 5 : réservé aux admins, vérifié côté serveur. Un non-admin voit une 404. */
export default async function AdminSupportPage() {
  const user = await currentUser();
  if (!user || user.role !== "admin") notFound();

  const db = supabaseAdmin();
  const [openRes, closedRes] = await Promise.all([
    db.from("support_tickets").select(COLS).eq("status", "open").order("created_at", { ascending: true }).limit(100).returns<Ticket[]>(),
    db.from("support_tickets").select(COLS).eq("status", "closed").order("closed_at", { ascending: false }).limit(20).returns<Ticket[]>(),
  ]);
  // Urgents d'abord, puis du plus ancien au plus récent (tri stable).
  const open = [...(openRes.data ?? [])].sort((a, b) => Number(b.urgence === "haute") - Number(a.urgence === "haute"));
  const closed = closedRes.data ?? [];
  const emails = new Map(
    await Promise.all(
      [...new Set(open.flatMap((t) => (t.user_id ? [t.user_id] : [])))].map(
        async (id) => [id, (await db.auth.admin.getUserById(id)).data.user?.email ?? null] as const,
      ),
    ),
  );

  return (
    <main className="container stack">
      <p style={{ margin: 0 }}>
        <Link href="/admin">← Administration</Link>
      </p>
      <h1 style={{ margin: 0 }}>
        Support <span className="badge">{open.length}</span>
      </h1>
      {openRes.error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          La table des tickets est introuvable : la migration « support » n&apos;a pas encore été appliquée sur Supabase.
        </p>
      )}
      {!openRes.error && open.length === 0 && <div className="card muted">Aucun ticket en attente.</div>}
      {open.map((t) => {
        const email = t.user_id ? emails.get(t.user_id) : t.contact_email;
        const subject = encodeURIComponent(`Jaar Jaarou Pro : ta demande n° ${t.number}`);
        return (
          <article key={t.id} className="card stack">
            <div className="row">
              <strong>
                N° {t.number} · {MOTIF_LABELS[t.motif]}
              </strong>
              {t.urgence === "haute" && <span className="badge moyenne">Urgent</span>}
              <span className="muted">
                {dateTime(t.created_at)} · {t.user_id ? "membre" : "visiteur"}
              </span>
            </div>
            <p className="prose" style={{ margin: 0 }}>{t.resume}</p>
            <div className="row">
              {email && (
                <a className="btn" href={`mailto:${email}?subject=${subject}`}>
                  Répondre à {email}
                </a>
              )}
              <form action={setTicketStatus}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="to" value="closed" />
                <button className="btn secondary">Marquer comme résolu</button>
              </form>
            </div>
          </article>
        );
      })}
      {closed.length > 0 && (
        <section className="card stack">
          <strong>Derniers tickets résolus</strong>
          {closed.map((t) => (
            <div key={t.id} className="row">
              <span style={{ flex: 1 }}>
                N° {t.number} · {MOTIF_LABELS[t.motif]} · {t.resume}
              </span>
              <form action={setTicketStatus}>
                <input type="hidden" name="id" value={t.id} />
                <button className="btn secondary">Rouvrir</button>
              </form>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
