"use client";
import { useState } from "react";

/**
 * Bouton de paiement d'une formule Pro. Le navigateur n'envoie que la durée choisie :
 * le prix est fixé côté serveur. PayTech : paiement unique, sans renouvellement automatique.
 */
export function PlanButton({
  interval,
  label,
  primary,
}: {
  interval: "month" | "quarter" | "semester" | "year";
  label: string;
  primary?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/abonnement/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interval }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) return window.location.assign(data.url);
    setBusy(false);
    setError(data.error ?? "Indisponible pour le moment");
  }

  return (
    <div className="stack" style={{ gap: 6 }}>
      <button
        className={`btn ${primary ? "" : "secondary"}`}
        style={{ justifyContent: "center" }}
        disabled={busy}
        onClick={go}
      >
        {busy ? "Ouverture du paiement…" : label}
      </button>
      {error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}
    </div>
  );
}
