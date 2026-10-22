/**
 * Checks that every example in prompts/examples.json passes the same automatic
 * checks the tool applies to real listings. Run: npm run check:examples
 */
import fs from "node:fs";
import settings from "../config/settings.js";
import { checkOutput, finalizeOutput } from "../src/server/validator.js";

const examples = JSON.parse(fs.readFileSync(new URL("../prompts/examples.json", import.meta.url), "utf8"));
let failed = 0;
for (const ex of examples) {
  const ctx = { keywords: ex.input.keywords, settings, aiDisclosure: !!ex.input.ai_disclosure };
  const { issues, missing } = checkOutput(ex.output, ctx);
  if (missing.length) issues.push("missing keywords: " + missing.join(", "));
  const final = finalizeOutput(ex.output, ctx);
  console.log(`\n=== ${ex.name}`);
  console.log(`title (${final.title.length} chars): ${final.title}`);
  console.log(`tags (${final.tags.length}): ${final.tags.map((t) => `${t} [${t.length}]`).join(", ")}`);
  console.log(`words: ${final.wordCount} | placeholders: ${final.placeholders.join(" ") || "none"}`);
  if (final.description !== ex.output.description) console.log("NOTE: finalize changed the description");
  if (issues.length) {
    failed++;
    console.log("ISSUES:\n - " + issues.join("\n - "));
  } else console.log("OK");
}
process.exit(failed ? 1 : 0);
