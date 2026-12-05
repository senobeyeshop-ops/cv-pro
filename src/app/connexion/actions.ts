"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { HttpError } from "@/lib/http";
import { env } from "@/lib/env";
import { emailOnlySchema, signInSchema, signUpSchema, password as passwordSchema } from "@/lib/validation";
import { enqueue } from "@/lib/jobs";
import { log } from "@/lib/log";

export type FormState = { ok?: string; error?: string };

async function ip() {
  const h = await headers();
  return h.get("x-nf-client-connection-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

function fail(err: unknown, fallback: string): FormState {
  if (err instanceof HttpError) return { error: err.publicMessage };
  log.warn("auth.action", err);
  return { error: fallback };
}

/** Règle 6 : Supabase Auth (service reconnu) ; règle 7 : tentatives limitées par IP ET par email. */
export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  try {
    const { email, password } = signInSchema.parse(Object.fromEntries(form));
    await Promise.all([enforceRateLimit("login", await ip()), enforceRateLimit("login", email)]);
    const { error } = await (await supabaseServer()).auth.signInWithPassword({ email, password });
    // Message identique que l'email existe ou non (pas d'énumération de comptes)
    if (error) return { error: "Email ou mot de passe incorrect" };
  } catch (err) {
    return fail(err, "Email ou mot de passe incorrect");
  }
  redirect("/app/offres");
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  try {
    const { email, password, fullName } = signUpSchema.parse(Object.fromEntries(form));
    await enforceRateLimit("signup", await ip());
    const { data, error } = await (await supabaseServer()).auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback` },
    });
    if (!error && data.user) await enqueue("send_email", { userId: data.user.id, template: "welcome" }, { dedupeKey: `mail:welcome:${data.user.id}` });
  } catch (err) {
    return fail(err, "Inscription impossible. Vérifie les champs.");
  }
  return { ok: "Vérifie ta boîte mail pour confirmer ton adresse." };
}

export async function magicLink(_: FormState, form: FormData): Promise<FormState> {
  try {
    const { email } = emailOnlySchema.parse(Object.fromEntries(form));
    await Promise.all([enforceRateLimit("magicLink", await ip()), enforceRateLimit("magicLink", email)]);
    await (await supabaseServer()).auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback` },
    });
  } catch (err) {
    return fail(err, "Envoi impossible pour le moment.");
  }
  return { ok: "Si un compte existe, un lien de connexion vient d'être envoyé." };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  try {
    const { email } = emailOnlySchema.parse(Object.fromEntries(form));
    await Promise.all([enforceRateLimit("passwordReset", await ip()), enforceRateLimit("passwordReset", email)]);
    await (await supabaseServer()).auth.resetPasswordForEmail(email, {
      redirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/app/compte`,
    });
  } catch (err) {
    return fail(err, "Envoi impossible pour le moment.");
  }
  return { ok: "Si un compte existe, un email de réinitialisation vient d'être envoyé." };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  try {
    const password = passwordSchema.parse(form.get("password"));
    const { error } = await (await supabaseServer()).auth.updateUser({ password });
    if (error) return { error: "Mise à jour impossible" };
  } catch (err) {
    return fail(err, "Mot de passe invalide (10 caractères, une lettre, un chiffre)");
  }
  return { ok: "Mot de passe mis à jour." };
}

export async function signInWithGoogle() {
  const { data, error } = await (await supabaseServer()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback`, scopes: "openid email profile" },
  });
  if (error || !data.url) redirect("/connexion?erreur=google");
  redirect(data.url);
}

/** Déconnexion de tous les appareils. */
export async function signOutEverywhere() {
  await (await supabaseServer()).auth.signOut({ scope: "global" });
  redirect("/connexion");
}
