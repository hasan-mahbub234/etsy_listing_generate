/**
 * ============================================================
 *  LISTMAGIC SETTINGS — the ONE place to change how the tool works
 * ============================================================
 * This file contains no secrets (API keys live in .env / Vercel only),
 * so it is safe for the browser to read the limits below.
 * After changing a value: save, then redeploy (Vercel redeploys automatically
 * when you push to GitHub).
 */

const settings = {
  // ---------- AI model ----------
  ai: {
    model: "gpt-4o-mini", // OpenAI model used to write the listing
    temperature: 0.3, // low = follows the method closely, high = more creative
    maxTokens: 2500, // maximum length of the AI answer
    imageDetail: "low", // "low" (cheaper, enough to see the product) or "high"
    maxRetries: 2, // extra attempts when the automatic checks fail
    timeoutMs: 60000, // give up on one OpenAI call after 60 seconds
    // OpenAI prices in US$ per 1 million tokens (gpt-4o-mini), only used for the cost log.
    pricePerMillion: { input: 0.15, cachedInput: 0.075, output: 0.6 },
  },

  // ---------- Etsy limits (do not change unless Etsy changes them) ----------
  etsy: {
    titleMaxChars: 140,
    tagCount: 13,
    tagMaxChars: 20,
  },

  // ---------- Input limits ----------
  inputs: {
    keywordsMaxChars: 3000, // keywords box character limit
    maxKeywords: 40, // maximum number of keyword lines accepted
    extraInfoMaxChars: 1500, // Extra Information box character limit (Section 5.1)
    photoRequired: false, // true = students must upload a photo before generating
    photoMaxUploadMB: 10, // largest original photo a student can pick
    photoResizeMaxPx: 1024, // photo is shrunk in the browser to this size
    photoMaxSendKB: 3000, // largest photo the server accepts after resizing
  },

  // ---------- Description ----------
  description: {
    // Exact sentence added when the student switches on the AI-disclosure toggle.
    aiDisclosureText: "This listing description was written with the help of AI tools.",
  },

  // ---------- Student access (only enrolled students can use the tool) ----------
  access: {
    enabled: true, // false = anyone with the page can use the tool
    // Systeme.io course IDs that unlock the tool. Empty [] = any active enrollment in your school.
    // Find your IDs with: npm run systeme:courses   (or set SYSTEME_COURSE_IDS in .env / Vercel)
    courseIds: ["678507"], // THE LISTMAGIC RANKING SYSTEM
    sessionHours: 24, // how long a login lasts before a quiet re-check (student does nothing)
    recheckHours: 24, // re-confirm a saved student with Systeme.io when their record is older than this
    verifyPerMinute: 10, // login attempts allowed per IP address per minute (stops email guessing)
    verifyPerHour: 60, // login attempts allowed per IP address per hour
  },

  // ---------- Background safeguards (Section 5.4) ----------
  rateLimit: {
    enabled: true,
    perMinute: 8, // generations allowed per student per minute (anti-bot, never reached by normal use)
    perHour: 80, // generations allowed per student per hour
  },
  security: {
    // Only accept API calls sent from the tool's own page (plus ALLOWED_ORIGINS in .env).
    // A light barrier only: it stops other websites, not a determined person.
    originCheck: true,
  },

  // ---------- Branding ----------
  brand: {
    logoPath: "/logo.png", // your logo file in the public folder
    toolName: "ListMagic Ai Listing Optimizer",
    tagline: "Etsy optimized listing to rank on page 1",
    footer: "Powered by ListMagic",
  },
};

export default settings;
