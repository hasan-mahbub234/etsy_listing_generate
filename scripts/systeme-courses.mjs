/**
 * Lists your Systeme.io courses and their IDs, so you can choose which ones
 * unlock the tool. Run: npm run systeme:courses
 */
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const key = (process.env.SYSTEM_IO_API_KEY || process.env.SYSTEME_API_KEY || "").trim();
if (!key) {
  console.error("SYSTEM_IO_API_KEY is missing in .env");
  process.exit(1);
}
const res = await fetch("https://api.systeme.io/api/school/courses?limit=100", {
  headers: { "X-API-Key": key, Accept: "application/json" },
});
const data = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`Systeme.io answered HTTP ${res.status}: ${data.detail || JSON.stringify(data)}`);
  console.error("Check that SYSTEM_IO_API_KEY is a valid key from Systeme.io > Settings > Public API keys.");
  process.exit(1);
}
const courses = data.items || [];
if (!courses.length) console.log("No courses found.");
for (const c of courses) console.log(`ID ${c.id}   ${c.name || c.title || "(no name)"}`);
console.log('\nPut the IDs in config/settings.js (access.courseIds: ["123"]) or SYSTEME_COURSE_IDS=123,456 in .env/Vercel.');
