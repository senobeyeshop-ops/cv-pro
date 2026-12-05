import { Suspense } from "react";
import { listMyOffers } from "@/lib/queries";
import { OfferListSkeleton } from "@/components/Skeleton";
import { OffersList } from "./OffersList";
import { SearchPrefs } from "./SearchPrefs";
import { requireUserPage } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Mes offres" };

export default async function OffresPage() {
  const user = await requireUserPage();
  const { data: profile } = await (await supabaseServer())
    .from("profiles")
    .select("country,target_title")
    .eq("id", user.id)
    .maybeSingle<{ country: string; target_title: string | null }>();
  return (
    <main className="container stack">
      <h1 style={{ margin: 0 }}>Mes offres</h1>
      <p className="muted" style={{ margin: 0 }}>L&apos;affinité se calcule sur les exigences de l&apos;annonce et ton parcours.</p>
      <SearchPrefs country={profile?.country ?? "SN"} targetTitle={profile?.target_title ?? ""} />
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
