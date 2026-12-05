import { z } from "zod";

/** CV structuré produit par l'IA, rendu ensuite dans le modèle choisi. Partagé serveur et navigateur. */
const s = (max: number) => z.string().trim().max(max).catch("");
function list<T extends z.ZodTypeAny>(item: T, max: number) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((a) =>
      a
        .map((x) => item.safeParse(x))
        .flatMap((r) => (r.success ? [r.data as z.infer<T>] : []))
        .slice(0, max),
    );
}

export const cvDataSchema = z.object({
  nom: s(80),
  titre: s(120),
  contact: z
    .object({ ville: s(80), telephone: s(40), email: s(120), lien: s(160) })
    .catch({ ville: "", telephone: "", email: "", lien: "" }),
  profil: s(900),
  experiences: list(
    z.object({
      poste: s(140),
      entreprise: s(140),
      lieu: s(80),
      debut: s(30),
      fin: s(30),
      points: list(s(260), 6),
    }),
    8,
  ),
  formations: list(
    z.object({ diplome: s(160), etablissement: s(160), annee: s(20) }),
    6,
  ),
  competences: list(s(80), 12),
  logiciels: list(s(60), 10),
  langues: list(z.object({ langue: s(40), niveau: s(40) }), 6),
  extras: list(s(200), 6),
});
export type CvData = z.infer<typeof cvDataSchema>;

export const TEMPLATES = [
  {
    id: "ats",
    label: "Sobre ATS",
    premium: false,
    accent: "#1F3A5F",
    hint: "Une colonne, lu sans erreur par les logiciels de tri",
  },
  {
    id: "classique",
    label: "Classique",
    premium: false,
    accent: "#333333",
    hint: "Centré, élégant, tous secteurs",
  },
  {
    id: "finance",
    label: "Banque & Finance",
    premium: true,
    accent: "#12263A",
    hint: "Colonne latérale, haut de gamme",
  },
  {
    id: "ong",
    label: "ONG & Institutions",
    premium: true,
    accent: "#0F5E59",
    hint: "Bandeau et frise des dates",
  },
  {
    id: "diplome",
    label: "Jeune diplômé",
    premium: true,
    accent: "#B4410C",
    hint: "Pastilles de compétences, ligne de temps",
  },
  {
    id: "commercial",
    label: "Commercial",
    premium: true,
    accent: "#C2185B",
    hint: "Accroche forte, résultats en avant",
  },
  {
    id: "tech",
    label: "Tech",
    premium: true,
    accent: "#2563EB",
    hint: "Moderne, compétences en grille",
  },
  {
    id: "dirigeant",
    label: "Cadre dirigeant",
    premium: true,
    accent: "#3F3A36",
    hint: "Sobriété et autorité, deux colonnes",
  },
] as const;
export type TemplateId = (typeof TEMPLATES)[number]["id"];
export const TEMPLATE_IDS = TEMPLATES.map((t) => t.id) as [
  TemplateId,
  ...TemplateId[],
];
export const templateById = (id: string) =>
  TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
export const ACCENTS = [
  "#1F3A5F",
  "#12263A",
  "#0F5E59",
  "#B4410C",
  "#C2185B",
  "#2563EB",
  "#5B2A86",
  "#333333",
];

/** Ce qui est enregistré dans applications.adapted_cv (JSON). L'ancien format Markdown reste lisible à part. */
export type StoredCv = {
  v: 1;
  template: TemplateId;
  accent: string | null;
  cv: CvData;
};

export function parseStoredCv(
  text: string | null | undefined,
): StoredCv | null {
  if (!text || !text.trimStart().startsWith("{")) return null;
  try {
    const raw = JSON.parse(text);
    if (raw?.v !== 1) return null;
    const cv = cvDataSchema.parse(raw.cv);
    const template: TemplateId = TEMPLATE_IDS.includes(raw.template)
      ? raw.template
      : "ats";
    const accent =
      typeof raw.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.accent)
        ? raw.accent
        : null;
    return { v: 1, template, accent, cv };
  } catch {
    return null;
  }
}

export const cvStyleSchema = z.object({
  template: z.enum(TEMPLATE_IDS),
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable(),
});

export const initials = (nom: string) =>
  nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "CV";

export const period = (e: { debut: string; fin: string }) =>
  [e.debut, e.fin].filter(Boolean).join(" – ");
