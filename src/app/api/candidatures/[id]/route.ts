import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { applicationStatusSchema, uuidParam } from "@/lib/validation";
import { supabaseServer } from "@/lib/supabase/server";

/** Changer le statut d'une candidature (utilisé par l'interface optimiste). RLS limite à ses propres lignes. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const id = uuidParam.parse((await ctx.params).id);
    const { status } = applicationStatusSchema.parse(await req.json());
    const supabase = await supabaseServer();
    const { data, error } = await supabase
      .from("applications")
      .update({ status } as never)
      .eq("id", id)
      .select("id,status")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, "Introuvable");
    return NextResponse.json(data);
  } catch (err) {
    return handleError("candidature.status", err);
  }
}
