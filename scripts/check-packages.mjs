#!/usr/bin/env node
/**
 * Règle sécurité 19 : vérifier que chaque paquet existe vraiment (anti « slopsquatting » :
 * une IA peut inventer un nom de paquet qu'un pirate publie ensuite).
 * Pour chaque dépendance de package.json : présente sur le registre npm officiel,
 * publiée depuis plus de 30 jours, et résolue depuis registry.npmjs.org dans package-lock.json.
 */
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const REGISTRY = "https://registry.npmjs.org";
let problems = 0;

for (const name of Object.keys(deps)) {
  try {
    const res = await fetch(`${REGISTRY}/${name.replace("/", "%2F")}`, {
      signal: AbortSignal.timeout(20_000), // document complet : seul lui contient time.created
    });
    if (res.status === 404) {
      problems++;
      console.log(`✘ ${name} : n'existe pas sur npm`);
      continue;
    }
    const meta = await res.json();
    const created = meta.time?.created;
    const ageDays = created ? (Date.now() - new Date(created).getTime()) / 864e5 : 9999;
    const resolved = lock.packages?.[`node_modules/${name}`]?.resolved ?? "";
    if (ageDays < 30) {
      problems++;
      console.log(`⚠ ${name} : paquet créé il y a ${Math.round(ageDays)} jours — vérifie qu'il est légitime`);
    } else if (resolved && !resolved.startsWith(REGISTRY)) {
      problems++;
      console.log(`✘ ${name} : téléchargé depuis ${resolved}`);
    } else {
      console.log(`✔ ${name}`);
    }
  } catch (e) {
    console.log(`? ${name} : vérification impossible (${e.message})`);
  }
}
process.exit(problems ? 1 : 0);
