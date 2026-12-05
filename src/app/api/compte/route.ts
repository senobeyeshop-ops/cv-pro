import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/http";
import { deleteAccountSchema } from "@/lib/validation";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * Suppression de compte qui supprime vraiment : fichiers CV effacés (PayTech : paiements uniques, rien à résilier),
 * puis l'utilisateur auth (toutes les tables cascadent : profil, CV, affinités, candidatures, abonnement).
 */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    deleteAccountSchema.parse(await req.json());
    const db = supabaseAdmin();

    const { data: files } = await db.storage.from("cvs").list(user.id, { limit: 1000 });
    if (files?.length) {
      const { error } = await db.storage.from("cvs").remove(files.map((f) => `${user.id}/${f.name}`));
      if (error) throw error;
    }
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw error;

    await (await supabaseServer()).auth.signOut({ scope: "global" }).catch(() => {});
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleError("account.delete", err);
  }
}
