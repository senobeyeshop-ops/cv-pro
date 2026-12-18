import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { paymentRequestSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { enqueue } from "@/lib/jobs";
import { log } from "@/lib/log";
import { paymentProvider } from "@/lib/payment-provider";
import { supabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * « J'ai payé » : le client déclare un paiement Wave / Orange Money fait via nos liens marchands.
 * Revalidé ici (règle 9), limité en tentatives (règle 7), enregistré avec le client de l'utilisateur
 * (RLS : il ne crée que ses demandes, au statut « pending » ; le montant est fixé par la base).
 * L'accès Pro n'est accordé qu'après validation par un admin.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    // En mode « wave », Orange Money reste déclaré à la main : seul PayTech rend cette route inutile.
    if (paymentProvider() === "paytech") throw new HttpError(409, "Ce mode de paiement n'est plus disponible. Recharge la page.");
    await enforceRateLimit("paymentRequest", user.id);

    const parsed = paymentRequestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Données invalides");
    const { interval, method, phone, reference } = parsed.data;

    const supabase = await supabaseServer();
    const { data, error } = await supabase
      .from("payment_requests")
      .insert({ billing_interval: interval, method, phone, reference } as never)
      .select("id")
      .single<{ id: string }>();
    if (error) {
      if (error.code === "23505") {
        throw new HttpError(409, "Cette référence de transaction a déjà été déclarée. Vérifie-la sur le reçu de ton paiement.");
      }
      if (error.message?.includes("too_many_pending")) {
        throw new HttpError(429, "Tu as déjà 3 paiements en cours de vérification. Attends qu'ils soient traités avant d'en déclarer un autre.");
      }
      throw error;
    }

    // Alerte e-mail à l'admin, seulement si l'envoi d'e-mails est configuré (sinon : compteur dans l'admin).
    if (env().RESEND_API_KEY) {
      await enqueue(
        "send_email",
        { template: "admin_payment_request", requestId: data.id },
        { dedupeKey: `mail:payreq:${data.id}` },
      ).catch((e) => log.warn("payment_request.notify", e));
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return handleError("payment_request.create", err);
  }
}
