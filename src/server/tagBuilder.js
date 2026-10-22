/**
 * Tag builder: the course "breaking strategy" (Section 3.3), done by code so it
 * is applied exactly the same way every time.
 *
 * The AI only decides WHICH keywords matter most (title keywords first, then the
 * rest ranked by relevance). This code then:
 *  1. uses a keyword of 20 characters or fewer as one tag, unchanged;
 *  2. splits longer keywords into pieces of 20 characters or fewer, keeping word order;
 *  3. re-uses pieces that already exist (shared tails such as "Birthstone Necklace"),
 *     so "Family Birthstone Necklace" only adds "Family";
 *  4. fills the free slots with the next most relevant keywords;
 *  5. stops at exactly 13 tags, never inventing words.
 */
import { normalize, titleCase, isPieceOf } from "../lib/keywords.js";

/**
 * Splits one keyword into tags, re-using existing tags where possible.
 * - A keyword of 20 characters or fewer is always one whole tag (course rule).
 * - Longer keywords: every way of cutting it (in word order) is compared, choosing
 *   1) the fewest NEW tags (re-using shared tails like "Birthstone Necklace"),
 *   2) multi-word pieces that also appear in the student's other keywords,
 *   3) the longest last piece, so the product phrase stays together
 *      ("Custom Family Jewelry" -> "Custom" + "Family Jewelry").
 * Returns { newPieces } (empty if nothing new is needed) or null if impossible.
 */
export function splitKeyword(keyword, existingTags, allKeywords, maxChars) {
  const original = keyword.replace(/\s+/g, " ").trim().split(" ");
  const existing = new Set(existingTags.map((t) => normalize(t)));
  const whole = original.join(" ");

  if (whole.length <= maxChars) {
    return { newPieces: existing.has(normalize(whole)) ? [] : [titleCase(whole)] };
  }

  const reuseScore = (piece) => {
    const wordCount = piece.split(" ").length;
    if (wordCount < 2) return 0; // single words ("Gifts", "Jewelry") are weak tags
    const others = allKeywords.filter(
      (k) => normalize(k.keyword) !== normalize(keyword) && isPieceOf(piece, k.keyword)
    ).length;
    return others * wordCount;
  };

  let best = null;
  const n = original.length;
  const totalCuts = 1 << (n - 1); // each gap between words is cut or not
  for (let mask = 0; mask < totalCuts; mask++) {
    const pieces = [];
    let start = 0;
    for (let i = 1; i <= n; i++) {
      if (i === n || mask & (1 << (i - 1))) {
        pieces.push(original.slice(start, i).join(" "));
        start = i;
      }
    }
    let cost = 0;
    let score = 0;
    let ok = true;
    for (const p of pieces) {
      if (existing.has(normalize(p))) continue;
      if (p.length > maxChars) {
        ok = false;
        break;
      }
      cost += 1;
      score += reuseScore(p);
    }
    if (!ok) continue;
    const last = pieces[pieces.length - 1].split(" ").length;
    const cand = { cost, score, last, pieces };
    if (
      !best ||
      cand.cost < best.cost ||
      (cand.cost === best.cost && cand.score > best.score) ||
      (cand.cost === best.cost && cand.score === best.score && cand.last > best.last)
    ) {
      best = cand;
    }
  }
  if (!best) return null;
  return { newPieces: best.pieces.filter((p) => !existing.has(normalize(p))).map((p) => titleCase(p)) };
}

/**
 * @param {string[]} titleKeywords   keywords used in the final title (always tagged first)
 * @param {string[]} priority        other keywords, most relevant first (from the AI; may be incomplete)
 * @param {{keyword:string, volume:number|null}[]} allKeywords  every student keyword
 * @param {{tagCount:number, tagMaxChars:number}} limits
 */
export function buildTags(titleKeywords, priority, allKeywords, limits) {
  const { tagCount, tagMaxChars } = limits;
  const tags = [];
  const has = (t) => tags.some((x) => normalize(x) === normalize(t));

  // Order: title keywords, then the AI's relevance order, then any keyword the AI
  // forgot (highest search volume first).
  const byNorm = new Map(allKeywords.map((k) => [normalize(k.keyword), k.keyword]));
  const order = [];
  const seen = new Set();
  const push = (kw) => {
    const key = normalize(kw);
    if (!byNorm.has(key) || seen.has(key)) return;
    seen.add(key);
    order.push(byNorm.get(key));
  };
  titleKeywords.forEach(push);
  (Array.isArray(priority) ? priority : []).forEach((p) => push(typeof p === "string" ? p : p?.keyword));
  [...allKeywords].sort((a, b) => (b.volume ?? -1) - (a.volume ?? -1)).forEach((k) => push(k.keyword));

  const titleSet = new Set(titleKeywords.map(normalize));
  for (const kw of order) {
    if (tags.length >= tagCount && !titleSet.has(normalize(kw))) break;
    const split = splitKeyword(kw, tags, allKeywords, tagMaxChars);
    if (!split) continue;
    // Title keywords are always added; other keywords only if all their pieces fit.
    if (!titleSet.has(normalize(kw)) && tags.length + split.newPieces.length > tagCount) continue;
    split.newPieces.forEach((p) => !has(p) && tags.push(p));
  }

  // Safety: never more than the Etsy limit (only possible with very long title keywords).
  if (tags.length > tagCount) tags.length = tagCount;
  return tags;
}
