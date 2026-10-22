"use client";

import { useState } from "react";
import { AlertIcon, CheckIcon, LockIcon, MailIcon, SparkIcon } from "./Icons";

const BENEFITS = [
  "Keyword-cluster title built from your exact keywords",
  "13 tags using the course breaking strategy",
  "SEO description with every keyword placed naturally",
];

/**
 * Email-only student login, shown until the student is logged in.
 * Phones: one centered card. Large screens: brand panel on the left, form on the right.
 */
export default function AccessGate({ initialEmail = "", message = "", onSubmit }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(message);

  async function submit(e) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    setError("");
    const err = await onSubmit(value);
    if (err) setError(err);
    setBusy(false);
  }

  return (
    <div className="lm-card lm-reveal mx-auto max-w-lg overflow-hidden rounded-3xl lg:grid lg:max-w-5xl lg:grid-cols-2">
      {/* Brand panel (large screens only) */}
      <div className="relative hidden overflow-hidden lm-brand-gradient p-10 text-white lg:flex lg:flex-col lg:justify-center">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-lm-orange/30 blur-3xl" aria-hidden="true" />
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider ring-1 ring-white/20">
          <SparkIcon className="h-3.5 w-3.5 text-lm-orange-2" />
          Student tool
        </span>
        <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight">
          Write Etsy listings that rank on page 1
        </h2>
        <ul className="mt-6 space-y-3">
          {BENEFITS.map((b) => (
            <li key={b} className="flex items-start gap-3 text-sm text-white/90">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20">
                <CheckIcon className="h-3 w-3" />
              </span>
              {b}
            </li>
          ))}
        </ul>
      </div>

      {/* Login form */}
      <form onSubmit={submit} className="p-6 sm:p-10" noValidate>
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <span className="lm-float flex h-16 w-16 items-center justify-center rounded-2xl lm-brand-gradient text-white shadow-[0_16px_32px_-12px_rgba(91,54,184,0.8)] lg:h-14 lg:w-14">
            <LockIcon className="h-7 w-7 lg:h-6 lg:w-6" />
          </span>
          <h2 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-lm-ink">Student login</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-lm-muted sm:text-[15px]">
            Log in with the email you used to buy the course. No password needed.
          </p>
        </div>

        <label htmlFor="lm-email" className="mt-7 block text-sm font-semibold text-lm-ink">
          Your course email
        </label>
        <div className="relative mt-2">
          <MailIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-lm-faint" />
          <input
            id="lm-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            disabled={busy}
            className="lm-field block min-h-[52px] w-full rounded-xl pl-12 pr-4 text-base disabled:opacity-60"
          />
        </div>

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-lm-danger/10 px-3 py-2.5 text-sm text-lm-danger">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !email.trim()}
          className="lm-cta mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold"
        >
          {busy ? (
            <>
              <span className="h-5 w-5 rounded-full border-2 border-white/40 border-t-white lm-spin" />
              Logging you in...
            </>
          ) : (
            "Log in"
          )}
        </button>

        <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-lm-faint lg:justify-start">
          {["Only for enrolled students", "This device stays logged in"].map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <CheckIcon className="h-3.5 w-3.5 text-lm-success" />
              {t}
            </li>
          ))}
        </ul>
      </form>
    </div>
  );
}
