import "server-only";
import QRCode from "qrcode";
import { env } from "@/lib/env";
import { PRO_OFFERS, type ProInterval } from "@/lib/plans";

/**
 * Choix du moyen de paiement (variable PAYMENT_PROVIDER) :
 *  - « manual » (défaut) : liens marchands Wave / Orange Money, puis déclaration « J'ai payé »
 *    validée à la main par un admin sur /admin/paiements ;
 *  - « paytech » : réactive PayTech (code conservé dans src/lib/paytech.ts) ;
 *  - « wave » : Wave via l'API Checkout (paiement confirmé automatiquement par webhook, src/lib/wave.ts) ;
 *    Orange Money reste en paiement manuel.
 */
export type PaymentProvider = "manual" | "paytech" | "wave";
export const paymentProvider = (): PaymentProvider => env().PAYMENT_PROVIDER;

export const PAYMENT_METHOD_LABELS = { wave: "Wave", orange_money: "Orange Money" } as const;
export type ManualMethod = keyof typeof PAYMENT_METHOD_LABELS;

/** Lien Wave avec le montant prérempli (?amount=). */
export function waveUrl(amountXof: number) {
  const url = new URL(env().NEXT_PUBLIC_WAVE_PAYMENT_URL);
  url.searchParams.set("amount", String(Math.round(amountXof)));
  return url.toString();
}

async function qrDataUrl(text: string) {
  const svg = await QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", width: 200 });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export type ManualCheckout = {
  mode: "manual";
  interval: ProInterval;
  name: string;
  amountXof: number;
  wave: { url: string; qr: string };
  orangeMoney: { url: string; qr: string };
  /** true : le bouton Wave ouvre l'API Wave Checkout (activation automatique) au lieu du lien marchand. */
  waveApi: boolean;
};

/** Étape de paiement manuel : montant fixé côté serveur, liens marchands et QR codes. Aucun appel externe. */
export async function manualCheckout(interval: ProInterval): Promise<ManualCheckout> {
  const offer = PRO_OFFERS[interval];
  const wave = waveUrl(offer.priceXof);
  const orange = env().NEXT_PUBLIC_ORANGE_MONEY_PAYMENT_URL;
  const [waveQr, orangeQr] = await Promise.all([qrDataUrl(wave), qrDataUrl(orange)]);
  return {
    mode: "manual",
    interval,
    name: offer.name,
    amountXof: offer.priceXof,
    wave: { url: wave, qr: waveQr },
    orangeMoney: { url: orange, qr: orangeQr },
    waveApi: paymentProvider() === "wave",
  };
}
