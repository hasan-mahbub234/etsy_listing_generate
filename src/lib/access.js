/**
 * Remembers a student's access pass in this browser, so they only type their
 * email once. Storage can be blocked (private mode, some iframes), so every
 * call is wrapped and falls back to memory for the current visit.
 */
const KEY = "listmagic-access";
let memory = null;

export function loadAccess() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* storage blocked */
  }
  return memory;
}

export function saveAccess(data) {
  memory = data;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage blocked: kept in memory for this visit */
  }
}

/** Forgets the pass but can keep the email so the box is pre-filled. */
export function clearAccess(keepEmail) {
  memory = keepEmail ? { email: keepEmail } : null;
  try {
    if (keepEmail) window.localStorage.setItem(KEY, JSON.stringify({ email: keepEmail }));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function isPassValid(data) {
  return !!(data?.token && data?.expiresAt && data.expiresAt > Date.now() + 60_000);
}

/** Asks the server to check the email with Systeme.io. Returns { ok, token, expiresAt, email } or { ok:false, error }. */
export async function requestAccess(email) {
  try {
    const res = await fetch("/api/access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok) return data;
    return { ok: false, error: data?.error || "Something went wrong, please try again.", code: data?.code };
  } catch {
    return { ok: false, error: "Connection problem. Please check your internet and try again." };
  }
}
