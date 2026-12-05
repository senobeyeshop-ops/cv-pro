import "server-only";
import { fetchWithTimeout } from "@/lib/http";
import type { RawOffer } from "@/lib/offers/adzuna";

/**
 * Sites d'emploi du Sénégal et de l'espace UEMOA (mêmes sources que le Radar d'offres de LIGGÉEY).
 *  - emploidakar.com (SN) : API REST publique de WordPress / WP Job Manager.
 *  - malibaara.com (ML) : API publique utilisée par sa propre page d'accueil.
 *  - emploi.educarriere.ci (CI) : page publique de liste + fiches, lues comme un visiteur.
 * On garde toujours le lien vers l'annonce d'origine : la candidature se fait sur le site source.
 * Volume volontairement faible (1 page de liste + quelques fiches par passage) pour ne pas charger ces sites.
 */
export const UEMOA_SOURCES = ["emploidakar", "malibaara", "educarriere"] as const;
export type UemoaSource = (typeof UEMOA_SOURCES)[number];
export const SOURCE_COUNTRY: Record<UemoaSource, string> = { emploidakar: "SN", malibaara: "ML", educarriere: "CI" };

const UA = "Mozilla/5.0 (compatible; JaarJaarouBot/1.0; +https://jaar-jaarou-pro.netlify.app)";
const MAX_DETAILS = 15; // fiches lues par passage et par source (les nouvelles seulement)

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", hellip: "…", ndash: "–", mdash: "—", laquo: "«", raquo: "»", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç" };
export function decode(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** HTML → texte lisible (retours à la ligne conservés), sans scripts, styles ni images. */
export function htmlToText(html: string, max = 8000) {
  return decode(
    html
      .replace(/<(script|style|noscript|svg|iframe|ins)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<img\b[^>]*>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

const clean = (s: string | undefined | null, max = 200) => (s ? htmlToText(s, max).replace(/\s+/g, " ").trim() || null : null);

/** Le site refuse explicitement notre accès (403/401) : on n'insiste pas et on ne contourne pas. */
export class SourceRefused extends Error {}

async function getText(url: string) {
  const res = await fetchWithTimeout(url, { timeoutMs: 8_000, headers: { "User-Agent": UA, Accept: "text/html,application/json" } });
  if (res.status === 401 || res.status === 403) throw new SourceRefused(`${new URL(url).host} HTTP ${res.status}`);
  if (!res.ok) throw new Error(`${new URL(url).host} HTTP ${res.status}`);
  return res.text();
}

const MONTHS: Record<string, number> = { janvier: 0, fevrier: 1, février: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, aout: 7, août: 7, septembre: 8, octobre: 9, novembre: 10, decembre: 11, décembre: 11 };
/** « 04/12/2026 » ou « 4 Décembre 2026 » → ISO (midi UTC), sinon null. */
export function parseFrDate(s: string | null | undefined): string | null {
  if (!s) return null;
  let m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], 12)).toISOString();
  m = s.toLowerCase().match(/(\d{1,2})\s+([a-zéû]+)\s+(\d{4})/);
  if (m && m[2] in MONTHS) return new Date(Date.UTC(+m[3], MONTHS[m[2]], +m[1], 12)).toISOString();
  return null;
}

function contractFrom(text: string | null) {
  const m = text?.match(/\b(CDI|CDD|Stage|Freelance|Consultance|Intérim|Interim|Prestation de services?)\b/i);
  return m ? m[1] : null;
}

/* ------------------------------------------------------------------ emploidakar.com (SN) */
type WpJob = {
  id: number;
  date_gmt?: string;
  link: string;
  title?: { rendered?: string };
  content?: { rendered?: string };
  meta?: { _company_name?: string; _job_location?: string; _filled?: number };
  class_list?: string[];
};

async function emploidakar(): Promise<RawOffer[]> {
  const body = await getText("https://www.emploidakar.com/wp-json/wp/v2/job-listings?per_page=50&orderby=date&order=desc");
  const jobs = JSON.parse(body) as WpJob[];
  return jobs
    .filter((j) => !j.meta?._filled && j.link?.startsWith("https://www.emploidakar.com/"))
    .map((j) => {
      const type = j.class_list?.find((c) => c.startsWith("job-type-"))?.slice(9) ?? null;
      return {
        source: "emploidakar",
        external_id: String(j.id),
        title: clean(j.title?.rendered) ?? "Offre d'emploi",
        company: clean(j.meta?._company_name),
        location: clean(j.meta?._job_location) ?? "Sénégal",
        country: "SN",
        description: j.content?.rendered ? htmlToText(j.content.rendered) : null,
        url: j.link,
        salary_min: null,
        salary_max: null,
        contract_type: type ? type.replace(/-/g, " ").toUpperCase() : null,
        published_at: j.date_gmt ? new Date(`${j.date_gmt}Z`).toISOString() : null,
      };
    });
}

/* ------------------------------------------------------------------ malibaara.com (ML) */
type MbJob = {
  title?: string;
  jobNumber?: string;
  location?: string;
  type?: string;
  description?: string;
  companyName?: string;
  postedDate?: string;
};

/** API publique appelée par la page d'accueil de malibaara.com (offres actives, description incluse). */
async function malibaara(): Promise<RawOffer[]> {
  const body = JSON.parse(await getText("https://malibaara-services.com/Jobs/search?includeDescription=true")) as { documents?: MbJob[] };
  return (body.documents ?? [])
    .filter((j) => j.jobNumber && /^\d+$/.test(j.jobNumber))
    .map((j) => ({
      source: "malibaara",
      external_id: j.jobNumber!,
      title: clean(j.title) ?? "Offre d'emploi",
      company: clean(j.companyName),
      location: clean(j.location) ? `${clean(j.location)}, Mali` : "Mali",
      country: "ML",
      // On ne garde que le texte de l'annonce : jamais les emails ou téléphones de contact de l'API.
      description: j.description ? htmlToText(j.description) : null,
      url: `https://malibaara.com/jobs/details/${j.jobNumber}`,
      salary_min: null,
      salary_max: null,
      contract_type: j.type && j.type !== "NA" ? clean(j.type, 40) : null,
      published_at: j.postedDate ? new Date(`${j.postedDate}Z`).toISOString() : null,
    }));
}

/* ------------------------------------------------------------------ emploi.educarriere.ci (CI) */
async function educarriereList(): Promise<RawOffer[]> {
  const html = await getText("https://emploi.educarriere.ci/");
  const out: RawOffer[] = [];
  for (const card of html.split('<div class="ej-card">').slice(1)) {
    const link = card.match(/<a href="(https:\/\/emploi\.educarriere\.ci\/offre-(\d+)-[^"]+\.html)" class="ej-poste">([\s\S]*?)<\/a>/);
    if (!link) continue;
    const company = card.match(/class="ej-societe">([\s\S]*?)<\/div>/)?.[1];
    const place = card.match(/fa-map-marker"><\/i>([^<]*)</)?.[1];
    const tag = card.match(/class="ej-tag[^"]*">([^<]*)</)?.[1];
    out.push({
      source: "educarriere",
      external_id: link[2],
      title: clean(link[3]) ?? "Offre d'emploi",
      company: clean(company),
      location: place ? `${clean(place)}, Côte d'Ivoire` : "Côte d'Ivoire",
      country: "CI",
      description: null,
      url: link[1],
      salary_min: null,
      salary_max: null,
      contract_type: clean(tag),
      published_at: parseFrDate(card.match(/Publié le\s*([\d/]+)/)?.[1]),
    });
  }
  return out;
}

function educarriereDetail(html: string): Partial<RawOffer> {
  const marker = "<h3>Détails de l'offre</h3>";
  const start = html.indexOf(marker);
  if (start < 0) return {};
  const endCandidates = [html.indexOf('<div class="candidature-box"', start), html.indexOf("</section>", start)].filter((i) => i > 0);
  const end = endCandidates.length ? Math.min(...endCandidates) : start + 60_000;
  const badge = clean(html.match(/class="joh-type-badge">([\s\S]*?)<\/span>/)?.[1]);
  return { description: htmlToText(html.slice(start + marker.length, end)), contract_type: contractFrom(badge) ?? badge };
}

/* ------------------------------------------------------------------ orchestration */
const DETAIL: Partial<Record<UemoaSource, (html: string) => Partial<RawOffer>>> = {
  educarriere: educarriereDetail,
};
const LIST: Record<UemoaSource, () => Promise<RawOffer[]>> = {
  emploidakar,
  malibaara,
  educarriere: educarriereList,
};

/**
 * Lit la page de liste d'une source, puis complète la description des offres pas encore en base
 * (au plus MAX_DETAILS fiches, 3 à la fois). Une fiche illisible garde les infos de la liste.
 */
export async function fetchUemoaSource(source: UemoaSource, known: Set<string>): Promise<RawOffer[]> {
  const offers = await LIST[source]();
  const detail = DETAIL[source];
  if (!detail) return offers;
  const todo = offers.filter((o) => !known.has(o.external_id)).slice(0, MAX_DETAILS);
  for (let i = 0; i < todo.length; i += 3) {
    await Promise.allSettled(
      todo.slice(i, i + 3).map(async (o) => {
        const extra = detail(await getText(o.url));
        for (const [k, v] of Object.entries(extra)) if (v) (o as Record<string, unknown>)[k] = v;
      }),
    );
  }
  // Une offre déjà en base sans nouvelle fiche ne doit pas écraser la description complète enregistrée.
  return offers.filter((o) => !known.has(o.external_id) || todo.includes(o));
}
