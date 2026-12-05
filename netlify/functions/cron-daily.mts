import type { Config } from "@netlify/functions";

/** Toutes les 3 heures (à hh:17 UTC) : synchro des offres (Sénégal, Côte d'Ivoire, Mali, Adzuna) ; nettoyage une fois par jour. */
const handler = async () => {
  const site = process.env.URL;
  const secret = process.env.CRON_SECRET;
  if (!site || !secret) return new Response("config manquante", { status: 500 });
  const res = await fetch(`${site}/api/jobs/run?daily=1`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(25_000),
  });
  return new Response(null, { status: res.status });
};

export default handler;
export const config: Config = { schedule: "17 */3 * * *" };
