/**
 * Informations légales affichées dans la politique de confidentialité et la page « Mes données ».
 * Les valeurs entre crochets sont à compléter (immatriculation, récépissé CDP, email de contact).
 */
export const LEGAL = {
  service: "Jaar Jaarou Pro",
  operator: "O.B.E.Y.E, entreprise individuelle de Mbaye Gueye",
  registration: "[SN-DKR-2010-A-5369 et 004200797 2Y1]",
  address: "YF 282 Yoff Layène, Dakar, Sénégal",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "[contact@liggeey.org]",
  cdpReceipt: "[n° de récépissé CDP]",
  version: "2026-12",
  effective: "5 décembre 2026",
  inactivityYears: 2,
  noticeDays: 30,
} as const;
