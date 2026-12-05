import { NextResponse } from "next/server";
import { verifyIpn } from "@/lib/paytech";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { log } from "@/lib/log";

export const runtime = "nodejs";

/**
 * IPN PayTech (notification serveur à serveur).
 * Règle 15 : signature vérifiée. Le statut d'abonnement n'est écrit qu'ici, via une fonction SQL
 * idempotente qui vérifie aussi le montant enregistré à la création du paiement.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!raw || raw.length > 64_000) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  let f: Record<string, string>;
  try {
    const parsed: Record<string, unknown> = (req.headers.get("content-type") ?? "").includes("application/json")
      ? JSON.parse(raw)
      : Object.fromEntries(new URLSearchParams(raw));
    f = Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, v == null ? "" : String(v)]));
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  try {
    if (!verifyIpn(f)) return NextResponse.json({ error: "Signature invalide" }, { status: 403 });
    if (f.env && f.env !== env().PAYTECH_ENV) {
      log.warn("paytech.ipn.env_mismatch", { env: f.env, ref: f.ref_command });
      return NextResponse.json({ error: "Environnement refusé" }, { status: 400 });
    }
    const ref = f.ref_command;
    if (!ref) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
    const db = supabaseAdmin();

    if (f.type_event === "sale_complete") {
      const amount = Number(f.initial_item_price_xof || f.initial_item_price || f.item_price_xof || f.item_price);
      const { data, error } = await db.rpc("apply_paytech_payment", {
        p_ref: ref,
        p_amount: Math.round(amount),
        p_token: f.token || null,
        p_method: f.payment_method || null,
      } as never);
      if (error) throw error;
      if (data === "unknown" || data === "amount_mismatch") {
        log.warn(`paytech.ipn.${data}`, { ref, amount });
        return NextResponse.json({ error: "Paiement refusé" }, { status: 400 });
      }
      log.info("paytech.ipn.sale_complete", { ref, result: data });
    } else if (f.type_event === "sale_canceled") {
      const { error } = await db
        .from("payments")
        .update({ status: "canceled" } as never)
        .eq("ref_command", ref)
        .eq("status", "pending");
      if (error) throw error;
    }
    return new NextResponse("IPN OK", { status: 200 });
  } catch (err) {
    log.error("paytech.ipn", err);
    return NextResponse.json({ error: "Erreur" }, { status: 500 });
  }
}
