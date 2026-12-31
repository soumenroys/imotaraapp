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
import { trailStrings, groupTrail, dayKey, dateOfKey, questionCount, type TrailItem, type TrailDay } from "@/lib/astro/trailStrings";
import { fullDate, dayMonthWeekday, monthYear, timeOfDay } from "@/lib/astro/fullDate";

const CLOSE_KEYS = new Set(["Escape", "Backspace", "GoBack", "BrowserBack"]);

function useTrailItems(headers: () => Promise<Record<string, string>>, person: string | null): TrailItem[] | null {
  const [items, setItems] = useState<TrailItem[] | null>(null);
  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const res = await fetch(person ? `/api/astro/history?person=${encodeURIComponent(person)}` : "/api/astro/history", { headers: await headers(), cache: "no-store" });
        const j = await res.json().catch(() => ({}));
        if (!gone) setItems(res.ok && Array.isArray(j.items) ? j.items : []);
      } catch { if (!gone) setItems([]); }
    })();
    return () => { gone = true; };
  }, [headers, person]);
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
        <div data-testid="trail-a" className={`max-w-[88%] rounded-2xl rounded-es-md bg-zinc-500/15 px-3 py-2 text-zinc-100 ${size}`}>
          <span className={`me-1 inline-block rounded-full px-2 align-middle ${big ? "text-sm" : "text-[10px]"} ${item.system === "western" ? "bg-teal-400/20 text-teal-800 dark:text-teal-200" : "bg-amber-400/25 text-amber-800 dark:text-amber-200"}`}>{sysName(item.system, t, t4)}</span>
          {item.topic && <span className={`me-1 inline-block rounded-full bg-zinc-500/15 px-2 align-middle text-zinc-300 ${big ? "text-sm" : "text-[10px]"}`}>{t3.topics[item.topic as TopicKey] ?? item.topic}</span>}
          <p dir="auto" className="mt-1 whitespace-pre-wrap">{item.answer}</p>
        </div>
      </div>
    </>
  );
}

/** Phones + computers (owner 31 Dec 2026, mock-up ①②): first ONLY the dates (newest first, by month, with
 *  search); tap a date → only that day's conversation, ‹ › to the previous / next date, ← back to the dates. */
export function StarsTrail({ lang, t, t3, t4, headers, onClose, person = null, who = null }: {
  lang: string; t: StarsStrings; t3: Round3Strings; t4: Round4Strings;
  headers: () => Promise<Record<string, string>>; onClose: () => void;
  /** saved people (31 Dec 2026): whose questions (null = "Me") and their name for the title */
  person?: string | null; who?: string | null;
}) {
  const s = trailStrings(lang);
  const items = useTrailItems(headers, person);
  const [query, setQuery] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const allDays = useMemo(() => groupTrail(items ?? []), [items]);           // oldest → newest
  const listDays = useMemo(() => groupTrail(items ?? [], query).reverse(), [items, query]); // newest first
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { closeRef.current?.focus(); scrollRef.current?.scrollTo({ top: 0 }); }, [openKey]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (openKey) setOpenKey(null); else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, openKey]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const idx = openKey ? allDays.findIndex((d) => d.key === openKey) : -1;
  const day = idx >= 0 ? allDays[idx] : null;
  const older = idx > 0 ? allDays[idx - 1] : null;
  const newer = idx >= 0 && idx < allDays.length - 1 ? allDays[idx + 1] : null;
  const todayKey = dayKey(new Date().toISOString());
  const yest = new Date(); yest.setDate(yest.getDate() - 1);
  const yesterdayKey = dayKey(yest.toISOString());
  const rel = (k: string) => (k === todayKey ? s.today : k === yesterdayKey ? s.yesterday : "");

  // Month headings for the date list.
  const months: { m: string; days: TrailDay[] }[] = [];
  for (const d of listDays) {
    const m = d.key.slice(0, 7);
    const last = months[months.length - 1];
    if (last && last.m === m) last.days.push(d); else months.push({ m, days: [d] });
  }

  // Portal to <body>: the page's own layers (site header) must never cover the trail's header.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={s.btn} data-testid="stars-trail" dir={RTL_LANGUAGES.has(lang) ? "rtl" : undefined} lang={lang}
      className="fixed inset-0 z-[80] flex flex-col bg-[#f8fafc] text-zinc-100 dark:bg-[#0e0e19]">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-2 border-b border-zinc-500/30 px-3 py-3" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
        <button ref={closeRef} type="button" onClick={() => (day ? setOpenKey(null) : onClose())} data-testid="stars-trail-close"
          aria-label={day ? s.allDates : s.close}
          className="shrink-0 rounded-full px-2 py-1 text-lg text-zinc-300 hover:bg-zinc-500/15"><span className="inline-block rtl:rotate-180">←</span></button>
        {day ? (
          <p data-testid="trail-day-title" className="min-w-0 font-semibold">{fullDate(dateOfKey(day.key), lang)}</p>
        ) : (
          <>
            <p className="shrink-0 font-semibold">🗂️ {s.btn}{who ? <span className="font-normal text-zinc-400" data-testid="trail-who"> · {who}</span> : null}</p>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={s.search} aria-label={s.search}
              data-testid="stars-trail-search"
              className="ms-auto min-w-0 flex-1 rounded-xl border border-zinc-600 bg-black/30 px-3 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 sm:max-w-xs" />
          </>
        )}
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-3 py-3">
          {items === null ? <p className="py-10 text-center text-sm text-zinc-400">{t.loading}</p>
            : items.length === 0 ? <p className="py-10 text-center text-sm text-zinc-400">{t3.historyEmpty}</p>
            : day ? (
              <section data-testid="trail-day" className="flex flex-col gap-2">
                {day.items.map((it) => (
                  <div key={it.id} className="flex flex-col gap-2">
                    <p className="mt-2 text-[11px] text-zinc-400">{timeOfDay(new Date(it.at), lang)}</p>
                    <Bubbles item={it} t={t} t3={t3} t4={t4} />
                  </div>
                ))}
                <div className="mt-4 flex items-center justify-between gap-3 text-sm text-indigo-700 dark:text-indigo-200">
                  {older ? <button type="button" data-testid="trail-older" onClick={() => setOpenKey(older.key)} className="rounded-full px-2 py-1 hover:bg-zinc-500/15">‹ {dayMonthWeekday(dateOfKey(older.key), lang)}</button> : <span />}
                  {newer ? <button type="button" data-testid="trail-newer" onClick={() => setOpenKey(newer.key)} className="rounded-full px-2 py-1 hover:bg-zinc-500/15">{dayMonthWeekday(dateOfKey(newer.key), lang)} ›</button> : <span />}
                </div>
              </section>
            )
            : listDays.length === 0 ? <p className="py-10 text-center text-sm text-zinc-400">{s.noMatch}</p>
            : months.map((g) => (
              <section key={g.m} className="flex flex-col gap-2">
                <p className="mt-2 px-1 text-[11px] tracking-wide text-zinc-400">{monthYear(g.m, lang)}</p>
                {g.days.map((d) => {
                  const r = rel(d.key);
                  const lastSys = d.items[d.items.length - 1].system;
                  return (
                    <button key={d.key} type="button" data-testid="trail-date" onClick={() => setOpenKey(d.key)}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-500/30 bg-zinc-500/[0.06] px-3 py-2.5 text-start hover:bg-zinc-500/[0.12]">
                      <span className="min-w-0">
                        <b className="block text-[15px] text-zinc-50">{fullDate(dateOfKey(d.key), lang)}</b>
                        <span className="text-xs text-zinc-400">{r ? `${r} · ` : ""}{questionCount(d.items.length, lang, num)} · {sysName(lastSys, t, t4)}</span>
                      </span>
                      <span className="shrink-0 text-lg text-indigo-600 dark:text-indigo-300"><span className="inline-block rtl:rotate-180">›</span></span>
                    </button>
                  );
                })}
              </section>
            ))}
          <p className="mt-4 text-center text-[11px] text-zinc-500">{t3.historyNote}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const RING = "rounded-2xl border-2 font-bold outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-300/50 focus:scale-[1.03]";

/** TV: ▲▼ choose a day on the left (newest first), its chat shows on the right; Back / the ◀ button closes. */
export function StarsTrailTv({ lang, t, t3, t4, headers, onClose, person = null, who = null }: {
  lang: string; t: StarsStrings; t3: Round3Strings; t4: Round4Strings;
  headers: () => Promise<Record<string, string>>; onClose: () => void;
  /** saved people (31 Dec 2026): whose questions (null = "Me") and their name for the title */
  person?: string | null; who?: string | null;
}) {
  const s = trailStrings(lang);
  const items = useTrailItems(headers, person);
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
        <p className="text-xl font-semibold">🗂️ {s.btn}{who ? <span className="font-normal text-white/60"> · {who}</span> : null}</p>
        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto p-1">
          {days.map((d, i) => (
            <button key={d.key} ref={i === 0 ? firstRef : undefined} type="button" data-testid="trail-tv-day"
              onFocus={() => setPick(i)} onClick={() => setPick(i)} aria-pressed={pick === i}
              className={`${RING} px-4 py-2 text-start text-lg ${pick === i ? "border-indigo-300 bg-indigo-500/25" : "border-white/20 bg-white/5"}`}>
              {fullDate(dateOfKey(d.key), lang)} · {questionCount(d.items.length, lang, num)}
            </button>
          ))}
        </div>
      </section>
      <section ref={chatRef} aria-live="polite" className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-white/15 bg-white/5 px-6 py-4">
        {items === null ? <p className="text-2xl text-zinc-400">{t.loading}</p>
          : !day ? <p className="text-2xl text-zinc-300">{t3.historyEmpty}</p>
          : <>
              <p className="text-center text-base text-zinc-400">{fullDate(dateOfKey(day.key), lang)}</p>
              {day.items.map((it) => <Bubbles key={it.id} item={it} t={t} t3={t3} t4={t4} big />)}
            </>}
      </section>
    </main>
  );
}
