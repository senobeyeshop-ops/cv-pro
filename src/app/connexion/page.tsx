import Link from "next/link";
import { AuthForms } from "./AuthForms";

export const metadata = { title: "Connexion" };

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <main className="container" style={{ maxWidth: 440 }}>
      <h1>{sp.inscription ? "Créer un compte" : "Connexion"}</h1>
      {sp.erreur && (
        <p className="error">
          Le lien a expiré ou la connexion a échoué. Réessaie.
        </p>
      )}
      <AuthForms initialMode={sp.inscription ? "signup" : "signin"} />
      <p className="muted" style={{ fontSize: 14 }}>
        En créant un compte, tu acceptes que ton CV et tes informations soient
        utilisés pour te proposer des offres et préparer tes candidatures, comme
        décrit dans la{" "}
        <Link href="/confidentialite">politique de confidentialité</Link>. Tu
        peux télécharger ou supprimer tes données à tout moment.
      </p>
    </main>
  );
}
