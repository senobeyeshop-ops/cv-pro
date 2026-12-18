import "server-only";
import { LEGAL } from "@/lib/legal";
import { paymentProvider } from "@/lib/payment-provider";
import { PLANS, PRO_INTERVALS, PRO_OFFERS, TEMPLATE_OFFERS } from "@/lib/plans";
import { SEARCH_COUNTRIES } from "@/lib/countries";
import type { Sujet } from "./agent";

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

/** Seule source des faits de l'agent. Prix, quotas et pays sont lus dans le code : ils restent toujours à jour. */
export function fiche(sujet: Sujet): string {
  const provider = paymentProvider();
  switch (sujet) {
    case "tarifs":
      return [
        `Gratuit : 0 FCFA, ${PLANS.free.applicationsPerMonth} candidatures par mois, 2 modèles de CV (Sobre ATS et Classique), CV et lettre adaptés, préparation à l'entretien, export PDF et Word.`,
        ...PRO_INTERVALS.map((k) => `${PRO_OFFERS[k].name} : ${fcfa(PRO_OFFERS[k].priceXof)}.`),
        `Pro comprend tout le plan Gratuit, jusqu'à ${PLANS.pro.applicationsPerMonth} candidatures par mois et les 8 modèles de CV.`,
        "Paiement unique, sans renouvellement automatique. Payer pendant un abonnement prolonge sa date de fin.",
        `En wolof : Free : 0 FCFA, ${PLANS.free.applicationsPerMonth} candidature ci weer wi. Pro : ${fcfa(PRO_OFFERS.month.priceXof)}/weer, ${fcfa(PRO_OFFERS.quarter.priceXof)}/3 weer, ${fcfa(PRO_OFFERS.semester.priceXof)}/6 weer, ${fcfa(PRO_OFFERS.year.priceXof)}/at. Fey ak Wave walla Orange Money.`,
        "Page utile : abonnement.",
      ].join("\n");
    case "paiement":
      return [
        provider === "wave"
          ? "Wave : le bouton « Payer avec Wave » ouvre la page de paiement et le Pro s'active automatiquement après le paiement."
          : "Wave : payer avec le lien, puis appuyer sur « J'ai payé » et saisir la référence de la transaction.",
        "Orange Money : payer le montant exact, puis appuyer sur « J'ai payé » et saisir la référence du reçu. L'accès est activé après vérification, en général sous 24 h.",
        "Le client voit l'état de ses paiements sur la page Abonnement. Si un paiement est refusé, le motif y est affiché ; il peut le déclarer à nouveau avec la bonne référence.",
        "Aucune règle de remboursement n'est publiée : transmettre toute demande à Mbaye, sans rien promettre.",
        "Page utile : abonnement.",
      ].join("\n");
    case "depot_cv":
      return "Formats acceptés : PDF ou Word (.docx), 10 Mo au maximum. Il faut un compte gratuit. Un CV scanné en image peut être illisible : préférer un PDF avec du texte ou un fichier Word. Page utile : deposer_cv.";
    case "offres_et_pays":
      return [
        `Pays de recherche : ${SEARCH_COUNTRIES.map((c) => c.label).join(", ")}.`,
        "Les offres viennent de sites d'emploi publics, mises à jour plusieurs fois par jour, et sont classées excellente, bonne ou moyenne selon le CV.",
        "Le client postule lui-même sur le site de l'annonce. Jaar Jaarou Pro n'est pas le recruteur et n'envoie rien à sa place.",
        "Si la liste est vide : vérifier que le CV est déposé, et le pays et le poste visé. Page utile : offres.",
      ].join("\n");
    case "generation_ia":
      return "Pour chaque offre choisie, le site rédige un CV adapté, une lettre de motivation et une fiche d'entretien, à partir de ce qui figure dans le CV du client. Il n'invente pas d'expérience. Toujours relire avant d'envoyer. Export en PDF et en Word. Aucune garantie d'entretien ou d'embauche.";
    case "modeles_cv":
      return [
        "8 modèles : Sobre ATS et Classique sont gratuits. Banque & Finance, ONG & Institutions, Jeune diplômé, Commercial, Tech et Cadre dirigeant sont Premium, inclus dans le Pro.",
        provider === "paytech"
          ? `Sans abonnement : ${fcfa(TEMPLATE_OFFERS.single.priceXof)} le modèle, ${fcfa(TEMPLATE_OFFERS.pack.priceXof)} le pack des 6, accès définitif.`
          : "L'achat d'un modèle à l'unité est momentanément indisponible : le Pro donne accès à tous les modèles.",
      ].join("\n");
    case "donnees_personnelles":
      return `Les données servent uniquement à proposer des offres et préparer les candidatures. Elles ne sont ni vendues, ni transmises aux recruteurs. Le client peut télécharger ses données ou supprimer son compte lui-même, tout de suite, sur la page Mes données. Sans connexion pendant ${LEGAL.inactivityYears} ans, le compte est supprimé après un email envoyé ${LEGAL.noticeDays} jours avant. Page utile : mes_donnees.`;
    case "connexion":
      return "Connexion par email et mot de passe, par lien reçu par email ou avec Google. Mot de passe oublié : demander un nouveau lien sur la page de connexion et vérifier les courriers indésirables. Après plusieurs essais ratés, attendre 15 minutes. Si le problème continue, transmettre à Mbaye. Page utile : connexion.";
    case "a_propos":
      return "Jaar Jaarou Pro (« le parcours du pro » en wolof) a été créé par Mbaye Gueye, comptable à Dakar, qui gère le site. Il classe les offres d'emploi selon le CV, adapte CV et lettre à chaque annonce et prépare l'entretien.";
  }
}
