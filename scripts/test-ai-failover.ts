/** Bascule entre fournisseurs d'IA, avec de faux serveurs : npm run test:ai */
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, beforeEach, test } from "node:test";
import { callWithFailover, resetPauses, type AiProvider } from "../src/lib/ai-failover";

type Handler = (res: http.ServerResponse, n: number) => void;
const servers: http.Server[] = [];
async function provider(name: string, handler: Handler) {
  let n = 0;
  const s = http.createServer((req, res) => { req.resume(); req.on("end", () => handler(res, ++n)); });
  await new Promise<void>((r) => s.listen(0, r));
  servers.push(s);
  const p: AiProvider = { name, baseUrl: `http://localhost:${(s.address() as AddressInfo).port}`, apiKey: "k", model: name, priceInput: 1, priceOutput: 1 };
  return { p, calls: () => n };
}
const ok: Handler = (r) => r.end("{}");
const fail = (status: number, headers = {}): Handler => (r) => { r.writeHead(status, headers); r.end("non"); };
const opts = { body: (p: AiProvider) => ({ model: p.model }), startTimeoutMs: 300, totalTimeoutMs: 2000 };
beforeEach(resetPauses);
after(() => servers.forEach((s) => { s.closeAllConnections(); s.close(); }));

test("le principal répond : le secours n'est pas appelé", async () => {
  const a = await provider("a", ok), b = await provider("b", ok);
  assert.equal((await callWithFailover([a.p, b.p], opts)).provider.name, "a");
  assert.equal(b.calls(), 0);
});
test("limite atteinte (429) : bascule, puis pause du principal", async () => {
  const a = await provider("a", fail(429, { "retry-after": "60" })), b = await provider("b", ok);
  for (let i = 0; i < 3; i++) assert.equal((await callWithFailover([a.p, b.p], opts)).provider.name, "b");
  assert.deepEqual([a.calls(), b.calls()], [1, 3]);
});
test("retour au principal après la pause", async () => {
  const a = await provider("a", (r, n) => (n === 1 ? fail(429, { "retry-after": "0.2" }) : ok)(r, n)), b = await provider("b", ok);
  await callWithFailover([a.p, b.p], opts);
  await new Promise((r) => setTimeout(r, 250));
  assert.equal((await callWithFailover([a.p, b.p], opts)).provider.name, "a");
});
test("panne, clé refusée ou serveur muet : bascule", async () => {
  for (const h of [fail(500), fail(401), fail(400), (() => {}) as Handler]) {
    const a = await provider("a", h), b = await provider("b", ok);
    assert.equal((await callWithFailover([a.p, b.p], opts)).provider.name, "b");
  }
});
test("serveur injoignable : bascule", async () => {
  const b = await provider("b", ok);
  assert.equal((await callWithFailover([{ ...b.p, name: "a", baseUrl: "http://localhost:1" }, b.p], opts)).provider.name, "b");
});
test("tous en échec : erreur", async () => {
  const a = await provider("a", fail(429)), b = await provider("b", fail(500));
  await assert.rejects(callWithFailover([a.p, b.p], opts), /b HTTP 500/);
});
test("sans secours : un nouvel essai si l'attente est courte, sinon erreur", async () => {
  const a = await provider("a", (r, n) => (n === 1 ? fail(429, { "retry-after": "0.1" }) : ok)(r, n));
  await callWithFailover([a.p], { ...opts, retryWaitMs: 1000 });
  assert.equal(a.calls(), 2);
  resetPauses();
  const c = await provider("c", fail(429, { "retry-after": "60" }));
  await assert.rejects(callWithFailover([c.p], { ...opts, retryWaitMs: 1000 }));
  assert.equal(c.calls(), 1);
});
test("un flux long n'est pas coupé par le délai de démarrage", async () => {
  const a = await provider("a", (r) => { r.write("début "); setTimeout(() => r.end("fin"), 600); });
  const { res } = await callWithFailover([a.p], opts);
  assert.equal(await res.text(), "début fin");
});
