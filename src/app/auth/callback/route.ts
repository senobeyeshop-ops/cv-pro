import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { env } from "@/lib/env";

/** Retour de Google OAuth, du lien magique, de la vérification d'email et du lien « mot de passe oublié ». */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/app/offres";
  // Redirection ouverte interdite : on n'accepte qu'un chemin interne.
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/app/offres";
  const site = env().NEXT_PUBLIC_SITE_URL;

  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${site}${safeNext}`);
  }
  return NextResponse.redirect(`${site}/connexion?erreur=lien`);
}
