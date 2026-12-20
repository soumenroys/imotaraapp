"use client";
// #214b (owner, 21 Dec 2026) — the two parts of #214 never built, with the wording the owner
// approved on 29 Nov (lib/imotara/imotaraDifferentStrings — unchanged, 22 languages + English):
//   ⑤ WhyDifferentBlock — home pages: title + welcome line + 4 points (owner picked "short block")
//   ③ WhyDifferentInfo  — a small ⓘ beside the Imotara name → card with all 6 points (owner picked)
// ⛔ never name another product · ⛔ no "AI" word · honest claims only (all six are real features).
import { useEffect, useRef, useState } from "react";
import { getDifferentStrings } from "@/lib/imotara/imotaraDifferentStrings";
import { isRtlLang } from "@/lib/lang/rtlLangs";
import { getImotaraProfile } from "@/lib/imotara/profile";

/** The 4 points on the home pages: listens for feelings · crisis numbers first · 22 languages · gentle questions. */
export const HOME_DIFFERENT_TIPS = [0, 1, 2, 4] as const;

export function WhyDifferentBlock({ lang }: { lang: string }) {
  const t = getDifferentStrings(lang);
  const rtl = isRtlLang(lang);
  return (
    <section
      lang={lang}
      dir={rtl ? "rtl" : "ltr"}
      aria-labelledby="why-different-title"
      className="imotara-glass-soft p-5 sm:p-6"
    >
      <h2 id="why-different-title" className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
        {t.tipTitle}
      </h2>
      <p className="mt-2 text-sm text-zinc-200">{t.welcome}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {HOME_DIFFERENT_TIPS.map((i) => (
          <li key={i} className="flex gap-2 text-sm text-zinc-300">
            <span aria-hidden className="mt-0.5 text-indigo-300">•</span>
            <span>{t.tips[i]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The person's chosen chat language, else the browser's ("auto" is not a language). */
function cardLang(): string {
  try {
    const pref = getImotaraProfile()?.user?.preferredLang;
    if (pref && String(pref) !== "auto") return String(pref);
  } catch { /* no profile */ }
  try {
    return (navigator.language || "en").split(/[-_]/)[0];
  } catch {
    return "en";
  }
}

export function WhyDifferentInfo({ fixedLang }: { fixedLang?: string }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(fixedLang ?? "en");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  const t = getDifferentStrings(lang);
  const rtl = isRtlLang(lang);

  return (
    <div ref={boxRef} className="relative inline-flex">
      <button
        type="button"
        aria-label={t.tipTitle}
        aria-expanded={open}
        onClick={() => { if (!open) setLang(fixedLang ?? cardLang()); setOpen((v) => !v); }}
        className="flex h-5 w-5 items-center justify-center rounded-full border border-white/15 text-[11px] leading-none text-zinc-400 transition hover:border-white/30 hover:text-zinc-200"
      >
        i
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t.tipTitle}
          lang={lang}
          dir={rtl ? "rtl" : "ltr"}
          className="absolute start-0 top-full z-50 mt-2 w-[22rem] max-w-[calc(100vw_-_2rem)] max-h-[75vh] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-4 text-start shadow-xl dark:border-zinc-700/60 dark:bg-zinc-900"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{t.tipTitle}</p>
            <button type="button" onClick={() => setOpen(false)} aria-label={t.close}
              className="-me-1 -mt-1 rounded-full px-2 py-0.5 text-sm text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
              ✕
            </button>
          </div>
          <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">{t.welcome}</p>
          <ul className="mt-3 space-y-1.5">
            {t.tips.map((tip, i) => (
              <li key={i} className="flex gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <span aria-hidden className="text-indigo-400">•</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
