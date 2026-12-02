/**
 * Reads secrets from environment variables (.env locally, Vercel settings online).
 * Supports the names already in your .env plus the common alternatives.
 */
import "server-only";

const pick = (...names) => {
  for (const n of names) {
    const v = process.env[n];
    if (v && v.trim()) return v.trim();
  }
  return "";
};

export const env = {
  claudeKey: () => pick("CLAUDE_AI_API_KEY", "ANTHROPIC_API_KEY", "CLAUDE_API_KEY"),
  mongoUri: () => pick("MONGODB", "MONGODB_URI", "MONGO_URL"),
  systemeKey: () => pick("SYSTEM_IO_API_KEY", "SYSTEME_IO_API_KEY", "SYSTEME_API_KEY"),
  courseIds: () =>
    pick("SYSTEME_COURSE_IDS")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  // Secret used to sign student access passes. If not set, one is derived from your
  // Systeme.io key (changing either key logs everyone out, they just re-enter their email).
  accessSecret: () => pick("ACCESS_TOKEN_SECRET"),
  allowedOrigins: () =>
    pick("ALLOWED_ORIGINS")
      .split(",")
      .map((s) => s.trim().replace(/\/$/, ""))
      .filter(Boolean),
};
