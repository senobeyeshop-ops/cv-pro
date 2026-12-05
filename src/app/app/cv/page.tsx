import { supabaseServer } from "@/lib/supabase/server";
import { CvUpload } from "./CvUpload";

export const metadata = { title: "Mon CV" };

const STATUS = { uploaded: "En file d'attente", parsing: "Analyse en cours", ready: "Prêt", failed: "Échec" } as const;

export default async function CvPage() {
  const supabase = await supabaseServer();
  // Colonnes utiles seulement (pas le texte complet du CV) ; RLS : uniquement les siens
  const { data: cvs } = await supabase
    .from("cvs")
    .select("id,file_name,status,created_at")
    .order("created_at", { ascending: false })
    .limit(10)
    .returns<{ id: string; file_name: string; status: keyof typeof STATUS; created_at: string }[]>();

  return (
    <main className="container stack">
      <h1 style={{ margin: 0 }}>Mon CV</h1>
      <CvUpload />
      <div className="card stack">
        <h2 style={{ margin: 0, fontSize: 18 }}>Mes dépôts</h2>
        {(cvs ?? []).length === 0 && <p className="muted">Aucun CV déposé.</p>}
        {(cvs ?? []).map((cv) => (
          <div key={cv.id} className="row" style={{ justifyContent: "space-between" }}>
            <span>{cv.file_name}</span>
            <span className="badge">{STATUS[cv.status]}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
