"use client";
import { useState } from "react";

/** Téléchargement de la lettre : PDF (impression du navigateur, comme le CV) et Word. */
export function LetterActions({ text, offerTitle }: { text: string; offerTitle: string }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const name = `Lettre de motivation ${offerTitle}`
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

  function exportPdf() {
    const prev = document.title;
    document.title = name; // nom de fichier proposé par le navigateur
    document.body.classList.add("printing-cv");
    setNote("Dans la fenêtre d'impression, choisis « Enregistrer au format PDF ».");
    requestAnimationFrame(() => {
      window.print();
      document.body.classList.remove("printing-cv");
      document.title = prev;
    });
  }

  async function exportWord() {
    setBusy(true);
    setNote(null);
    try {
      const { letterToDocx } = await import("./export-letter-docx");
      const url = URL.createObjectURL(await letterToDocx(text, name));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setNote("Relis ta lettre et retouche-la dans Word si besoin.");
    } catch {
      setNote("Export Word impossible. Réessaie.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="row">
        <button type="button" className="btn" disabled={busy} onClick={exportPdf}>
          Télécharger en PDF
        </button>
        <button type="button" className="btn secondary" disabled={busy} onClick={exportWord}>
          {busy ? "Préparation…" : "Télécharger en Word"}
        </button>
      </div>
      {note && (
        <p className="muted" style={{ margin: 0 }} role="status">
          {note}
        </p>
      )}
    </>
  );
}
