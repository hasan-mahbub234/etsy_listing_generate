"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import settings from "../../config/settings.js";
import { findSentenceLike, parseKeywords } from "@/lib/keywords";
import { handleCleanPaste, scrollToElement, startIframeAutoHeight } from "@/lib/browser";
import { clearAccess, isPassValid, loadAccess, requestAccess, saveAccess } from "@/lib/access";
import AccessGate from "./AccessGate";
import Header from "./Header";
import PhotoUpload from "./PhotoUpload";
import ResultCards from "./ResultCards";
import TrainingBanner from "./TrainingBanner";
import { AlertIcon, CheckIcon, InfoIcon, LogoutIcon, SparkIcon } from "./Icons";

const { keywordsMaxChars, extraInfoMaxChars, maxKeywords, photoRequired } = settings.inputs;
const minKeywords = Math.max(1, settings.inputs.minKeywords || 1);
const ACCESS_ON = settings.access.enabled;

const KEYWORDS_PLACEHOLDER = `One keyword per line, with its monthly search volume:
baguette birthstone necklace - 516
family birthstone necklace - 2,245
dainty initial birthstone necklace - 266
personalized birthstone jewelry - 4,633
birthday gift - 18,160`;

const EXTRA_PLACEHOLDER = `Example: Material: 18K gold plated stainless steel. Finish: gold or silver. Chain 16-20 inch adjustable. Up to 6 stones. Processing 2-4 business days. Ships in a gift box. No returns on personalized items unless damaged.`;

const LOADING_STEPS = [
  "Optimizing your listing...",
  "Building your keyword cluster title...",
  "Breaking keywords into 13 tags...",
  "Writing your description...",
  "Running quality checks...",
];

function Counter({ value, max }) {
  const over = value > max;
  return (
    <span className={`text-xs tabular-nums ${over ? "font-semibold text-lm-danger" : "text-lm-faint"}`}>
      {value.toLocaleString()} / {max.toLocaleString()}
    </span>
  );
}

/** One numbered step of the form: number badge + title on one row, the input full width below. */
function Step({ n, title, hint, meta, htmlFor, children }) {
  return (
    <div>
      <div className="mb-3 flex items-start gap-3 lg:mb-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl lm-brand-gradient font-display text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(91,54,184,0.9)]">
          {n}
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3 gap-y-1 pt-0.5">
          <div className="min-w-0">
            <label htmlFor={htmlFor} className="block font-display text-base font-bold leading-snug text-lm-ink sm:text-lg lg:text-base">
              {title}
            </label>
            {hint && <p className="mt-0.5 text-xs leading-relaxed text-lm-faint sm:text-[13px] lg:text-xs">{hint}</p>}
          </div>
          {meta}
        </div>
      </div>
      {children}
    </div>
  );
}

export default function ListingTool() {
  const [keywords, setKeywords] = useState("");
  const [photo, setPhoto] = useState(null);
  const [extraInfo, setExtraInfo] = useState("");
  const [aiDisclosure, setAiDisclosure] = useState(false);
  const [loading, setLoading] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  // Student access: "checking" (reading this device) | "locked" (email needed) | "open"
  const [access, setAccess] = useState({ status: ACCESS_ON ? "checking" : "open", email: "", token: "", message: "" });
  const resultsRef = useRef(null);
  const errorRef = useRef(null);

  useEffect(() => startIframeAutoHeight(), []);

  // On load: use the pass saved on this device, quietly re-check an expired one.
  useEffect(() => {
    if (!ACCESS_ON) return;
    const saved = loadAccess();
    if (isPassValid(saved)) {
      setAccess({ status: "open", email: saved.email, token: saved.token, message: "" });
      return;
    }
    if (!saved?.email) {
      setAccess({ status: "locked", email: "", token: "", message: "" });
      return;
    }
    requestAccess(saved.email).then((res) => {
      if (res.ok) {
        saveAccess({ email: res.email, token: res.token, expiresAt: res.expiresAt });
        setAccess({ status: "open", email: res.email, token: res.token, message: "" });
      } else {
        clearAccess(saved.email);
        setAccess({ status: "locked", email: saved.email, token: "", message: res.error });
      }
    });
  }, []);

  /** Called by the email screen. Returns an error message, or nothing on success. */
  async function unlock(email) {
    const res = await requestAccess(email);
    if (!res.ok) return res.error;
    saveAccess({ email: res.email, token: res.token, expiresAt: res.expiresAt });
    setAccess({ status: "open", email: res.email, token: res.token, message: "" });
  }


  function switchStudent() {
    clearAccess();
    setResult(null);
    setAccess({ status: "locked", email: "", token: "", message: "" });
  }

  // Rotate the loading message while generating.
  useEffect(() => {
    if (!loading) return;
    setStepIndex(0);
    const id = setInterval(() => setStepIndex((i) => Math.min(i + 1, LOADING_STEPS.length - 1)), 3500);
    return () => clearInterval(id);
  }, [loading]);

  const parsed = useMemo(() => parseKeywords(keywords), [keywords]);
  const keywordsTooLong = keywords.length > keywordsMaxChars;
  const tooManyKeywords = parsed.length > maxKeywords;
  const tooFewKeywords = parsed.length > 0 && parsed.length < minKeywords;
  const sentenceLike = useMemo(() => findSentenceLike(parsed), [parsed]);
  const extraTooLong = extraInfo.length > extraInfoMaxChars;
  const missingPhoto = photoRequired && !photo;
  const canGenerate =
    parsed.length >= minKeywords &&
    !sentenceLike.length &&
    !keywordsTooLong &&
    !tooManyKeywords &&
    !extraTooLong &&
    !missingPhoto &&
    !loading;

  async function generate() {
    if (!canGenerate) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(access.token ? { Authorization: `Bearer ${access.token}` } : {}),
        },
        body: JSON.stringify({ keywords, extraInfo, aiDisclosure, image: photo?.dataUrl || null }),
      });
      let data = null;
      try {
        data = await res.json();
      } catch {
        /* non-JSON error page */
      }
      if (res.status === 401 && data?.code === "AUTH_REQUIRED") {
        // Pass expired or invalid: ask for the email again (pre-filled).
        clearAccess(access.email);
        setAccess({ status: "locked", email: access.email, token: "", message: data.error });
        return;
      }
      if (!res.ok || !data?.ok) {
        const fallback =
          res.status === 429
            ? "Too many requests, please wait a moment."
            : res.status === 503 || res.status === 504
            ? "Server busy, please try again shortly."
            : "Something went wrong, please try again.";
        throw new Error(data?.error || fallback);
      }
      setResult(data);
      requestAnimationFrame(() => setTimeout(() => scrollToElement(resultsRef.current), 80));
    } catch (err) {
      const msg =
        err instanceof TypeError ? "Connection problem. Please check your internet and try again." : err.message;
      setError(msg || "Something went wrong, please try again.");
      requestAnimationFrame(() => scrollToElement(errorRef.current));
    } finally {
      setLoading(false);
    }
  }

  // AI-disclosure switch, shown in step 3 on phones/tablets and in the left column on large screens.
  const disclosureToggle = (
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-lm-border bg-white p-4 transition hover:border-lm-violet/60 lg:mt-4 lg:items-center lg:p-3">
          <span className="relative mt-0.5 inline-flex shrink-0">
            <input
              type="checkbox"
              role="switch"
              checked={aiDisclosure}
              onChange={(e) => setAiDisclosure(e.target.checked)}
              disabled={loading}
              className="peer sr-only"
            />
            <span className="h-6 w-11 rounded-full bg-lm-border-strong transition peer-checked:bg-lm-violet peer-focus-visible:ring-2 peer-focus-visible:ring-lm-violet peer-focus-visible:ring-offset-2" />
            <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-lm-ink">Add AI-assistance disclosure line</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-lm-faint">
              Adds one short sentence saying AI helped write the description.
              <span className="lg:hidden"> Check Etsy&apos;s current rules to decide if you need it.</span>
            </span>
          </span>
        </label>
  );

  const account =
    ACCESS_ON && access.status === "open" && access.email ? (
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex min-w-0 items-center gap-2 rounded-full border border-lm-border bg-lm-soft py-1 pl-1 pr-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full lm-brand-gradient text-xs font-bold uppercase text-white">
            {access.email[0]}
          </span>
          <span className="hidden max-w-[220px] truncate text-xs font-medium text-lm-muted sm:block">{access.email}</span>
          <span className="h-2 w-2 shrink-0 rounded-full bg-lm-success sm:hidden" aria-label="Logged in" />
        </span>
        <button
          type="button"
          onClick={switchStudent}
          title="Log out"
          className="inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-lm-muted transition hover:bg-lm-tint hover:text-lm-violet"
        >
          <LogoutIcon className="h-4 w-4" />
          <span className="hidden sm:inline">Log out</span>
          <span className="sr-only sm:hidden">Log out</span>
        </button>
      </div>
    ) : null;

  return (
    <>
      <Header account={account} />

      <main className="relative z-10 mx-auto -mt-16 w-full max-w-7xl space-y-6 px-4 pb-8 sm:-mt-20 sm:px-6 lg:-mt-10 lg:px-8">
        {access.status === "checking" && (
          <div className="lm-card flex items-center justify-center gap-3 rounded-3xl p-10 text-sm font-medium text-lm-muted">
            <span className="h-5 w-5 rounded-full border-2 border-lm-border border-t-lm-violet lm-spin" />
            Checking your login...
          </div>
        )}

        {access.status === "locked" && (
          <AccessGate
            key={access.email + access.message}
            initialEmail={access.email}
            message={access.message}
            onSubmit={unlock}
          />
        )}

        {access.status === "open" && (
          <>
            <form
              className="lm-card lm-reveal rounded-3xl p-5 sm:p-8 lg:p-6"
              onSubmit={(e) => {
                e.preventDefault();
                generate();
              }}
            >
              <div className="lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-8 xl:gap-10">
                {/* ===== Left column: how to use + keywords ===== */}
                <div className="flex flex-col">
                  <div
                    role="note"
                    className="mb-8 flex gap-3 rounded-2xl border border-lm-border bg-gradient-to-r from-lm-tint to-white p-4 sm:p-5 lg:mb-5 lg:items-center lg:p-3"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lm-orange/10 text-lm-orange">
                      <InfoIcon className="h-5 w-5" />
                    </span>
                    <p className="text-sm leading-relaxed text-lm-muted sm:text-[15px] lg:text-[13px]">
                      <strong className="font-semibold text-lm-ink">How to use:</strong> Provide highly exact-match,
                      researched keywords (with their search volume) as instructed in the video on how to use this tool,
                      and upload your main product photo for better optimization.
                    </p>
                  </div>

                  <Step
                    n={1}
                    htmlFor="lm-keywords"
                    title="Your Researched Keywords (with search volume)"
                    hint="One keyword per line. They are used exactly as you write them."
                    meta={<Counter value={keywords.length} max={keywordsMaxChars} />}
                  >
                    <textarea
                      id="lm-keywords"
                      value={keywords}
                      onChange={(e) => setKeywords(e.target.value)}
                      onPaste={(e) => handleCleanPaste(e, keywords, setKeywords)}
                      placeholder={KEYWORDS_PLACEHOLDER}
                      rows={7}
                      disabled={loading}
                      spellCheck={false}
                      aria-describedby="lm-keywords-help"
                      className="lm-field block min-h-44 w-full resize-y rounded-2xl p-4 text-base leading-6 disabled:opacity-60 lg:h-[150px] lg:min-h-0 lg:resize-none lg:text-[15px]"
                    />
                    <div id="lm-keywords-help" className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                      {parsed.length > 0 ? (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
                            tooManyKeywords || tooFewKeywords
                              ? "bg-lm-danger/10 text-lm-danger"
                              : "bg-lm-success/10 text-lm-success"
                          }`}
                        >
                          {tooManyKeywords || tooFewKeywords ? (
                            <AlertIcon className="h-3.5 w-3.5" />
                          ) : (
                            <CheckIcon className="h-3.5 w-3.5" />
                          )}
                          {parsed.length} keyword{parsed.length === 1 ? "" : "s"} detected
                          {tooManyKeywords ? ` (maximum ${maxKeywords})` : ""}
                          {tooFewKeywords ? ` (add ${minKeywords - parsed.length} more)` : ""}
                        </span>
                      ) : null}
                      <span className="text-lm-faint">
                        {minKeywords > 1 ? `At least ${minKeywords} keywords. ` : ""}Add 10 or more for the best tags.
                      </span>
                    </div>
                    {sentenceLike.length > 0 && (
                      <p role="alert" className="mt-2.5 flex items-start gap-2 rounded-xl bg-lm-danger/10 p-3 text-xs leading-relaxed text-lm-danger">
                        <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          <strong className="font-semibold">&ldquo;{sentenceLike[0].slice(0, 70)}{sentenceLike[0].length > 70 ? "..." : ""}&rdquo;</strong>{" "}
                          looks like a sentence, not a researched keyword. Every keyword is used word for word in your title and
                          tags, so put one keyword per line here, and product details in the Extra Information box.
                        </span>
                      </p>
                    )}
                  </Step>
                  <div className="hidden lg:block">{disclosureToggle}</div>
                </div>

                {/* ===== Right column: photo + extra info + generate ===== */}
                <div className="mt-8 flex flex-col gap-8 lg:mt-0 lg:gap-5 lg:border-l lg:border-lm-border lg:pl-8 xl:pl-10">
                  <Step
                    n={2}
                    htmlFor="lm-photo"
                    title={
                      <>
                        Main Product Photo{" "}
                        <span className="font-sans text-sm font-medium text-lm-faint">
                          {photoRequired ? "(required)" : "(recommended)"}
                        </span>
                      </>
                    }
                    hint={<span className="lg:hidden">One clear photo helps the AI describe your product accurately.</span>}
                  >
                    <PhotoUpload value={photo} onChange={setPhoto} disabled={loading} />
                  </Step>

                  <Step
                    n={3}
                    htmlFor="lm-extra"
                    title={
                      <>
                        Extra Information About Your Listing{" "}
                        <span className="font-sans text-sm font-medium text-lm-faint">(optional)</span>
                      </>
                    }
                    hint="Materials, sizes, shipping, returns, care. Missing details become [PLACEHOLDERS]."
                    meta={<Counter value={extraInfo.length} max={extraInfoMaxChars} />}
                  >
                    <textarea
                      id="lm-extra"
                      value={extraInfo}
                      onChange={(e) => setExtraInfo(e.target.value)}
                      onPaste={(e) => handleCleanPaste(e, extraInfo, setExtraInfo)}
                      placeholder={EXTRA_PLACEHOLDER}
                      rows={4}
                      maxLength={extraInfoMaxChars + 200}
                      disabled={loading}
                      className="lm-field block min-h-28 w-full resize-y rounded-2xl p-4 text-base leading-6 disabled:opacity-60 lg:h-20 lg:min-h-0 lg:resize-none lg:py-2.5 lg:text-[15px]"
                    />

                    {/* AI-disclosure toggle (phones/tablets; on large screens it sits in the left column) */}
                    <div className="lg:hidden">{disclosureToggle}</div>
                  </Step>

                  {/* Generate */}
                  <div className="border-t border-lm-border pt-7 lg:mt-auto lg:border-t-0 lg:pt-0">
                    <button
                      type="submit"
                      disabled={!canGenerate}
                      aria-busy={loading}
                      className="lm-cta group flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 font-display text-base font-bold sm:text-lg lg:min-h-14"
                    >
                      {loading ? (
                        <>
                          <span className="h-5 w-5 rounded-full border-2 border-white/40 border-t-white lm-spin" />
                          <span aria-live="polite">{LOADING_STEPS[stepIndex]}</span>
                        </>
                      ) : (
                        <>
                          <SparkIcon className="h-5 w-5 transition-transform group-hover:rotate-45" />
                          Generate Page 1 Listing
                        </>
                      )}
                    </button>
                    {loading && (
                      <div className="mt-3">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-lm-tint">
                          <div className="lm-progress-bar h-full w-2/5 rounded-full lm-brand-gradient" />
                        </div>
                        <p className="mt-2 text-center text-xs text-lm-faint">This usually takes 15 to 40 seconds.</p>
                      </div>
                    )}
                    {!loading && parsed.length === 0 && (
                      <p className="mt-2.5 text-center text-xs text-lm-faint">Add your keywords to unlock the button.</p>
                    )}
                    {!loading && sentenceLike.length > 0 && (
                      <p className="mt-2.5 text-center text-xs text-lm-faint">Fix the keyword marked in red to unlock the button.</p>
                    )}
                    {!loading && tooFewKeywords && (
                      <p className="mt-2.5 text-center text-xs text-lm-faint">
                        Add at least {minKeywords} researched keywords to unlock the button.
                      </p>
                    )}
                    {!loading && missingPhoto && parsed.length > 0 && (
                      <p className="mt-2.5 text-center text-xs text-lm-faint">Upload your main product photo to continue.</p>
                    )}
                  </div>
                </div>
              </div>
            </form>

            {/* Error */}
            {error && (
              <div
                ref={errorRef}
                role="alert"
                className="lm-reveal flex scroll-mt-4 flex-col gap-3 rounded-2xl border border-lm-danger/40 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <p className="flex items-start gap-2.5 text-sm font-medium text-lm-ink">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-lm-danger/10 text-lm-danger">
                    <AlertIcon className="h-4 w-4" />
                  </span>
                  <span className="pt-1">{error}</span>
                </p>
                <button
                  type="button"
                  onClick={generate}
                  disabled={!canGenerate}
                  className="min-h-10 shrink-0 rounded-xl border border-lm-border-strong bg-white px-4 py-2 text-sm font-semibold text-lm-ink transition hover:border-lm-violet hover:text-lm-violet disabled:opacity-50"
                >
                  Try again
                </button>
              </div>
            )}

            {/* Results */}
            <div ref={resultsRef} className="scroll-mt-4">
              {result && <ResultCards key={result.title + result.description.length} result={result} />}
            </div>
          </>
        )}

        {/* "Watch Training" card (settings.training) */}
        {access.status !== "checking" && (
          <div className="pt-2">
            <TrainingBanner />
          </div>
        )}
      </main>
    </>
  );
}
