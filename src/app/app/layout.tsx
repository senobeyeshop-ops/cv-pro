import Link from "next/link";
import { Providers } from "@/components/Providers";
import { requireUserPage } from "@/lib/auth";
import { signOutEverywhere } from "@/app/connexion/actions";
import { SiteFooter } from "@/components/SiteFooter";
import { Logo } from "@/components/Logo";
import { supabaseAdmin } from "@/lib/supabase/server";

// Espace connecté : rendu côté serveur à chaque requête (données privées, jamais mises en cache par le CDN).
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUserPage();
  // Compteur des paiements à vérifier, visible seulement par les admins.
  const pendingPayments =
    user.role === "admin"
      ? ((await supabaseAdmin().from("payment_requests").select("id", { count: "exact", head: true }).eq("status", "pending")).count ?? 0)
      : 0;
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
        {user.role === "admin" && (
          <Link href={pendingPayments ? "/admin/paiements" : "/admin"}>
            Admin
            {pendingPayments > 0 && (
              <span className="badge" style={{ marginLeft: 6 }} aria-label={`${pendingPayments} paiement(s) à vérifier`}>
                {pendingPayments}
              </span>
            )}
          </Link>
        )}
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
