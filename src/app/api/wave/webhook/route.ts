import { NextResponse } from "next/server";
import { requireEnv } from "@/lib/env";
import { verifyWaveWebhook } from "@/lib/wave";
import { supabaseAdmin } from "@/lib/supabase/server";
import { log } from "@/lib/log";

export const runtime = "nodejs";

type WaveEvent = {
  id?: string;
  type?: string;
  data?: {
    id?: string;
    amount?: string | number;
    currency?: string;
    client_reference?: string | null;
    payment_status?: string;
    transaction_id?: string | null;
  };
};

/**
 * Webhook Wave (portail Wave Business > Développeurs > Webhooks, stratégie « Signing Secret »).
 * Règle 15 : signature Wave-Signature vérifiée avec WAVE_WEBHOOK_SECRET, horodatage de moins de 5 minutes.
 * L'abonnement n'est activé qu'ici, via apply_paytech_payment() : idempotente (un webhook rejoué ne
 * prolonge pas deux fois) et qui refuse un montant différent de celui enregistré à la création.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!raw || raw.length > 64_000) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  try {
    if (!verifyWaveWebhook(req.headers.get("wave-signature"), raw, requireEnv("WAVE_WEBHOOK_SECRET"))) {
      log.warn("wave.webhook.bad_signature");
      return NextResponse.json({ error: "Signature invalide" }, { status: 403 });
    }

    let event: WaveEvent;
    try {
      event = JSON.parse(raw) as WaveEvent;
    } catch {
      return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
    }

    const ref = event.data?.client_reference ?? "";
    // Seuls les paiements créés par ce site (référence WAV-…) sont traités ; les autres événements sont acquittés.
    if (!ref.startsWith("WAV-")) {
      log.info("wave.webhook.ignored", { type: event.type ?? null });
      return NextResponse.json({ received: true });
    }
    const db = supabaseAdmin();

    if (event.type === "checkout.session.completed" && event.data?.payment_status === "succeeded") {
      if (event.data.currency && event.data.currency !== "XOF") {
        log.warn("wave.webhook.currency", { ref, currency: event.data.currency });
        return NextResponse.json({ error: "Paiement refusé" }, { status: 400 });
      }
      const amount = Math.round(Number(event.data.amount));
      const { data, error } = await db.rpc("apply_paytech_payment", {
        p_ref: ref,
        p_amount: amount,
        p_token: event.data.transaction_id || event.data.id || null,
        p_method: "wave",
      } as never);
      if (error) throw error;
      if (data === "unknown" || data === "amount_mismatch") {
        log.warn(`wave.webhook.${data}`, { ref, amount });
        return NextResponse.json({ error: "Paiement refusé" }, { status: 400 });
      }
      log.info("wave.webhook.completed", { ref, result: data });
    } else if (event.type === "checkout.session.payment_failed" || event.type === "checkout.session.completed") {
      const { error } = await db
        .from("payments")
        .update({ status: "canceled" } as never)
        .eq("ref_command", ref)
        .eq("status", "pending");
      if (error) throw error;
      log.info("wave.webhook.failed", { ref, type: event.type ?? null });
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    log.error("wave.webhook", err);
    return NextResponse.json({ error: "Erreur" }, { status: 500 });
  }
}
