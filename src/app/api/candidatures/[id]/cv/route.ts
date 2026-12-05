import { requireUser, assertCan } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { uuidParam } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/server";
import { planOf } from "@/lib/plans";
import { cvStyleSchema, parseStoredCv, templateById } from "@/lib/cv-model";

export const runtime = "nodejs";

/**
 * Enregistre le modèle et la couleur du CV adapté.
 * Règle 14 : le droit d'utiliser un modèle Premium est vérifié ici, côté serveur.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const id = uuidParam.parse((await ctx.params).id);
    await enforceRateLimit("api", user.id);
    const style = cvStyleSchema.parse(await req.json());

    if (templateById(style.template).premium && (await planOf(user.id)) !== "pro") {
      throw new HttpError(402, "Ce modèle fait partie des modèles Premium, inclus dans le plan Pro.");
    }

    const db = supabaseAdmin();
    const { data: app } = await db
      .from("applications")
      .select("id,user_id,adapted_cv")
      .eq("id", id)
      .maybeSingle<{ id: string; user_id: string; adapted_cv: string | null }>();
    assertCan(user, "update", app);
    const stored = parseStoredCv(app.adapted_cv);
    if (!stored) throw new HttpError(409, "Génère d'abord ton CV adapté.");

    const next = { ...stored, template: style.template, accent: style.accent };
    const { error } = await db
      .from("applications")
      .update({ adapted_cv: JSON.stringify(next), updated_at: new Date().toISOString() } as never)
      .eq("id", app.id)
      .eq("user_id", user.id);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (err) {
    return handleError("candidature.cv_style", err);
  }
}
