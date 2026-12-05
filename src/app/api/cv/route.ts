import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleError, HttpError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { inspectCvFile, safeFileName, MAX_CV_BYTES } from "@/lib/cv-file";
import { supabaseAdmin } from "@/lib/supabase/server";
import { enqueue } from "@/lib/jobs";

export const runtime = "nodejs";

/** Dépôt du CV : taille + vraie signature du fichier contrôlées, rangé dans le dossier privé de l'utilisateur. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await enforceRateLimit("upload", user.id);

    const len = Number(req.headers.get("content-length") ?? 0);
    if (len > MAX_CV_BYTES + 64 * 1024) throw new HttpError(413, "10 Mo maximum");

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Aucun fichier reçu");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = inspectCvFile(file, bytes);

    const id = crypto.randomUUID();
    const path = `${user.id}/${id}.${type.ext}`;
    const db = supabaseAdmin();
    const up = await db.storage.from("cvs").upload(path, bytes, { contentType: type.mime, upsert: false });
    if (up.error) throw up.error;

    const { error } = await db.from("cvs").insert({
      id,
      user_id: user.id,
      storage_path: path,
      file_name: safeFileName(file.name),
      mime_type: type.mime,
      size_bytes: bytes.byteLength,
    } as never);
    if (error) {
      await db.storage.from("cvs").remove([path]);
      throw error;
    }
    await enqueue("parse_cv", { cvId: id }, { dedupeKey: `parse:${id}` });

    // 202 : accepté, l'analyse se fait en arrière-plan
    return NextResponse.json({ id, status: "uploaded" }, { status: 202 });
  } catch (err) {
    return handleError("cv.upload", err);
  }
}
