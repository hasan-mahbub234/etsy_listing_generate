/**
 * Generous per-IP rate limit (Section 5.4). Invisible to normal students,
 * stops scripts and bots. Limits are set in config/settings.js.
 *
 * Uses MongoDB so the limit works across all Vercel servers. If MongoDB is not
 * configured or unreachable, a simple in-memory limit is used instead, so the
 * tool never breaks because of the database.
 * IP addresses are stored only as a one-way hash, and records delete themselves.
 */
import "server-only";
import crypto from "node:crypto";
import { getDb } from "./mongo.js";

const memory = new Map();
let indexReady = null;

function hashIp(ip) {
  return crypto.createHash("sha256").update(`listmagic:${ip}`).digest("hex").slice(0, 32);
}

function windows(limits, now) {
  const minute = Math.floor(now / 60_000);
  const hour = Math.floor(now / 3_600_000);
  return [
    { key: `m:${minute}`, limit: limits.perMinute, expires: (minute + 2) * 60_000 },
    { key: `h:${hour}`, limit: limits.perHour, expires: (hour + 2) * 3_600_000 },
  ];
}

async function hitMongo(id, wins) {
  const db = await getDb();
  if (!db) throw new Error("no-db");
  const col = db.collection("rate_limits");
  if (!indexReady) {
    indexReady = col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch((e) => {
      indexReady = null;
      throw e;
    });
  }
  await indexReady;
  const results = await Promise.all(
    wins.map((w) =>
      col.findOneAndUpdate(
        { _id: `${id}:${w.key}` },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(w.expires) } },
        { upsert: true, returnDocument: "after" }
      )
    )
  );
  return results.map((doc, i) => (doc?.count ?? 1) <= wins[i].limit);
}

function hitMemory(id, wins, now) {
  if (memory.size > 5000) {
    for (const [k, v] of memory) if (v.expires < now) memory.delete(k);
  }
  return wins.map((w) => {
    const k = `${id}:${w.key}`;
    const entry = memory.get(k) || { count: 0, expires: w.expires };
    entry.count += 1;
    memory.set(k, entry);
    return entry.count <= w.limit;
  });
}

/**
 * Returns true if this IP may continue.
 * @param limits  { perMinute, perHour } (defaults to the generation limits)
 * @param scope   separate counters per action, e.g. "gen" or "access"
 */
export async function checkRateLimit(ip, settings, limits = settings.rateLimit, scope = "gen") {
  if (!settings.rateLimit.enabled) return true;
  const now = Date.now();
  const id = `${scope}:${hashIp(ip || "unknown")}`;
  const wins = windows(limits, now);
  let allowed;
  try {
    allowed = await hitMongo(id, wins);
  } catch (err) {
    if (err.message !== "no-db") console.warn("[rate-limit] MongoDB unavailable, using memory:", err.message);
    allowed = hitMemory(id, wins, now);
  }
  return allowed.every(Boolean);
}
