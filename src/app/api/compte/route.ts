import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/http";
import { deleteAccountSchema } from "@/lib/validation";
import { supabaseServer } from "@/lib/supabase/server";
import { deleteAccountData } from "@/lib/account-deletion";

export const runtime = "nodejs";

/**
 * Suppression de compte qui supprime vraiment : fichiers CV effacés, puis l'utilisateur auth (profil, CV, affinités,
 * candidatures, abonnement, modèles achetés). Les paiements restent, sans lien avec la personne (obligation comptable).
 */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    deleteAccountSchema.parse(await req.json());
    await deleteAccountData(user.id, "user_request");

    await (
      await supabaseServer()
    ).auth
      .signOut({ scope: "global" })
      .catch(() => {});
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleError("account.delete", err);
  }
}
