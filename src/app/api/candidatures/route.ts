import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { createApplicationSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/server";
import { PLANS, planOf, startOfMonthUtc } from "@/lib/plans";

export const runtime = "nodejs";

/** Crée un dossier de candidature pour une offre. Le quota du plan est vérifié côté serveur. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit("api", user.id);
    const { offerId } = createApplicationSchema.parse(await req.json());
    const db = supabaseAdmin();

    const [plan, used, offer, cv] = await Promise.all([
      planOf(user.id),
      db.from("applications").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", startOfMonthUtc()),
      db.from("job_offers").select("id").eq("id", offerId).maybeSingle(),
      db
        .from("cvs")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "ready")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ id: string }>(),
    ]);
    if (!offer.data) throw new HttpError(404, "Offre introuvable");
    if (!cv.data) throw new HttpError(409, "Dépose d'abord ton CV");
    if ((used.count ?? 0) >= PLANS[plan].applicationsPerMonth) {
      throw new HttpError(402, "Limite de candidatures du mois atteinte. Passe au plan Pro.");
    }

    const { data, error } = await db
      .from("applications")
      .insert({ user_id: user.id, offer_id: offerId, cv_id: cv.data.id } as never)
      .select("id")
      .single<{ id: string }>();
    if (error) throw error;
    return NextResponse.json({ id: data.id }, { status: 201 });
  } catch (err) {
    return handleError("candidature.create", err);
  }
}
