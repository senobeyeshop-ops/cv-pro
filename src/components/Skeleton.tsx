export function Skeleton({ w = "100%", h = 16 }: { w?: number | string; h?: number }) {
  return <div className="skeleton" style={{ width: w, height: h }} aria-hidden />;
}

export function OfferListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="offer-list" aria-busy="true" aria-label="Chargement des offres">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="offer-row">
          <div className="stack" style={{ flex: 1, gap: 8 }}>
            <Skeleton w="55%" h={18} />
            <Skeleton w="35%" h={14} />
          </div>
          <Skeleton w={80} h={22} />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="container stack" aria-busy="true">
      <Skeleton w="40%" h={28} />
      <Skeleton h={120} />
      <Skeleton h={120} />
    </div>
  );
}
