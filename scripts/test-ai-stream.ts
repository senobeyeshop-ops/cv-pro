/** Lecture du flux de l'IA : npm run test:ai */
import assert from "node:assert/strict";
import { test } from "node:test";
import { sseToText, type StreamUsage } from "../src/lib/ai-stream";

const line = (o: unknown) => `data: ${JSON.stringify(o)}\n\n`;
const txt = (content: string) => line({ choices: [{ delta: { content } }] });
const role = line({ choices: [{ delta: { role: "assistant", content: "" } }] });

async function run(parts: string[]) {
  const enc = new TextEncoder();
  let i = 0;
  const up = new ReadableStream<Uint8Array>({
    async pull(c) {
      await new Promise((r) => setTimeout(r, 5));
      if (i < parts.length) c.enqueue(enc.encode(parts[i++]));
      else c.close();
    },
  });
  const end: { full?: string; usage?: StreamUsage | null } = {};
  const out = new Response(sseToText(up, async (full, usage) => void Object.assign(end, { full, usage }))).text();
  const text = await Promise.race([out, new Promise<string>((r) => setTimeout(() => r("BLOQUÉ"), 1000))]);
  return { text, ...end };
}

test("premier fragment sans texte (rôle, réflexion) : le flux continue", async () => {
  assert.equal((await run([role, role, txt("Bon"), txt("jour"), "data: [DONE]\n\n"])).text, "Bonjour");
});
test("fragment sans texte au milieu, ou ligne coupée en deux", async () => {
  const b = txt("jour");
  assert.equal((await run([txt("Bon"), role, b.slice(0, 12), b.slice(12)])).text, "Bonjour");
});
test("texte complet et consommation transmis à la fin", async () => {
  const r = await run([txt("Oui"), line({ choices: [], usage: { prompt_tokens: 7, completion_tokens: 2 } })]);
  assert.deepEqual([r.full, r.usage], ["Oui", { input: 7, output: 2 }]);
});
