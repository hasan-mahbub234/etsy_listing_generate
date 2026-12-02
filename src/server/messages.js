/** Friendly messages shown to students (Section 5.5). Edit wording here. */
export const MESSAGES = {
  rateLimited: "Too many requests, please wait a moment.",
  busy: "Server busy, please try again shortly.",
  generic: "Something went wrong, please try again.",
  noKeywords: "Please add your researched keywords first.",
  tooLongKeywords: "Your keywords are too long. Please shorten the list and try again.",
  tooManyKeywords: (max) => `Please use ${max} keywords or fewer.`,
  sentenceKeywords: (example) =>
    `"${example}" looks like a sentence, not a researched keyword. Put one keyword per line in the keywords box, and product details in the Extra Information box.`,
  tooFewKeywords: (min) =>
    `Please add at least ${min} researched keywords. The title needs a main, secondary, long-tail, relevant and broad keyword.`,
  tooLongExtra: (max) => `The Extra Information box is limited to ${max} characters.`,
  photoRequired: "Please upload your main product photo.",
  badPhoto: "That photo could not be read. Please upload a JPG, PNG or WEBP image.",
  photoTooLarge: "That photo is too large. Please upload a smaller image.",
  forbidden: "This tool can only be used from the course page.",
  needAccess: "Please log in with your student email to use the tool.",
  badEmail: "Please enter a valid email address.",
  notEnrolled:
    "We couldn't find an active course enrollment for this email. Please use the same email you used to buy the course.",
  accessUnavailable: "We couldn't check your access right now, please try again in a moment.",
  accessTooMany: "Too many attempts, please wait a few minutes and try again.",
  notConfigured: "The tool is not set up yet (missing API key). Please contact the course owner.",
};
