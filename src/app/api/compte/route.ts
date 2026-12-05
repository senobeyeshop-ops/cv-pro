import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/http";
import { deleteAccountSchema } from "@/lib/validation";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";
import { log } from "@/lib/log";

export const runtime = "nodejs";

/**
 * Suppression de compte qui supprime vraiment : abonnement Stripe résilié, fichiers CV effacés,
 * puis l'utilisateur auth (toutes les tables cascadent : profil, CV, affinités, candidatures, abonnement).
 */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    deleteAccountSchema.parse(await req.json());
    const db = supabaseAdmin();

    const [{ data: sub }, { data: files }] = await Promise.all([
      db.from("subscriptions").select("stripe_subscription_id").eq("user_id", user.id).maybeSingle<{ stripe_subscription_id: string | null }>(),
      db.storage.from("cvs").list(user.id, { limit: 1000 }),
    ]);

    if (sub?.stripe_subscription_id && env().STRIPE_SECRET_KEY) {
      await stripe().subscriptions.cancel(sub.stripe_subscription_id).catch((e) => log.warn("account.delete.stripe", e));
    }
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
