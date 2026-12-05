import { requireUserPage } from "@/lib/auth";
import { signOutEverywhere } from "@/app/connexion/actions";
import Link from "next/link";
import { AccountForms } from "./AccountForms";

export const metadata = { title: "Compte" };

export default async function ComptePage() {
  const user = await requireUserPage();
  return (
    <main className="container stack" style={{ maxWidth: 640 }}>
      <h1 style={{ margin: 0 }}>Mon compte</h1>
      <div className="card">
        Connecté en tant que <strong>{user.email}</strong>
      </div>
      <div className="card">
        Tes données :{" "}
        <Link href="/app/mes-donnees">voir, télécharger ou supprimer</Link>
      </div>
      <AccountForms />
      <form action={signOutEverywhere} className="card">
        <button className="btn secondary">
          Me déconnecter de tous les appareils
        </button>
      </form>
    </main>
  );
}
