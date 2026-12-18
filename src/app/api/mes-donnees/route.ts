import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/server";
import { LEGAL } from "@/lib/legal";

export const runtime = "nodejs";

/**
 * Droit d'accès et de portabilité : une copie de toutes les données du compte, en JSON.
 * Chaque requête est filtrée sur l'utilisateur connecté (règle 4 : le client admin contourne RLS).
 */
export async function GET() {
  try {
    const user = await requireUser();
    await enforceRateLimit("checkout", `export:${user.id}`); // 10 exports par heure au plus
    const db = supabaseAdmin();
    const [
      auth,
      profile,
      cvs,
      applications,
      matches,
      payments,
      templates,
      subscription,
      ai,
      paymentRequests,
      tickets,
    ] = await Promise.all([
      db.auth.admin.getUserById(user.id),
      db
        .from("profiles")
        .select("full_name,country,target_title,target_location,created_at")
        .eq("id", user.id)
        .maybeSingle(),
      db
        .from("cvs")
        .select(
          "file_name,mime_type,size_bytes,status,text_content,summary,created_at",
        )
        .eq("user_id", user.id),
      db
        .from("applications")
        .select(
          "status,adapted_cv,cover_letter,interview_prep,created_at,updated_at,offer:job_offers(title,company,location,url)",
        )
        .eq("user_id", user.id),
      db
        .from("matches")
        .select(
          "score,grade,reasons,created_at,offer:job_offers(title,company,location,url)",
        )
        .eq("user_id", user.id)
        .limit(2000),
      db
        .from("payments")
        .select(
          "ref_command,amount_xof,status,payment_method,created_at,paid_at",
        )
        .eq("user_id", user.id),
      db
        .from("template_purchases")
        .select("template_id,created_at")
        .eq("user_id", user.id),
      db
        .from("subscriptions")
        .select("plan,status,current_period_end")
        .eq("user_id", user.id)
        .maybeSingle(),
      db
        .from("ai_usage")
        .select("feature,input_tokens,output_tokens,created_at")
        .eq("user_id", user.id)
        .limit(5000),
      db
        .from("payment_requests")
        .select("billing_interval,amount_xof,method,phone,reference,status,rejection_reason,pro_until,created_at,reviewed_at")
        .eq("user_id", user.id)
        .limit(500),
      db
        .from("support_tickets")
        .select("number,motif,urgence,resume,status,created_at,closed_at")
        .eq("user_id", user.id)
        .limit(500),
    ]);

    const body = {
      service: LEGAL.service,
      responsable: `${LEGAL.operator}, ${LEGAL.address}`,
      exporte_le: new Date().toISOString(),
      compte: {
        email: auth.data.user?.email ?? null,
        cree_le: auth.data.user?.created_at ?? null,
        derniere_connexion: auth.data.user?.last_sign_in_at ?? null,
      },
      profil: profile.data,
      cv: cvs.data ?? [],
      candidatures: (applications.data ?? []).map(
        (a: Record<string, unknown>) => {
          const raw = a.adapted_cv as string | null;
          let cv_adapte: unknown = raw;
          try {
            if (raw?.trimStart().startsWith("{")) cv_adapte = JSON.parse(raw);
          } catch {
            // ancien format texte : gardé tel quel
          }
          return { ...a, adapted_cv: cv_adapte };
        },
      ),
      offres_proposees: matches.data ?? [],
      abonnement: subscription.data,
      paiements: payments.data ?? [],
      paiements_declares: paymentRequests.data ?? [],
      tickets_de_support: tickets.data ?? [],
      modeles_achetes: templates.data ?? [],
      utilisation_ia: ai.data ?? [],
    };

    const name = `mes-donnees-jaar-jaarou-pro-${new Date().toISOString().slice(0, 10)}.json`;
    return new Response(JSON.stringify(body, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleError("donnees.export", err);
  }
}
