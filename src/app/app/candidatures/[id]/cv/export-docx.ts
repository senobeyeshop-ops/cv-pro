import {
  AlignmentType,
  BorderStyle,
  Document,
  LevelFormat,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import { period, type CvData } from "@/lib/cv-model";

/**
 * Export Word (.docx) : mise en page sur une colonne, avec la couleur du modèle choisi.
 * Volontairement simple : le candidat peut la retoucher dans Word, et les logiciels de tri la lisent sans erreur.
 * Chargé seulement au clic (import dynamique), pour ne pas alourdir la page.
 */
export async function cvToDocx(cv: CvData, accent: string): Promise<Blob> {
  const color = accent.replace("#", "");
  const FONT = "Calibri";
  const RIGHT_TAB = 9638; // bord droit d'une page A4 avec marges de 2 cm, en twips

  const heading = (text: string) =>
    new Paragraph({
      spacing: { before: 240, after: 80 },
      border: {
        bottom: { color, size: 8, style: BorderStyle.SINGLE, space: 2 },
      },
      children: [
        new TextRun({
          text: text.toUpperCase(),
          bold: true,
          color,
          size: 22,
          font: FONT,
        }),
      ],
    });
  const text = (
    t: string,
    opts: { bold?: boolean; italics?: boolean; color?: string } = {},
  ) => new TextRun({ text: t, size: 21, font: FONT, ...opts });
  const bullet = (t: string) =>
    new Paragraph({
      numbering: { reference: "puces", level: 0 },
      children: [text(t)],
    });

  const children: Paragraph[] = [
    new Paragraph({
      children: [
        new TextRun({ text: cv.nom, bold: true, size: 44, color, font: FONT }),
      ],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({ text: cv.titre, bold: true, size: 26, font: FONT }),
      ],
    }),
    new Paragraph({
      children: [
        text(
          [
            cv.contact.ville,
            cv.contact.telephone,
            cv.contact.email,
            cv.contact.lien,
          ]
            .filter(Boolean)
            .join("  ·  "),
          { color: "555555" },
        ),
      ],
    }),
  ];

  if (cv.profil)
    children.push(
      heading("Profil"),
      new Paragraph({ children: [text(cv.profil)] }),
    );

  if (cv.experiences.length) {
    children.push(heading("Expérience professionnelle"));
    for (const e of cv.experiences) {
      children.push(
        new Paragraph({
          spacing: { before: 120 },
          tabStops: [{ type: TabStopType.RIGHT, position: RIGHT_TAB }],
          children: [
            text(
              [e.poste, e.entreprise].filter(Boolean).join(" — ") +
                (e.lieu ? `, ${e.lieu}` : ""),
              { bold: true },
            ),
            text(`\t${period(e)}`, { color: "555555" }),
          ],
        }),
        ...e.points.map(bullet),
      );
    }
  }

  if (cv.formations.length) {
    children.push(heading("Formation"));
    for (const f of cv.formations) {
      children.push(
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: RIGHT_TAB }],
          children: [
            text(f.diplome, { bold: true }),
            text(f.etablissement ? ` — ${f.etablissement}` : ""),
            text(`\t${f.annee}`, { color: "555555" }),
          ],
        }),
      );
    }
  }

  if (cv.competences.length || cv.logiciels.length) {
    children.push(heading("Compétences"));
    if (cv.competences.length)
      children.push(
        new Paragraph({
          children: [
            text("Métier : ", { bold: true }),
            text(cv.competences.join(", ")),
          ],
        }),
      );
    if (cv.logiciels.length)
      children.push(
        new Paragraph({
          children: [
            text("Logiciels : ", { bold: true }),
            text(cv.logiciels.join(", ")),
          ],
        }),
      );
  }
  if (cv.langues.length) {
    children.push(
      heading("Langues"),
      new Paragraph({
        children: [
          text(
            cv.langues
              .map((l) => (l.niveau ? `${l.langue} (${l.niveau})` : l.langue))
              .join("  ·  "),
          ),
        ],
      }),
    );
  }
  if (cv.extras.length)
    children.push(heading("Divers"), ...cv.extras.map(bullet));

  const doc = new Document({
    creator: "Jaar Jaarou Pro",
    title: `CV — ${cv.nom}`,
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
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1000, bottom: 1000, left: 1134, right: 1134 },
          },
        },
        children,
      },
    ],
  });
  return Packer.toBlob(doc);
}
