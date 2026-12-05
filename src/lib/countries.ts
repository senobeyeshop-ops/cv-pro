/** Pays de recherche proposés, avec la source d'offres qui les alimente. */
export const SEARCH_COUNTRIES = [
  { code: "SN", label: "Sénégal", source: "senjob, concoursn, emploisenegal, goafricaonline" },
  { code: "CI", label: "Côte d'Ivoire", source: "educarriere.ci" },
  { code: "ML", label: "Mali", source: "malibaara.com" },
  { code: "FR", label: "France", source: "Adzuna" },
  { code: "BE", label: "Belgique", source: "Adzuna" },
  { code: "CH", label: "Suisse", source: "Adzuna" },
  { code: "CA", label: "Canada", source: "Adzuna" },
] as const;

export const SEARCH_COUNTRY_CODES = SEARCH_COUNTRIES.map((c) => c.code) as [string, ...string[]];
