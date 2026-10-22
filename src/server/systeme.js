/**
 * Systeme.io Public API (https://developer.systeme.io/reference).
 *   GET /api/contacts?email=...                     find a contact by exact email
 *   GET /api/contacts/{id}                          full contact (name fields, tags)
 *   GET /api/school/courses                         your courses
 *   GET /api/school/enrollments?contact=&course=    enrollments ("active" flag)
 * The API key is read on the server only (SYSTEM_IO_API_KEY).
 */
import { env } from "./env.js";

const BASE = "https://api.systeme.io/api";

export class SystemeError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function call(path, params = {}) {
  const key = env.systemeKey();
  if (!key) throw new SystemeError("SYSTEM_IO_API_KEY is missing", 0);
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE}${path}${qs ? `?${qs}` : ""}`, {
    headers: { "X-API-Key": key, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new SystemeError(`Systeme.io ${path} -> HTTP ${res.status} ${detail.slice(0, 200)}`, res.status);
  }
  return res.json();
}

const idOf = (v) => (v && typeof v === "object" ? v.id : v);
const itemsOf = (data) => (Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : []);

/** Follows Systeme.io's cursor pagination (max `maxPages` x 100 items). */
async function listAll(path, params, maxPages = 50) {
  const all = [];
  let startingAfter = null;
  for (let page = 0; page < maxPages; page++) {
    const data = await call(path, { ...params, limit: "100", ...(startingAfter ? { startingAfter: String(startingAfter) } : {}) });
    const items = itemsOf(data);
    all.push(...items);
    if (!data?.hasMore || !items.length) break;
    startingAfter = items[items.length - 1].id;
  }
  return all;
}

export async function listCourses() {
  return listAll("/school/courses", {});
}

/** Every enrollment of one course, with the contact (email, registeredAt) included. */
export async function listCourseEnrollments(courseId) {
  return listAll("/school/enrollments", { course: String(courseId) });
}

export async function findContactByEmail(email) {
  const wanted = email.trim().toLowerCase();
  const contacts = itemsOf(await call("/contacts", { email: wanted, limit: "10" }));
  return contacts.find((c) => String(c?.email || "").trim().toLowerCase() === wanted) || null;
}

/** First and last name from a contact's custom fields (Systeme.io slugs: first_name, surname). */
export async function getContactNames(contactId) {
  const c = await call(`/contacts/${contactId}`);
  const field = (...slugs) => (c?.fields || []).find((f) => slugs.includes(f?.slug))?.value || "";
  return {
    firstName: field("first_name", "firstname"),
    lastName: field("surname", "last_name", "lastname"),
    registeredAt: c?.registeredAt || null,
  };
}

/** All enrollments of one contact (optionally only the allowed courses). */
export async function listContactEnrollments(contactId, courseIds) {
  const allowed = courseIds.map(String);
  if (!allowed.length) return listAll("/school/enrollments", { contact: String(contactId) }, 5);
  const lists = await Promise.all(
    allowed.map((course) => listAll("/school/enrollments", { contact: String(contactId), course }, 5))
  );
  return lists.flat();
}

/** Turns raw enrollments into the course list we store: [{ id, name, accessType, active, enrollmentId }]. */
export function summarizeEnrollments(enrollments, courseNames = new Map(), courseIds = []) {
  const allowed = new Set(courseIds.map(String));
  return enrollments
    .filter((e) => !allowed.size || allowed.has(String(idOf(e?.course))))
    .map((e) => ({
      id: String(idOf(e?.course)),
      name: courseNames.get(String(idOf(e?.course))) || (typeof e?.course === "object" ? e.course.name || "" : ""),
      accessType: e?.accessType || "",
      active: e?.active !== false,
      enrollmentId: e?.id ?? null,
    }));
}
