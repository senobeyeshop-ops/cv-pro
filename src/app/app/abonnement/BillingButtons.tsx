"use client";
import { useState } from "react";

type Offer = { interval: "month" | "year"; price: string };

/**
 * Le navigateur ne choisit que « mensuel » ou « annuel » ; le prix est fixé côté serveur.
 * PayTech encaisse des paiements uniques : pas de renouvellement automatique, donc rien à résilier.
 */
export function BillingButtons({ isPro, month, year }: { isPro: boolean; month: Offer; year: Offer }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go(interval: Offer["interval"]) {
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
    <div className="stack">
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => go("month")}>
          {isPro ? "Prolonger d'un mois" : "Passer Pro (mensuel)"} — {month.price}
        </button>
        <button className="btn secondary" disabled={busy} onClick={() => go("year")}>
          {isPro ? "Prolonger d'un an" : "Pro annuel"} — {year.price}
        </button>
      </div>
      <span className="muted">Paiement par Wave, Orange Money, Free Money ou carte bancaire via PayTech.</span>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
