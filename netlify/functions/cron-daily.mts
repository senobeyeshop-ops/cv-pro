import type { Config } from "@netlify/functions";

/** Chaque jour à 05:17 UTC : synchro des offres + nettoyage (dates en UTC, affichées dans le fuseau de l'utilisateur). */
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
export const config: Config = { schedule: "17 5 * * *" };
