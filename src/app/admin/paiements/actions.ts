"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { adminDecisionSchema, adminRejectSchema } from "@/lib/validation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { log } from "@/lib/log";

export type DecisionState = { ok?: string; error?: string } | null;

/** Règle 5 : chaque action vérifie le rôle admin côté serveur (la fonction SQL le revérifie). */
export async function approveRequest(_prev: DecisionState, form: FormData): Promise<DecisionState> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { error: "Accès refusé." };
  }
  const parsed = adminDecisionSchema.safeParse({ id: form.get("id") });
  if (!parsed.success) return { error: "Demande introuvable." };

  const { data, error } = await supabaseAdmin().rpc("approve_payment_request", {
    p_id: parsed.data.id,
    p_admin: admin.id,
  } as never);
  if (error) {
    log.error("payment_request.approve", error);
    return { error: "La validation a échoué. Réessaie dans un instant." };
  }
  revalidatePath("/admin/paiements");
  revalidatePath("/admin");
  switch (data as string) {
    case "approved":
      log.info("payment_request.approved", { id: parsed.data.id, admin: admin.id });
      return { ok: "Paiement validé : l'abonnement Pro est prolongé." };
    case "duplicate":
      return { ok: "Cette demande était déjà validée (rien n'a été prolongé une seconde fois)." };
    case "already_rejected":
      return { error: "Cette demande a déjà été refusée." };
    case "forbidden":
      return { error: "Accès refusé." };
    default:
      return { error: "Demande introuvable." };
  }
}

export async function rejectRequest(_prev: DecisionState, form: FormData): Promise<DecisionState> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { error: "Accès refusé." };
  }
  const parsed = adminRejectSchema.safeParse({ id: form.get("id"), reason: form.get("reason") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };

  const { data, error } = await supabaseAdmin().rpc("reject_payment_request", {
    p_id: parsed.data.id,
    p_admin: admin.id,
    p_reason: parsed.data.reason,
  } as never);
  if (error) {
    log.error("payment_request.reject", error);
    return { error: "Le refus a échoué. Réessaie dans un instant." };
  }
  revalidatePath("/admin/paiements");
  revalidatePath("/admin");
  switch (data as string) {
    case "rejected":
      log.info("payment_request.rejected", { id: parsed.data.id, admin: admin.id });
      return { ok: "Demande refusée. Le client voit le motif sur sa page Abonnement." };
    case "duplicate":
      return { ok: "Cette demande était déjà refusée." };
    case "already_approved":
      return { error: "Cette demande a déjà été validée : elle ne peut plus être refusée." };
    case "invalid_reason":
      return { error: "Indique un motif (3 à 300 caractères)." };
    case "forbidden":
      return { error: "Accès refusé." };
    default:
      return { error: "Demande introuvable." };
  }
}
