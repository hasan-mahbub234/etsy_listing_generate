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
    model: "claude-haiku-5-5", // Claude model used to write the listing
    // How hard the model thinks before answering: "low" | "medium" | "high".
    // Higher = follows the rules more carefully, but slower and a little more expensive.
    // (Claude Haiku 5.5 does not accept a "temperature" setting; this replaces it.)
    effort: "low",
    // false = no hidden "thinking" before the answer: about 2x faster and cheaper.
    // The title and tags are built by code anyway, so the AI only writes the description.
    // Set to true if descriptions ever get worse (slower, more expensive).
    thinking: false,
    maxTokens: 16000, // maximum length of the AI answer (includes its thinking, so keep it generous)
    maxRetries: 2, // extra attempts when the automatic checks fail (rarely needed)
    keywordFixPasses: 1, // small extra calls that add keywords missing from the description
    timeoutMs: 90000, // give up on one Claude call after 90 seconds
    // Claude Haiku 5.5 prices in US$ per 1 million tokens, only used for the cost log.
    pricePerMillion: { input: 0.1, cacheRead: 0.01, cacheWrite: 0.125, output: 0.5 },
  },

  // ---------- Etsy limits (do not change unless Etsy changes them) ----------
  etsy: {
    titleMinChars: 134, // titles shorter than this are rebuilt (addendum 3.2 / 3.5)
    titleMaxChars: 140,
    tagCount: 13,
    tagMaxChars: 20,
  },

  // ---------- Input limits ----------
  inputs: {
    keywordsMaxChars: 3000, // keywords box character limit
    minKeywords: 1, // the Generate button stays locked until this many keywords are entered (1 = no minimum)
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

  // ---------- Training banner (the card under the tool) ----------
  training: {
    enabled: true, // false = hide the card
    image: "/training-banner.jpg", // replace public/training-banner.jpg to change the picture
    // Text of the card. Words inside [brackets] are shown in purple.
    text: "ListMagic Ranking System. Rank on page 1 in [7 days] organically. [Guaranteed!]",
    buttonText: "Watch Training",
    buttonLink: "https://www.listmagic.store/training",
  },
};

export default settings;
