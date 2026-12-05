import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/** Cookies de session : http-only, Secure en prod, SameSite=Lax. */
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/** Client « au nom de l'utilisateur » : soumis aux règles RLS. Un par requête. */
export async function supabaseServer() {
  const store = await cookies();
  const e = env();
  return createServerClient(e.NEXT_PUBLIC_SUPABASE_URL, e.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => store.set(name, value, { ...options, ...cookieOptions }));
        } catch {
          // Appelé depuis un Server Component : le Proxy rafraîchit déjà la session.
        }
      },
    },
  });
}

/**
 * Client service_role : contourne RLS. UNIQUEMENT côté serveur, pour les jobs,
 * webhooks et écritures contrôlées (upload CV, génération IA). Jamais exposé au navigateur.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- remplacer par les types générés (npm run db:types)
type AdminClient = ReturnType<typeof createClient<any>>;
let admin: AdminClient | null = null;
export function supabaseAdmin() {
  if (admin) return admin;
  const e = env();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin = createClient<any>(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10_000) }) },
  });
  return admin;
}
