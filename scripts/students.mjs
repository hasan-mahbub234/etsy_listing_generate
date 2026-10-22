/**
 * Student database tools (uses .env):
 *   npm run students:sync   copy all enrolled students from Systeme.io into MongoDB now
 *   npm run students:list   show the students saved in MongoDB
 */
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const { default: settings } = await import("../config/settings.js");
const { syncStudents, listStudents } = await import("../src/server/students.js");

const courseIds = (process.env.SYSTEME_COURSE_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
const ids = courseIds.length ? courseIds : settings.access.courseIds;
const command = process.argv[2];

try {
  if (command === "sync") {
    console.log("Syncing students from Systeme.io...");
    const r = await syncStudents(ids);
    console.log(`Done. Enrolled: ${r.total} | active in database: ${r.active} | new: ${r.added} | deactivated: ${r.deactivated}`);
  } else {
    const students = await listStudents();
    if (!students.length) console.log("No students saved yet. Run: npm run students:sync");
    students.forEach((s, i) => {
      const name = [s.firstName, s.lastName].filter(Boolean).join(" ") || "-";
      const login = s.lastLoginAt ? new Date(s.lastLoginAt).toISOString().slice(0, 10) : "never";
      console.log(
        `${String(i + 1).padStart(3)}. ${s.email}  | ${name} | ${s.active ? "active" : "INACTIVE"} | logins ${s.loginCount || 0} (last ${login}) | listings ${s.generationCount || 0}`
      );
    });
  }
  process.exit(0);
} catch (err) {
  console.error("Failed:", err.message);
  console.error("Check MONGODB and SYSTEM_IO_API_KEY in .env.");
  process.exit(1);
}
