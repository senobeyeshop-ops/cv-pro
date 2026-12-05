"use client";
import { useState } from "react";

/** Le navigateur ne choisit que « mensuel » ou « annuel » ; le prix est fixé côté serveur. Résiliation en un clic via le portail. */
export function BillingButtons({ isPro }: { isPro: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go(path: string, body?: object) {
    setBusy(true);
    setError(null);
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) return window.location.assign(data.url);
    setBusy(false);
    setError(data.error ?? "Indisponible pour le moment");
  }

  return (
    <div className="stack">
      {isPro ? (
        <button className="btn" disabled={busy} onClick={() => go("/api/stripe/portal")}>Gérer ou résilier mon abonnement</button>
      ) : (
        <div className="row">
          <button className="btn" disabled={busy} onClick={() => go("/api/stripe/checkout", { interval: "month" })}>Passer Pro (mensuel)</button>
          <button className="btn secondary" disabled={busy} onClick={() => go("/api/stripe/checkout", { interval: "year" })}>Pro annuel</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
