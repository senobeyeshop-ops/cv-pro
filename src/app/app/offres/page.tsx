import { Suspense } from "react";
import { listMyOffers } from "@/lib/queries";
import { OfferListSkeleton } from "@/components/Skeleton";
import { OffersList } from "./OffersList";

export const metadata = { title: "Mes offres" };

export default function OffresPage() {
  return (
    <main className="container stack">
      <h1 style={{ margin: 0 }}>Mes offres</h1>
      <p className="muted" style={{ margin: 0 }}>L&apos;affinité se calcule sur les exigences de l&apos;annonce et ton parcours.</p>
      {/* Perf 1 + 20 : le squelette s'affiche tout de suite, la 1re page arrive rendue côté serveur */}
      <Suspense fallback={<OfferListSkeleton />}>
        <FirstPage />
      </Suspense>
    </main>
  );
}

async function FirstPage() {
  const first = await listMyOffers({ q: "", grade: "toutes", cursor: 0, limit: 20 });
  return <OffersList initial={first} />;
}
