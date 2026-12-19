/**
 * L'IA glisse parfois du Markdown (**gras**, titres, tableaux) dans ses textes.
 * On le transforme en blocs simples, affichés sur la page et exportés en PDF et Word.
 * Aucune dépendance : testé par scripts/test-ai-text.ts.
 */
export type Run = { text: string; bold: boolean };
export type Block =
  | { kind: "p" | "h" | "li"; runs: Run[] }
  | { kind: "table"; rows: Run[][][] };

/** Découpe une ligne en morceaux gras / normaux, sans les symboles. */
export function toRuns(line: string): Run[] {
  return line
    .split(/(\*\*[^*]+\*\*|__[^_]+__)/)
    .map((part) => {
      const m = /^(?:\*\*([^*]+)\*\*|__([^_]+)__)$/.exec(part);
      const text = (m ? (m[1] ?? m[2]) : part)
        .replace(/\*\*/g, "") // gras pas encore refermé (texte en cours d'arrivée)
        .replace(/(^|[\s(«"'’])\*(\S(?:[^*]*\S)?)\*(?=$|[\s).,;:!?»"])/g, "$1$2") // italique
        .replace(/<br\s*\/?>/gi, " ");
      return { text, bold: Boolean(m) };
    })
    .filter((r) => r.text);
}

export function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  let glue = false; // la ligne suivante continue le même paragraphe (ex. signature sur deux lignes)
  for (const raw of source.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line || /^([-*_])(\s*\1){2,}$/.test(line)) {
      glue = false;
      continue;
    }
    if (/^\|.*\|$/.test(line)) {
      glue = false;
      if (/^[|\s:-]+$/.test(line)) continue; // ligne de séparation d'un tableau
      const row = line.slice(1, -1).split("|").map((c) => toRuns(c.trim()));
      const last = blocks.at(-1);
      if (last?.kind === "table") last.rows.push(row);
      else blocks.push({ kind: "table", rows: [row] });
      continue;
    }
    const h = /^#{1,6}\s+(.*)$/.exec(line);
    const li = /^[-*•]\s+(.*)$/.exec(line);
    if (h || li) {
      blocks.push({ kind: h ? "h" : "li", runs: toRuns((h ?? li)![1]) });
      glue = false;
      continue;
    }
    const last = blocks.at(-1);
    if (glue && last?.kind === "p") last.runs.push({ text: "\n", bold: false }, ...toRuns(line));
    else blocks.push({ kind: "p", runs: toRuns(line) });
    glue = true;
  }
  return blocks;
}

export const runsText = (runs: Run[]) => runs.map((r) => r.text).join("");

/** Version texte, sans symboles : pour le bouton « Copier ». */
export function toPlainText(source: string): string {
  let out = "";
  let prev: Block["kind"] | null = null;
  for (const b of parseBlocks(source)) {
    const text =
      b.kind === "table"
        ? b.rows.map((r) => r.map(runsText).join(" : ")).join("\n")
        : (b.kind === "li" ? "• " : "") + runsText(b.runs);
    out += (out ? (b.kind === "li" && prev === "li" ? "\n" : "\n\n") : "") + text;
    prev = b.kind;
  }
  return out;
}
