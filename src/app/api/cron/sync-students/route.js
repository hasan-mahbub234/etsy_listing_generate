/**
 * GET /api/cron/sync-students
 * Copies every enrollment of your course(s) from Systeme.io into MongoDB.
 * Vercel runs it once a day (see vercel.json). Protected by CRON_SECRET:
 * Vercel sends "Authorization: Bearer <CRON_SECRET>" automatically.
 */
import { NextResponse } from "next/server";
import settings from "../../../../../config/settings.js";
import { syncStudents } from "@/server/students";
import { env } from "@/server/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const courseIds = env.courseIds().length ? env.courseIds() : settings.access.courseIds;
    const result = await syncStudents(courseIds);
    console.info("[sync-students]", result);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[sync-students] failed:", err?.message);
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
