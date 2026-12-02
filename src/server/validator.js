/**
 * Automatic backend checks (Section 3.5) and final clean-up.
 *
 * checkOutput()    -> problems found in the AI's answer. "issues" need a full
 *                     rewrite; "missing" keywords get a small targeted fix instead.
 * finalizeOutput() -> builds the final title/tags/description with safe fixes,
 *                     plus friendly warnings for the student.
 * Fixed by code (never worth a retry): Title Case, exact first line,
 * tags (built with the breaking strategy), markdown symbols, AI-disclosure line.
 * Title: built by planTitle() to 134-140 characters with at least one broad keyword
 * (addendum 3.2 / 3.5), using only whole, unchanged student keywords.
 */
import { normalize, titleCase, containsPhrase } from "../lib/keywords.js";
import { buildTags } from "./tagBuilder.js";

/** Text that talks to the student or about the inputs; it must never appear in a buyer-facing description. */
const META_RE =
  /note to (the )?(student|seller)|\bthe student\b|extra information|\b(the|this) (photo|image|picture) (shows|above|below|you)|(shown|seen|visible) in the (photo|image|picture)|\bkeywords? (you|provided|supplied)/i;

const PLACEHOLDER_RE = /\[[A-Z][A-Z0-9 &/'’,.\-]{2,}\]/g;

const ROLE_ORDER = { main: 0, secondary: 1, long_tail: 2, relevant: 3, broad: 4 };

/** Matches the AI's title keywords to the student's exact keywords. Returns [{ keyword, role }]. */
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
    const role = ROLE_ORDER[item?.role] !== undefined ? item.role : "relevant";
    valid.push({ keyword: byNorm.get(key), role });
  }
  return { valid, invalid };
}

/** Student keywords (exact wording) listed by the AI, in the AI's order. Unknown entries are ignored. */
function resolveList(list, keywords) {
  const byNorm = new Map(keywords.map((k) => [normalize(k.keyword), k.keyword]));
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const kw = byNorm.get(normalize(raw));
    if (kw && !out.includes(kw)) out.push(kw);
  }
  return out;
}

/**
 * The student's broad keywords: the ones the AI marked as broad, plus any keyword it used
 * with the "broad" role. If the AI marked none, gift keywords count as broad
 * (the course's broad examples are gift and occasion keywords).
 */
function findBroadKeywords(output, keywords, titleItems) {
  const broad = new Set(resolveList(output?.broad_keywords, keywords).map(normalize));
  titleItems.filter((i) => i.role === "broad").forEach((i) => broad.add(normalize(i.keyword)));
  if (!broad.size) keywords.filter((k) => /\bgifts?\b/i.test(k.keyword)).forEach((k) => broad.add(normalize(k.keyword)));
  return broad;
}

function buildTitle(keywordList) {
  return keywordList.map((k) => titleCase(k)).join(", ");
}

/** Compares two score arrays item by item: the first difference decides. */
function isBetter(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

const containsWhole = (big, small) => (" " + normalize(big) + " ").includes(" " + normalize(small) + " ");

/**
 * Chooses the title keywords (addendum 3.2):
 * - 134 to 140 characters (140 preferred, then 138, 136, 134), never over 140
 * - at least one broad keyword whenever the student supplied one
 * - cluster order: main, secondary, long-tail, relevant, broad
 * - whole keywords only, never cut, never repeated, no filler
 * Starts from the AI's cluster. If it is too short, too long or has no broad keyword,
 * it tries every combination of the AI's keywords plus the most relevant other keywords
 * and keeps the best one. Returns { list, ok, reason }.
 */
export function planTitle(output, keywords, etsy) {
  const { titleMinChars: min, titleMaxChars: max } = etsy;
  let { valid } = resolveTitleKeywords(output, keywords);
  if (!valid.length) valid = keywords.slice(0, 5).map((k, i) => ({ keyword: k.keyword, role: i ? "relevant" : "main" }));
  const broad = findBroadKeywords(output, keywords, valid);
  const isBroad = (kw) => broad.has(normalize(kw));
  const needBroad = broad.size > 0;

  // The AI's own choice, in cluster order.
  const aiItems = [...valid].sort((x, y) => ROLE_ORDER[x.role] - ROLE_ORDER[y.role]);
  const aiList = aiItems.map((i) => i.keyword);
  const aiTitle = buildTitle(aiList);
  if (aiTitle.length >= min && aiTitle.length <= max && (!needBroad || aiList.some(isBroad))) {
    return { list: aiList, ok: true };
  }

  // Candidates: the AI's keywords (main stays first), then every other keyword in the AI's
  // relevance order, then any keyword the AI did not rank. Up to 16 candidates = every
  // combination is tried (65,536, a few milliseconds), so asking the AI again cannot do better.
  const main = aiItems.find((i) => i.role === "main") || aiItems[0];
  const used = new Set(aiList.map(normalize));
  const priority = resolveList(output?.tag_keyword_priority, keywords).filter((k) => !used.has(normalize(k)));
  const extra = [...priority, ...keywords.map((k) => k.keyword)];
  const pool = [];
  const seen = new Set([normalize(main.keyword)]);
  for (const it of aiItems) {
    if (it === main) continue;
    seen.add(normalize(it.keyword));
    pool.push({ keyword: it.keyword, rank: ROLE_ORDER[it.role], fromAi: true, broad: it.role === "broad" || isBroad(it.keyword) });
  }
  extra.forEach((kw, idx) => {
    if (seen.has(normalize(kw)) || pool.length >= 16) return;
    seen.add(normalize(kw));
    pool.push({ keyword: kw, rank: 3 + idx / 100, fromAi: false, broad: isBroad(kw) });
  });

  const mainLen = titleCase(main.keyword).length;
  let best = null;
  const total = 1 << pool.length;
  for (let mask = 0; mask < total; mask++) {
    let len = mainLen;
    const picked = [];
    for (let i = 0; i < pool.length && len <= max; i++) {
      if (mask & (1 << i)) {
        picked.push(pool[i]);
        len += 2 + pool[i].keyword.length;
      }
    }
    if (len > max) continue;
    if (needBroad && !picked.some((p) => p.broad)) continue;
    // Avoid added keywords that only repeat another title keyword ("Meal Planner" inside "Weekly Meal Planner").
    const all = [main.keyword, ...picked.map((p) => p.keyword)];
    const overlaps = picked.filter((p) => !p.fromAi && all.some((o) => o !== p.keyword && containsWhole(o, p.keyword))).length;

    const score = [
      len >= min ? 1 : 0, // inside 134-140
      -overlaps, // fewest repeated phrases
      picked.filter((p) => p.fromAi).length, // keep the AI's (most relevant) cluster
      len, // then the longest: 140 > 138 > 136 > 134
      -picked.reduce((sum, p) => sum + p.rank, 0), // then the most relevant additions
    ];
    if (!best || isBetter(score, best.score)) best = { score, picked };
  }

  if (!best) return { list: [main.keyword], ok: false, reason: "too_long" };
  const nonBroad = best.picked.filter((p) => !p.broad).sort((x, y) => x.rank - y.rank);
  const broadItems = best.picked.filter((p) => p.broad).sort((x, y) => x.rank - y.rank);
  const list = [main.keyword, ...nonBroad.map((p) => p.keyword), ...broadItems.map((p) => p.keyword)];
  const length = buildTitle(list).length;
  return { list, ok: length >= min && length <= max, reason: length < min ? "too_short" : undefined };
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
  if (!Array.isArray(output?.broad_keywords)) issues.push("broad_keywords is missing. List every broad keyword from the student's list.");

  // Title length + broad keyword (addendum 3.5) are fixed by planTitle(), which tries every
  // combination of whole keywords. A full AI rewrite cannot find a better one, so it is never
  // requested for the title (it only cost ~30 seconds and money). If no combination reaches
  // 134 characters, the student sees a clear warning asking for more keywords.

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
  const meta = body.split("\n").find((line) => META_RE.test(line));
  if (meta) {
    issues.push(
      `The description talks to the student or about the inputs ("${meta.trim().slice(0, 90)}"). The description is read by BUYERS: ` +
        `describe the product directly (never "the photo shows", never notes about the extra information or keywords). ` +
        `Put any message for the student in "student_notes" instead.`
    );
  }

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

  // ----- Title: exact student keywords, Title Case, 134-140 characters, broad keyword included -----
  const plan = planTitle(output, keywords, settings.etsy);
  const titleKeywords = plan.list;
  const title = buildTitle(titleKeywords);
  if (title.length > titleMaxChars) {
    warnings.push("Your main keyword is longer than Etsy's 140 character title limit. Please choose a shorter keyword.");
  } else if (!plan.ok) {
    warnings.push(
      `TITLE NOT COMPLETE: your title is ${title.length} characters, but it must be ${settings.etsy.titleMinChars} to ${titleMaxChars}. ` +
        "Your keywords cannot fill it without inventing words. Add more researched keywords (including a broad gift or occasion keyword) and generate again."
    );
  }

  // ----- Tags (breaking strategy, see tagBuilder.js) -----
  const tags = buildTags(titleKeywords, output?.tag_keyword_priority, keywords, settings.etsy);
  if (tags.length < settings.etsy.tagCount) {
    warnings.push(
      `Only ${tags.length} tag${tags.length === 1 ? "" : "s"} could be made from your keywords without inventing new ones. Add more researched keywords to fill all ${settings.etsy.tagCount} tags.`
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

  // Notes the AI wrote for the student (for example: extra information that does not match the photo).
  // Notes about title length, tags or placeholders are skipped: the tool already shows those.
  const notes = Array.isArray(output?.student_notes) ? output.student_notes : [];
  for (const n of notes.slice(0, 4)) {
    const text = String(n || "").replace(/\s+/g, " ").trim().slice(0, 400);
    if (/\b(13[4-9]|140)\b|placeholder|\btags?\b|title is short|short title/i.test(text)) continue;
    if (text && !warnings.includes(text)) warnings.push(text);
  }

  const placeholders = [...new Set(description.match(PLACEHOLDER_RE) || [])];
  return {
    title,
    titleKeywords,
    titleOk: plan.ok,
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
