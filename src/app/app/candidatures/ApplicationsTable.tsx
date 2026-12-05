"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";

export type AppItem = { id: string; status: string; created_at: string; offer: { title: string; company: string | null } | null };

const STATUSES = [
  ["draft", "Brouillon"],
  ["ready", "Prête"],
  ["sent", "Envoyée"],
  ["interview", "Entretien"],
  ["rejected", "Refus"],
  ["offer", "Offre reçue"],
] as const;

/**
 * Perf 14 : interface optimiste. Le statut change à l'écran immédiatement ;
 * si le serveur refuse, l'écran revient à l'ancienne valeur et un message s'affiche.
 */
export function ApplicationsTable({ initial }: { initial: AppItem[] }) {
  const [items, setItems] = useState(initial);
  const [optimistic, applyOptimistic] = useOptimistic(items, (state, u: { id: string; status: string }) =>
    state.map((i) => (i.id === u.id ? { ...i, status: u.status } : i)),
  );
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function changeStatus(id: string, status: string) {
    setError(null);
    startTransition(async () => {
      applyOptimistic({ id, status });
      const res = await fetch(`/api/candidatures/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
      else setError("Le changement n'a pas été enregistré.");
    });
  }

  if (optimistic.length === 0) return <div className="card muted">Aucune candidature. Va dans « Mes offres » et clique sur « Préparer ».</div>;

  return (
    <div className="card stack">
      {error && <p className="error" role="alert">{error}</p>}
      {optimistic.map((a) => (
        <div key={a.id} className="row" style={{ justifyContent: "space-between" }}>
          <Link href={`/app/candidatures/${a.id}`}>
            <strong>{a.offer?.title ?? "Offre"}</strong> <span className="muted">{a.offer?.company}</span>
          </Link>
          <select className="input" style={{ width: "auto" }} value={a.status} onChange={(e) => changeStatus(a.id, e.target.value)} aria-label="Statut">
            {STATUSES.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}
