import Link from "next/link";
import { LEGAL } from "@/lib/legal";

/** Pied de page commun : guides, politique de confidentialité et gestion des données. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <span>
        © {new Date().getFullYear()} {LEGAL.service}
      </span>
      <Link href="/lettre-de-motivation">Exemples de lettre de motivation</Link>
      <span aria-hidden="true">·</span>
      <Link href="/confidentialite">Politique de confidentialité</Link>
      <span aria-hidden="true">·</span>
      <Link href="/app/mes-donnees">Mes données</Link>
    </footer>
  );
}
