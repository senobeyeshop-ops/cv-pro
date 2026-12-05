#!/usr/bin/env node
/**
 * Règle sécurité 21 : avant la mise en ligne, chercher les secrets oubliés.
 *  1. dans le code source (fichiers suivis, hors .env.local)
 *  2. dans le JavaScript envoyé au navigateur (.next/static) : aucune clé secrète ne doit s'y trouver
 * Usage : npm run scan:secrets   (lance d'abord `npm run build` pour scanner aussi le bundle)
 * Pour un scan de tout l'historique Git, utilise en plus gitleaks : https://github.com/gitleaks/gitleaks
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const RULES = [
  ["Clé secrète Stripe", /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}/],
  ["Secret webhook Stripe", /\bwhsec_[A-Za-z0-9]{16,}/],
  ["Clé Resend", /\bre_[A-Za-z0-9]{20,}/],
  ["Clé Groq", /\bgsk_[A-Za-z0-9]{20,}/],
  ["Clé OpenAI", /\bsk-(proj-)?[A-Za-z0-9_-]{20,}/],
  ["Clé AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["Clé privée", /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["Jeton GitHub", /\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ["JWT service_role Supabase", /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]*cm9sZSI6InNlcnZpY2Vfcm9sZS[A-Za-z0-9_-]*\.[A-Za-z0-9_-]{10,}/],
  ["Clé secrète Supabase", /\bsb_secret_[A-Za-z0-9_-]{20,}/],
  ["Mot de passe dans une URL", /[a-z]+:\/\/[^\s:/@]+:[^\s@/]{6,}@(?!localhost)[^\s/]+/i],
];
const SKIP_DIRS = new Set(["node_modules", ".git", ".netlify", "backups", "coverage"]);
const SKIP_FILES = new Set([".env.local", ".env", ".env.development.local", ".env.production.local", "package-lock.json"]);
const TEXT = /\.(m?[jt]sx?|json|sql|toml|ya?ml|md|env\.example|css|html|txt|mjs|mts)$/;

function* walk(dir, inBundle = false) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue;
      if (name === ".next" && !inBundle) continue;
      yield* walk(p, inBundle);
    } else if (!SKIP_FILES.has(name) && (TEXT.test(name) || name === ".env.example") && st.size < 5_000_000) {
      yield p;
    }
  }
}

let found = 0;
function scan(files, label) {
  for (const f of files) {
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((line, i) => {
      for (const [name, re] of RULES) {
        if (re.test(line)) {
          found++;
          console.log(`✘ [${label}] ${name} — ${relative(ROOT, f)}:${i + 1}`);
        }
      }
    });
  }
}

scan(walk(ROOT), "code");
const bundle = join(ROOT, ".next", "static");
if (existsSync(bundle)) {
  scan(walk(bundle, true), "navigateur");
  // Les noms des variables secrètes ne doivent pas apparaître dans le JS client
  for (const f of walk(bundle, true)) {
    const s = readFileSync(f, "utf8");
    for (const v of ["SUPABASE_SERVICE_ROLE_KEY", "STRIPE_SECRET_KEY", "AI_API_KEY", "RESEND_API_KEY", "CRON_SECRET"]) {
      if (s.includes(v)) {
        found++;
        console.log(`✘ [navigateur] ${v} référencé dans ${relative(ROOT, f)}`);
      }
    }
  }
} else {
  console.log("ℹ Pas de build trouvé : lance `npm run build` pour scanner aussi le JavaScript client.");
}

console.log(found === 0 ? "✔ Aucun secret détecté." : `\n${found} secret(s) potentiel(s) à retirer AVANT la mise en ligne (et à révoquer chez le fournisseur).`);
process.exit(found === 0 ? 0 : 1);
