import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";

const schema = z.object({
  name: z.enum(["LCP", "INP", "CLS", "FCP", "TTFB"]),
  value: z.number().finite().min(0).max(120_000),
  rating: z.enum(["good", "needs-improvement", "poor"]).optional(),
  path: z.string().max(200).regex(/^\//),
  connection: z.string().max(20).optional(),
});

/** Réception des Core Web Vitals (perf 30). Silencieux en cas d'erreur : la mesure ne doit jamais gêner l'utilisateur. */
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get("content-length") ?? 0) > 2048) return new NextResponse(null, { status: 413 });
    await enforceRateLimit("api", clientIp(req));
    const v = schema.parse(await req.json());
    // On retire les identifiants des chemins (/app/candidatures/<uuid> → /app/candidatures/:id)
    const path = v.path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ":id").split("?")[0];
    await supabaseAdmin().from("web_vitals").insert({ ...v, path } as never);
  } catch {
    /* ignoré */
  }
  return new NextResponse(null, { status: 204 });
}
