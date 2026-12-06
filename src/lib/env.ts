import "server-only";
import { z } from "zod";

/**
 * Règle sécurité 1 : toutes les clés secrètes viennent des variables d'environnement.
 * Ce fichier est « server-only » : l'importer depuis un composant client casse le build.
 * Les variables manquantes font échouer l'appel qui en a besoin, avec un message clair.
 */
const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),

  PAYTECH_API_KEY: z.string().min(10).optional(),
  PAYTECH_API_SECRET: z.string().min(10).optional(),
  // « test » tant que le compte PayTech n'est pas activé en production, puis « prod ».
  PAYTECH_ENV: z.enum(["test", "prod"]).default("test"),

  AI_BASE_URL: z.string().url().default("https://api.groq.com/openai/v1"),
  AI_API_KEY: z.string().min(10).optional(),
  // llama-3.3-70b-versatile a été retiré par Groq le 16/08/2026 ; remplaçant recommandé : openai/gpt-oss-120b
  AI_MODEL: z.string().default("openai/gpt-oss-120b"),
  AI_PRICE_INPUT_MICROEUR_PER_MTOK: z.coerce.number().default(550_000),
  AI_PRICE_OUTPUT_MICROEUR_PER_MTOK: z.coerce.number().default(750_000),
  AI_GLOBAL_MONTHLY_CAP_EUR: z.coerce.number().positive().default(30),

  ADZUNA_APP_ID: z.string().optional(),
  ADZUNA_APP_KEY: z.string().optional(),

  RESEND_API_KEY: z.string().startsWith("re_").optional(),
  EMAIL_FROM: z.string().default("Jaar Jaarou Pro <no-reply@example.org>"),

  CRON_SECRET: z.string().min(32).optional(),
});

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  // GROQ_API_KEY est accepté comme nom alternatif de AI_API_KEY.
  const parsed = schema.safeParse({ ...process.env, AI_API_KEY: process.env.AI_API_KEY || process.env.GROQ_API_KEY });
  if (!parsed.success) {
    // On liste les NOMS de variables en défaut, jamais leurs valeurs.
    const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Variables d'environnement invalides ou manquantes : ${names}`);
  }
  // Garde-fou règle 20 : la prod ne doit jamais pointer sur la base de test, ni l'inverse.
  if (process.env.NODE_ENV === "production" && process.env.APP_ENV === "test") {
    throw new Error("APP_ENV=test interdit en production");
  }
  cached = parsed.data;
  return cached;
}

export function requireEnv<K extends keyof Env>(key: K): NonNullable<Env[K]> {
  const v = env()[key];
  if (v === undefined || v === null || v === "") throw new Error(`Variable ${String(key)} non configurée`);
  return v as NonNullable<Env[K]>;
}
