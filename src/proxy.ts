import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Proxy (ex-middleware) — premier filtre, AVANT chaque requête :
 *  - rafraîchit la session Supabase (jeton court + refresh token qui tourne → les sessions expirent, règle 8)
 *  - bloque /app et /admin sans session (règle 5 ; la vraie vérification est refaite côté serveur)
 *  - n'accepte les écritures sur /api que depuis ton domaine (règle 13 : CORS limité à ton domaine)
 */
const MACHINE_ROUTES = ["/api/paytech/ipn", "/api/wave/webhook", "/api/jobs/run"]; // signées autrement (PayTech / Wave / CRON_SECRET)

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? req.nextUrl.origin;

  if (pathname.startsWith("/api/") && !MACHINE_ROUTES.some((p) => pathname.startsWith(p))) {
    if (req.method === "OPTIONS") return new NextResponse(null, { status: 204 }); // aucun en-tête CORS → refus navigateur
    if (req.method !== "GET" && req.method !== "HEAD") {
      const origin = req.headers.get("origin");
      const allowed = new Set([new URL(site).origin, req.nextUrl.origin]);
      if (!origin || !allowed.has(origin)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
    }
  }

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        toSet.forEach(({ name, value, options }) =>
          res.cookies.set(name, value, { ...options, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" }),
        );
        Object.entries(headers ?? {}).forEach(([k, v]) => res.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  if (!signedIn && (pathname.startsWith("/app") || pathname.startsWith("/admin"))) {
    const url = req.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = {
  // Ni fichiers statiques ni images optimisées : ils restent servis directement par le CDN.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|fonts/|robots.txt|sitemap.xml).*)"],
};
