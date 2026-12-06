import Link from "next/link";
import { Providers } from "@/components/Providers";
import { requireUserPage } from "@/lib/auth";
import { signOutEverywhere } from "@/app/connexion/actions";
import { SiteFooter } from "@/components/SiteFooter";
import { Logo } from "@/components/Logo";

// Espace connecté : rendu côté serveur à chaque requête (données privées, jamais mises en cache par le CDN).
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUserPage();
  return (
    <Providers>
      <nav className="top">
        <Link href="/app/offres" aria-label="Jaar Jaarou Pro, accueil" style={{ display: "inline-flex" }}>
          <Logo size={34} />
        </Link>
        <Link href="/app/cv">Mon CV</Link>
        <Link href="/app/offres">Mes offres</Link>
        <Link href="/app/candidatures">Candidatures</Link>
        <Link href="/app/abonnement">Abonnement</Link>
        <span style={{ flex: 1 }} />
        {user.role === "admin" && <Link href="/admin">Admin</Link>}
        <Link href="/app/compte">Compte</Link>
        <form action={signOutEverywhere}>
          <button className="btn secondary">Déconnexion</button>
        </form>
      </nav>
      {children}
      <SiteFooter />
    </Providers>
  );
}
