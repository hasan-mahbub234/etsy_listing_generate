/**
 * Signed "access pass" given to a browser after its email is verified as an
 * enrolled student. It cannot be forged without the server secret.
 * Format: base64url(JSON payload) + "." + base64url(HMAC-SHA256 signature)
 */
import "server-only";
import crypto from "node:crypto";
import { env } from "./env.js";

function secret() {
  const own = env.accessSecret();
  if (own) return own;
  const base = env.systemeKey() || env.claudeKey();
  if (!base) throw new Error("No secret available to sign access passes");
  return crypto.createHash("sha256").update(`listmagic-access:${base}`).digest("hex");
}

const b64 = (buf) => Buffer.from(buf).toString("base64url");
const sign = (data) => b64(crypto.createHmac("sha256", secret()).update(data).digest());

/** Creates a pass for this email, valid for `hours`. */
export function createAccessToken(email, contactId, hours) {
  const exp = Date.now() + hours * 3_600_000;
  const payload = b64(JSON.stringify({ e: email, c: contactId, exp }));
  return { token: `${payload}.${sign(payload)}`, expiresAt: exp };
}

/** Returns { email, contactId } if the pass is genuine and not expired, else null. */
export function verifyAccessToken(token) {
  if (typeof token !== "string" || token.length > 2000 || !token.includes(".")) return null;
  const [payload, signature] = token.split(".");
  try {
    const expected = Buffer.from(sign(payload));
    const given = Buffer.from(signature || "");
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data?.e || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return { email: data.e, contactId: data.c ?? null };
  } catch {
    return null;
  }
}
