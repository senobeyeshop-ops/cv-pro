import Link from "next/link";
import { Logo } from "@/components/Logo";

/**
 * Barre de navigation commune aux pages d'administration : un bouton de retour à l'accueil
 * (évite de passer par les boutons Précédent / Suivant du navigateur).
 * L'accès admin reste vérifié côté serveur dans chaque page (règle 5).
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <nav className="top">
        <Link href="/app/offres" aria-label="Jaar Jaarou Pro, accueil" style={{ display: "inline-flex" }}>
          <Logo size={34} />
        </Link>
        <Link href="/app/offres" className="btn secondary">
          ← Retour à l&apos;accueil
        </Link>
        <Link href="/admin">Administration</Link>
        <Link href="/admin/statistiques">Abonnés et CA</Link>
        <Link href="/admin/paiements">Paiements</Link>
      </nav>
      {children}
    </>
  );
}
