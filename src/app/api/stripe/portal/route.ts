import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Customer Portal Stripe : changer de carte, de formule, ou résilier en un clic. */
export async function POST() {
  try {
    const user = await requireUser();
    const { data } = await supabaseAdmin()
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle<{ stripe_customer_id: string | null }>();
    if (!data?.stripe_customer_id) throw new HttpError(404, "Aucun abonnement");
    const portal = await stripe().billingPortal.sessions.create({
      customer: data.stripe_customer_id,
      return_url: `${env().NEXT_PUBLIC_SITE_URL}/app/abonnement`,
    });
    return NextResponse.json({ url: portal.url });
  } catch (err) {
    return handleError("stripe.portal", err);
  }
}
