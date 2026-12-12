import "server-only";
import { HttpError } from "@/lib/http";

export const MAX_CV_BYTES = 10 * 1024 * 1024;

const TYPES = {
  pdf: { mime: "application/pdf", ext: "pdf" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" },
} as const;

/**
 * Règle sécurité 11 : contrôle de la taille ET du vrai type du fichier.
 * On ne fait confiance ni à l'extension ni au type annoncé par le navigateur :
 * on lit les premiers octets (« signature ») du fichier.
 */
export function inspectCvFile(file: File, bytes: Uint8Array) {
  if (file.size <= 0 || bytes.byteLength === 0) throw new HttpError(400, "Fichier vide");
  if (file.size > MAX_CV_BYTES || bytes.byteLength > MAX_CV_BYTES) throw new HttpError(413, "10 Mo maximum");

  const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04; // PK.. (docx)

  if (isPdf) return TYPES.pdf;
  if (isZip && file.name.toLowerCase().endsWith(".docx")) {
    const head = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.byteLength, 65536)));
    if (head.includes("word/")) return TYPES.docx;
  }
  throw new HttpError(415, "Formats acceptés : PDF ou Word (.docx)");
}

export function safeFileName(name: string) {
  return (
    name
      .normalize("NFKD")
      .replace(/[^\w.\- ]+/g, "")
      .trim()
      .slice(0, 120) || "cv"
  );
}

/** Extraction du texte (exécutée dans un job, pas pendant l'upload). */
export async function extractCvText(bytes: Uint8Array, mime: string): Promise<string> {
  if (mime === TYPES.pdf.mime) {
    // Lecture selon la mise en page, pour que chaque date reste à côté de son poste.
    try {
      const { extractPdfLayoutText } = await import("@/lib/pdf-layout");
      const text = await extractPdfLayoutText(bytes.slice());
      if (text.trim().length > 50) return text.slice(0, 50_000);
    } catch {
      // repli sur l'extraction simple ci-dessous
    }
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    return String(text).slice(0, 50_000);
  }
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  return value.slice(0, 50_000);
}
