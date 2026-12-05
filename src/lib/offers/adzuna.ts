import "server-only";
import { env } from "@/lib/env";
import { fetchWithTimeout } from "@/lib/http";

/**
 * Source d'offres : API officielle et publique d'Adzuna (https://developer.adzuna.com),
 * avec TES clés (ADZUNA_APP_ID / ADZUNA_APP_KEY). On n'appelle jamais les API privées de CVMove.
 * Pays couverts par Adzuna : fr, ch, gb, ca, us, au, de, … (pas le Sénégal : ajouter une autre source officielle).
 */
const SUPPORTED = new Set(["fr", "ch", "gb", "ca", "us", "au", "de", "it", "es", "nl", "be", "at", "pl"]);

export type RawOffer = {
  source: string;
  external_id: string;
  title: string;
  company: string | null;
  location: string | null;
  country: string;
  description: string | null;
  url: string;
  salary_min: number | null;
  salary_max: number | null;
  contract_type: string | null;
  published_at: string | null;
};

type AdzunaResult = {
  id: string;
  title: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
  description?: string;
  redirect_url: string;
  salary_min?: number;
  salary_max?: number;
  contract_type?: string;
  created?: string;
};

export async function fetchAdzuna(country: string, what: string, page = 1): Promise<RawOffer[]> {
  const { ADZUNA_APP_ID, ADZUNA_APP_KEY } = env();
  const cc = country.toLowerCase();
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY || !SUPPORTED.has(cc)) return [];
  const params = new URLSearchParams({
    app_id: ADZUNA_APP_ID,
    app_key: ADZUNA_APP_KEY,
    results_per_page: "50",
    what,
    max_days_old: "2",
    "content-type": "application/json",
  });
  const res = await fetchWithTimeout(`https://api.adzuna.com/v1/api/jobs/${cc}/search/${page}?${params}`, { timeoutMs: 10_000 });
  if (!res.ok) throw new Error(`Adzuna HTTP ${res.status}`);
  const body = (await res.json()) as { results?: AdzunaResult[] };
  return (body.results ?? []).map((r) => ({
    source: "adzuna",
    external_id: String(r.id),
    title: r.title.replace(/<[^>]+>/g, "").slice(0, 200),
    company: r.company?.display_name?.slice(0, 200) ?? null,
    location: r.location?.display_name?.slice(0, 200) ?? null,
    country: country.toUpperCase(),
    description: r.description?.replace(/<[^>]+>/g, "").slice(0, 8000) ?? null,
    url: r.redirect_url,
    salary_min: r.salary_min ?? null,
    salary_max: r.salary_max ?? null,
    contract_type: r.contract_type ?? null,
    published_at: r.created ?? null,
  }));
}
