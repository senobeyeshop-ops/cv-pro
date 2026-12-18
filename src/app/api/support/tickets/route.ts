import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { clientIp, handleError, HttpError } from "@/lib/http";
import { enqueue } from "@/lib/jobs";
import { log } from "@/lib/log";
import { enforceRateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/server";
import { maskSecrets } from "@/lib/support/agent";
import { alertTelegram } from "@/lib/support/server";
import { supportTicketSchema } from "@/lib/validation";

export const runtime = "nodejs";

/** Le client a relu le résumé et appuyé sur « Envoyer » : c'est le seul moyen de créer un ticket. */
export async function POST(req: Request) {
  try {
    const user = await currentUser();
    await enforceRateLimit("supportTicket", user?.id ?? clientIp(req));
    const parsed = supportTicketSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new HttpError(400, issue?.path[0] === "email" ? "Adresse email invalide." : (issue?.message ?? "Données invalides"));
    }
    const { motif, urgence, resume, email } = parsed.data;
    if (!user && !email) throw new HttpError(400, "Indique ton email pour recevoir la réponse.");

    const { data, error } = await supabaseAdmin()
      .from("support_tickets")
      .insert({
        user_id: user?.id ?? null,
        contact_email: user ? null : email, // membre : on utilise l'email du compte, sans le recopier
        motif,
        urgence,
        resume: maskSecrets(resume).slice(0, 500),
      } as never)
      .select("id,number")
      .single<{ id: string; number: number }>();
    if (error) throw error;

    await Promise.all([
      alertTelegram({ number: data.number, motif, urgence }),
      env().RESEND_API_KEY
        ? enqueue("send_email", { template: "admin_support_ticket", ticketId: data.id }, { dedupeKey: `mail:ticket:${data.id}` }).catch((e) =>
            log.warn("support.notify", e),
          )
        : null,
    ]);
    return NextResponse.json({ number: data.number }, { status: 201 });
  } catch (err) {
    return handleError("support.ticket", err);
  }
}
