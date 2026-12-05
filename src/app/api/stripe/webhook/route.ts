import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe, periodEnd } from "@/lib/stripe";
import { requireEnv } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { enqueue } from "@/lib/jobs";
import { log } from "@/lib/log";

export const runtime = "nodejs";

/**
 * Règle sécurité 15 : la signature de chaque webhook est vérifiée avec STRIPE_WEBHOOK_SECRET.
 * L'id de l'évènement est stocké : un webhook rejoué par Stripe n'est traité qu'une fois.
 * Le statut d'abonnement vit en base, écrit uniquement ici.
 */
export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature");
  const raw = await req.text();
  if (!sig || raw.length > 512_000) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, sig, requireEnv("STRIPE_WEBHOOK_SECRET"));
  } catch {
    return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data: inserted, error: insErr } = await db
    .from("stripe_events")
    .upsert({ id: event.id, type: event.type } as never, { onConflict: "id", ignoreDuplicates: true })
    .select("id");
  if (insErr) return NextResponse.json({ error: "Erreur" }, { status: 500 });
  if (!inserted?.length) return NextResponse.json({ received: true, duplicate: true });

  try {
    await handle(event);
    return NextResponse.json({ received: true });
  } catch (err) {
    log.error(`stripe.webhook.${event.type}`, err);
    await db.from("stripe_events").delete().eq("id", event.id); // Stripe réessaiera
    return NextResponse.json({ error: "Erreur" }, { status: 500 });
  }
}

async function upsertFromSubscription(sub: Stripe.Subscription, userIdHint?: string | null) {
  const db = supabaseAdmin();
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let userId = userIdHint ?? (sub.metadata?.user_id as string | undefined) ?? null;
  if (!userId) {
    const { data } = await db
      .from("subscriptions")
      .select("user_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle<{ user_id: string }>();
    userId = data?.user_id ?? null;
  }
  if (!userId) throw new Error("Utilisateur introuvable pour cet abonnement");
  const { error } = await db.from("subscriptions").upsert(
    {
      user_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: sub.id,
      plan: ["active", "trialing", "past_due"].includes(sub.status) ? "pro" : "free",
      status: sub.status,
      current_period_end: periodEnd(sub),
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "user_id" },
  );
  if (error) throw error;
  return userId;
}

async function handle(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.mode !== "subscription" || !s.subscription) return;
      const sub = await stripe().subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id);
      await upsertFromSubscription(sub, s.client_reference_id);
      return;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await upsertFromSubscription(event.data.object as Stripe.Subscription);
      return;
    case "invoice.payment_failed": {
      const inv = event.data.object as Stripe.Invoice;
      const customerId = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
      if (!customerId) return;
      const { data } = await supabaseAdmin()
        .from("subscriptions")
        .select("user_id")
        .eq("stripe_customer_id", customerId)
        .maybeSingle<{ user_id: string }>();
      if (data) await enqueue("send_email", { userId: data.user_id, template: "payment_failed" }, { dedupeKey: `mail:pf:${inv.id}` });
      return;
    }
    default:
      return;
  }
}
