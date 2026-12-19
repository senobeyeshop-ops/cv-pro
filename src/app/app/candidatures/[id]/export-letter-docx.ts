import { AlignmentType, Document, LevelFormat, Packer, Paragraph, TextRun } from "docx";
import { parseBlocks, runsText } from "@/lib/ai-text";

/** Lettre de motivation en Word (A4, Calibri 11). Chargé seulement au clic. */
export async function letterToDocx(source: string, title: string): Promise<Blob> {
  const children = parseBlocks(source).flatMap((b) => {
    const texts = b.kind === "table" ? b.rows.map((r) => r.map(runsText).join(" : ")) : [runsText(b.runs)];
    return texts.map((t) => {
      const bold = /^objet\s*:/i.test(t);
      return new Paragraph({
        spacing: { after: b.kind === "li" ? 80 : 180, line: 276 },
        ...(b.kind === "li" ? { numbering: { reference: "puces", level: 0 } } : {}),
        children: t.split("\n").map((l, i) => new TextRun({ text: l, bold, size: 22, font: "Calibri", ...(i ? { break: 1 } : {}) })),
      });
    });
  });
  return Packer.toBlob(
    new Document({
      creator: "Jaar Jaarou Pro",
      title,
      numbering: {
        config: [
          {
            reference: "puces",
            levels: [
              {
                level: 0,
                format: LevelFormat.BULLET,
                text: "•",
                alignment: AlignmentType.LEFT,
                style: { paragraph: { indent: { left: 360, hanging: 260 } } },
              },
            ],
          },
        ],
      },
      sections: [
        {
          properties: {
            page: { size: { width: 11906, height: 16838 }, margin: { top: 1247, bottom: 1247, left: 1247, right: 1247 } },
          },
          children,
        },
      ],
    }),
  );
}
