// Vérifie que PayTech renvoie bien une page de paiement pour les 4 formules Pro.
// Crée uniquement des demandes de paiement (aucun débit). Les clés ne sont jamais affichées.
// Usage : PAYTECH_API_KEY=… PAYTECH_API_SECRET=… [PAYTECH_ENV=test|prod] node scripts/paytech-check.mjs
const OFFERS = { month: 1000, quarter: 2000, semester: 4000, year: 10000 };
const env = process.env.PAYTECH_ENV === "prod" ? "prod" : "test";
const site = process.env.NEXT_PUBLIC_SITE_URL || "https://jaar-jaarou-pro.netlify.app";
let ok = 0;
for (const [interval, price] of Object.entries(OFFERS)) {
  const ref = `CVP-CHECK-${crypto.randomUUID()}`;
  const res = await fetch("https://paytech.sn/api/payment/request-payment", {
    method: "POST",
    signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      API_KEY: process.env.PAYTECH_API_KEY ?? "",
      API_SECRET: process.env.PAYTECH_API_SECRET ?? "",
    },
    body: JSON.stringify({
      item_name: `Jaar Jaarou Pro — ${interval}`, item_price: price, currency: "XOF", ref_command: ref,
      command_name: `Jaar Jaarou Pro — ${interval}`, env,
      ipn_url: `${site}/api/paytech/ipn`, success_url: `${site}/app/abonnement?ok=1`, cancel_url: `${site}/app/abonnement?annule=1`,
      custom_field: JSON.stringify({ ref, interval }),
    }),
  }).catch((e) => ({ status: 0, text: async () => String(e) }));
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  const url = data?.redirect_url ?? data?.redirectUrl;
  if (Number(data?.success) === 1 && url) { ok++; console.log(`${interval}: OK (env ${env}) ${new URL(url).origin}/…`); }
  else console.log(`${interval}: ÉCHEC HTTP ${res.status} — ${data?.message ?? text.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 160)}`);
}
process.exit(ok === 4 ? 0 : 1);
