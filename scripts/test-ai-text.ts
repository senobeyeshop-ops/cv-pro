/** Nettoyage du Markdown de l'IA : npm run test:ai */
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBlocks, toPlainText } from "../src/lib/ai-text";

test("lettre : plus aucune étoile, signature sur deux lignes gardée", () => {
  const src = "**Objet : Candidature**\n\nChez **BIOSENE SARL** (2024).\n\n- **Tenue** des comptes\n- Bilans\n\n**Mbaye**\n+221 77 – a@b.fr";
  assert.equal(toPlainText(src), "Objet : Candidature\n\nChez BIOSENE SARL (2024).\n\n• Tenue des comptes\n• Bilans\n\nMbaye\n+221 77 – a@b.fr");
});
test("gras pas encore refermé pendant l'arrivée du texte", () => {
  assert.equal(toPlainText("Chez **BIOS"), "Chez BIOS");
});
test("entretien : titres, séparateurs et tableaux", () => {
  const b = parseBlocks("## Questions\n---\n| Q | R |\n|---|:--|\n| a | **b** |\n1. Suite");
  assert.deepEqual(b.map((x) => x.kind), ["h", "table", "p"]);
  assert.equal(b[1].kind === "table" && b[1].rows.length, 2);
});
test("une multiplication ou une astérisque seule n'est pas abîmée", () => {
  assert.equal(toPlainText("3 * 4 * 5"), "3 * 4 * 5");
});
