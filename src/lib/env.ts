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

  // Moyen de paiement actif. « manual » : liens marchands Wave / Orange Money + validation par un admin.
  // « paytech » réactive PayTech (code conservé). « wave » : API Wave Checkout (via le relais n8n) + Orange Money manuel.
  PAYMENT_PROVIDER: z.enum(["manual", "paytech", "wave"]).default("manual"),
  // Liens marchands publics (paiement manuel). Le lien Wave accepte ?amount=MONTANT.
  NEXT_PUBLIC_WAVE_PAYMENT_URL: z.string().url().startsWith("https://").default("https://pay.wave.com/m/M_9gorXXPJxBih/c/sn/"),
  NEXT_PUBLIC_ORANGE_MONEY_PAYMENT_URL: z.string().url().startsWith("https://").default("https://qrcode.orange.sn/dcTTYaS_BSCJCq8IAlnJEaKjdxy"),
  // Destinataire des alertes « nouveau paiement à vérifier » (si RESEND_API_KEY est configurée).
  ADMIN_NOTIFY_EMAIL: z.string().email().default("boudergueye@gmail.com"),

  PAYTECH_API_KEY: z.string().min(10).optional(),
  PAYTECH_API_SECRET: z.string().min(10).optional(),
  // « test » tant que le compte PayTech n'est pas activé en production, puis « prod ».
  PAYTECH_ENV: z.enum(["test", "prod"]).default("test"),

  // API Wave (PAYMENT_PROVIDER=wave). La clé API Wave elle-même reste dans n8n (identifiant « Wave API Key »).
  // URL de production du webhook n8n « Jaar Wave relay (Checkout) ».
  WAVE_RELAY_URL: z.string().url().startsWith("https://").optional(),
  // Même valeur que l'identifiant n8n « Jaar Relay Secret » (en-tête X-Relay-Secret).
  WAVE_RELAY_SECRET: z.string().min(32).optional(),
  // Secret de signature des requêtes de la clé API (wave_sn_AKS_…).
  WAVE_SIGNING_SECRET: z.string().min(10).optional(),
  // Secret du webhook Wave (wave_sn_WHS_…).
  WAVE_WEBHOOK_SECRET: z.string().min(10).optional(),

  AI_BASE_URL: z.string().url().default("https://api.groq.com/openai/v1"),
  AI_API_KEY: z.string().min(10).optional(),
  // llama-3.3-70b-versatile a été retiré par Groq le 16/08/2026 ; remplaçant recommandé : openai/gpt-oss-120b
  AI_MODEL: z.string().default("openai/gpt-oss-120b"),
  AI_PRICE_INPUT_MICROEUR_PER_MTOK: z.coerce.number().default(550_000),
  AI_PRICE_OUTPUT_MICROEUR_PER_MTOK: z.coerce.number().default(750_000),
  // Fournisseur de secours (API compatible OpenAI), actif seulement si sa clé est présente. Mistral par défaut :
  // offre payante, sans entraînement sur les données. Pour en changer, mets aussi à jour LEGAL.aiProviders.
  AI_FALLBACK_BASE_URL: z.string().url().default("https://api.mistral.ai/v1"),
  AI_FALLBACK_API_KEY: z.string().min(10).optional(),
  AI_FALLBACK_MODEL: z.string().default("mistral-small-latest"),
  AI_FALLBACK_PRICE_INPUT_MICROEUR_PER_MTOK: z.coerce.number().default(150_000),
  AI_FALLBACK_PRICE_OUTPUT_MICROEUR_PER_MTOK: z.coerce.number().default(600_000),
  AI_GLOBAL_MONTHLY_CAP_EUR: z.coerce.number().positive().default(30),

  // Agent de support : plafond mensuel propre, compris dans le plafond global.
  SUPPORT_MONTHLY_CAP_EUR: z.coerce.number().positive().default(5),
  // Alerte Telegram par n8n (facultatif) : URL de production du webhook « Jaar support alert » et son secret.
  SUPPORT_ALERT_URL: z.string().url().startsWith("https://").optional(),
  SUPPORT_ALERT_SECRET: z.string().min(32).optional(),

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
  // Une variable définie mais vide compte comme absente (la valeur par défaut s'applique).
  const vars = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
  const parsed = schema.safeParse({ ...vars, AI_API_KEY: process.env.AI_API_KEY || process.env.GROQ_API_KEY });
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
