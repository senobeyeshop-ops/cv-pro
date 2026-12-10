import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = { title: "Page introuvable", robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <main className="container stack" style={{ maxWidth: 640, minHeight: "50vh" }}>
        <h1>Cette page n&apos;existe pas</h1>
        <p className="muted">Le lien est peut-être ancien ou mal recopié. Voici où aller :</p>
        <ul>
          <li><Link href="/">Accueil : trouver les offres qui te correspondent</Link></li>
          <li><Link href="/lettre-de-motivation">Exemples de lettre de motivation simple et courte</Link></li>
          <li><Link href="/connexion">Connexion à ton espace</Link></li>
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
