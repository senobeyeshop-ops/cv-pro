import { z } from "zod";
import { SEARCH_COUNTRY_CODES } from "@/lib/countries";
import { MOTIFS } from "@/lib/support/types";

/** Règle sécurité 9 : chaque saisie est revalidée côté serveur, même si le formulaire l'a déjà fait. */
export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z
  .string()
  .min(10, "10 caractères minimum")
  .max(128)
  .regex(/[A-Za-z]/, "Au moins une lettre")
  .regex(/\d/, "Au moins un chiffre");

export const signInSchema = z.object({ email, password: z.string().min(1).max(128) });
export const signUpSchema = z.object({ email, password, fullName: z.string().trim().min(2).max(120) });
export const emailOnlySchema = z.object({ email });

export const offersQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(""),
  grade: z.enum(["excellente", "bonne", "moyenne", "toutes"]).optional().default("toutes"),
  cursor: z.coerce.number().int().min(0).max(10_000).optional().default(0),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const createApplicationSchema = z.object({ offerId: z.string().uuid() });
export const generateSchema = z.object({ kind: z.enum(["cv", "lettre", "entretien"]) });
export const applicationStatusSchema = z.object({
  status: z.enum(["draft", "ready", "sent", "interview", "rejected", "offer"]),
});
export const checkoutSchema = z.object({
  interval: z.enum(["month", "quarter", "semester", "year"]),
  // « wave » : ouvrir directement la page Wave Checkout (PAYMENT_PROVIDER=wave).
  pay: z.literal("wave").optional(),
});
export const deleteAccountSchema = z.object({ confirm: z.literal("SUPPRIMER") });
export const uuidParam = z.string().uuid();
export const searchPrefsSchema = z.object({
  country: z.enum(SEARCH_COUNTRY_CODES),
  targetTitle: z.string().trim().max(120).optional().default(""),
});
export const templateCheckoutSchema = z.object({
  product: z.enum(["template", "template_pack"]),
  template: z.string().regex(/^[a-z]{2,20}$/).optional(),
  applicationId: z.string().uuid().optional(),
});

/** Déclaration d'un paiement manuel Wave / Orange Money. Le montant n'est jamais lu : il est fixé par la formule. */
export const paymentRequestSchema = z.object({
  interval: z.enum(["month", "quarter", "semester", "year"]),
  method: z.enum(["wave", "orange_money"], { error: "Choisis le moyen de paiement utilisé." }),
  phone: z
    .string({ error: "Indique le numéro de téléphone utilisé pour payer." })
    .transform((v) => v.replace(/[\s.\-()]/g, ""))
    .pipe(z.string().regex(/^\+?[0-9]{8,15}$/, "Numéro de téléphone invalide (ex. 77 123 45 67).")),
  reference: z
    .string({ error: "La référence de la transaction est obligatoire." })
    .transform((v) => v.replace(/\s+/g, ""))
    .pipe(
      z
        .string()
        .min(4, "La référence de la transaction est obligatoire (4 caractères minimum).")
        .max(64, "Référence trop longue.")
        .regex(/^[A-Za-z0-9._/-]+$/, "Référence invalide : lettres, chiffres et . _ / - uniquement."),
    ),
});
/** Agent de support : 12 derniers messages au plus. Le dernier vient toujours du client. */
export const supportChatSchema = z.object({
  messages: z
    .array(
      z.discriminatedUnion("role", [
        z.object({ role: z.literal("user"), content: z.string().trim().min(1).max(500) }),
        z.object({ role: z.literal("assistant"), content: z.string().trim().min(1).max(1500) }),
      ]),
    )
    .min(1)
    .max(12)
    .refine((m) => m.at(-1)?.role === "user"),
});
export const supportTicketSchema = z.object({
  motif: z.enum(MOTIFS),
  urgence: z.enum(["normale", "haute"]),
  resume: z.string().trim().min(5, "Décris ton problème en quelques mots.").max(500, "500 caractères au maximum."),
  email: email.optional(),
});
export const adminDecisionSchema = z.object({ id: z.string().uuid() });
export const adminRejectSchema = z.object({
  id: z.string().uuid(),
  reason: z.string().trim().min(3, "Indique un motif (3 caractères minimum).").max(300, "Motif trop long (300 caractères maximum)."),
});
