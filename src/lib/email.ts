import "server-only";
import { env, requireEnv } from "@/lib/env";
import { fetchWithTimeout } from "@/lib/http";

/** Emails transactionnels via l'API officielle Resend, depuis ton propre domaine. Toujours envoyés par un job. */
const TEMPLATES = {
  welcome: (p: { name: string }) => ({
    subject: "Bienvenue : ta première candidature en 5 minutes",
    html: `<p>Bonjour ${escapeHtml(p.name)},</p><p>Dépose ton CV, on te montre les offres où tu as le plus de chances.</p>`,
  }),
  cv_ready: () => ({
    subject: "Ton CV est analysé",
    html: "<p>Ton CV est prêt. Tes premières offres arrivent dans ton espace « Mes offres ».</p>",
  }),
  inactivity_notice: (p: { date: string; site: string }) => ({
    subject: "Ton compte sera supprimé dans 30 jours",
    html:
      `<p>Bonjour,</p><p>Tu ne t'es pas connecté à Jaar Jaarou Pro depuis près de 2 ans. Comme le prévoit notre politique de confidentialité, ` +
      `ton compte, ton CV et tes candidatures seront supprimés définitivement le <strong>${escapeHtml(p.date)}</strong>.</p>` +
      `<p>Pour les garder, il suffit de te connecter avant cette date : <a href="${escapeHtml(p.site)}/connexion">${escapeHtml(p.site)}/connexion</a>.</p>` +
      `<p>Si tu ne souhaites plus utiliser le service, tu n'as rien à faire.</p>`,
  }),
  admin_payment_request: (p: { offer: string; amount: string; method: string; site: string }) => ({
    subject: `Paiement à vérifier : ${p.amount} via ${p.method}`,
    html:
      `<p>Nouvelle demande de paiement à vérifier : <strong>${escapeHtml(p.offer)}</strong>, ` +
      `${escapeHtml(p.amount)} via ${escapeHtml(p.method)}.</p>` +
      `<p>Vérifie la transaction dans ton application ${escapeHtml(p.method)}, puis valide ou refuse la demande : ` +
      `<a href="${escapeHtml(p.site)}/admin/paiements">${escapeHtml(p.site)}/admin/paiements</a></p>`,
  }),
  // Aucune donnée du client dans l'email : le détail se lit dans l'espace admin.
  admin_support_ticket: (p: { number: string; motif: string; urgence: string; site: string }) => ({
    subject: `${p.urgence === "haute" ? "URGENT : " : ""}ticket de support n° ${p.number} (${p.motif})`,
    html:
      `<p>Un client attend ta réponse : ticket n° <strong>${escapeHtml(p.number)}</strong>, motif « ${escapeHtml(p.motif)} », urgence ${escapeHtml(p.urgence)}.</p>` +
      `<p><a href="${escapeHtml(p.site)}/admin/support">Lire et répondre</a></p>`,
  }),
  payment_failed: () => ({
    subject: "Paiement refusé",
    html: "<p>Ton dernier paiement n'est pas passé. Mets à jour ta carte depuis ton espace abonnement.</p>",
  }),
} as const;

export type EmailTemplate = keyof typeof TEMPLATES;

function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}

export async function sendEmail(
  to: string,
  template: EmailTemplate,
  data: Record<string, string> = {},
) {
  const t = (
    TEMPLATES[template] as (d: Record<string, string>) => {
      subject: string;
      html: string;
    }
  )(data);
  const res = await fetchWithTimeout("https://api.resend.com/emails", {
    method: "POST",
    timeoutMs: 8_000,
    headers: {
      Authorization: `Bearer ${requireEnv("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env().EMAIL_FROM,
      to,
      subject: t.subject,
      html: t.html,
    }),
  });
  if (!res.ok) throw new Error(`Resend HTTP ${res.status}`);
}
