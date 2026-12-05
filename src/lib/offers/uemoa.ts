import "server-only";
import { fetchWithTimeout } from "@/lib/http";
import type { RawOffer } from "@/lib/offers/adzuna";

/**
 * Sites d'emploi du Sénégal et de l'espace UEMOA (mêmes sources que le Radar d'offres de LIGGÉEY).
 *  - emploidakar.com (SN) : API REST publique de WordPress / WP Job Manager.
 *  - malibaara.com (ML) et emploi.educarriere.ci (CI) : pages publiques de liste, lues comme un visiteur.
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

async function getText(url: string) {
  const res = await fetchWithTimeout(url, { timeoutMs: 8_000, headers: { "User-Agent": UA, Accept: "text/html,application/json" } });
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
async function malibaaraList(): Promise<RawOffer[]> {
  const html = await getText("https://malibaara.com/");
  const out: RawOffer[] = [];
  for (const block of html.split('<div class="job-list">').slice(1)) {
    const link = block.match(/<h5[^>]*>\s*<a href="(https:\/\/malibaara\.com\/jobs\/details\/(\d+))">([\s\S]*?)<\/a>/);
    if (!link) continue;
    const published = block.match(/Date de Publication:\s*([^<]+)/)?.[1];
    const excerpt = block.match(/<div style="text-align: justify[^>]*>([\s\S]*?)<\/div>/)?.[1];
    const company = block.match(/<span>Par <\/span><a[^>]*>([\s\S]*?)<\/a>/)?.[1];
    out.push({
      source: "malibaara",
      external_id: link[2],
      title: clean(link[3]) ?? "Offre d'emploi",
      company: clean(company),
      location: "Mali",
      country: "ML",
      description: excerpt ? htmlToText(excerpt, 1500) : null,
      url: link[1],
      salary_min: null,
      salary_max: null,
      contract_type: null,
      published_at: parseFrDate(published),
    });
  }
  return out;
}

function malibaaraDetail(html: string): Partial<RawOffer> {
  const field = (label: string) =>
    clean(html.match(new RegExp(`<label class="mb-0">${label}</label><span[^>]*>([\\s\\S]*?)</span>`))?.[1]);
  const marker = ">Description</h5>";
  const start = html.indexOf(marker);
  const end = start > 0 ? html.indexOf('<div class="col-lg-4">', start) : -1;
  const contract = field("Type de contrat");
  return {
    location: field("Ville"),
    contract_type: contract && contract !== "NA" ? contract : null,
    description: start > 0 ? htmlToText(html.slice(start + marker.length, end > 0 ? end : start + 60_000)) : undefined,
  };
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
  malibaara: malibaaraDetail,
  educarriere: educarriereDetail,
};
const LIST: Record<UemoaSource, () => Promise<RawOffer[]>> = {
  emploidakar,
  malibaara: malibaaraList,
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
