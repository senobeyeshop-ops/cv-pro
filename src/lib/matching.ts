/**
 * Calcul d'affinité offre ↔ CV, sans IA (gratuit, rapide, déterministe) :
 * recouvrement des mots-clés du titre visé, des compétences et de la description.
 * L'IA n'intervient qu'au moment de préparer une candidature précise.
 */
const STOP = new Set(
  "les des une un le la de du et en au aux pour par sur avec dans vous nous votre notre est sont ans the and for with you are".split(" "),
);

export function keywords(text: string, max = 200) {
  const counts = new Map<string, number>();
  for (const w of text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9+#]+/)) {
    if (w.length < 3 || STOP.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return new Set([...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([w]) => w));
}

export type Profile = { skills: string[]; titles: string[]; years: number; keywords: Set<string> };
export type OfferLite = { title: string; description: string | null };

export function scoreOffer(p: Profile, o: OfferLite) {
  const titleKw = keywords(o.title, 20);
  const descKw = keywords(o.description ?? "", 120);
  const titleHits = [...titleKw].filter((w) => p.titles.some((t) => t.includes(w)) || p.keywords.has(w)).length;
  const descHits = [...descKw].filter((w) => p.keywords.has(w)).length;
  const skillHits = p.skills.filter((s) => (o.description ?? "").toLowerCase().includes(s.toLowerCase())).length;

  const score = Math.round(
    Math.min(1, titleHits / Math.max(1, titleKw.size)) * 45 +
      Math.min(1, descHits / Math.max(8, descKw.size * 0.4)) * 35 +
      Math.min(1, skillHits / 5) * 20,
  );
  const grade = score >= 70 ? "excellente" : score >= 45 ? "bonne" : "moyenne";
  const reasons = [
    titleHits ? `${titleHits} mot(s) du titre présents dans ton parcours` : "Titre éloigné de ton parcours",
    skillHits ? `${skillHits} compétence(s) demandée(s) dans ton CV` : "Peu de compétences demandées dans ton CV",
  ];
  return { score, grade, reasons } as const;
}
