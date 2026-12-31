"use client";
// #360 Stories home — the approved mock-up "NEW · Home" (owner 29 Dec 2026, 22:53 IST):
//   peach header → "How are you feeling today?" (10 feelings, optional filter) → "Where would you like to travel?"
//   (7 big regions) → that region's traditions / countries → the list. Read stories carry a green "Read" mark
//   (owner 29 Dec, Bengali) and "Not read yet" shows only the unread ones. All marks stay on this device.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FEELINGS, REGIONS, REGION_TINT, SUBS, filterStories, subKey, visibleFor, type FeelingId, type RegionId, type StoryCard } from "@/lib/stories/catalog";
import { FEELING_ART, HEADER_ART, REGION_ART } from "@/lib/stories/art";
import { fill, num, storiesLang } from "@/lib/stories/i18n";
import { READ_KEY, SAVED_KEY, useIdSet, usePerson } from "@/lib/stories/local";
import { RTL_LANGUAGES } from "@/lib/social/languages";
import { hasStories, useTranslatedTitles } from "@/lib/stories/useTranslation";
import { Art, FEEL_TINT, Heart, ReadMark, titleFont } from "./ui";
import LanguageButton from "@/components/imotara/LanguageButton";

const PAGE = 20;
const FILTER_KEY = "imotara.stories.filter.v1"; // this tab only: coming Back from a story keeps the choice

type F = { feel: FeelingId | null; region: RegionId; sub: string | null; unreadOnly: boolean; savedOnly: boolean; shown: number };
const START: F = { feel: null, region: "all", sub: null, unreadOnly: false, savedOnly: false, shown: PAGE };

/** base/q (#364): inside the phone/TV app the pages live at /embed/stories and keep ?lang=&tv= on every link. */
export default function StoriesClient({ cards, base = "/stories", q = "" }: { cards: StoryCard[]; base?: string; q?: string }) {
  const { lang, minor } = usePerson();
  const L = useMemo(() => storiesLang(lang), [lang]);
  const u = L.ui;
  const titles = useTranslatedTitles(lang);
  const [read] = useIdSet(READ_KEY);
  const [saved] = useIdSet(SAVED_KEY);
  const [f, setF] = useState<F>(START);
  useEffect(() => {
    const id = window.setTimeout(() => {
      try { const j = JSON.parse(sessionStorage.getItem(FILTER_KEY) || "null"); if (j && typeof j === "object") setF({ ...START, ...j }); } catch { /* none */ }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  const set = (patch: Partial<F>) => setF((x) => {
    const next = { ...x, shown: PAGE, ...patch };
    try { sessionStorage.setItem(FILTER_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    return next;
  });

  const mine = useMemo(() => visibleFor(cards, minor), [cards, minor]);
  const list = useMemo(() => filterStories(mine, f, read, saved), [mine, f, read, saved]);
  const readHere = useMemo(() => mine.filter((s) => read.has(s.id)).length, [mine, read]);
  // tile and chip counts follow the chosen feeling, so a number always matches the list it opens
  const byFeel = useMemo(() => (f.feel ? mine.filter((s) => s.feelings.includes(f.feel!)) : mine), [mine, f.feel]);
  const regionCount = (r: RegionId) => (r === "all" ? byFeel.length : byFeel.filter((s) => s.region === r).length);
  const subs = f.region === "all" ? [] : SUBS[f.region];
  const where = (s: StoryCard) => L.subs[subKey(s.region, s.sub)] ?? L.regions[s.region];

  return (
    <div className="mx-auto w-full max-w-2xl pb-16" lang={lang} dir={RTL_LANGUAGES.has(lang) ? "rtl" : undefined}>
      {/* header: smiling sun over an open book */}
      <div className="rounded-b-[28px] bg-[#ffe9c7] px-5 pb-6 pt-5 dark:bg-amber-900/30">
        <div className="flex items-center justify-end gap-2">
          <LanguageButton />
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#7c2d12] dark:bg-white/10 dark:text-amber-100">{u.free}</span>
        </div>
        <div className="flex items-center gap-3">
          <Art art={HEADER_ART} size={96} className="flex-none" />
          <div>
            <h1 className={`${titleFont.className} text-[32px] font-extrabold leading-none text-[#7c2d12] dark:text-amber-100`}>{u.title}</h1>
            <p className="mt-1 text-sm leading-snug text-[#5b3a12] dark:text-amber-100/80">{fill(u.intro, { n: mine.length }, L)}</p>
          </div>
        </div>
      </div>

      <div className="space-y-6 px-4 pt-5">
        {lang !== "en" && !hasStories(lang) && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{u.englishOnly}</p>}

        <section>
          <h2 className="mb-1 text-[17px] font-bold text-zinc-900 dark:text-zinc-50">{u.howFeeling}</h2>
          <p className="mb-2.5 text-xs text-zinc-500">{u.feelingHint}</p>
          <div className="grid grid-cols-5 gap-2">
            {FEELINGS.map((k) => {
              const on = f.feel === k; const t = FEEL_TINT[k];
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => set({ feel: on ? null : k })}
                  className="flex flex-col items-center gap-1 rounded-2xl border-2 px-1 py-2 text-[11px] font-semibold leading-tight transition-colors"
                  style={{ background: on ? t.bg : undefined, borderColor: on ? t.ring : "transparent", color: on ? t.ink : undefined }}>
                  <Art art={FEELING_ART[k]} size={30} />
                  <span className={on ? "" : "text-zinc-700 dark:text-zinc-300"}>{L.feelings[k]}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="mb-2.5 text-[17px] font-bold text-zinc-900 dark:text-zinc-50">{u.whereTravel}</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {REGIONS.map((r) => {
              const on = f.region === r; const t = REGION_TINT[r];
              return (
                <button key={r} type="button" aria-pressed={on} onClick={() => set({ region: r, sub: null })}
                  className="flex flex-col items-center gap-1 rounded-2xl border-2 px-1.5 py-2.5 text-center"
                  style={{ background: t.bg, borderColor: on ? t.ring : "transparent", color: t.ink }}>
                  <Art art={REGION_ART[r]} size={44} />
                  <span className="text-[12px] font-bold leading-tight">{L.regions[r]}</span>
                  <span className="text-[11px] opacity-80">{num(regionCount(r), L)}</span>
                </button>
              );
            })}
          </div>
          {subs.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5 rounded-2xl p-3" style={{ background: REGION_TINT[f.region].bg }}>
              <span className="w-full text-xs font-bold" style={{ color: REGION_TINT[f.region].ink }}>{fill(u.chooseSub, { region: L.regions[f.region] }, L)}</span>
              {[null, ...subs].map((s) => {
                const on = f.sub === s;
                const n = s ? byFeel.filter((x) => x.region === f.region && x.sub === s).length : regionCount(f.region);
                if (s && !n) return null;
                return (
                  <button key={s ?? "all"} type="button" aria-pressed={on} onClick={() => set({ sub: s })}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${on ? "text-white" : "bg-white text-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"}`}
                    style={{ borderColor: REGION_TINT[f.region].ring, background: on ? REGION_TINT[f.region].ring : undefined }}>
                    {s ? L.subs[subKey(f.region, s)] : u.all} <span className="opacity-70">{num(n, L)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="me-auto text-sm font-semibold text-zinc-700 dark:text-zinc-300">{fill(u.count, { n: list.length }, L)}</span>
            <button type="button" aria-pressed={f.unreadOnly} onClick={() => set({ unreadOnly: !f.unreadOnly })}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${f.unreadOnly ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 text-zinc-700 dark:border-white/15 dark:text-zinc-200"}`}>
              {u.unreadOnly}
            </button>
            <button type="button" aria-pressed={f.savedOnly} onClick={() => set({ savedOnly: !f.savedOnly })}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${f.savedOnly ? "border-rose-600 bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200" : "border-zinc-300 text-zinc-700 dark:border-white/15 dark:text-zinc-200"}`}>
              <Heart on={f.savedOnly} /> {u.savedOnly} {saved.size > 0 && <span className="opacity-70">{num(mine.filter((s) => saved.has(s.id)).length, L)}</span>}
            </button>
          </div>
          {readHere > 0 && <p className="mb-2 text-xs text-emerald-700 dark:text-emerald-300">{fill(u.readCount, { n: readHere, m: mine.length }, L)}</p>}

          {list.length === 0 ? (
            <p className="rounded-2xl bg-zinc-50 px-4 py-6 text-center text-sm text-zinc-500 dark:bg-white/5">{u.none}</p>
          ) : (
            <ul className="space-y-2.5">
              {list.slice(0, f.shown).map((s) => {
                const isRead = read.has(s.id); const t = REGION_TINT[s.region];
                return (
                  <li key={s.id}>
                    <Link href={`${base}/${s.id}${q}`}
                      className={`flex items-center gap-3 rounded-2xl border bg-white p-2.5 hover:border-orange-300 dark:bg-white/5 ${isRead ? "border-emerald-200 dark:border-emerald-500/30" : "border-zinc-200 dark:border-white/10"}`}>
                      <span className="relative flex h-14 w-14 flex-none items-center justify-center rounded-xl" style={{ background: t.bg }}>
                        <Art art={REGION_ART[s.region]} size={36} />
                        <span className="absolute -bottom-1 -end-1 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm dark:bg-zinc-800">
                          <Art art={FEELING_ART[s.feelings[0]]} size={16} />
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span lang={titles[s.id] ? lang : "en"} className={`block font-semibold leading-snug ${isRead ? "text-zinc-500 dark:text-zinc-400" : "text-zinc-900 dark:text-zinc-50"}`}>{titles[s.id] ?? s.title}</span>
                        <span className="block text-xs text-zinc-500">{where(s)} · {fill(u.minutes, { n: s.minutes }, L)}</span>
                        <span className="block text-[11px] font-semibold text-[#9a3412] dark:text-orange-300">{s.feelings.map((x) => L.feelings[x]).join(" · ")}</span>
                      </span>
                      <span className="flex flex-none flex-col items-end gap-1">
                        {isRead && <ReadMark label={u.read} />}
                        {saved.has(s.id) && <Heart on />}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {list.length > f.shown && (
            <button type="button" onClick={() => setF((x) => ({ ...x, shown: x.shown + PAGE }))}
              className="mt-3 w-full rounded-2xl border border-orange-300 py-2.5 text-sm font-semibold text-[#9a3412] dark:text-orange-300">{u.showMore}</button>
          )}
          <p className="mt-4 text-center text-[11px] text-zinc-400">{u.privacy}</p>
        </section>
      </div>
    </div>
  );
}
