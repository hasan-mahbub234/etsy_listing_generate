/**
 * Keyword helpers shared by the browser and the server.
 * Pure functions only (no secrets, no network).
 */

// Words kept lowercase in Title Case (unless they are the first word).
const MINOR_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into",
  "nor", "of", "on", "or", "the", "to", "with",
]);

/** Lowercase, straight apostrophes/quotes, single spaces. Used for comparisons. */
export function normalize(text) {
  return String(text || "")
    .replace(/[‘’‛′`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Splits a normalized phrase into words. */
export function words(text) {
  const n = normalize(text);
  return n ? n.split(" ") : [];
}

/**
 * Title Case that only changes capitalization, never the words.
 * Words that already contain capitals or digits (18K, A5, USB) are kept as written.
 */
export function titleCase(text) {
  const parts = String(text || "").replace(/\s+/g, " ").trim().split(" ");
  return parts
    .map((word, i) => {
      if (!word) return word;
      // Keep words that already have inner capitals (USB, iPhone); words with digits only get a capital first letter (a5 -> A5).
      if (/[A-Z]/.test(word.slice(1))) return word;
      if (/\d/.test(word)) return word.charAt(0).toUpperCase() + word.slice(1);
      const lower = word.toLowerCase();
      if (i > 0 && MINOR_WORDS.has(lower)) return lower;
      // Capitalize the first letter (also after a hyphen: "hand-carved" -> "Hand-Carved").
      return lower.replace(/(^|-)([a-zÀ-ɏ])/g, (m, p, c) => p + c.toUpperCase());
    })
    .join(" ");
}

/**
 * Turns the keywords box into a list of { keyword, volume }.
 * Accepts lines such as:
 *   baguette birthstone necklace - 516
 *   Family Birthstone Necklace, 2,245
 *   Birthday Gift (18,160 searches)
 *   gift for mom<TAB>1200
 *   necklace for women, gift for her, dainty necklace   (no numbers -> split by comma)
 */
export function parseKeywords(raw) {
  const result = [];
  const seen = new Set();
  const lines = String(raw || "").split(/\r?\n/);

  const add = (keyword, volume) => {
    const clean = keyword
      .replace(/[\u2018\u2019\u201B\u2032`´]/g, "'") // curly apostrophes -> straight (Etsy-safe)
      .replace(/^[\s\d]{0,3}[.)]\s+/, "") // "1. keyword" or "2) keyword"
      .replace(/^[\s•*\-–—>]+/, "") // bullets
      .replace(/[\s,;:|\-–—=]+$/, "") // trailing separators
      .replace(/^["']|["']$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean || clean.length < 2) return;
    if (/^(keywords?|search\s*volume|volume|searches|monthly\s*searches)$/i.test(clean)) return;
    const key = normalize(clean);
    if (seen.has(key)) return;
    seen.add(key);
    result.push({ keyword: clean, volume });
  };

  for (const line of lines) {
    let text = line.trim();
    if (!text) continue;

    // Trailing number = search volume, e.g. "- 2,245", "(18,160 searches)", "1.2k".
    const volMatch = text.match(
      /[\s,;:|\t\-–—=(]+\(?\s*(\d[\d,.\s]*\d|\d)\s*(k)?\s*(searches|search|monthly|\/\s*mo(nth)?|per month|volume|vol)?\s*\)?\s*$/i
    );
    if (volMatch) {
      let num = parseFloat(volMatch[1].replace(/[,\s]/g, ""));
      if (volMatch[2]) num *= 1000;
      const keyword = text.slice(0, volMatch.index);
      if (keyword.trim()) {
        add(keyword, Number.isFinite(num) ? Math.round(num) : null);
        continue;
      }
    }

    // Tab separated (spreadsheet copy) without a clean trailing number.
    if (text.includes("\t")) {
      add(text.split("\t")[0], null);
      continue;
    }

    // Several keywords on one line separated by commas ("mixer grinder, 650W blender, juicer").
    // A comma between digits ("2,245") is a thousands separator, not a split.
    if (text.includes(",")) {
      text.split(/,(?!\d{3}(?:\D|$))/).forEach((k) => add(k, null));
      continue;
    }
    add(text, null);
  }
  return result;
}

const SENTENCE_START = /^(the|this|these|it|its|it's|and|or|but|with|which|that|there|is|are|was)\b/i;

/**
 * Keywords that look like a sentence or a product description instead of a researched
 * search phrase (for example "The photo shows an electric kettle with a ..."). These are
 * blocked, because every keyword is used word for word in the title and tags.
 */
export function findSentenceLike(list) {
  return list
    .map((k) => k.keyword)
    .filter((kw) => {
      const text = kw.trim();
      const n = words(text).length;
      return (
        n > 8 ||
        /[.!?]["')]?$/.test(text) ||
        (n >= 3 && SENTENCE_START.test(text)) ||
        (n >= 4 && /^an?\s/i.test(text))
      );
    });
}

/** True if `phrase` appears in `text` as whole words (case-insensitive, no plural tricks). */
export function containsPhrase(text, phrase) {
  const t = " " + normalize(text).replace(/[^a-z0-9À-ɏ'&+]+/g, " ") + " ";
  const p = normalize(phrase).replace(/[^a-z0-9À-ɏ'&+]+/g, " ").trim();
  if (!p) return false;
  return t.includes(" " + p + " ");
}

/** True if the tag is a run of consecutive words taken from the keyword, in order. */
export function isPieceOf(tag, keyword) {
  const t = words(tag);
  const k = words(keyword);
  if (!t.length || t.length > k.length) return false;
  for (let i = 0; i + t.length <= k.length; i++) {
    let ok = true;
    for (let j = 0; j < t.length; j++) {
      if (k[i + j] !== t[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

/** True if the keyword can be rebuilt by joining tags, in order (e.g. "Family" + "Birthstone Necklace"). */
export function canRebuildFromTags(keyword, tags) {
  const w = words(keyword);
  const tagSet = new Set(tags.map((t) => normalize(t)));
  const ok = new Array(w.length + 1).fill(false);
  ok[0] = true;
  for (let end = 1; end <= w.length; end++) {
    for (let start = 0; start < end; start++) {
      if (ok[start] && tagSet.has(w.slice(start, end).join(" "))) {
        ok[end] = true;
        break;
      }
    }
  }
  return ok[w.length];
}
