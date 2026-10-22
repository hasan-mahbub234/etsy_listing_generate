import settings from "../../config/settings.js";
import { CheckIcon, SparkIcon } from "./Icons";

const FEATURES = ["Keyword-cluster title", "13 optimized tags", "SEO description"];

/**
 * Top bar with the logo, then the brand hero band.
 * Phones: centered and stacked. Large screens: slim horizontal band
 * (title left, features right) so the whole tool fits on one screen.
 * `account` = optional element shown at the right of the top bar (logged-in student).
 * To change the logo, replace public/logo.png (or set brand.logoPath in config/settings.js).
 */
export default function Header({ account = null }) {
  const { logoPath, toolName, tagline } = settings.brand;
  // Put "page 1" in orange inside the tagline.
  const [before, after] = tagline.split(/page 1/i);
  const hasPageOne = /page 1/i.test(tagline);

  return (
    <header>
      {/* Top bar */}
      <div className="border-b border-lm-border bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:h-[68px] sm:px-6 lg:h-16 lg:px-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoPath} alt="ListMagic Etsy Ranker" width={720} height={202} className="h-9 w-auto sm:h-11" />
          {account}
        </div>
      </div>

      {/* Hero */}
      <div className="lm-hero">
        <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-9 text-center sm:px-6 sm:pb-28 sm:pt-12 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:px-8 lg:pb-12 lg:pt-5 lg:text-left">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white/90 backdrop-blur lg:hidden">
              <SparkIcon className="h-3.5 w-3.5 text-lm-orange-2" />
              AI listing optimizer for Etsy
            </span>
            <h1 className="mx-auto mt-4 max-w-2xl font-display text-[28px] font-extrabold leading-[1.15] tracking-tight text-white sm:text-5xl lg:mx-0 lg:mt-0 lg:max-w-none lg:text-[32px] xl:text-4xl">
              {toolName}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-base font-medium text-white/80 sm:text-lg lg:mx-0 lg:mt-1 lg:text-base">
              {hasPageOne ? (
                <>
                  {before}
                  <span className="lm-orange-text font-bold">page 1</span>
                  {after}
                </>
              ) : (
                tagline
              )}
            </p>
          </div>
          <ul className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 lg:mt-0 lg:max-w-md lg:shrink-0 lg:justify-end xl:max-w-none xl:flex-nowrap">
            {FEATURES.map((f) => (
              <li
                key={f}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/15 sm:text-sm"
              >
                <CheckIcon className="h-3.5 w-3.5 text-lm-orange-2" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </header>
  );
}
