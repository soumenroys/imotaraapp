"use client";
// Owner 31 Dec 2026 — mock-up A "chat trail" (Reports: starshist mock): Your stars → 🗂️ earlier
// conversations as ONE chat — every earlier question and its answer, grouped by day, oldest at the top and
// newest at the bottom (like chat), each answer tagged Western / Vedic / KP (+ topic). Phones + computers:
// full-screen with a search box. TV (remote): day list on the left, that day's chat on the right.
// Reads only the person's own saved questions (/api/astro/history); nothing new is stored, no extra cost.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { num } from "@/lib/astro/names";
import type { StarsStrings } from "@/lib/astro/strings";
import type { Round3Strings, TopicKey } from "@/lib/astro/strings3";
import type { Round4Strings } from "@/lib/astro/strings4";
import { RTL_LANGUAGES } from "@/lib/social/languages";
import { trailStrings, groupTrail, dayLabel, type TrailItem } from "@/lib/astro/trailStrings";

const CLOSE_KEYS = new Set(["Escape", "Backspace", "GoBack", "BrowserBack"]);

function useTrailItems(headers: () => Promise<Record<string, string>>): TrailItem[] | null {
  const [items, setItems] = useState<TrailItem[] | null>(null);
  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const res = await fetch("/api/astro/history", { headers: await headers(), cache: "no-store" });
        const j = await res.json().catch(() => ({}));
        if (!gone) setItems(res.ok && Array.isArray(j.items) ? j.items : []);
      } catch { if (!gone) setItems([]); }
    })();
    return () => { gone = true; };
  }, [headers]);
  return items;
}

function sysName(s: string, t: StarsStrings, t4: Round4Strings): string {
  return s === "kp" ? t4.kp : s === "vedic" ? t.vedic : t.western;
}

function Bubbles({ item, t, t3, t4, big }: { item: TrailItem; t: StarsStrings; t3: Round3Strings; t4: Round4Strings; big?: boolean }) {
  const size = big ? "text-xl leading-relaxed" : "text-sm leading-6";
  return (
    <>
      <div className="flex justify-end">
        <p data-testid="trail-q" dir="auto" className={`max-w-[82%] whitespace-pre-wrap rounded-2xl rounded-ee-md bg-indigo-600 px-3 py-2 text-white ${size}`}>{item.question}</p>
      </div>
      <div className="flex justify-start">
        <div data-testid="trail-a" className={`max-w-[88%] rounded-2xl rounded-es-md bg-zinc-800/80 px-3 py-2 text-zinc-100 ${size}`}>
          <span className={`me-1 inline-block rounded-full px-2 align-middle ${big ? "text-sm" : "text-[10px]"} ${item.system === "western" ? "bg-teal-400/15 text-teal-200" : "bg-amber-400/15 text-amber-200"}`}>{sysName(item.system, t, t4)}</span>
          {item.topic && <span className={`me-1 inline-block rounded-full bg-white/10 px-2 align-middle text-zinc-300 ${big ? "text-sm" : "text-[10px]"}`}>{t3.topics[item.topic as TopicKey] ?? item.topic}</span>}
          <p dir="auto" className="mt-1 whitespace-pre-wrap">{item.answer}</p>
        </div>
      </div>
    </>
  );
}

/** Phones + computers: full-screen chat trail with search. */
export function StarsTrail({ lang, t, t3, t4, headers, onClose }: {
  lang: string; t: StarsStrings; t3: Round3Strings; t4: Round4Strings;
  headers: () => Promise<Record<string, string>>; onClose: () => void;
}) {
  const s = trailStrings(lang);
  const items = useTrailItems(headers);
  const [query, setQuery] = useState("");
  const days = useMemo(() => groupTrail(items ?? [], query), [items, query]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => { if (items && !query) endRef.current?.scrollIntoView({ block: "end" }); }, [items, query]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  // Portal to <body>: the page's own layers (site header) must never cover the trail's header.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={s.btn} data-testid="stars-trail" dir={RTL_LANGUAGES.has(lang) ? "rtl" : undefined} lang={lang}
      className="fixed inset-0 z-[80] flex flex-col bg-[#0e0e19] text-zinc-100">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-2 border-b border-zinc-700/60 px-3 py-3" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
        <button ref={closeRef} type="button" onClick={onClose} data-testid="stars-trail-close" aria-label={s.close}
          className="shrink-0 rounded-full px-2 py-1 text-lg text-zinc-300 hover:bg-white/10"><span className="inline-block rtl:rotate-180">←</span></button>
        <p className="shrink-0 font-semibold">🗂️ {s.btn}</p>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={s.search} aria-label={s.search}
          data-testid="stars-trail-search"
          className="ms-auto min-w-0 flex-1 rounded-xl border border-zinc-600 bg-black/30 px-3 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 sm:max-w-xs" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-3 py-3">
          {items === null ? <p className="py-10 text-center text-sm text-zinc-400">{t.loading}</p>
            : items.length === 0 ? <p className="py-10 text-center text-sm text-zinc-400">{t3.historyEmpty}</p>
            : days.length === 0 ? <p className="py-10 text-center text-sm text-zinc-400">{s.noMatch}</p>
            : days.map((d) => (
              <section key={d.key} data-testid="trail-day" className="flex flex-col gap-2">
                <p className="my-2 text-center text-[11px] text-zinc-400">{dayLabel(d.key, lang)}</p>
                {d.items.map((it) => <Bubbles key={it.id} item={it} t={t} t3={t3} t4={t4} />)}
              </section>
            ))}
          <p className="mt-4 text-center text-[11px] text-zinc-500">{t3.historyNote}</p>
          <div ref={endRef} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

const RING = "rounded-2xl border-2 font-bold outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-300/50 focus:scale-[1.03]";

/** TV: ▲▼ choose a day on the left (newest first), its chat shows on the right; Back / the ◀ button closes. */
export function StarsTrailTv({ lang, t, t3, t4, headers, onClose }: {
  lang: string; t: StarsStrings; t3: Round3Strings; t4: Round4Strings;
  headers: () => Promise<Record<string, string>>; onClose: () => void;
}) {
  const s = trailStrings(lang);
  const items = useTrailItems(headers);
  const days = useMemo(() => groupTrail(items ?? []).reverse(), [items]); // newest day first in the list
  const [pick, setPick] = useState(0);
  const firstRef = useRef<HTMLButtonElement | null>(null);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { (firstRef.current ?? backRef.current)?.focus(); }, [items]);
  useEffect(() => { chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight }); }, [pick, items]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (CLOSE_KEYS.has(e.key)) { e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const day = days[pick] ?? null;
  return (
    <main data-testid="stars-trail-tv" dir={RTL_LANGUAGES.has(lang) ? "rtl" : undefined} lang={lang}
      className="grid h-screen grid-cols-[minmax(0,30%)_minmax(0,1fr)] gap-6 overflow-hidden px-10 py-6 text-zinc-50">
      <section className="flex min-h-0 flex-col gap-3">
        <button ref={backRef} type="button" onClick={onClose} data-testid="stars-trail-tv-back"
          className={`${RING} border-white/25 bg-white/10 px-5 py-2.5 text-start text-lg`}>◀ {t.title}</button>
        <p className="text-xl font-semibold">🗂️ {s.btn}</p>
        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto p-1">
          {days.map((d, i) => (
            <button key={d.key} ref={i === 0 ? firstRef : undefined} type="button" data-testid="trail-tv-day"
              onFocus={() => setPick(i)} onClick={() => setPick(i)} aria-pressed={pick === i}
              className={`${RING} px-4 py-2 text-start text-lg ${pick === i ? "border-indigo-300 bg-indigo-500/25" : "border-white/20 bg-white/5"}`}>
              {dayLabel(d.key, lang)} · {sysName(d.items[d.items.length - 1].system, t, t4)} · {num(d.items.length, lang)}
            </button>
          ))}
        </div>
      </section>
      <section ref={chatRef} aria-live="polite" className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-white/15 bg-white/5 px-6 py-4">
        {items === null ? <p className="text-2xl text-zinc-400">{t.loading}</p>
          : !day ? <p className="text-2xl text-zinc-300">{t3.historyEmpty}</p>
          : <>
              <p className="text-center text-base text-zinc-400">{dayLabel(day.key, lang)}</p>
              {day.items.map((it) => <Bubbles key={it.id} item={it} t={t} t3={t3} t4={t4} big />)}
            </>}
      </section>
    </main>
  );
}
