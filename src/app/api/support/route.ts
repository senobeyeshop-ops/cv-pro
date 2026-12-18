import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { assertSupportBudget, completeSupport } from "@/lib/ai";
import { clientIp, handleError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { runAgent } from "@/lib/support/agent";
import { fiche } from "@/lib/support/fiches";
import { buildCarte } from "@/lib/support/server";
import { supportChatSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Agent de support du site, ouvert aux visiteurs et aux membres.
 * L'identité vient de la session. La conversation n'est pas enregistrée : le navigateur renvoie les derniers messages.
 * En cas d'erreur, la bulle du site revient aux réponses par mots-clés.
 */
export async function POST(req: Request) {
  try {
    const user = await currentUser();
    await enforceRateLimit("support", user?.id ?? clientIp(req));
    const { messages } = supportChatSchema.parse(await req.json().catch(() => null));
    await assertSupportBudget();
    const reply = await runAgent(messages, {
      complete: completeSupport,
      fiche,
      carte: user ? (kind) => buildCarte(user.id, kind) : null,
    });
    return NextResponse.json({ ...reply, connected: Boolean(user) });
  } catch (err) {
    return handleError("support.chat", err);
  }
}
