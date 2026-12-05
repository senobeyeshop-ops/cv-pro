"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useDebounce } from "@/lib/use-debounce";
import { OfferListSkeleton } from "@/components/Skeleton";

type Row = {
  id: string;
  score: number;
  grade: "excellente" | "bonne" | "moyenne";
  offer: { id: string; title: string; company: string | null; location: string | null; published_at: string | null };
};
type Page = { items: Row[]; nextCursor: number | null };

const GRADES = [
  ["toutes", "Toutes"],
  ["excellente", "Excellente"],
  ["bonne", "Bonne"],
  ["moyenne", "Moyenne"],
] as const;

async function fetchPage(q: string, grade: string, cursor: number, signal: AbortSignal): Promise<Page> {
  const res = await fetch(`/api/offres?${new URLSearchParams({ q, grade, cursor: String(cursor), limit: "20" })}`, { signal });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Erreur");
  return res.json();
}

export function OffersList({ initial }: { initial: Page }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState("toutes");
  const debouncedQ = useDebounce(q.trim(), 300); // perf 4
  const isDefault = debouncedQ === "" && grade === "toutes";

  // Perf 3 + 5 : cache de requêtes + pagination ; la 1re page vient du rendu serveur (pas de 2e appel)
  const query = useInfiniteQuery({
    queryKey: ["offres", debouncedQ, grade],
    queryFn: ({ pageParam, signal }) => fetchPage(debouncedQ, grade, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor,
    initialData: isDefault ? { pages: [initial], pageParams: [0] } : undefined,
  });

  const rows = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);

  // Perf 23 : liste virtualisée — seules les lignes visibles existent dans la page
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({ count: rows.length, getScrollElement: () => parentRef.current, estimateSize: () => 76, overscan: 6 });
  const items = virtualizer.getVirtualItems();

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const last = items.at(-1);
  useEffect(() => {
    if (last && last.index >= rows.length - 5 && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [last, rows.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const prepare = useMutation({
    mutationFn: async (offerId: string) => {
      const res = await fetch("/api/candidatures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Erreur");
      return body.id as string;
    },
    onSuccess: (id) => router.push(`/app/candidatures/${id}`),
  });
  // Perf 26 : callback stable → les lignes mémoïsées ne se re-rendent pas à chaque frappe
  const onPrepare = useCallback((offerId: string) => prepare.mutate(offerId), [prepare.mutate]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack">
      <div className="row">
        <input
          className="input"
          style={{ maxWidth: 360 }}
          placeholder="Filtrer par intitulé…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={80}
          aria-label="Filtrer par intitulé"
        />
        <select className="input" style={{ width: "auto" }} value={grade} onChange={(e) => setGrade(e.target.value)} aria-label="Affinité">
          {GRADES.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>
      {prepare.error && <p className="error" role="alert">{prepare.error.message}</p>}

      {query.isPending ? (
        <OfferListSkeleton />
      ) : query.isError ? (
        <p className="error">{query.error.message}</p>
      ) : rows.length === 0 ? (
        <div className="card muted">Aucune offre pour l&apos;instant. Dépose ton CV : les offres arrivent après la prochaine synchronisation.</div>
      ) : (
        <div ref={parentRef} className="offer-list">
          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {items.map((v) => (
              <div key={rows[v.index].id} style={{ position: "absolute", top: 0, left: 0, right: 0, transform: `translateY(${v.start}px)` }}>
                <OfferRow row={rows[v.index]} onPrepare={onPrepare} pending={prepare.isPending && prepare.variables === rows[v.index].offer.id} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const OfferRow = memo(function OfferRow({ row, onPrepare, pending }: { row: Row; onPrepare: (id: string) => void; pending: boolean }) {
  return (
    <div className="offer-row" style={{ height: 76 }}>
      <div style={{ minWidth: 0 }}>
        <strong style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.offer.title}</strong>
        <span className="muted">{[row.offer.company, row.offer.location].filter(Boolean).join(" · ")}</span>
      </div>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <span className={`badge ${row.grade}`}>{row.grade}</span>
        <button className="btn" disabled={pending} onClick={() => onPrepare(row.offer.id)}>
          {pending ? "…" : "Préparer"}
        </button>
      </div>
    </div>
  );
});
