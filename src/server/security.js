/**
 * Light origin check (Section 5.4, optional, on by default in config/settings.js).
 * The tool page and its API live on the same address, so a real student's
 * browser always sends the tool's own origin. Requests from other websites,
 * or simple scripts that send no Origin header, are refused.
 * HONEST NOTE: a determined person can fake this header. The real safety net is
 * the OpenAI spending limit, plus the rate limit.
 */
import "server-only";
import { env } from "./env.js";

export function getClientIp(request) {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export function isOriginAllowed(request, settings) {
  if (!settings.security.originCheck) return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    const o = new URL(origin);
    if (host && o.host === host) return true;
    if (o.hostname === "localhost" || o.hostname === "127.0.0.1") return true;
  } catch {
    return false;
  }
  return env.allowedOrigins().includes(origin.replace(/\/$/, ""));
}
