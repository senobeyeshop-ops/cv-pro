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
  payment_failed: () => ({
    subject: "Paiement refusé",
    html: "<p>Ton dernier paiement n'est pas passé. Mets à jour ta carte depuis ton espace abonnement.</p>",
  }),
} as const;

export type EmailTemplate = keyof typeof TEMPLATES;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export async function sendEmail(to: string, template: EmailTemplate, data: Record<string, string> = {}) {
  const t = (TEMPLATES[template] as (d: Record<string, string>) => { subject: string; html: string })(data);
  const res = await fetchWithTimeout("https://api.resend.com/emails", {
    method: "POST",
    timeoutMs: 8_000,
    headers: { Authorization: `Bearer ${requireEnv("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env().EMAIL_FROM, to, subject: t.subject, html: t.html }),
  });
  if (!res.ok) throw new Error(`Resend HTTP ${res.status}`);
}
