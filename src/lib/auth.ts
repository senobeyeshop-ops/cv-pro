import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { HttpError } from "@/lib/http";

export type SessionUser = { id: string; email: string | null; role: "member" | "admin" };

/**
 * Utilisateur courant, vérifié côté serveur (signature du JWT contrôlée par getClaims).
 * `cache` : un seul appel par requête même si plusieurs composants le demandent (perf 3).
 */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const id = data.claims.sub;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", id).single<{ role: "member" | "admin" }>();
  return { id, email: (data.claims.email as string) ?? null, role: profile?.role ?? "member" };
});

/** Pour les pages : redirige vers la connexion. */
export async function requireUserPage() {
  const u = await currentUser();
  if (!u) redirect("/connexion");
  return u;
}

/** Pour les routes API : 401 JSON. */
export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Connexion requise");
  return u;
}

/** Règle sécurité 5 : pages et API admin protégées côté serveur (le Proxy n'est qu'un premier filtre). */
export async function requireAdmin() {
  const u = await currentUser();
  if (!u || u.role !== "admin") throw new HttpError(404, "Introuvable");
  return u;
}

type Action = "read" | "update" | "delete" | "generate";
type Owned = { user_id: string };

/** Une seule fonction répond à « cet utilisateur peut-il faire ça sur cet enregistrement ? ». */
export function can(user: SessionUser, action: Action, record: Owned | null | undefined): record is Owned {
  if (!record) return false;
  if (record.user_id === user.id) return true;
  return user.role === "admin" && action === "read";
}

export function assertCan(user: SessionUser, action: Action, record: Owned | null | undefined): asserts record is Owned {
  // 404 plutôt que 403 : on ne révèle pas qu'un enregistrement existe.
  if (!can(user, action, record)) throw new HttpError(404, "Introuvable");
}
