"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { searchPrefsSchema } from "@/lib/validation";
import { enqueue } from "@/lib/jobs";
import { HttpError } from "@/lib/http";
import { log } from "@/lib/log";

export type PrefsState = { ok?: string; error?: string };

/** Pays de recherche + poste visé. Écrit avec le client utilisateur : RLS limite à son propre profil. */
export async function saveSearchPrefs(_: PrefsState, form: FormData): Promise<PrefsState> {
  try {
    const user = await requireUser();
    await enforceRateLimit("api", user.id);
    const { country, targetTitle } = searchPrefsSchema.parse(Object.fromEntries(form));
    const { error } = await (await supabaseServer())
      .from("profiles")
      .update({ country, target_title: targetTitle || null } as never)
      .eq("id", user.id);
    if (error) throw error;
    await enqueue("match_offers", { userId: user.id }, { dedupeKey: `match:${user.id}:prefs:${Date.now()}` });
    revalidatePath("/app/offres");
    return { ok: "Enregistré. Tes offres se mettent à jour dans la minute." };
  } catch (err) {
    if (err instanceof HttpError) return { error: err.publicMessage };
    log.warn("offres.prefs", err);
    return { error: "Enregistrement impossible. Réessaie." };
  }
}
