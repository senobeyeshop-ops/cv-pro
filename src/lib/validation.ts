import { z } from "zod";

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
export const checkoutSchema = z.object({ interval: z.enum(["month", "year"]) });
export const deleteAccountSchema = z.object({ confirm: z.literal("SUPPRIMER") });
export const uuidParam = z.string().uuid();
