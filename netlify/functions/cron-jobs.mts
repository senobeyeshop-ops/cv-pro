import type { Config } from "@netlify/functions";

/** Toutes les minutes : dépile la file de jobs (parsing CV, matching, emails). */
const handler = async () => {
  const site = process.env.URL; // fourni par Netlify
  const secret = process.env.CRON_SECRET;
  if (!site || !secret) return new Response("config manquante", { status: 500 });
  const res = await fetch(`${site}/api/jobs/run`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(25_000),
  });
  return new Response(null, { status: res.status });
};

export default handler;
export const config: Config = { schedule: "* * * * *" };
