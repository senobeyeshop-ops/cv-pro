"use client";
import { useActionState, useState } from "react";
import { approveRequest, rejectRequest, type DecisionState } from "./actions";

/** Boutons Valider / Refuser d'une demande. Le refus demande un motif, visible par le client. */
export function DecisionButtons({ id, summary }: { id: string; summary: string }) {
  const [approveState, approve, approving] = useActionState<DecisionState, FormData>(approveRequest, null);
  const [rejectState, reject, rejecting] = useActionState<DecisionState, FormData>(rejectRequest, null);
  const [showReject, setShowReject] = useState(false);
  const busy = approving || rejecting;
  const state = rejectState ?? approveState;

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        <form
          action={approve}
          onSubmit={(e) => {
            if (!window.confirm(`Valider ce paiement ?\n${summary}\n\nVérifie d'abord que la transaction apparaît bien dans ton application.`)) e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={id} />
          <button className="btn" disabled={busy}>{approving ? "Validation…" : "Valider"}</button>
        </form>
        <button type="button" className="btn secondary" disabled={busy} onClick={() => setShowReject((v) => !v)}>
          Refuser
        </button>
      </div>
      {showReject && (
        <form action={reject} className="stack" style={{ gap: 8 }}>
          <input type="hidden" name="id" value={id} />
          <label className="stack" style={{ gap: 4 }}>
            <span>Motif du refus (visible par le client)</span>
            <input
              className="input"
              name="reason"
              required
              minLength={3}
              maxLength={300}
              placeholder="Ex. : transaction introuvable, montant incorrect…"
            />
          </label>
          <div className="row">
            <button className="btn secondary" disabled={busy}>{rejecting ? "Refus…" : "Confirmer le refus"}</button>
          </div>
        </form>
      )}
      {state?.error && <p className="error" role="alert" style={{ margin: 0 }}>{state.error}</p>}
      {state?.ok && <p className="success" role="status" style={{ margin: 0 }}>{state.ok}</p>}
    </div>
  );
}
