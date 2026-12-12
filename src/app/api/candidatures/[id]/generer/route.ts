import { requireUser, assertCan } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { generateSchema, uuidParam } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/server";
import { assertAiBudget, completeJson, streamCompletion } from "@/lib/ai";
import { promptCvStructured, promptFor } from "@/lib/prompts";
import { cvDataSchema, parseStoredCv, type StoredCv } from "@/lib/cv-model";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const maxDuration = 60;

const COLUMN = { cv: "adapted_cv", lettre: "cover_letter", entretien: "interview_prep" } as const;

type AppRow = {
  id: string;
  user_id: string;
  adapted_cv: string | null;
  cv: { text_content: string | null } | null;
  offer: { title: string; company: string | null; location: string | null; country: string; description: string | null };
};

/** Génère le CV adapté, la lettre ou la fiche entretien, en streaming. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const id = uuidParam.parse((await ctx.params).id);
    const { kind } = generateSchema.parse(await req.json());
    await enforceRateLimit("ai", user.id);

    const db = supabaseAdmin();
    // Une seule requête avec jointures (pas de N+1), colonnes utiles uniquement
    const { data: app } = await db
      .from("applications")
      .select("id,user_id,adapted_cv,cv:cvs(text_content),offer:job_offers(title,company,location,country,description)")
      .eq("id", id)
      .maybeSingle<AppRow>();
    // Règle sécurité 4 : le client service_role contourne RLS, donc on vérifie la propriété ici.
    assertCan(user, "generate", app);
    if (!app.cv?.text_content) throw new HttpError(409, "Ton CV est encore en cours d'analyse");

    await assertAiBudget(user.id);

    // CV adapté : contenu structuré (JSON) mis en page ensuite dans le modèle choisi, sans streaming.
    if (kind === "cv") {
      let raw: unknown;
      try {
        raw = await completeJson<unknown>(user.id, "application_cv", promptCvStructured(app.offer, app.cv.text_content), 2600);
      } catch (e) {
        log.error("candidature.cv_json", e);
        throw new HttpError(502, "Le service de génération ne répond pas. Réessaie.");
      }
      const cv = cvDataSchema.parse(raw);
      // Un employeur n'est jamais un logiciel (l'IA confond parfois les colonnes du CV).
      const employers = cv.experiences.map((e) => e.entreprise.toLowerCase()).filter(Boolean);
      cv.logiciels = cv.logiciels.filter((l) => {
        const name = l.trim().toLowerCase();
        return name && !employers.some((e) => e === name || e.startsWith(`${name} `) || e.startsWith(`${name} (`));
      });
      if (!cv.nom && !cv.experiences.length) throw new HttpError(502, "La génération a échoué. Réessaie.");
      const previous = parseStoredCv(app.adapted_cv); // garde le modèle et la couleur déjà choisis
      const stored: StoredCv = { v: 1, template: previous?.template ?? "ats", accent: previous?.accent ?? null, cv };
      const { error } = await db
        .from("applications")
        .update({ adapted_cv: JSON.stringify(stored), updated_at: new Date().toISOString() } as never)
        .eq("id", app.id)
        .eq("user_id", user.id);
      if (error) throw error;
      return Response.json(stored, { headers: { "Cache-Control": "no-store" } });
    }

    const stream = await streamCompletion({
      userId: user.id,
      feature: `application_${kind}`,
      messages: promptFor(kind, app.offer, app.cv.text_content),
      maxTokens: kind === "lettre" ? 700 : 1800,
      onDone: async (text) => {
        await db
          .from("applications")
          .update({ [COLUMN[kind]]: text, updated_at: new Date().toISOString() } as never)
          .eq("id", app.id)
          .eq("user_id", user.id);
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
    });
  } catch (err) {
    return handleError("candidature.generate", err);
  }
}
