"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Client navigateur : clé publique « anon » seulement. Tout passe par RLS. */
export function supabaseBrowser() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
