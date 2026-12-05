import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError } from "@/lib/http";
import { offersQuerySchema } from "@/lib/validation";
import { listMyOffers } from "@/lib/queries";
import { enforceRateLimit } from "@/lib/rate-limit";

/** GET /api/offres?q=&grade=&cursor=&limit= — paginé (20 par défaut, 50 max). */
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit("api", user.id);
    const params = offersQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
    return NextResponse.json(await listMyOffers(params));
  } catch (err) {
    return handleError("offres.list", err);
  }
}
