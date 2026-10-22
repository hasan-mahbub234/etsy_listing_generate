/**
 * POST /api/access   { email }   (email-only student login)
 * Looks the email up in the MongoDB students list (kept in sync with Systeme.io).
 * New buyers not synced yet are checked live with Systeme.io and saved.
 * Success -> { ok: true, token, email, name, expiresAt }  (the page stores the token)
 */
import { NextResponse } from "next/server";
import settings from "../../../../config/settings.js";
import { loginStudent } from "@/server/students";
import { createAccessToken } from "@/server/accessToken";
import { checkRateLimit } from "@/server/rateLimit";
import { getClientIp, isOriginAllowed } from "@/server/security";
import { env } from "@/server/env";
import { MESSAGES } from "@/server/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function fail(message, status, code) {
  return NextResponse.json({ ok: false, error: message, code }, { status });
}

export async function POST(request) {
  if (!isOriginAllowed(request, settings)) return fail(MESSAGES.forbidden, 403);

  const { access } = settings;
  const allowed = await checkRateLimit(
    getClientIp(request),
    settings,
    { perMinute: access.verifyPerMinute, perHour: access.verifyPerHour },
    "access"
  );
  if (!allowed) return fail(MESSAGES.accessTooMany, 429);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail(MESSAGES.badEmail, 400);
  }
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return fail(MESSAGES.badEmail, 400);

  // Access check switched off in config/settings.js: unlock everyone.
  if (!access.enabled) {
    const pass = createAccessToken(email, null, access.sessionHours);
    return NextResponse.json({ ok: true, email, ...pass });
  }

  const courseIds = env.courseIds().length ? env.courseIds() : access.courseIds;
  const result = await loginStudent(email, courseIds, access.recheckHours);
  if (!result.ok) {
    return result.reason === "NOT_ENROLLED"
      ? fail(MESSAGES.notEnrolled, 403, "NOT_ENROLLED")
      : fail(MESSAGES.accessUnavailable, 503, "CHECK_FAILED");
  }
  const { student } = result;
  const pass = createAccessToken(email, student.systemeContactId ?? null, access.sessionHours);
  return NextResponse.json({ ok: true, email, name: student.firstName || "", ...pass });
}
