import { supabaseServer } from "@/lib/supabase/server";
import { ApplicationsTable, type AppItem } from "./ApplicationsTable";

export const metadata = { title: "Candidatures" };

export default async function CandidaturesPage() {
  const supabase = await supabaseServer();
  // Une requête, jointure sur l'offre, colonnes utiles, 50 dernières (pagination simple)
  const { data } = await supabase
    .from("applications")
    .select("id,status,created_at,offer:job_offers(title,company)")
    .order("created_at", { ascending: false })
    .limit(50)
    .returns<AppItem[]>();
  return (
    <main className="container stack">
      <h1 style={{ margin: 0 }}>Mes candidatures</h1>
      <ApplicationsTable initial={data ?? []} />
    </main>
  );
}
