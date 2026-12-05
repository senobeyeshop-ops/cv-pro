import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { planOf } from "@/lib/plans";
import { templateById, type TemplateId } from "@/lib/cv-model";

/** Modèles Premium achetés à l'unité ou en pack (accès définitif). */
export async function ownedTemplates(userId: string): Promise<TemplateId[]> {
  const { data } = await supabaseAdmin()
    .from("template_purchases")
    .select("template_id")
    .eq("user_id", userId)
    .returns<{ template_id: TemplateId }[]>();
  return (data ?? []).map((r) => r.template_id);
}

/** Règle 14 : le droit d'utiliser un modèle est décidé ici. Gratuit, plan Pro, ou modèle acheté. */
export async function canUseTemplate(userId: string, id: TemplateId) {
  if (!templateById(id).premium) return true;
  const [plan, owned] = await Promise.all([
    planOf(userId),
    ownedTemplates(userId),
  ]);
  return plan === "pro" || owned.includes(id);
}
