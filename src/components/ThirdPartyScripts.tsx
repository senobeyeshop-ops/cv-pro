import Script from "next/script";

/**
 * Perf 21 : tout script tiers (analytics, chat, pixels) est chargé APRÈS la page (lazyOnload).
 * Rien n'est chargé tant que NEXT_PUBLIC_PLAUSIBLE_DOMAIN n'est pas défini.
 * Si tu l'actives, ajoute https://plausible.io à script-src et connect-src dans next.config.ts.
 */
export function ThirdPartyScripts() {
  const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  if (!domain) return null;
  return <Script src="https://plausible.io/js/script.js" data-domain={domain} strategy="lazyOnload" />;
}
