"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { log } from "@/lib/log";
import { supabaseAdmin } from "@/lib/supabase/server";
import { adminDecisionSchema } from "@/lib/validation";

/** Règle 5 : le rôle admin est revérifié côté serveur à chaque action. */
export async function setTicketStatus(form: FormData) {
  await requireAdmin();
  const { id } = adminDecisionSchema.parse({ id: form.get("id") });
  const close = form.get("to") === "closed";
  const { error } = await supabaseAdmin()
    .from("support_tickets")
    .update({ status: close ? "closed" : "open", closed_at: close ? new Date().toISOString() : null } as never)
    .eq("id", id);
  if (error) {
    log.error("support.status", error);
    throw new Error("La mise à jour du ticket a échoué.");
  }
  revalidatePath("/admin/support");
  revalidatePath("/admin");
}
