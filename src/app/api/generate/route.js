/**
 * POST /api/generate
 * Receives { keywords, extraInfo, aiDisclosure, image } from the page and
 * returns { title, tags, tagsCsv, description, placeholders, warnings }.
 * All Claude calls happen here, on the server. The API key never reaches the browser.
 */
import { NextResponse } from "next/server";
import settings from "../../../../config/settings.js";
import { findSentenceLike, parseKeywords } from "@/lib/keywords";
import { generateListing } from "@/server/generateListing";
import { checkRateLimit } from "@/server/rateLimit";
import { getClientIp, isOriginAllowed } from "@/server/security";
import { MESSAGES } from "@/server/messages";
import { verifyAccessToken } from "@/server/accessToken";
import { isStudentActive, recordGeneration } from "@/server/students";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120; // seconds (retries can take a while)

const IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function fail(message, status) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export async function POST(request) {
  // 1) Light origin check.
  if (!isOriginAllowed(request, settings)) return fail(MESSAGES.forbidden, 403);

  // 2) Only logged-in, still-enrolled students (login pass from /api/access).
  let student = null;
  if (settings.access.enabled) {
    const auth = request.headers.get("authorization") || "";
    student = verifyAccessToken(auth.replace(/^Bearer\s+/i, ""));
    if (!student || !(await isStudentActive(student.email))) {
      return NextResponse.json({ ok: false, error: MESSAGES.needAccess, code: "AUTH_REQUIRED" }, { status: 401 });
    }
  }

  // 2b) Request size guard (photo is resized in the browser, so this is generous).
  const length = Number(request.headers.get("content-length") || 0);
  const maxBody = settings.inputs.photoMaxSendKB * 1024 * 1.4 + 50_000;
  if (length > maxBody) return fail(MESSAGES.photoTooLarge, 413);

  // 3) Anti-bot speed limit: counted per logged-in student (per IP only when login is off),
  //    so students sharing an internet connection or mobile network never affect each other.
  const rateKey = student ? `student:${student.email}` : getClientIp(request);
  const allowed = await checkRateLimit(rateKey, settings);
  if (!allowed) return fail(MESSAGES.rateLimited, 429);

  // 4) Read and validate inputs.
  let body;
  try {
    body = await request.json();
  } catch {
    return fail(MESSAGES.generic, 400);
  }

  const keywordsRaw = typeof body.keywords === "string" ? body.keywords : "";
  const extraInfo = typeof body.extraInfo === "string" ? body.extraInfo.trim() : "";
  const aiDisclosure = body.aiDisclosure === true;
  const image = typeof body.image === "string" && body.image ? body.image : null;

  if (!keywordsRaw.trim()) return fail(MESSAGES.noKeywords, 400);
  if (keywordsRaw.length > settings.inputs.keywordsMaxChars) return fail(MESSAGES.tooLongKeywords, 400);
  if (extraInfo.length > settings.inputs.extraInfoMaxChars) {
    return fail(MESSAGES.tooLongExtra(settings.inputs.extraInfoMaxChars), 400);
  }

  const keywords = parseKeywords(keywordsRaw);
  if (!keywords.length) return fail(MESSAGES.noKeywords, 400);
  const sentences = findSentenceLike(keywords);
  if (sentences.length) return fail(MESSAGES.sentenceKeywords(sentences[0].slice(0, 80)), 400);
  if (keywords.length < (settings.inputs.minKeywords || 1)) {
    return fail(MESSAGES.tooFewKeywords(settings.inputs.minKeywords), 400);
  }
  if (keywords.length > settings.inputs.maxKeywords) {
    return fail(MESSAGES.tooManyKeywords(settings.inputs.maxKeywords), 400);
  }

  if (!image && settings.inputs.photoRequired) return fail(MESSAGES.photoRequired, 400);
  if (image) {
    if (!IMAGE_RE.test(image)) return fail(MESSAGES.badPhoto, 400);
    const bytes = Math.floor((image.length - image.indexOf(",") - 1) * 0.75);
    if (bytes > settings.inputs.photoMaxSendKB * 1024) return fail(MESSAGES.photoTooLarge, 413);
  }

  // 5) Generate.
  try {
    const result = await generateListing({ keywords, extraInfo, aiDisclosure, imageDataUrl: image, settings });
    if (student) await recordGeneration(student.email);
    return NextResponse.json({
      ok: true,
      title: result.title,
      tags: result.tags,
      tagsCsv: result.tags.join(", "),
      description: result.description,
      placeholders: result.placeholders,
      warnings: result.warnings,
      keywordCount: keywords.length,
    });
  } catch (err) {
    console.error("[generate] error:", err?.status || "", err?.code || "", err?.message);
    if (err?.code === "NOT_CONFIGURED") return fail(MESSAGES.notConfigured, 500);
    const status = err?.status;
    // 429 = Claude rate limit, 5xx/529 = Claude overloaded, or the call timed out / lost connection.
    if (
      status === 429 ||
      (status >= 500 && status < 600) ||
      err?.name === "APIConnectionTimeoutError" ||
      err?.name === "APIConnectionError"
    ) {
      return fail(MESSAGES.busy, 503);
    }
    return fail(MESSAGES.generic, 500);
  }
}

export function GET() {
  return NextResponse.json({ ok: true, service: "ListMagic Ai Listing Optimizer" });
}
