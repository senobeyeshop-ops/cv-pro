import { OfferListSkeleton, Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <main className="container stack">
      <Skeleton w={180} h={32} />
      <OfferListSkeleton />
    </main>
  );
}
