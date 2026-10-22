/** Browser-only helpers: copying text and shrinking photos before upload. */

/** Copies text, with a fallback for iframes and older browsers. */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* use the fallback below (clipboard is often blocked inside iframes) */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Shrinks a photo to maxPx on its longest side and converts it to JPEG.
 * Returns a data URL ("data:image/jpeg;base64,...").
 */
export function resizeImage(file, maxPx, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable image"));
    };
    img.src = url;
  });
}

/** Size in KB of a base64 data URL. */
export function dataUrlKB(dataUrl) {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.round((b64.length * 0.75) / 1024);
}

/** Tells the Systeme.io page (parent) our height, so the iframe never needs its own scrollbar. */
export function startIframeAutoHeight() {
  if (typeof window === "undefined" || window.parent === window) return () => {};
  let last = 0;
  const send = () => {
    const height = Math.ceil(document.documentElement.scrollHeight);
    if (Math.abs(height - last) < 2) return;
    last = height;
    window.parent.postMessage({ type: "listmagic:height", height }, "*");
  };
  const ro = new ResizeObserver(send);
  ro.observe(document.documentElement);
  ro.observe(document.body);
  window.addEventListener("load", send);
  send();
  return () => ro.disconnect();
}

/** Scrolls to an element, also asking the parent page to scroll when we are inside an iframe. */
export function scrollToElement(el) {
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  if (window.parent !== window) {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.parent.postMessage({ type: "listmagic:scroll", top }, "*");
  }
}

/**
 * Cleans text pasted from spreadsheets, docs or keyword tools:
 * Windows line endings, invisible characters, non-breaking spaces, trailing
 * spaces and the empty lines that many tools add between every line.
 */
export function cleanPastedText(text) {
  return String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u2028\u2029]/g, "\n") // Unicode line/paragraph separators
    .replace(/[\u200B-\u200D\uFEFF]/g, "") // zero-width characters
    .replace(/\u00A0/g, " ") // non-breaking spaces
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .filter((line) => line.trim() !== "")
    .join("\n");
}

/**
 * onPaste handler for a controlled <textarea>: inserts the cleaned text at the
 * cursor (replacing any selection) and keeps the cursor right after it.
 */
export function handleCleanPaste(event, value, setValue) {
  const pasted = event.clipboardData?.getData("text/plain");
  if (pasted == null) return; // let the browser handle unusual pastes
  event.preventDefault();
  const el = event.currentTarget;
  const clean = cleanPastedText(pasted);
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;
  const next = value.slice(0, start) + clean + value.slice(end);
  setValue(next);
  const caret = start + clean.length;
  requestAnimationFrame(() => {
    try {
      el.setSelectionRange(caret, caret);
    } catch {
      /* element gone */
    }
  });
}
