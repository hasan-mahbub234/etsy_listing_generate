/**
 * Makes one real listing with Claude from the command line, to check your API key and settings.
 * Run: npm run test:generate        (costs a fraction of a cent)
 */
import settings from "../config/settings.js";
import { parseKeywords } from "../src/lib/keywords.js";
import { generateListing } from "../src/server/generateListing.js";

const keywords = parseKeywords(`boho wall art - 12,400
abstract line art print - 1,850
neutral wall decor - 3,900
minimalist poster - 6,200
living room art - 2,700
bedroom wall art - 4,100
printable wall art - 9,800
modern art print - 2,300
housewarming gift - 30,000
gift for her - 41,000`);

const start = Date.now();
const r = await generateListing({
  keywords,
  extraInfo: "Digital download. You receive 5 high resolution JPG files for sizes 4x5, 3x4, 2x3, 11x14 and A-series. No frame included. No physical item is shipped.",
  aiDisclosure: false,
  imageDataUrl: null,
  settings,
});
console.log(`\nTITLE (${r.title.length} chars, ok: ${r.titleOk}):\n${r.title}`);
console.log(`\nTAGS (${r.tags.length}): ${r.tags.join(" | ")}`);
console.log(`\nDESCRIPTION (${r.wordCount} words):\n${r.description}`);
console.log(`\nWARNINGS: ${r.warnings.join(" / ") || "none"}\nPLACEHOLDERS: ${r.placeholders.join(" ") || "none"}`);
console.log(`\nTook ${((Date.now() - start) / 1000).toFixed(1)} s`);
