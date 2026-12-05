import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runJobs, scheduleRecurring } from "@/lib/jobs";
import { requireEnv } from "@/lib/env";
import { handleError } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

function authorized(req: Request) {
  const given = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "");
  const expected = Buffer.from(requireEnv("CRON_SECRET"));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Appelé chaque minute par la fonction planifiée Netlify (netlify/functions/cron-jobs.mts). */
export async function POST(req: Request) {
  try {
    if (!authorized(req)) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    if (new URL(req.url).searchParams.get("daily") === "1") await scheduleRecurring();
    return NextResponse.json(await runJobs(10));
  } catch (err) {
    return handleError("jobs.run", err);
  }
}
