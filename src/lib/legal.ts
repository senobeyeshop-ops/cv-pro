/**
 * Informations légales affichées dans la politique de confidentialité et la page « Mes données ».
 * cdpReceipt : mettre le numéro de récépissé dès que la CDP l'a délivré ; tant qu'il vaut null, la page n'en affirme aucun.
 */
export const LEGAL = {
  service: "Jaar Jaarou Pro",
  operator: "O.B.E.Y.E, entreprise individuelle de Mbaye Gueye",
  registration: "RCCM SN-DKR-2010-A-5369, NINEA 004200797 2Y1",
  address: "YF 282 Yoff Layène, Dakar, Sénégal",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contact@liggeey.org",
  cdpReceipt: null as string | null,
  version: "2026-12-18",
  effective: "18 décembre 2026",
  inactivityYears: 2,
  noticeDays: 30,
  ticketMonths: 12,
  /** Fournisseurs d'IA qui peuvent traiter les textes : à tenir à jour avec AI_BASE_URL et AI_FALLBACK_BASE_URL. */
  aiProviders: "Groq ou, s'il est indisponible, Mistral AI",
} as const;
