"use client";

import { useRef, useState } from "react";
import settings from "../../config/settings.js";
import { dataUrlKB, resizeImage } from "@/lib/browser";
import { ImageIcon, TrashIcon, UploadIcon } from "./Icons";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

/**
 * Drag & drop / click-to-browse upload for ONE main product photo.
 * The photo is shrunk in the browser before it is sent.
 * Calls onChange({ dataUrl, name }) or onChange(null).
 */
export default function PhotoUpload({ value, onChange, disabled }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { photoMaxUploadMB, photoResizeMaxPx, photoMaxSendKB } = settings.inputs;

  async function handleFile(file) {
    setError("");
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      setError("Please choose a JPG, PNG or WEBP photo.");
      return;
    }
    if (file.size > photoMaxUploadMB * 1024 * 1024) {
      setError(`That photo is larger than ${photoMaxUploadMB} MB. Please choose a smaller one.`);
      return;
    }
    setBusy(true);
    try {
      let dataUrl = await resizeImage(file, photoResizeMaxPx, 0.85);
      if (dataUrlKB(dataUrl) > photoMaxSendKB) dataUrl = await resizeImage(file, 768, 0.7);
      if (dataUrlKB(dataUrl) > photoMaxSendKB) throw new Error("too large");
      onChange({ dataUrl, name: file.name });
    } catch {
      setError("We could not read that photo. Please try another JPG, PNG or WEBP image.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    handleFile(e.dataTransfer.files?.[0]);
  }

  return (
    <div>
      <input
        ref={inputRef}
        id="lm-photo"
        type="file"
        accept={ACCEPTED.join(",")}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {value ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-lm-border bg-lm-soft p-3 sm:flex-row sm:p-4 lg:gap-3 lg:p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value.dataUrl}
            alt="Your product photo preview"
            className="h-44 w-44 rounded-xl bg-white object-cover shadow-sm ring-1 ring-lm-border sm:h-28 sm:w-28 lg:h-14 lg:w-14 lg:rounded-lg"
          />
          <div className="w-full min-w-0 flex-1 text-center sm:text-left lg:flex lg:items-center lg:justify-between lg:gap-3">
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-lm-ink sm:justify-start">
              <ImageIcon className="h-4 w-4 shrink-0 text-lm-violet" />
              <span className="truncate">{value.name}</span>
            </p>
            <p className="mt-1 text-xs font-medium text-lm-success lg:hidden">Photo ready</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:flex lg:mt-0 lg:shrink-0">
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className="min-h-10 rounded-xl border border-lm-border-strong bg-white px-4 py-2 text-sm font-semibold text-lm-ink lg:min-h-9 lg:px-3 transition hover:border-lm-violet hover:text-lm-violet disabled:opacity-50"
              >
                Replace
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setError("");
                  onChange(null);
                }}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-lm-border-strong bg-white px-4 py-2 text-sm font-semibold text-lm-muted lg:min-h-9 lg:px-3 transition hover:border-lm-danger hover:text-lm-danger disabled:opacity-50"
              >
                <TrashIcon className="h-4 w-4" /> Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`group flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-all duration-200 sm:py-10 lg:flex-row lg:justify-start lg:gap-4 lg:px-4 lg:py-3.5 lg:text-left ${
            dragging
              ? "border-lm-violet bg-lm-tint shadow-[0_0_0_4px_rgba(154,95,224,0.15)]"
              : "border-lm-border-strong bg-gradient-to-b from-lm-soft to-white hover:border-lm-violet hover:bg-lm-tint/50"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl lm-brand-gradient lg:h-11 lg:w-11 text-white shadow-[0_10px_24px_-10px_rgba(91,54,184,0.9)] transition-transform group-hover:-translate-y-0.5">
            {busy ? (
              <span className="h-5 w-5 rounded-full border-2 border-white/30 border-t-white lm-spin" />
            ) : (
              <UploadIcon className="h-5 w-5" />
            )}
          </span>
          <span className="flex flex-col items-center gap-1 lg:items-start">
          <span className="text-[15px] font-semibold text-lm-ink">
            {busy ? (
              "Preparing photo..."
            ) : (
              <>
                <span className="sm:hidden">
                  Tap to <span className="text-lm-violet">choose a photo</span>
                </span>
                <span className="hidden sm:inline">
                  Drag &amp; drop your photo, or <span className="text-lm-violet underline underline-offset-4">browse</span>
                </span>
              </>
            )}
          </span>
          <span className="text-xs text-lm-faint">JPG, PNG or WEBP · up to {photoMaxUploadMB} MB</span>
          </span>
        </button>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-lm-danger">
          {error}
        </p>
      )}
    </div>
  );
}
