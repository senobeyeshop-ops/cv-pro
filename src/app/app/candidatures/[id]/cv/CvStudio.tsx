"use client";
import { useEffect, useRef, useState } from "react";
import {
  ACCENTS,
  TEMPLATES,
  templateById,
  type StoredCv,
  type TemplateId,
} from "@/lib/cv-model";
import { RENDERERS } from "./templates";

const A4_W = 794;

/** Choix du modèle et de la couleur, aperçu en direct à l'échelle, export PDF (impression) et Word. */
export function CvStudio({
  applicationId,
  stored,
  isPro,
  owned,
}: {
  applicationId: string;
  stored: StoredCv;
  isPro: boolean;
  owned: TemplateId[];
}) {
  const [template, setTemplate] = useState<TemplateId>(stored.template);
  const [accent, setAccent] = useState<string | null>(stored.accent);
  const [scale, setScale] = useState(0.6);
  const [sheetH, setSheetH] = useState(1123);
  const [busy, setBusy] = useState<"pdf" | "word" | "buy" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const tpl = templateById(template);
  const color = accent ?? tpl.accent;
  const unlocked = (id: TemplateId) => isPro || owned.includes(id);
  const locked = tpl.premium && !unlocked(tpl.id);
  const premiumLeft = TEMPLATES.filter(
    (t) => t.premium && !unlocked(t.id),
  ).length;
  const Render = RENDERERS[template];

  // Aperçu à l'échelle de la largeur disponible (la feuille reste en A4 réel pour l'impression)
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setScale(Math.min(1, entry.contentRect.width / A4_W)),
    );
    ro.observe(el);
    // Hauteur réelle de la feuille (un CV long passe sur 2 pages)
    const sheet = sheetRef.current;
    const ro2 = sheet
      ? new ResizeObserver(() => setSheetH(Math.max(1123, sheet.offsetHeight)))
      : null;
    if (sheet) ro2?.observe(sheet);
    return () => {
      ro.disconnect();
      ro2?.disconnect();
    };
  }, []);

  // Enregistre le choix (modèles gratuits, ou tous en Pro), avec un court délai
  useEffect(() => {
    if (locked || (template === stored.template && accent === stored.accent))
      return;
    const t = setTimeout(() => {
      fetch(`/api/candidatures/${applicationId}/cv`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template, accent }),
      }).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [template, accent, locked, applicationId, stored.template, stored.accent]);

  function exportPdf() {
    setBusy("pdf");
    const prev = document.title;
    document.title = `CV ${stored.cv.nom}`.trim(); // nom de fichier proposé par le navigateur
    document.body.classList.add("printing-cv");
    setNote(
      "Dans la fenêtre d'impression, choisis « Enregistrer au format PDF ».",
    );
    requestAnimationFrame(() => {
      window.print();
      document.body.classList.remove("printing-cv");
      document.title = prev;
      setBusy(null);
    });
  }

  async function buy(product: "template" | "template_pack") {
    setBusy("buy");
    setNote(null);
    try {
      const res = await fetch("/api/modeles/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product,
          template: product === "template" ? template : undefined,
          applicationId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) return window.location.assign(data.url);
      setNote(data.error ?? "Paiement indisponible pour le moment.");
    } catch {
      setNote("Paiement indisponible pour le moment.");
    }
    setBusy(null);
  }

  async function exportWord() {
    setBusy("word");
    setNote(null);
    try {
      const { cvToDocx } = await import("./export-docx");
      const blob = await cvToDocx(stored.cv, color);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `CV ${stored.cv.nom || "adapté"}.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setNote("Version Word sur une colonne, simple à retoucher.");
    } catch {
      setNote("Export Word impossible. Réessaie.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="stack">
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 600, marginBottom: 8 }}>Modèle</legend>
        <div className="cv-templates">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`cv-template ${t.id === template ? "active" : ""}`}
              aria-pressed={t.id === template}
              onClick={() => {
                setTemplate(t.id);
                setAccent(null);
              }}
            >
              <span
                className="cv-swatch"
                style={{ background: t.accent }}
                aria-hidden="true"
              />
              <span className="stack" style={{ gap: 2, textAlign: "left" }}>
                <strong>{t.label}</strong>
                <span className="muted" style={{ fontSize: 12 }}>
                  {!t.premium
                    ? "Gratuit"
                    : isPro
                      ? "Premium · inclus"
                      : owned.includes(t.id)
                        ? "Premium · acheté"
                        : "Premium · 1 000 FCFA"}
                </span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="row" role="group" aria-label="Couleur">
        <span style={{ fontWeight: 600 }}>Couleur</span>
        {[tpl.accent, ...ACCENTS.filter((c) => c !== tpl.accent)]
          .slice(0, 7)
          .map((c) => (
            <button
              key={c}
              type="button"
              className={`cv-color ${c === color ? "active" : ""}`}
              style={{ background: c }}
              aria-label={`Couleur ${c}`}
              aria-pressed={c === color}
              onClick={() => setAccent(c === tpl.accent ? null : c)}
            />
          ))}
      </div>

      <div className="row">
        {locked ? (
          <>
            <button
              className="btn"
              disabled={busy !== null}
              onClick={() => buy("template")}
            >
              {busy === "buy"
                ? "Ouverture du paiement…"
                : `Acheter « ${tpl.label} » — 1 000 FCFA`}
            </button>
            {premiumLeft >= 4 && (
              <button
                className="btn secondary"
                disabled={busy !== null}
                onClick={() => buy("template_pack")}
              >
                Pack des {premiumLeft} modèles Premium — 3 500 FCFA
              </button>
            )}
            <a className="btn secondary" href="/app/abonnement">
              Ou passer Pro : tous inclus
            </a>
          </>
        ) : (
          <>
            <button
              className="btn"
              disabled={busy !== null}
              onClick={exportPdf}
            >
              Télécharger en PDF
            </button>
            <button
              className="btn secondary"
              disabled={busy !== null}
              onClick={exportWord}
            >
              {busy === "word" ? "Préparation…" : "Télécharger en Word"}
            </button>
          </>
        )}
      </div>
      {note && (
        <p className="muted" style={{ margin: 0 }}>
          {note}
        </p>
      )}

      <div ref={boxRef} className="cv-preview-box">
        <div
          className="cv-preview-clip"
          style={{
            height: sheetH * scale,
            width: A4_W * scale,
            margin: "0 auto",
            overflow: "hidden",
            position: "relative",
          }}
        >
          <div
            id="cv-print"
            ref={sheetRef}
            style={{
              width: A4_W,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            <Render cv={stored.cv} accent={color} />
          </div>
          {locked && (
            <div className="cv-watermark" aria-hidden="true">
              APERÇU · PREMIUM
            </div>
          )}
        </div>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        {tpl.hint}.
      </p>
    </div>
  );
}
