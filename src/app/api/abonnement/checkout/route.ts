import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { checkoutSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { PRO_OFFERS } from "@/lib/plans";
import { cancelPendingPayment, requestPayment } from "@/lib/paytech";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { manualCheckout, paymentProvider } from "@/lib/payment-provider";

export const runtime = "nodejs";

/**
 * Ouverture du paiement d'une formule Pro. Le prix est choisi côté serveur (règle 14).
 *  - PAYMENT_PROVIDER=manual (défaut) : renvoie le montant, les liens Wave / Orange Money et leurs QR codes,
 *    sans contacter PayTech ;
 *  - PAYMENT_PROVIDER=paytech : demande de paiement PayTech (code conservé, désactivé par défaut) ;
 *  - PAYMENT_PROVIDER=wave : réservé à la future API Wave.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit("checkout", user.id);
    const { interval } = checkoutSchema.parse(await req.json());
    const provider = paymentProvider();
    if (provider === "manual") return NextResponse.json(await manualCheckout(interval));
    if (provider === "wave") {
      // Emplacement prévu pour l'API Wave (Checkout API) quand les clés seront disponibles.
      throw new HttpError(503, "Le paiement Wave automatique n'est pas encore disponible. Réessaie plus tard.");
    }

    // ----- PayTech (PAYMENT_PROVIDER=paytech)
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
    }).catch(async (err) => {
      await cancelPendingPayment(ref);
      throw err;
    });
    return NextResponse.json({ url });
  } catch (err) {
    return handleError("paytech.checkout", err);
  }
}
