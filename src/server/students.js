/**
 * Students database (MongoDB collection "students"), kept in sync with Systeme.io.
 *
 * One document per student:
 *   { email, systemeContactId, firstName, lastName, courses: [{ id, name, accessType, active, enrollmentId }],
 *     active, systemeRegisteredAt, source, createdAt, updatedAt, syncedAt,
 *     lastLoginAt, loginCount, lastGenerationAt, generationCount }
 *
 * How students get into the database automatically:
 *  - Daily sync of every enrollment in your course(s) (Vercel cron, or `npm run students:sync`).
 *  - A new buyer who logs in before the next sync is checked live with Systeme.io and saved immediately.
 * Students whose enrollment is removed or deactivated are kept, but marked active: false.
 */
import { getDb } from "./mongo.js";
import {
  findContactByEmail,
  getContactNames,
  listContactEnrollments,
  listCourseEnrollments,
  listCourses,
  summarizeEnrollments,
} from "./systeme.js";

const COLLECTION = "students";
let indexesReady = null;

async function collection() {
  const db = await getDb();
  if (!db) throw new Error("MongoDB is not configured (MONGODB in .env)");
  const col = db.collection(COLLECTION);
  if (!indexesReady) {
    indexesReady = Promise.all([
      col.createIndex({ email: 1 }, { unique: true }),
      col.createIndex({ systemeContactId: 1 }),
      col.createIndex({ active: 1 }),
    ]).catch((err) => {
      indexesReady = null;
      throw err;
    });
  }
  await indexesReady;
  return col;
}

const normEmail = (email) => String(email || "").trim().toLowerCase();

async function courseNameMap() {
  try {
    const courses = await listCourses();
    return new Map(courses.map((c) => [String(c.id), c.name || c.title || ""]));
  } catch {
    return new Map();
  }
}

/** Saves (insert or update) one student. */
async function upsertStudent(col, { email, contactId, names, courses, source }) {
  const now = new Date();
  const set = {
    systemeContactId: contactId ?? null,
    courses,
    active: courses.some((c) => c.active),
    updatedAt: now,
    syncedAt: now,
  };
  if (names) {
    set.firstName = names.firstName || "";
    set.lastName = names.lastName || "";
    if (names.registeredAt) set.systemeRegisteredAt = new Date(names.registeredAt);
  }
  await col.updateOne(
    { email },
    { $set: set, $setOnInsert: { email, source, createdAt: now, loginCount: 0, generationCount: 0 } },
    { upsert: true }
  );
  return col.findOne({ email });
}

/**
 * Pulls every enrollment of the allowed courses from Systeme.io into MongoDB.
 * Returns { total, active, added, deactivated }.
 */
export async function syncStudents(courseIds) {
  const col = await collection();
  const names = await courseNameMap();
  const ids = courseIds.length ? courseIds.map(String) : [...names.keys()];

  // Group enrollments by contact email.
  const byEmail = new Map();
  for (const courseId of ids) {
    for (const e of await listCourseEnrollments(courseId)) {
      const email = normEmail(e?.contact?.email);
      if (!email) continue;
      const entry = byEmail.get(email) || { contactId: e.contact.id, registeredAt: e.contact.registeredAt, enrollments: [] };
      entry.enrollments.push(e);
      byEmail.set(email, entry);
    }
  }

  let added = 0;
  for (const [email, entry] of byEmail) {
    const existing = await col.findOne({ email }, { projection: { firstName: 1 } });
    // Fetch names only for students we don't have yet (saves Systeme.io API calls).
    let contactNames = null;
    if (!existing) {
      added++;
      contactNames = await getContactNames(entry.contactId).catch(() => ({ registeredAt: entry.registeredAt }));
    }
    await upsertStudent(col, {
      email,
      contactId: entry.contactId,
      names: contactNames,
      courses: summarizeEnrollments(entry.enrollments, names, ids),
      source: "sync",
    });
  }

  // Anyone in the database but no longer enrolled -> inactive (record kept).
  const { modifiedCount } = await col.updateMany(
    { email: { $nin: [...byEmail.keys()] }, active: true },
    { $set: { active: false, "courses.$[].active": false, updatedAt: new Date(), syncedAt: new Date() } }
  );

  const active = await col.countDocuments({ active: true });
  return { total: byEmail.size, active, added, deactivated: modifiedCount };
}

/** Live check of one email with Systeme.io, saved to MongoDB when the database is available. */
async function refreshFromSysteme(email, courseIds, col) {
  const contact = await findContactByEmail(email);
  if (!contact) {
    if (col) await col.updateOne({ email, active: true }, { $set: { active: false, syncedAt: new Date() } });
    return null;
  }
  const enrollments = await listContactEnrollments(contact.id, courseIds);
  const courses = summarizeEnrollments(enrollments, await courseNameMap(), courseIds);
  const student = { email, systemeContactId: contact.id, courses, active: courses.some((c) => c.active) };
  if (!col) return student;
  const existing = await col.findOne({ email }, { projection: { firstName: 1 } });
  const names = existing ? null : await getContactNames(contact.id).catch(() => null);
  return upsertStudent(col, { email, contactId: contact.id, names, courses, source: "login" });
}

/**
 * Email-only login.
 * Returns { ok: true, student } or { ok: false, reason: "NOT_ENROLLED" | "UNAVAILABLE" }.
 * @param {number} recheckHours  re-confirm with Systeme.io when the saved record is older than this
 */
export async function loginStudent(email, courseIds, recheckHours) {
  email = normEmail(email);
  let col = null;
  try {
    col = await collection();
  } catch (err) {
    console.warn("[students] MongoDB unavailable, checking Systeme.io directly:", err.message);
  }

  let student = col ? await col.findOne({ email }) : null;
  const fresh = student?.syncedAt && Date.now() - new Date(student.syncedAt).getTime() < recheckHours * 3_600_000;

  // Unknown, inactive or old record -> ask Systeme.io (new buyers get added here).
  if (!student || !student.active || !fresh) {
    try {
      student = await refreshFromSysteme(email, courseIds, col);
    } catch (err) {
      console.error("[students] Systeme.io check failed:", err.message);
      // Systeme.io down: trust an active database record so students are not locked out.
      if (!student?.active) return { ok: false, reason: "UNAVAILABLE" };
    }
  }

  if (!student?.active) return { ok: false, reason: "NOT_ENROLLED" };

  if (col) {
    await col.updateOne({ email }, { $set: { lastLoginAt: new Date() }, $inc: { loginCount: 1 } }).catch(() => {});
  }
  return { ok: true, student };
}

/**
 * Confirms a logged-in student is still active (used on every generation).
 * Database unavailable -> trust the signed login pass.
 */
export async function isStudentActive(email) {
  try {
    const col = await collection();
    const student = await col.findOne({ email: normEmail(email) }, { projection: { active: 1 } });
    return student ? student.active === true : true; // not in DB yet (DB was down at login): trust the pass
  } catch {
    return true;
  }
}

/** Counts a successful generation for the student (never blocks the response). */
export async function recordGeneration(email) {
  try {
    const col = await collection();
    await col.updateOne(
      { email: normEmail(email) },
      { $set: { lastGenerationAt: new Date() }, $inc: { generationCount: 1 } }
    );
  } catch {
    /* database optional */
  }
}

/** All students, newest first (for `npm run students:list`). */
export async function listStudents() {
  const col = await collection();
  return col.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
}
