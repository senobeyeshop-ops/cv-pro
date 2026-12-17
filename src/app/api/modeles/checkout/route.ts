import { requireUser } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { templateCheckoutSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * Achat d'un modèle Premium à l'unité ou du pack.
 * L'achat à l'unité passait par PayTech, qui a été retiré : il est indisponible
 * tant qu'il n'est pas branché sur Wave. Les modèles Premium restent inclus dans l'abonnement Pro.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit("checkout", user.id);
    templateCheckoutSchema.parse(await req.json());
    throw new HttpError(
      503,
      "L'achat de modèles à l'unité est momentanément indisponible. Passe Pro depuis la page Abonnement (Wave ou Orange Money) pour débloquer tous les modèles.",
    );
  } catch (err) {
    return handleError("template_checkout", err);
  }
}
