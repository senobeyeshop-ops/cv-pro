import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/http";
import { checkoutSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { PRO_OFFERS } from "@/lib/plans";
import { requestPayment } from "@/lib/paytech";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Paiement PayTech : aucun formulaire de paiement chez nous. Le prix est choisi côté serveur (règle 14). */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit("checkout", user.id);
    const { interval } = checkoutSchema.parse(await req.json());
    const offer = PRO_OFFERS[interval];
    const site = env().NEXT_PUBLIC_SITE_URL;
    const ref = `CVP-${crypto.randomUUID()}`;

    const { error } = await supabaseAdmin()
      .from("payments")
      .insert({ ref_command: ref, user_id: user.id, billing_interval: interval, amount_xof: offer.priceXof } as never);
    if (error) throw error;

    const url = await requestPayment({
      itemName: offer.label,
      priceXof: offer.priceXof,
      ref,
      commandName: offer.label,
      ipnUrl: `${site}/api/paytech/ipn`,
      successUrl: `${site}/app/abonnement?ok=1`,
      cancelUrl: `${site}/app/abonnement?annule=1`,
      customField: { ref, interval },
    });
    return NextResponse.json({ url });
  } catch (err) {
    return handleError("paytech.checkout", err);
  }
}
