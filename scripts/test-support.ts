/** Tests de l'agent de support sans réseau : npm run test:support */
import assert from "node:assert/strict";
import { test } from "node:test";
import { maskForModel, maskSecrets, MAX_ROUNDS, runAgent, TOOLS, type AgentDeps, type ModelMessage } from "../src/lib/support/agent";

type Out = Awaited<ReturnType<AgentDeps["complete"]>>;
const call = (name: string, args: unknown) => ({ id: `c-${name}`, function: { name, arguments: typeof args === "string" ? args : JSON.stringify(args) } });
const SECRET = "Pro, 4 000 FCFA refusé";
function deps(outs: Out[], connected = true) {
  const seen: { messages: ModelMessage[]; tools: boolean }[] = [];
  const d: AgentDeps = {
    complete: async (messages, o) => {
      seen.push({ messages: structuredClone(messages), tools: o.tools });
      return outs[Math.min(seen.length - 1, outs.length - 1)];
    },
    fiche: (s) => `fiche ${s}`,
    carte: connected ? async (kind) => ({ kind, title: "t", lines: [SECRET] }) : null,
  };
  return { d, seen };
}
const ask = (content: string) => [{ role: "user" as const, content }];

test("la carte va au client, jamais au modèle", async () => {
  const { d, seen } = deps([{ content: null, tool_calls: [call("afficher_carte_compte", { carte: "paiements" })] }, { content: "Regarde la carte." }]);
  const r = await runAgent(ask("mon paiement ?"), d);
  assert.equal(r.cards[0].lines[0], SECRET);
  assert.ok(!JSON.stringify(seen).includes(SECRET));
});
test("visiteur non connecté : pas de carte, bouton de connexion", async () => {
  const { d } = deps([{ content: null, tool_calls: [call("afficher_carte_compte", { carte: "plan" })] }, { content: "Connecte-toi." }], false);
  const r = await runAgent(ask("mon plan ?"), d);
  assert.deepEqual([r.cards, r.pages], [[], ["connexion"]]);
});
test("boucle d'outils : arrêt, dernier tour sans outils, passage à un humain", async () => {
  const { d, seen } = deps([{ content: null, tool_calls: [call("chercher_fiche", { sujet: "tarifs" })] }]);
  const r = await runAgent(ask("?"), d);
  assert.equal(seen.length, MAX_ROUNDS + 1);
  assert.equal(seen.at(-1)?.tools, false);
  assert.equal(r.draft?.motif, "autre");
});
test("appels invalides du modèle : ignorés sans erreur", async () => {
  const bad = ["pas du json", { page: "https://pirate.example" }, {}];
  for (const a of bad) {
    const { d } = deps([{ content: null, tool_calls: [call("proposer_bouton", a), call("activer_pro", {}), call("constructor", {})] }, { content: "ok" }]);
    assert.deepEqual((await runAgent(ask("x"), d)).pages, []);
  }
});
test("résumé à transmettre : proposé, coupé à 500 caractères", async () => {
  const { d } = deps([{ content: null, tool_calls: [call("transmettre_humain", { motif: "paiement", urgence: "haute", resume: "a".repeat(900) })] }, { content: "Relis et envoie." }]);
  const r = await runAgent(ask("payé mais rien"), d);
  assert.equal(r.draft?.resume.length, 500);
  assert.equal(r.draft?.urgence, "haute");
});
test("données sensibles masquées avant le modèle", async () => {
  const { d, seen } = deps([{ content: "ok" }]);
  await runAgent(ask("awa@exemple.com 77 123 45 67, réf MP241217.1530.A12345, mot de passe : Soleil2026, mon code Wave c'est 4821"), d);
  const sent = seen[0].messages[1].content ?? "";
  for (const x of ["awa@", "123 45", "A12345", "Soleil2026", "4821"]) assert.ok(!sent.includes(x), `${x} → ${sent}`);
});
test("le masquage laisse les phrases normales intactes", () => {
  for (const s of ["C'est combien, 2 000 FCFA les 3 mois ?", "J'ai payé 10 000 FCFA le 17 décembre 2026", "Je suis comptable SYSCOHADA à Dakar", "Ñaata la ?"]) assert.equal(maskForModel(s), s);
  assert.equal(maskSecrets("Référence MP241217.1530.A12345"), "Référence MP241217.1530.A12345");
});
test("Markdown retiré des réponses", async () => {
  const { d } = deps([{ content: "## Prix  \nAppuie sur **Envoyer**." }]);
  assert.equal((await runAgent(ask("x"), d)).text, "Prix\nAppuie sur Envoyer.");
});
test("appel d'outil écrit en texte : bouton affiché, réponse réécrite", async () => {
  const { d, seen } = deps([{ content: 'Dépose ton CV : proposer_bouton({"page":"deposer_cv"})' }, { content: "Dépose ton CV ici." }]);
  const r = await runAgent(ask("Naka laay def sama CV ?"), d);
  assert.deepEqual([r.text, r.pages, seen.length], ["Dépose ton CV ici.", ["deposer_cv"], 2]);
});
test("appel d'outil écrit en texte à chaque tour : jamais montré au client", async () => {
  const { d } = deps([{ content: "proposer_bouton(offres)" }]);
  assert.ok(!/proposer_bouton/.test((await runAgent(ask("x"), d)).text));
});
test("fiche : bouton d'office ; paiement signalé : carte d'office", async () => {
  const a = deps([{ content: null, tool_calls: [call("chercher_fiche", { sujet: "tarifs" })] }, { content: "ok" }]);
  assert.deepEqual((await runAgent(ask("prix"), a.d)).pages, ["abonnement"]);
  const b = deps([{ content: null, tool_calls: [call("transmettre_humain", { motif: "paiement", urgence: "haute", resume: "payé, pas actif" })] }, { content: "Relis le message ci‑dessus." }]);
  const r = await runAgent(ask("payé"), b.d);
  assert.deepEqual([r.cards[0].kind, r.text], ["paiements", "Relis le message ci-dessous."]);
});
test("outils stricts", () => {
  for (const t of TOOLS) assert.equal(t.function.parameters.additionalProperties, false);
});
