/**
 * Extraction du texte d'un PDF en respectant la mise en page.
 *
 * L'extraction « au fil du flux » (extractText) sépare souvent les dates de leur poste :
 * dans beaucoup de modèles de CV, les dates sont dans une colonne à part et ressortent
 * toutes à la fin du texte, si bien que l'IA les réattribue au hasard.
 * Ici on reconstitue les lignes d'après la position des mots sur la page : une date
 * placée à la hauteur d'un intitulé de poste reste sur la même ligne que lui.
 * Les blocs côte à côte (colonne latérale, colonne de dates) sont séparés par « | ».
 */

type Item = { str: string; x: number; y: number; w: number; h: number };

const COLUMN_GAP = 18; // écart horizontal (pt) au-delà duquel on considère deux blocs distincts

export async function extractPdfLayoutText(bytes: Uint8Array): Promise<string> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const pages: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const items: Item[] = [];
    for (const raw of content.items as unknown[]) {
      const it = raw as { str?: string; transform?: number[]; width?: number; height?: number };
      if (!it.str || !it.str.trim() || !it.transform) continue;
      const [a, b, , d, e, f] = it.transform;
      const h = Math.abs(it.height || Math.hypot(b, d) || Math.abs(a) || 10);
      items.push({ str: it.str, x: e, y: f, w: it.width ?? 0, h });
    }

    // Colonne latérale : si une bande verticale vide sépare deux blocs de texte importants
    // (chacun au moins 8 % des caractères), on lit chaque colonne séparément.
    // Une simple colonne de dates (peu de caractères) n'est pas séparée : elle reste sur la ligne du poste.
    const width = page.getViewport({ scale: 1 }).width;
    const gutter = findGutter(items, width);
    const blocks = gutter === null ? [items] : [items.filter((i) => i.x < gutter), items.filter((i) => i.x >= gutter)];
    const lines = blocks.flatMap((block) => toLines(block));
    pages.push(lines.filter(Boolean).join("\n"));
  }
  return pages.join("\n\n");
}

const DATE_LIKE = /^[\s\d/.\-–—:]*(?:\d{4}|aujourd'hui|présent|ce jour|actuel)[\s\d/.\-–—:a-zéèûA-Z']*$/i;

/**
 * Cherche une bande verticale vide qui sépare une colonne latérale du corps du CV.
 * Parmi les bandes possibles, on garde celle dont le plus petit côté est le plus petit
 * (≥ 8 % du texte) : la colonne latérale seule, sans la colonne de dates voisine.
 * Un côté composé surtout de dates n'est jamais isolé.
 */
function findGutter(items: Item[], width: number): number | null {
  const total = items.reduce((n, i) => n + i.str.length, 0);
  if (!total) return null;
  let best: { x: number; small: number } | null = null;
  for (let x = width * 0.15; x <= width * 0.85; x += 2) {
    if (items.some((i) => i.x < x + 1 && i.x + i.w > x - 1)) continue;
    const leftItems = items.filter((i) => i.x < x);
    const left = leftItems.reduce((n, i) => n + i.str.length, 0);
    const smallItems = left <= total - left ? leftItems : items.filter((i) => i.x >= x);
    const small = Math.min(left, total - left);
    if (small < 0.08 * total) continue;
    const dateChars = smallItems.filter((i) => DATE_LIKE.test(i.str.trim())).reduce((n, i) => n + i.str.length, 0);
    if (dateChars > 0.6 * small) continue;
    if (!best || small < best.small) best = { x, small };
  }
  return best?.x ?? null;
}

function toLines(items: Item[]): string[] {
  // Lignes : on regroupe les mots dont la hauteur est proche (tolérance = 45 % de la taille du texte).
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Item[][] = [];
  for (const it of sorted) {
    const row = rows.find((r) => Math.abs(r[0].y - it.y) <= Math.max(2, 0.45 * Math.min(r[0].h, it.h)));
    if (row) row.push(it);
    else rows.push([it]);
  }
  rows.sort((a, b) => b[0].y - a[0].y);
  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      let line = "";
      let end = -Infinity;
      for (const it of row) {
        const gap = it.x - end;
        if (line) {
          if (gap > COLUMN_GAP) line += " | ";
          else if (gap > 0.5 && !line.endsWith(" ") && !it.str.startsWith(" ")) line += " ";
        }
        line += it.str;
        end = Math.max(end, it.x + it.w);
      }
      return line.replace(/\s+/g, " ").trim();
    })
    .filter(Boolean);
}
