"use client";

import settings from "../../config/settings.js";
import CopyButton from "./CopyButton";
import { AlertIcon, CheckIcon, DocIcon, TagIcon, TitleIcon } from "./Icons";

const { titleMinChars, titleMaxChars, tagCount, tagMaxChars } = settings.etsy;

function CardHeader({ icon: Icon, title, meta, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lm-tint text-lm-violet">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold leading-tight text-lm-ink">{title}</h3>
          {meta && <p className="mt-0.5 text-xs text-lm-faint">{meta}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

/** Highlights [PLACEHOLDERS] in the description so they are easy to spot. */
function HighlightedDescription({ text }) {
  const parts = text.split(/(\[[A-Z][A-Z0-9 &/'’,.\-]{2,}\])/g);
  return parts.map((part, i) =>
    /^\[[A-Z]/.test(part) ? (
      <mark key={i} className="rounded-md bg-lm-orange/15 px-1 font-semibold text-lm-orange">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function Meter({ value, max, min = 0 }) {
  const ok = value <= max && value >= min;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-lm-border sm:w-32">
        <div
          className={`h-full rounded-full ${ok ? "lm-brand-gradient" : "bg-lm-danger"}`}
          style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
        />
      </div>
      <span className={`text-xs font-semibold tabular-nums ${ok ? "text-lm-success" : "text-lm-danger"}`}>
        {value}/{max}
      </span>
    </div>
  );
}

export default function ResultCards({ result }) {
  const titleLen = result.title.length;
  const wordCount = result.description.split(/\s+/).filter(Boolean).length;
  const notes = [
    ...(result.placeholders.length
      ? [
          <>
            Replace every placeholder in your description:{" "}
            <span className="font-semibold text-lm-orange">{result.placeholders.join(", ")}</span>
          </>,
        ]
      : []),
    ...result.warnings,
    "Check Etsy's current Seller Policy, Creativity Standards and AI-disclosure rules, and make sure every detail matches your real product.",
  ];

  return (
    <section aria-label="Your optimized listing" className="space-y-5">
      {/* Success banner + notes span the full width */}
      <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-stretch lg:gap-6 lg:space-y-0">
      {/* Success banner */}
      <div className="lm-reveal flex items-center gap-4 rounded-3xl lm-brand-gradient p-5 lg:h-full text-white shadow-[0_20px_40px_-20px_rgba(47,75,176,0.9)] sm:p-6">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
          <CheckIcon className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">Your Page 1 listing is ready</h2>
          <p className="mt-1 text-sm text-white/80">
            {result.tags.length} tags · {titleLen}-character title · {wordCount}-word description
          </p>
        </div>
      </div>

      {/* Before you publish */}
      <div
        className="lm-reveal rounded-2xl border border-amber-200 bg-amber-50 p-4 lg:h-full text-sm leading-relaxed text-amber-900 sm:p-5"
        style={{ animationDelay: "60ms" }}
      >
        <p className="flex items-center gap-2 font-semibold">
          <AlertIcon className="h-4 w-4 shrink-0 text-lm-orange" />
          Before you publish
        </p>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 marker:text-lm-orange">
          {notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      </div>

      </div>

      {/* Large screens: Title + Tags on the left, Description on the right */}
      <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-5">
      {/* 1. Title */}
      <article className="lm-card lm-reveal rounded-3xl p-5 sm:p-7" style={{ animationDelay: "120ms" }}>
        <CardHeader icon={TitleIcon} title="Title" meta={`Built from your exact keywords · target ${titleMinChars}-${titleMaxChars} characters`}>
          <CopyButton text={result.title} label="Copy Title" />
        </CardHeader>
        <p className="select-all break-words rounded-2xl border border-lm-border bg-lm-soft p-4 text-base font-medium leading-relaxed text-lm-ink sm:text-[17px]">
          {result.title}
        </p>
        <div className="mt-3 flex justify-end">
          <Meter value={titleLen} max={titleMaxChars} min={titleMinChars} />
        </div>
      </article>

      {/* 2. Tags */}
      <article className="lm-card lm-reveal rounded-3xl p-5 sm:p-7" style={{ animationDelay: "180ms" }}>
        <CardHeader
          icon={TagIcon}
          title={`Tags (${result.tags.length}/${tagCount})`}
          meta={`Each tag ${tagMaxChars} characters or fewer`}
        >
          <CopyButton text={result.tagsCsv} label="Copy All Tags" />
        </CardHeader>
        <ul className="flex flex-wrap gap-2">
          {result.tags.map((tag) => {
            const ok = tag.length <= tagMaxChars;
            return (
              <li
                key={tag}
                className={`inline-flex max-w-full items-center gap-2 rounded-full border py-1.5 pl-3.5 pr-1.5 text-sm font-medium ${
                  ok ? "border-lm-border-strong bg-white text-lm-ink" : "border-lm-danger bg-lm-danger/10 text-lm-danger"
                }`}
              >
                <span className="break-all">{tag}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    ok ? "bg-lm-tint text-lm-violet" : "bg-lm-danger/20 text-lm-danger"
                  }`}
                  title={`${tag.length} of ${tagMaxChars} characters`}
                >
                  {tag.length}
                </span>
              </li>
            );
          })}
        </ul>
      </article>

      </div>

      {/* 3. Description */}
      <article className="lm-card lm-reveal rounded-3xl p-5 sm:p-7" style={{ animationDelay: "240ms" }}>
        <CardHeader icon={DocIcon} title="Description" meta={`${wordCount} words · starts with your exact title`}>
          <CopyButton text={result.description} label="Copy Description" />
        </CardHeader>
        <div
          tabIndex={0}
          aria-label="Generated description"
          className="lm-scroll max-h-[28rem] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl border border-lm-border bg-lm-soft p-4 text-[15px] leading-relaxed text-lm-muted sm:max-h-[34rem] sm:p-5 lg:max-h-[640px]"
        >
          <HighlightedDescription text={result.description} />
        </div>
      </article>
      </div>
    </section>
  );
}
