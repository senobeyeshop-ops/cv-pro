/**
 * Adresse publique du site, utilisée pour les URL canoniques, le sitemap et les données structurées.
 * En production, NEXT_PUBLIC_SITE_URL doit valoir l'adresse réelle (sans barre finale).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://jaar-jaarou-pro.netlify.app").replace(/\/$/, "");

export const SITE_NAME = "Jaar Jaarou Pro";

/** Pays de la zone UEMOA couverts par le service (codes ISO). */
export const AREA_SERVED = ["SN", "CI", "ML", "BF", "NE", "TG", "BJ", "GW"];
