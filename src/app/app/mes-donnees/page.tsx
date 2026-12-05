import Link from "next/link";
import { requireUserPage } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { LEGAL } from "@/lib/legal";
import { AccountForms } from "../compte/AccountForms";

export const metadata = { title: "Mes données" };

const count = (r: { count: number | null }) => r.count ?? 0;

export default async function MesDonneesPage() {
  const user = await requireUserPage();
  const db = supabaseAdmin();
  // Chaque requête est filtrée sur l'utilisateur connecté (le client admin contourne RLS)
  const [auth, cvs, apps, matches, pays, tpl] = await Promise.all([
    db.auth.admin.getUserById(user.id),
    db
      .from("cvs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    db
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    db
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    db
      .from("payments")
      .select("ref_command", { count: "exact", head: true })
      .eq("user_id", user.id),
    db
      .from("template_purchases")
      .select("template_id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);
  const last =
    auth.data.user?.last_sign_in_at ??
    auth.data.user?.created_at ??
    new Date().toISOString();
  const deletion = new Date(
    new Date(last).getTime() + LEGAL.inactivityYears * 365 * 864e5,
  );
  const fmt = (d: Date | string) =>
    new Date(d).toLocaleDateString("fr-FR", { timeZone: "Africa/Dakar" });

  const rows: [string, string][] = [
    [
      "Compte",
      `${user.email}, créé le ${fmt(auth.data.user?.created_at ?? last)}`,
    ],
    ["CV déposés", String(count(cvs))],
    ["Candidatures et documents générés", String(count(apps))],
    ["Offres proposées", String(count(matches))],
    ["Paiements", String(count(pays))],
    ["Modèles de CV achetés", String(count(tpl))],
  ];

  return (
    <main className="container stack" style={{ maxWidth: 720 }}>
      <h1 style={{ margin: 0 }}>Mes données</h1>
      <p className="muted" style={{ margin: 0 }}>
        Tu gardes la main sur ce que {LEGAL.service} fait de tes informations :
        ce que nous conservons, une copie complète, et leur suppression.
      </p>

      <section className="card stack">
        <h2 style={{ margin: 0, fontSize: 18 }}>Ce que nous conservons</h2>
        <dl className="data-list">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="muted" style={{ margin: 0 }}>
          Dernière connexion le {fmt(last)}. Sans nouvelle connexion, ton compte
          serait supprimé automatiquement le {fmt(deletion)}, avec un email de
          préavis {LEGAL.noticeDays} jours avant.
        </p>
      </section>

      <section className="card stack">
        <h2 style={{ margin: 0, fontSize: 18 }}>Télécharger mes données</h2>
        <p className="muted" style={{ margin: 0 }}>
          Une copie complète de ton compte au format JSON : profil, CV et texte
          extrait, candidatures et documents générés, offres proposées,
          paiements. Ton fichier CV d&apos;origine reste téléchargeable depuis «
          Mon CV ».
        </p>
        <a
          className="btn"
          href="/api/mes-donnees"
          download
          style={{ alignSelf: "flex-start" }}
        >
          Télécharger mes données
        </a>
      </section>

      <AccountForms showPassword={false} />

      <p className="muted" style={{ margin: 0 }}>
        Responsable du traitement : {LEGAL.operator}, {LEGAL.address} —{" "}
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Tu peux aussi
        saisir la Commission de protection des Données personnelles (CDP).{" "}
        <Link href="/confidentialite">Politique de confidentialité</Link>.
      </p>
    </main>
  );
}
