"use client";
// #362 (owner 31 Dec 2026, mock-up approved): the 🌐 button that changes the language for ALL of Imotara.
// Same button on Stars, Yoga and Stories (pill) and as the first row of the ☰ menu (row). One list of 22
// languages; picking one saves it as the person's Imotara language (lib/lang/imotaraLang.ts), so chat
// replies, voice, menus, stars, yoga and stories all follow at once.
// ⛔ Hidden inside the phone/TV app (?lang=): the app owns the language there.

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Globe } from "lucide-react";
import { IMOTARA_LANGS, inAppLang, nativeName, readImotaraLang, setImotaraLang, useImotaraLang } from "@/lib/lang/imotaraLang";
import { langSheetStrings } from "@/lib/lang/langSheetStrings";

export default function LanguageButton({ variant = "pill", className = "", onPicked }: {
  variant?: "pill" | "row";
  className?: string;
  /** e.g. close the ☰ menu after a pick */
  onPicked?: () => void;
}) {
  const lang = useImotaraLang();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [hidden, setHidden] = useState(true);
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => { setHidden(Boolean(inAppLang())); setChosen(readImotaraLang()); }, 0);
    return () => window.clearTimeout(id);
  }, [lang]);

  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setDone(null), 3500);
    return () => window.clearTimeout(id);
  }, [done]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (hidden) return null;
  const u = langSheetStrings(lang);
  const label = chosen ? nativeName(chosen) : nativeName(lang);

  const pick = (code: (typeof IMOTARA_LANGS)[number]["code"]) => {
    setOpen(false);
    if (code !== chosen) {
      setImotaraLang(code);
      setDone(langSheetStrings(code).done.replace("{name}", nativeName(code)));
    }
    onPicked?.();
  };

  return (
    <>
      {variant === "row" ? (
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
          className={`flex w-full items-center justify-between gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-sm text-zinc-100 hover:bg-violet-500/20 ${className}`}>
          <span className="flex items-center gap-2"><Globe className="h-4 w-4 text-violet-300" aria-hidden />{u.language}</span>
          <span className="font-semibold text-violet-200">{label} ▾</span>
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${u.language}: ${label}`}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-700 hover:bg-violet-500/20 dark:text-violet-200 ${className}`}>
          <Globe className="h-3.5 w-3.5" aria-hidden />{label} ▾
        </button>
      )}

      {done && !open && createPortal(
        <p role="status" className="fixed inset-x-0 bottom-4 z-[70] mx-auto w-fit max-w-[92vw] rounded-full bg-emerald-600 px-4 py-2 text-center text-sm text-white shadow-lg">
          ✓ {done}
        </p>,
        document.body,
      )}

      {/* On document.body: inside the header (blurred, sticky) a "fixed" box is placed against the header, not the
          screen. data-imotara-lang-sheet lets the ☰ menu's outside-click check leave it alone. */}
      {open && createPortal(
        <div data-imotara-lang-sheet="" className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={u.title} onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-white/10 bg-zinc-900 p-4 text-zinc-100 shadow-2xl sm:rounded-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-semibold">{u.title}</p>
                <p className="text-xs text-zinc-400">{u.forAll}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full px-2 py-1 text-sm text-zinc-400 hover:bg-white/10">✕<span className="sr-only">{u.close}</span></button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {IMOTARA_LANGS.map((l) => (
                <button key={l.code} type="button" lang={l.code} onClick={() => pick(l.code)} aria-pressed={l.code === chosen}
                  className={`rounded-lg px-3 py-2 text-start text-sm ${l.code === chosen ? "bg-violet-600 font-semibold text-white" : "bg-white/5 hover:bg-white/10"}`}>
                  {l.native}
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
