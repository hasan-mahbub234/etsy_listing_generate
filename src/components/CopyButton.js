"use client";

import { useState } from "react";
import { copyText } from "@/lib/browser";
import { CheckIcon, CopyIcon } from "./Icons";

/** Copy button that shows "Copied!" for 2 seconds. */
export default function CopyButton({ text, label }) {
  const [state, setState] = useState("idle"); // idle | copied | failed

  async function onClick() {
    const ok = await copyText(text);
    setState(ok ? "copied" : "failed");
    setTimeout(() => setState("idle"), 2000);
  }

  const copied = state === "copied";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-live="polite"
      className={`inline-flex min-h-10 w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 sm:w-auto ${
        copied
          ? "bg-lm-success text-white shadow-[0_8px_20px_-10px_rgba(18,160,106,0.8)]"
          : "lm-brand-gradient text-white shadow-[0_8px_20px_-10px_rgba(47,75,176,0.8)] hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-10px_rgba(91,54,184,0.8)] active:translate-y-0"
      }`}
    >
      {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
      {copied ? "Copied!" : state === "failed" ? "Select & copy manually" : label}
    </button>
  );
}
