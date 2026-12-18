import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { fetchWithTimeout } from "@/lib/http";
import { log } from "@/lib/log";
import { PAYMENT_METHOD_LABELS } from "@/lib/payment-provider";
import { PLANS, planOf, PRO_OFFERS, startOfMonthUtc, type ProInterval } from "@/lib/plans";
import type { Carte, CarteKind } from "./types";

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const day = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Africa/Dakar" });
const offerName = (k: string | null) => PRO_OFFERS[k as ProInterval]?.name ?? "Modèle de CV";
const REQUEST_STATUS: Record<string, string> = { pending: "en cours de vérification", approved: "validé", rejected: "refusé" };
const PAYMENT_STATUS: Record<string, string> = { pending: "non finalisé", paid: "payé", canceled: "annulé" };

/**
 * Carte du compte, envoyée au navigateur du client et jamais au modèle.
 * `userId` vient de la session vérifiée ; chaque requête est filtrée dessus (règle 4 : le client admin contourne RLS).
 */
export async function buildCarte(userId: string, kind: CarteKind): Promise<Carte> {
  const db = supabaseAdmin();
  if (kind === "plan") {
    const [plan, sub] = await Promise.all([
      planOf(userId),
      db.from("subscriptions").select("current_period_end").eq("user_id", userId).maybeSingle<{ current_period_end: string | null }>(),
    ]);
    const end = sub.data?.current_period_end;
    return { kind, title: "Ton plan", lines: [plan === "pro" ? `Pro${end ? `, actif jusqu'au ${day(end)}` : ""}` : "Gratuit"] };
  }
  if (kind === "quota") {
    const [plan, used] = await Promise.all([
      planOf(userId),
      db.from("applications").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", startOfMonthUtc()),
    ]);
    if (used.error) throw used.error;
    return { kind, title: "Tes candidatures ce mois-ci", lines: [`${used.count ?? 0} sur ${PLANS[plan].applicationsPerMonth}`] };
  }
  const [declared, online] = await Promise.all([
    db.from("payment_requests").select("billing_interval,amount_xof,method,status,rejection_reason,created_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(3)
      .returns<{ billing_interval: string; amount_xof: number; method: keyof typeof PAYMENT_METHOD_LABELS; status: string; rejection_reason: string | null; created_at: string }[]>(),
    // Les validations manuelles créent une ligne MAN-… : déjà montrée dans les paiements déclarés.
    db.from("payments").select("billing_interval,amount_xof,status,created_at")
      .eq("user_id", userId).not("ref_command", "like", "MAN-%").order("created_at", { ascending: false }).limit(3)
      .returns<{ billing_interval: string | null; amount_xof: number; status: string; created_at: string }[]>(),
  ]);
  if (declared.error || online.error) throw declared.error ?? online.error;
  const rows = [
    ...(declared.data ?? []).map((r) => ({
      at: r.created_at,
      line: `${day(r.created_at)} : ${offerName(r.billing_interval)}, ${fcfa(r.amount_xof)} (${PAYMENT_METHOD_LABELS[r.method]}), ${REQUEST_STATUS[r.status]}${r.rejection_reason ? ` : ${r.rejection_reason}` : ""}`,
    })),
    ...(online.data ?? []).map((r) => ({
      at: r.created_at,
      line: `${day(r.created_at)} : ${offerName(r.billing_interval)}, ${fcfa(r.amount_xof)} (en ligne), ${PAYMENT_STATUS[r.status]}`,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4).map((r) => r.line);
  return { kind, title: "Tes derniers paiements", lines: rows.length ? rows : ["Aucun paiement enregistré."] };
}

/** Alerte Telegram via n8n : numéro, motif et urgence seulement. Aucune donnée du client ne sort d'ici. */
export async function alertTelegram(t: { number: number; motif: string; urgence: string }) {
  const { SUPPORT_ALERT_URL: url, SUPPORT_ALERT_SECRET: secret, NEXT_PUBLIC_SITE_URL: site } = env();
  if (!url || !secret) return;
  try {
    const res = await fetchWithTimeout(url, {
      method: "POST",
      timeoutMs: 5_000,
      headers: { "Content-Type": "application/json", "X-Support-Secret": secret },
      body: JSON.stringify({ ...t, url: `${site}/admin/support` }),
    });
    if (!res.ok) log.warn("support.alert", { status: res.status });
  } catch (err) {
    log.warn("support.alert", err); // le ticket est déjà enregistré
  }
}
