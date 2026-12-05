import "server-only";
import Stripe from "stripe";
import { requireEnv } from "@/lib/env";

let client: Stripe | null = null;
export function stripe() {
  if (client) return client;
  const key = requireEnv("STRIPE_SECRET_KEY");
  // Mode test tant que le site n'est pas en ligne : on refuse une clé live hors production.
  if (key.startsWith("sk_live_") && process.env.APP_ENV !== "production") {
    throw new Error("Clé Stripe live refusée hors production");
  }
  client = new Stripe(key, { timeout: 10_000, maxNetworkRetries: 2 });
  return client;
}

export function periodEnd(sub: Stripe.Subscription): string | null {
  const s = sub as unknown as { current_period_end?: number; items?: { data?: { current_period_end?: number }[] } };
  const ts = s.items?.data?.[0]?.current_period_end ?? s.current_period_end;
  return ts ? new Date(ts * 1000).toISOString() : null;
}
