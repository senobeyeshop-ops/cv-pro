import "server-only";
import { supabaseServer } from "@/lib/supabase/server";

export type OfferRow = {
  id: string;
  score: number;
  grade: "excellente" | "bonne" | "moyenne";
  offer: { id: string; title: string; company: string | null; location: string | null; published_at: string | null };
};

/**
 * « Mes offres » : une seule requête (jointure), colonnes choisies, paginée.
 * Exécutée avec le client utilisateur → RLS garantit qu'on ne lit que ses propres affinités.
 */
export async function listMyOffers(p: { q: string; grade: string; cursor: number; limit: number }) {
  const supabase = await supabaseServer();
  let query = supabase
    .from("matches")
    .select("id,score,grade,offer:job_offers!inner(id,title,company,location,published_at)")
    .order("score", { ascending: false })
    .order("created_at", { ascending: false })
    .range(p.cursor, p.cursor + p.limit - 1);
  if (p.grade !== "toutes") query = query.eq("grade", p.grade);
  if (p.q) query = query.ilike("job_offers.title", `%${p.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const { data, error } = await query.returns<OfferRow[]>();
  if (error) throw error;
  const items = data ?? [];
  return { items, nextCursor: items.length === p.limit ? p.cursor + p.limit : null };
}
