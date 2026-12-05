"use client";
import { useRef, useState } from "react";

type Kind = "cv" | "lettre" | "entretien";
const TABS: [Kind, string][] = [
  ["cv", "CV adapté"],
  ["lettre", "Lettre de motivation"],
  ["entretien", "Préparation à l'entretien"],
];

/** Perf 13 : le texte s'affiche au fur et à mesure (streaming), sans attendre la fin de la génération. */
export function Generator({ applicationId, initial }: { applicationId: string; initial: Record<Kind, string> }) {
  const [tab, setTab] = useState<Kind>("cv");
  const [texts, setTexts] = useState(initial);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function generate(kind: Kind) {
    setError(null);
    setBusy(kind);
    setTexts((t) => ({ ...t, [kind]: "" }));
    abortRef.current = new AbortController();
    try {
      const res = await fetch(`/api/candidatures/${applicationId}/generer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
        signal: abortRef.current.signal,
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Génération impossible");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setTexts((t) => ({ ...t, [kind]: t[kind] + chunk }));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setError((e as Error).message);
        setTexts((t) => ({ ...t, [kind]: initial[kind] })); // retour à l'état précédent
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="stack">
      <div className="row" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`btn ${tab === k ? "" : "secondary"}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="card stack">
        <div className="row">
          <button className="btn" disabled={busy !== null} onClick={() => generate(tab)}>
            {busy === tab ? "Rédaction en cours…" : texts[tab] ? "Régénérer" : "Générer"}
          </button>
          {busy && (
            <button className="btn secondary" onClick={() => abortRef.current?.abort()}>Arrêter</button>
          )}
          {texts[tab] && !busy && (
            <button className="btn secondary" onClick={() => navigator.clipboard.writeText(texts[tab])}>Copier</button>
          )}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="prose" aria-live="polite">{texts[tab] || <span className="muted">Rien de généré pour l&apos;instant.</span>}</div>
      </div>
    </div>
  );
}
