/**
 * Automatic backend checks (Section 3.5) and final clean-up.
 *
 * checkOutput()    -> problems found in the AI's answer. "issues" need a full
 *                     rewrite; "missing" keywords get a small targeted fix instead.
 * finalizeOutput() -> builds the final title/tags/description with safe fixes,
 *                     plus friendly warnings for the student.
 * Fixed by code (never worth a retry): title length, Title Case, exact first line,
 * tags (built with the breaking strategy), markdown symbols, AI-disclosure line.
 */
import { normalize, titleCase, containsPhrase } from "../lib/keywords.js";
import { buildTags } from "./tagBuilder.js";

const PLACEHOLDER_RE = /\[[A-Z][A-Z0-9 &/'’,.\-]{2,}\]/g;

/** Matches the AI's title keywords to the student's exact keywords. */
function resolveTitleKeywords(output, keywords) {
  const byNorm = new Map(keywords.map((k) => [normalize(k.keyword), k.keyword]));
  const valid = [];
  const invalid = [];
  const seen = new Set();
  for (const item of Array.isArray(output?.title_keywords) ? output.title_keywords : []) {
    const raw = typeof item === "string" ? item : item?.keyword;
    const key = normalize(raw);
    if (!key) continue;
    if (!byNorm.has(key)) {
      invalid.push(raw);
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push(byNorm.get(key));
  }
  return { valid, invalid };
}

function buildTitle(keywordList) {
  return keywordList.map((k) => titleCase(k)).join(", ");
}

/** Removes whole keywords from the end (broad / lowest value) until the title fits. */
function fitTitle(keywordList, max) {
  const list = [...keywordList];
  while (list.length > 1 && buildTitle(list).length > max) list.pop();
  return list;
}

function splitDescription(description) {
  const text = String(description || "").replace(/\r\n/g, "\n").trim();
  const lines = text.split("\n");
  const firstIdx = lines.findIndex((l) => l.trim());
  const firstLine = firstIdx >= 0 ? lines[firstIdx].trim() : "";
  const body = firstIdx >= 0 ? lines.slice(firstIdx + 1).join("\n") : "";
  return { text, firstLine, body };
}

function cleanMarkdown(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n");
}

/** Student keywords not yet written (exactly) in the description body. */
export function findMissingKeywords(description, keywords) {
  const { body } = splitDescription(description);
  return keywords.filter((k) => !containsPhrase(body, k.keyword)).map((k) => k.keyword);
}

/**
 * Returns { issues, missing }.
 * issues  = serious problems that need the AI to rewrite the listing.
 * missing = keywords absent from the description (fixed with a small targeted step
 *           unless so many are missing that a rewrite is better).
 */
export function checkOutput(output, ctx) {
  const { keywords } = ctx;
  const issues = [];

  const { valid, invalid } = resolveTitleKeywords(output, keywords);
  invalid.forEach((k) =>
    issues.push(
      `Title keyword "${k}" is not one of the student's keywords written exactly. Copy title keywords exactly from the student's list.`
    )
  );
  if (!valid.length) issues.push("title_keywords is empty. Build the title from the student's keywords.");

  const { body } = splitDescription(output?.description);
  const missing = body.trim() ? findMissingKeywords(output.description, keywords) : keywords.map((k) => k.keyword);
  if (body.trim().split(/\s+/).length < 80) {
    issues.push("The description is missing or far too short. Write the full description with every block.");
  } else if (missing.length > Math.max(3, Math.ceil(keywords.length * 0.6))) {
    // Only a few missing? A fast targeted step adds them later, no full rewrite needed.
    issues.push(
      `These student keywords are missing from the description body (write each exactly as given, inside natural sentences, never as a list): ${missing
        .map((m) => `"${m}"`)
        .join(", ")}`
    );
  }
  if (/listmagic/i.test(body)) issues.push("Do not mention ListMagic in the description.");

  return { issues, missing };
}

/**
 * Adds the extra keyword sentences to the blocks where they belong, so they read
 * naturally instead of forming one stuffed paragraph:
 *  - "perfect_for" -> end of the PERFECT FOR block
 *  - "benefits"    -> new lines in the WHY YOU WILL LOVE IT block
 *  - "overview"    -> after the product overview, at most 3 sentences per paragraph
 * Missing blocks fall back to the overview.
 * @param {{block:string, sentence:string}[]} items
 */
export function insertSentences(description, items) {
  if (!items.length) return description;
  const paras = String(description).trim().split(/\n\s*\n/);
  const isHeading = (line) => /^[^a-z]*[A-Z]{3}[^a-z]*$/.test(line.trim());
  const findBlock = (re) =>
    paras.findIndex((p, i) => i > 0 && isHeading(p.split("\n")[0]) && re.test(p.split("\n")[0]));

  const groups = { overview: [], benefits: [], perfect_for: [] };
  for (const it of items) (groups[it.block] || groups.overview).push(it.sentence);

  const perfectIdx = findBlock(/PERFECT FOR/);
  if (perfectIdx >= 0 && groups.perfect_for.length) {
    paras[perfectIdx] = `${paras[perfectIdx].trimEnd()}\n${groups.perfect_for.join(" ")}`;
  } else groups.overview.push(...groups.perfect_for);

  const benefitIdx = findBlock(/LOVE|WHY/);
  if (benefitIdx >= 0 && groups.benefits.length) {
    paras[benefitIdx] = `${paras[benefitIdx].trimEnd()}\n${groups.benefits.join("\n")}`;
  } else groups.overview.push(...groups.benefits);

  if (groups.overview.length) {
    // Insert after the last plain paragraph before the first heading block (the overview).
    let firstHeading = paras.findIndex((p, i) => i > 0 && isHeading(p.split("\n")[0]));
    if (firstHeading < 0) firstHeading = paras.length - 1;
    const at = Math.max(1, firstHeading);
    const chunks = [];
    for (let i = 0; i < groups.overview.length; i += 3) chunks.push(groups.overview.slice(i, i + 3).join(" "));
    paras.splice(at, 0, ...chunks);
  }
  return paras.join("\n\n");
}

/** Applies safe automatic fixes and collects warnings for the student. */
export function finalizeOutput(output, ctx) {
  const { keywords, settings, aiDisclosure } = ctx;
  const { titleMaxChars } = settings.etsy;
  const warnings = [];

  // ----- Title: exact student keywords, Title Case, within the limit -----
  let { valid } = resolveTitleKeywords(output, keywords);
  if (!valid.length) valid = keywords.map((k) => k.keyword).slice(0, 5);
  const titleKeywords = fitTitle(valid, titleMaxChars); // removes whole keywords, never cuts one
  if (buildTitle(titleKeywords).length > titleMaxChars) {
    warnings.push("Your main keyword is longer than Etsy's 140 character title limit. Please choose a shorter keyword.");
  }
  const title = buildTitle(titleKeywords);

  // ----- Tags (breaking strategy, see tagBuilder.js) -----
  const tags = buildTags(titleKeywords, output?.tag_keyword_priority, keywords, settings.etsy);
  if (tags.length < settings.etsy.tagCount) {
    warnings.push(
      `Only ${tags.length} tags could be made from your keywords without inventing new ones. Add more researched keywords to fill all ${settings.etsy.tagCount} tags.`
    );
  }

  // ----- Description -----
  let { text, firstLine, body } = splitDescription(cleanMarkdown(String(output?.description || "")));
  // The first line is replaced by the exact final title. If the AI's first line
  // is real content (not a title), keep it and put the title above it.
  if (normalize(firstLine) !== normalize(title) && !looksLikeTitle(firstLine)) body = text;
  body = body.replace(/^\n+/, "");

  // AI-disclosure line (Section 4.4 block 12).
  const disclosure = settings.description.aiDisclosureText;
  if (aiDisclosure && disclosure && !body.includes(disclosure)) {
    const paragraphs = body.split(/\n\s*\n/);
    paragraphs[0] = `${paragraphs[0].trim()} ${disclosure}`.trim();
    body = paragraphs.join("\n\n");
  } else if (!aiDisclosure && disclosure && body.includes(disclosure)) {
    body = body.replace(disclosure, "").replace(/ {2,}/g, " ");
  }

  const description = `${title}\n\n${body.trim()}`.replace(/\n{3,}/g, "\n\n");

  const missing = keywords.filter((k) => !containsPhrase(body, k.keyword)).map((k) => k.keyword);
  if (missing.length) {
    warnings.push(
      `These keywords are not in the description yet, add them in a natural sentence: ${missing.join(", ")}`
    );
  }

  const placeholders = [...new Set(description.match(PLACEHOLDER_RE) || [])];
  return {
    title,
    titleKeywords,
    tags,
    description,
    placeholders,
    warnings,
    wordCount: description.split(/\s+/).filter(Boolean).length,
  };
}

/** A first line made of comma-separated phrases with no sentence ending is treated as a title line. */
function looksLikeTitle(line) {
  return (line.match(/,/g) || []).length >= 1 && !/[.!?]$/.test(line) && line.length <= 200;
}
