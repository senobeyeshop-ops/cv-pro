/** Types partagés entre le serveur et la bulle du site (aucun secret ici). */
export const MOTIFS = ["paiement", "remboursement", "compte", "bug", "offre_suspecte", "reclamation", "autre"] as const;
export type Motif = (typeof MOTIFS)[number];
export type Urgence = "normale" | "haute";

export const CARTES = ["plan", "paiements", "quota"] as const;
export type CarteKind = (typeof CARTES)[number];
export type Carte = { kind: CarteKind; title: string; lines: string[] };

export const PAGES = {
  connexion: { href: "/connexion", label: "Me connecter" },
  deposer_cv: { href: "/app/cv", label: "Déposer mon CV" },
  offres: { href: "/app/offres", label: "Voir mes offres" },
  abonnement: { href: "/app/abonnement", label: "Voir les abonnements" },
  mes_donnees: { href: "/app/mes-donnees", label: "Mes données" },
  exemples_lettre: { href: "/lettre-de-motivation", label: "Exemples de lettre" },
} as const;
export type PageKey = keyof typeof PAGES;

export type Brouillon = { motif: Motif; resume: string; urgence: Urgence };
export type SupportReply = { text: string; cards: Carte[]; pages: PageKey[]; draft: Brouillon | null };
export type ChatTurn = { role: "user" | "assistant"; content: string };
