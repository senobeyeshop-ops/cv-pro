"use client";
import { useRef, useState } from "react";
import type { StoredCv, TemplateId } from "@/lib/cv-model";
import { toPlainText } from "@/lib/ai-text";
import { AiText } from "./AiText";
import { CvStudio } from "./cv/CvStudio";
import { LetterActions } from "./LetterActions";

type Kind = "cv" | "lettre" | "entretien";
const TABS: [Kind, string][] = [
  ["cv", "CV adapté"],
  ["lettre", "Lettre de motivation"],
  ["entretien", "Préparation à l'entretien"],
];

/** Perf 13 : le texte s'affiche au fur et à mesure (streaming), sans attendre la fin de la génération. */
export function Generator({
  applicationId,
  offerTitle,
  initial,
  initialCv,
  isPro,
  owned,
}: {
  applicationId: string;
  offerTitle: string;
  initial: Record<Kind, string>;
  initialCv: StoredCv | null;
  isPro: boolean;
  owned: TemplateId[];
}) {
  const [tab, setTab] = useState<Kind>("cv");
  const [texts, setTexts] = useState(initial);
  const [cv, setCv] = useState<StoredCv | null>(initialCv);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  /** CV adapté : réponse JSON structurée (pas de streaming), affichée ensuite dans le studio de modèles. */
  async function generateCv() {
    setError(null);
    setBusy("cv");
    try {
      const res = await fetch(`/api/candidatures/${applicationId}/generer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "cv" }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Génération impossible");
      setCv(body as StoredCv);
      setTexts((t) => ({ ...t, cv: "" }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function generate(kind: Kind) {
    if (kind === "cv") return generateCv();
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
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            className={`btn ${tab === k ? "" : "secondary"}`}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="card stack">
        <div className="row">
          <button
            className="btn"
            disabled={busy !== null}
            onClick={() => generate(tab)}
          >
            {busy === tab
              ? tab === "cv"
                ? "Rédaction du CV… (20 s environ)"
                : "Rédaction en cours…"
              : (tab === "cv" ? cv || texts.cv : texts[tab])
                ? "Régénérer"
                : "Générer"}
          </button>
          {busy && (
            <button
              className="btn secondary"
              onClick={() => abortRef.current?.abort()}
            >
              Arrêter
            </button>
          )}
          {texts[tab] && !busy && !(tab === "cv" && cv) && (
            <button
              className="btn secondary"
              onClick={() => navigator.clipboard.writeText(toPlainText(texts[tab]))}
            >
              Copier
            </button>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {tab === "cv" && cv ? (
          <CvStudio
            key={JSON.stringify(cv.cv).length + cv.cv.nom}
            applicationId={applicationId}
            stored={cv}
            isPro={isPro}
            owned={owned}
          />
        ) : (
          <>
            {tab === "cv" && texts.cv && (
              <p className="muted" style={{ margin: 0 }}>
                Ancienne version en texte. Clique sur « Régénérer » pour choisir
                un modèle de mise en page et l&apos;exporter en PDF ou Word.
              </p>
            )}
            {tab === "lettre" && texts.lettre && !busy && (
              <LetterActions text={texts.lettre} offerTitle={offerTitle} />
            )}
            <div
              id={tab === "lettre" ? "cv-print" : undefined}
              className={`prose ai-text ${tab === "lettre" ? "letter" : ""}`}
              aria-live="polite"
            >
              {texts[tab] ? (
                <AiText source={texts[tab]} bold={tab !== "lettre"} />
              ) : (
                <span className="muted">
                  Rien de généré pour l&apos;instant.
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
