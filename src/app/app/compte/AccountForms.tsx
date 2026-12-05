"use client";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { updatePassword, type FormState } from "@/app/connexion/actions";

export function AccountForms({
  showPassword = true,
}: {
  showPassword?: boolean;
}) {
  const router = useRouter();
  const [pwState, pwAction, pwPending] = useActionState<FormState, FormData>(
    updatePassword,
    {},
  );
  const [confirm, setConfirm] = useState("");
  const [delError, setDelError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function deleteAccount() {
    setDeleting(true);
    const res = await fetch("/api/compte", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm }),
    });
    if (res.ok) {
      router.replace("/");
      router.refresh();
      return;
    }
    setDeleting(false);
    setDelError(
      (await res.json().catch(() => ({}))).error ?? "Suppression impossible",
    );
  }

  return (
    <>
      {showPassword && (
        <form action={pwAction} className="card stack">
          <strong>Changer de mot de passe</strong>
          <input
            className="input"
            type="password"
            name="password"
            minLength={10}
            maxLength={128}
            required
            autoComplete="new-password"
            placeholder="Nouveau mot de passe"
          />
          <button className="btn" disabled={pwPending}>
            Enregistrer
          </button>
          {pwState.error && <p className="error">{pwState.error}</p>}
          {pwState.ok && <p className="success">{pwState.ok}</p>}
        </form>
      )}
      <div className="card stack">
        <strong>Supprimer mon compte</strong>
        <span className="muted">
          Ton CV, tes candidatures, ton abonnement et tes modèles achetés sont
          supprimés définitivement. Les paiements sont gardés 10 ans pour la
          comptabilité, sans lien avec toi. Tape SUPPRIMER pour confirmer.
        </span>
        <input
          className="input"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-label="Confirmation"
        />
        <button
          className="btn"
          style={{ background: "#b42318" }}
          disabled={confirm !== "SUPPRIMER" || deleting}
          onClick={deleteAccount}
        >
          Supprimer définitivement
        </button>
        {delError && <p className="error">{delError}</p>}
      </div>
    </>
  );
}
