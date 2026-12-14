import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { templateCheckoutSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { TEMPLATE_OFFERS } from "@/lib/plans";
import { TEMPLATES, type TemplateId } from "@/lib/cv-model";
import { ownedTemplates } from "@/lib/templates-access";
import { cancelPendingPayment, requestPayment } from "@/lib/paytech";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { paymentProvider } from "@/lib/payment-provider";

export const runtime = "nodejs";

const PREMIUM = TEMPLATES.filter((t) => t.premium).map(
  (t) => t.id as TemplateId,
);

/** Achat d'un modèle Premium ou du pack, via PayTech. Prix et modèles décidés ici (règle 14). */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit("checkout", user.id);
    const body = templateCheckoutSchema.parse(await req.json());
    // L'achat à l'unité passe par PayTech : désactivé tant que PAYMENT_PROVIDER n'est pas « paytech ».
    if (paymentProvider() !== "paytech") {
      throw new HttpError(
        503,
        "L'achat de modèles à l'unité est momentanément indisponible. Passe Pro depuis la page Abonnement (Wave ou Orange Money) pour débloquer tous les modèles.",
      );
    }
    const owned = await ownedTemplates(user.id);

    let ids: TemplateId[];
    let offer: (typeof TEMPLATE_OFFERS)[keyof typeof TEMPLATE_OFFERS];
    let label: string;
    if (body.product === "template") {
      const tpl = TEMPLATES.find((t) => t.id === body.template && t.premium);
      if (!tpl) throw new HttpError(400, "Modèle inconnu");
      if (owned.includes(tpl.id))
        throw new HttpError(409, "Tu as déjà ce modèle.");
      ids = [tpl.id];
      offer = TEMPLATE_OFFERS.single;
      label = `${offer.label} « ${tpl.label} »`;
    } else {
      ids = PREMIUM.filter((id) => !owned.includes(id));
      if (!ids.length)
        throw new HttpError(409, "Tu as déjà tous les modèles Premium.");
      offer = TEMPLATE_OFFERS.pack;
      label = offer.label;
    }

    const site = env().NEXT_PUBLIC_SITE_URL;
    const back = body.applicationId
      ? `${site}/app/candidatures/${body.applicationId}`
      : `${site}/app/candidatures`;
    const ref = `CVM-${crypto.randomUUID()}`;
    const { error } = await supabaseAdmin()
      .from("payments")
      .insert({
        ref_command: ref,
        user_id: user.id,
        billing_interval: null,
        product: body.product,
        template_ids: ids,
        amount_xof: offer.priceXof,
      } as never);
    if (error) throw error;

    const url = await requestPayment({
      itemName: label,
      priceXof: offer.priceXof,
      ref,
      commandName: label,
      ipnUrl: `${site}/api/paytech/ipn`,
      successUrl: `${back}?achat=ok`,
      cancelUrl: `${back}?achat=annule`,
      customField: { ref, product: body.product },
    }).catch(async (err) => {
      await cancelPendingPayment(ref);
      throw err;
    });
    return NextResponse.json({ url });
  } catch (err) {
    return handleError("paytech.template_checkout", err);
  }
}
