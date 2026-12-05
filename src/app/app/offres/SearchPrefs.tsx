"use client";
import { useActionState } from "react";
import { SEARCH_COUNTRIES } from "@/lib/countries";
import { saveSearchPrefs, type PrefsState } from "./actions";

export function SearchPrefs({ country, targetTitle }: { country: string; targetTitle: string }) {
  const [state, action, pending] = useActionState<PrefsState, FormData>(saveSearchPrefs, {});
  return (
    <form action={action} className="card stack">
      <strong>Où cherches-tu ?</strong>
      <div className="row">
        <label className="stack" style={{ flex: "1 1 200px", gap: 4 }}>
          <span className="muted">Pays</span>
          <select className="input" name="country" defaultValue={country}>
            {SEARCH_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label} ({c.source})
              </option>
            ))}
          </select>
        </label>
        <label className="stack" style={{ flex: "2 1 260px", gap: 4 }}>
          <span className="muted">Poste visé (facultatif)</span>
          <input className="input" name="targetTitle" maxLength={120} defaultValue={targetTitle} placeholder="ex. Comptable, Assistant(e) de direction" />
        </label>
        <button className="btn" disabled={pending} style={{ alignSelf: "flex-end" }}>
          Enregistrer
        </button>
      </div>
      <span className="muted">Les offres du Sénégal, de Côte d&apos;Ivoire et du Mali sont relevées toutes les 3 heures.</span>
      {state.error && <p className="error">{state.error}</p>}
      {state.ok && <p className="success">{state.ok}</p>}
    </form>
  );
}
