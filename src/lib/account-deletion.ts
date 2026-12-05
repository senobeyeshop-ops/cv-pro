import "server-only";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Suppression complète d'un compte : fichiers CV, puis utilisateur (les tables personnelles cascadent).
 * Les paiements restent (pièces comptables, 10 ans OHADA) mais perdent tout lien avec la personne.
 * Chaque suppression est tracée par une empreinte de l'identifiant, jamais par un nom ou un email.
 */
export async function deleteAccountData(
  userId: string,
  reason: "user_request" | "inactivity",
) {
  const db = supabaseAdmin();
  const { data: files } = await db.storage
    .from("cvs")
    .list(userId, { limit: 1000 });
  if (files?.length) {
    const { error } = await db.storage
      .from("cvs")
      .remove(files.map((f) => `${userId}/${f.name}`));
    if (error) throw error;
  }
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) throw error;
  const user_hash = createHash("sha256")
    .update(`jaar:${userId}`)
    .digest("hex")
    .slice(0, 32);
  await db.from("data_deletions").insert({ user_hash, reason } as never);
}
