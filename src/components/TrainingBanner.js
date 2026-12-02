import settings from "../../config/settings.js";

/**
 * The "Watch Training" card under the tool.
 * Change the picture, text and link in config/settings.js (the `training` section).
 * Words written inside [brackets] in the text are shown in purple.
 */
export default function TrainingBanner() {
  const { enabled, image, text, buttonText, buttonLink } = settings.training || {};
  if (!enabled) return null;

  const parts = String(text || "").split(/(\[[^\]]+\])/g);

  return (
    <aside
      aria-label="Free training"
      className="mx-auto flex w-full max-w-4xl flex-col items-center gap-5 rounded-2xl border-[1.5px] border-lm-violet/70 bg-white p-4 shadow-[0_14px_40px_-24px_rgba(91,54,184,0.55)] sm:p-6 md:flex-row md:gap-8"
    >
      <a
        href={buttonLink}
        target="_blank"
        rel="noopener noreferrer"
        className="block w-full shrink-0 overflow-hidden rounded-xl transition hover:opacity-95 md:w-[272px]"
        tabIndex={-1}
        aria-hidden="true"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" width={1600} height={900} loading="lazy" className="block aspect-video h-auto w-full object-cover" />
      </a>

      <p className="flex-1 text-center font-display text-xl font-bold leading-snug text-lm-ink sm:text-2xl md:text-left md:text-[25px] md:leading-[1.4]">
        {parts.map((part, i) =>
          /^\[.*\]$/.test(part) ? (
            <span key={i} className="text-lm-violet-strong">
              {part.slice(1, -1)}
            </span>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </p>

      <a
        href={buttonLink}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-lg bg-lm-violet px-4 py-2 font-display text-lg font-bold text-white shadow-[0_10px_22px_-12px_rgba(154,95,224,0.9)] transition hover:-translate-y-0.5 hover:bg-lm-violet-strong md:w-auto"
      >
        {buttonText}
      </a>
    </aside>
  );
}
