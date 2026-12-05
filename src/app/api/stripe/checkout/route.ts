import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/http";
import { checkoutSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { stripePriceFor } from "@/lib/plans";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Stripe Checkout : aucun formulaire de carte chez nous. Le prix est choisi côté serveur (règle 14). */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit("checkout", user.id);
    const { interval } = checkoutSchema.parse(await req.json());
    const site = env().NEXT_PUBLIC_SITE_URL;

    const { data: sub } = await supabaseAdmin()
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle<{ stripe_customer_id: string | null }>();

    const session = await stripe().checkout.sessions.create(
      {
        mode: "subscription",
        line_items: [{ price: stripePriceFor(interval), quantity: 1 }],
        client_reference_id: user.id,
        customer: sub?.stripe_customer_id ?? undefined,
        customer_email: sub?.stripe_customer_id ? undefined : (user.email ?? undefined),
        subscription_data: { metadata: { user_id: user.id } },
        allow_promotion_codes: true,
        success_url: `${site}/app/abonnement?ok=1`,
        cancel_url: `${site}/app/abonnement`,
      },
      { idempotencyKey: `checkout:${user.id}:${interval}:${Math.floor(Date.now() / 60_000)}` },
    );
    return NextResponse.json({ url: session.url });
  } catch (err) {
    return handleError("stripe.checkout", err);
  }
}
