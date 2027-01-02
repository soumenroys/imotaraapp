"use client";
// #358 (owner 28 Dec 2026): Yoga, breathing & mudras — free, in the ☰ menu, voice guided.
// Screens follow the approved mock-up (Reports/Yoga_UX_mockup_28Dec2026.png):
//   home (problem chips + own words + browse) → one-time safety check → 3 cards → practice → guided player.
// Safety answers stay in this browser / phone (localStorage) and are never sent anywhere.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import StatusLine, { useStatusText } from "@/components/imotara/StatusLine";
import Link from "next/link";
import { PRACTICE_BY_ID, SAFETY_FLAGS, type SafetyFlag, type YogaKind, type YogaPractice } from "@/lib/yoga/practices";
import { PROBLEMS, PROBLEM_BY_ID, browse, freshAnswers, matchProblem, moreFor, suggest, type SafetyAnswers } from "@/lib/yoga/suggest";
import { YOGA_IMAGES } from "@/lib/yoga/images";
import { isCrisisTier2 } from "@/lib/emotion/keywordMaps";
import { getCrisisResourcesForCountry } from "@/lib/safety/crisisResources";
import { detectCountryCode } from "@/lib/safety/detectCountry";
import { getImotaraProfile } from "@/lib/imotara/profile";
import LanguageButton from "@/components/imotara/LanguageButton";
import { useImotaraLang } from "@/lib/lang/imotaraLang";
import { guestChatToken } from "@/lib/imotara/guestChatIdentity";
import { appToken, askApp, followAppVoice, inApp, tvMode } from "@/lib/astro/inApp";
import { tellApp } from "@/lib/connect/useAppToken";
import { sessionLines } from "@/lib/yoga/session";
import { EN_YOGA, YOGA_SPEECH_TAG, fill, num, yogaLang, type YogaLang } from "@/lib/yoga/i18n";
import { RTL_LANGUAGES } from "@/lib/social/languages";
import { newListenId } from "@/lib/imotara/listenId";
import { useTokenStatus } from "@/hooks/useTokenStatus";
import { useTokenText } from "@/lib/imotara/tokenText";
import { fmt as fmtTok } from "@/lib/lang/pageText";

const SAFETY_KEY = "imotara.yoga.safety.v1";
const KIND_ICON: Record<YogaKind, string> = { posture: "🧘", breath: "🌬️", mudra: "✋" };
/** The page's words + the language code (for the voice). */
const YogaCtx = createContext<{ L: YogaLang; lang: string; tv?: boolean }>({ L: EN_YOGA, lang: "en" });
const useYoga = () => useContext(YogaCtx);
const kindLabel = (L: YogaLang, k: YogaKind) => (k === "posture" ? L.ui.kindPosture : k === "breath" ? L.ui.kindBreath : L.ui.kindMudra);
const kindPlural = (L: YogaLang, k: YogaKind) => (k === "posture" ? L.ui.postures : k === "breath" ? L.ui.breathing : L.ui.mudras);

type SafetyState = { done: boolean; answers: SafetyAnswers };
type View =
  | { v: "home" }
  | { v: "safety"; then: View }
  | { v: "suggest"; problem: string; health?: boolean; flags?: SafetyFlag[] }
  | { v: "detail"; id: string }
  | { v: "browse"; kind: YogaKind }
  | { v: "play"; ids: string[] }
  | { v: "crisis" };

function readSafety(): SafetyState {
  try { const j = JSON.parse(localStorage.getItem(SAFETY_KEY) || "null"); if (j && typeof j === "object") return { done: !!j.done, answers: freshAnswers(j.answers ?? {}, j.periodAt) }; } catch { /* none */ }
  return { done: false, answers: {} };
}

function Picture({ p, size }: { p: YogaPractice; size: "sm" | "md" | "lg" }) {
  const { L } = useYoga();
  const box = size === "lg" ? "h-64 w-full" : size === "md" ? "h-56 w-full" : "h-20 w-20 flex-none";
  if (YOGA_IMAGES.has(p.id)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/yoga/${p.id}.webp`} alt={`${L.practices[p.id]?.common ?? p.common} — ${p.name}`} className={`${box} rounded-2xl bg-[#fbf8ff] object-contain`} loading="lazy" />;
  }
  return <div className={`${box} flex items-center justify-center rounded-2xl bg-indigo-50 text-3xl dark:bg-white/5`} aria-hidden>{KIND_ICON[p.kind]}</div>;
}

function Card({ p, onOpen }: { p: YogaPractice; onOpen: () => void }) {
  const { L } = useYoga();
  const t = L.practices[p.id];
  const meta = p.kind === "breath" && p.rounds ? fill(L.ui.rounds, p.rounds.count, L) : fill(L.ui.minutes, p.minutes, L);
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-2.5 text-start hover:border-indigo-300 dark:border-white/10 dark:bg-white/5">
      <Picture p={p} size="sm" />
      <span className="min-w-0">
        <span className="block text-[11px] font-extrabold tracking-wide text-indigo-600 dark:text-indigo-300">{kindLabel(L, p.kind).toUpperCase()} · {meta}</span>
        <span className="block font-semibold text-zinc-900 dark:text-zinc-50">{p.name}</span>
        <span className="block text-xs text-zinc-500">{t.common.includes(p.deva) ? t.common : <><span lang="hi">{p.deva}</span> · {t.common}</>}</span>
        <span className="block text-xs text-zinc-600 dark:text-zinc-400">{t.short}</span>
      </span>
    </button>
  );
}

/** "Talk with Imotara": the website's chat, or — inside the app — the app's own chat (the page can't leave /embed/). */
function ChatLink({ children, className }: { children: React.ReactNode; className: string }) {
  if (inApp()) return <button type="button" onClick={() => askApp({ type: "talk", text: "" })} className={className}>{children}</button>;
  return <Link href="/chat" className={className}>{children}</Link>;
}

/** owner 28 Dec: people reach a trained yoga teacher through the user-facing mail */
const TEACHER_EMAIL = "social@imotara.com";

function StopLine() {
  const { L } = useYoga();
  const [before, after = ""] = L.ui.teacherLine.split("{email}");
  return (
    <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
      <p>⚠️ {L.ui.stopLine}</p>
      <p className="mt-1">🧘 {before}<a href={`mailto:${TEACHER_EMAIL}`} className="font-medium underline">{TEACHER_EMAIL}</a>{after}</p>
    </div>
  );
}

export default function YogaClient() {
  const [view, setView] = useState<View>({ v: "home" });
  const [safety, setSafety] = useState<SafetyState>({ done: false, answers: {} });
  const [minor, setMinor] = useState(false);
  const [under13, setUnder13] = useState(false);
  const [text, setText] = useState("");
  // #362: the one Imotara language (the app's ?lang= inside the app); changes here or anywhere switch at once
  const lang = useImotaraLang();
  const L = useMemo(() => yogaLang(lang), [lang]);
  const u = L.ui;
  useEffect(() => {
    const id = window.setTimeout(() => {
      setSafety(readSafety());
      // The website keeps the age in the profile; the phone/TV app passes its own Settings age as ?age=
      // (owner 02 Jan 2027). Either one saying under 18 is enough — a link can only make it stricter.
      const ages = [getImotaraProfile()?.user?.ageRange, new URLSearchParams(window.location.search).get("age")];
      setMinor(ages.some((a) => a === "13_17" || a === "under_13"));
      setUnder13(ages.some((a) => a === "under_13"));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  const opts = useMemo(() => ({ minor }), [minor]);
  const go = useCallback((next: View) => { setView(next); window.scrollTo({ top: 0 }); }, []);

  // ── TV (owner 29 Dec 2026, option A: a Yoga tab in the TV bar opens /embed/yoga?tv=1) ──
  // Bigger page, a clear ring on the button the remote is on, the first button focused on every screen,
  // the remote's Back key steps back inside the page, and the remote's mic for "Or say it your way".
  const [tv, setTv] = useState(false);
  const [listening, setListening] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<View>(view);
  useEffect(() => { viewRef.current = view; }, [view]);
  useEffect(() => { const id = window.setTimeout(() => setTv(tvMode()), 0); return () => window.clearTimeout(id); }, []);
  useEffect(() => {
    if (!tv) return;
    const id = window.setTimeout(() => {
      rootRef.current?.querySelector<HTMLElement>("button, a[href], summary, input")?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(id);
  }, [tv, view]);
  useEffect(() => {
    if (!tv) return;
    // the remote's moves keep the ringed button in the middle of the screen (TV browsers otherwise spend presses scrolling)
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      el?.scrollIntoView?.({ block: el.closest("[data-yoga-player]") ? "nearest" : "center" });
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, [tv]);
  useEffect(() => {
    if (!tv) return;
    const onMsg = (ev: MessageEvent | Event) => {
      try {
        const raw = (ev as MessageEvent).data;
        const m = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (m?.type !== "back") return;
        if (viewRef.current.v === "home") tellApp({ type: "leave" });
        else go({ v: "home" });
      } catch { /* not ours */ }
    };
    window.addEventListener("message", onMsg);
    document.addEventListener("message", onMsg as EventListener); // Android delivers here
    return () => { window.removeEventListener("message", onMsg); document.removeEventListener("message", onMsg as EventListener); };
  }, [tv, go]);
  /** Every practice screen needs the safety answers first (once). */
  const needSafety = useCallback((next: View) => (safety.done ? go(next) : go({ v: "safety", then: next })), [safety.done, go]);
  const saveSafety = (answers: SafetyAnswers) => {
    const s = { done: true, answers };
    setSafety(s);
    try { localStorage.setItem(SAFETY_KEY, JSON.stringify({ ...s, ...(answers.period ? { periodAt: Date.now() } : {}) })); } catch { /* private mode */ }
  };

  const submitText = (said?: string) => {
    const t = (said ?? text).trim();
    if (!t) return;
    if (isCrisisTier2(t)) { go({ v: "crisis" }); return; }
    const m = matchProblem(t, L.words);
    if (m.problemId) needSafety({ v: "suggest", problem: m.problemId, health: m.health, flags: m.flags });
  };

  const submitRef = useRef(submitText);
  useEffect(() => { submitRef.current = submitText; });
  useEffect(() => (tv ? followAppVoice({
    listening: setListening,
    text: (heard) => { if (heard.trim()) { setText(heard.trim()); submitRef.current(heard.trim()); } },
  }) : undefined), [tv]);
  const tvMic = () => {
    if (listening) { askApp({ type: "voiceStop" }); return; }
    setListening(true); askApp({ type: "voice", lang });
  };

  const back = (to: View = { v: "home" }) => (
    <button type="button" onClick={() => go(to)} className="mb-3 text-sm font-medium text-indigo-600 dark:text-indigo-300">‹ {u.back}</button>
  );

  // Under 12: nothing from this page (owner rule in the study).
  if (under13) {
    return <div className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-zinc-500" lang={lang}>{u.under13}</div>;
  }

  return (
    <YogaCtx.Provider value={{ L, lang, tv }}>
    {/* TV: bigger page; the guide is wider (picture left, steps right) */}
    <div ref={rootRef} className={`mx-auto w-full pb-16${tv ? ` yoga-tv px-6 pt-4 ${view.v === "play" ? "max-w-3xl" : "max-w-xl"}` : " max-w-xl"}`}
      style={tv ? { zoom: view.v === "play" ? 1.15 : 1.35 } : undefined}
      lang={lang} dir={RTL_LANGUAGES.has(lang) ? "rtl" : undefined}>
      {tv && <style>{`.yoga-tv button:focus,.yoga-tv a:focus,.yoga-tv summary:focus,.yoga-tv input:focus{outline:4px solid #a78bfa;outline-offset:3px}`}</style>}
      {view.v === "home" && (
        <>
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">🧘 {u.title}</h1>
            {!tv && <LanguageButton />}
          </div>
          <p className="mb-4 text-sm text-zinc-500">{u.intro}</p>
          {minor && <p className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:bg-white/5 dark:text-emerald-200">{u.teenNote}</p>}
          <h2 className="mb-2 font-semibold text-zinc-900 dark:text-zinc-50">{u.whatsBothering}</h2>
          <div className="flex flex-wrap gap-2">
            {PROBLEMS.map((pr) => (
              <button key={pr.id} type="button" onClick={() => needSafety({ v: "suggest", problem: pr.id })}
                className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-sm hover:border-indigo-400 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200">
                {pr.emoji} {L.problems[pr.id]?.label ?? pr.label}
              </button>
            ))}
          </div>
          <form className="mt-4" onSubmit={(e) => { e.preventDefault(); submitText(); }}>
            <label htmlFor="yoga-own-words" className="text-xs text-zinc-500">{u.orSay}</label>
            <div className="mt-1 flex gap-2">
              <input id="yoga-own-words" value={text} onChange={(e) => setText(e.target.value)} maxLength={200}
                placeholder={u.placeholder}
                className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5 dark:text-zinc-100" />
              {tv && (
                <button type="button" onClick={tvMic} aria-label={u.orSay}
                  className={`rounded-xl px-4 text-sm font-semibold text-white ${listening ? "bg-rose-500" : "bg-violet-600"}`}>{listening ? "■" : "🎙️"}</button>
              )}
              <button type="submit" className="rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white">{u.show}</button>
            </div>
          </form>
          <h2 className="mb-2 mt-6 font-semibold text-zinc-900 dark:text-zinc-50">{u.browseAll}</h2>
          <div className="grid grid-cols-3 gap-2">
            {(["posture", "breath", "mudra"] as YogaKind[]).map((k) => (
              <button key={k} type="button" onClick={() => needSafety({ v: "browse", kind: k })}
                className="rounded-2xl border border-zinc-200 bg-white px-2 py-3 text-center text-sm font-semibold dark:border-white/10 dark:bg-white/5 dark:text-zinc-100">
                <span className="block text-2xl">{KIND_ICON[k]}</span>{kindPlural(L, k)}
              </button>
            ))}
          </div>
          {safety.done && (
            <button type="button" onClick={() => go({ v: "safety", then: { v: "home" } })} className="mt-4 text-xs text-zinc-500 underline">{u.changeSafety}</button>
          )}
          <StopLine />
        </>
      )}

      {view.v === "safety" && <SafetyCheck initial={safety.answers} onDone={(a) => { saveSafety(a); go(view.then); }} onBack={() => go({ v: "home" })} />}

      {view.v === "crisis" && <CrisisNote onBack={() => go({ v: "home" })} />}

      {view.v === "suggest" && (() => {
        const pr = PROBLEM_BY_ID[view.problem];
        // Safety review 28 Dec: health words typed by the person count as ticked safety answers, and then only the
        // gentlest practices are suggested; the period problem itself counts as "on my period today".
        const ans: SafetyAnswers = { ...safety.answers, ...Object.fromEntries((view.flags ?? []).map((f) => [f, true])), ...(view.problem === "period" ? { period: true } : {}) };
        const sOpts = { ...opts, gentleOnly: !!view.health };
        const s = suggest(view.problem, ans, sOpts);
        const three = [s.posture, s.breath, s.mudra].filter((p): p is YogaPractice => !!p);
        const more = moreFor(view.problem, ans, sOpts);
        return (
          <>
            {back()}
            <h1 className="mb-2 text-lg font-bold text-zinc-900 dark:text-zinc-50">{pr?.emoji} {L.problems[view.problem]?.label ?? pr?.label}</h1>
            {view.health && <p className="mb-3 rounded-xl bg-indigo-50 px-3 py-2 text-sm text-indigo-900 dark:bg-white/5 dark:text-indigo-200">{u.healthNote}</p>}
            {pr?.note && <p className="mb-3 text-xs text-zinc-500">{L.problems[view.problem]?.note ?? pr.note}</p>}
            <div className="space-y-2.5">{three.map((p) => <Card key={p.id} p={p} onOpen={() => go({ v: "detail", id: p.id })} />)}</div>
            {three.length > 0 && (
              <button type="button" onClick={() => go({ v: "play", ids: three.map((p) => p.id) })} className="mt-3 w-full rounded-2xl bg-indigo-600 py-3 font-semibold text-white">
                ▶ {fill(u.startAll, three.length, L)}
              </button>
            )}
            {more.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold text-indigo-600 dark:text-indigo-300">{u.showMore}</summary>
                <div className="mt-2 space-y-2.5">{more.map((p) => <Card key={p.id} p={p} onOpen={() => go({ v: "detail", id: p.id })} />)}</div>
              </details>
            )}
            <StopLine />
          </>
        );
      })()}

      {view.v === "browse" && (
        <>
          {back()}
          <h1 className="mb-3 text-lg font-bold text-zinc-900 dark:text-zinc-50">{kindPlural(L, view.kind)}</h1>
          <div className="space-y-2.5">{browse(view.kind, safety.answers, opts).map((p) => <Card key={p.id} p={p} onOpen={() => go({ v: "detail", id: p.id })} />)}</div>
          <p className="mt-3 text-xs text-zinc-500">{u.hiddenNote}</p>
          {minor && <p className="mt-1 text-xs text-zinc-500">{u.teenNote}</p>}
        </>
      )}

      {view.v === "detail" && <Detail p={PRACTICE_BY_ID[view.id]} onBack={() => go({ v: "home" })} onStart={() => go({ v: "play", ids: [view.id] })} />}

      {view.v === "play" && <Player ids={view.ids} onDone={() => go({ v: "home" })} />}
    </div>
    </YogaCtx.Provider>
  );
}

function SafetyCheck({ initial, onDone, onBack }: { initial: SafetyAnswers; onDone: (a: SafetyAnswers) => void; onBack: () => void }) {
  const [a, setA] = useState<SafetyAnswers>(initial);
  const { L: { ui: u } } = useYoga();
  return (
    <>
      <button type="button" onClick={onBack} className="mb-3 text-sm font-medium text-indigo-600 dark:text-indigo-300">‹ {u.back}</button>
      <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{u.safetyTitle}</h1>
      <p className="mb-3 text-sm text-zinc-500">{u.safetyIntro}</p>
      <div className="divide-y divide-zinc-100 dark:divide-white/5">
        {SAFETY_FLAGS.map((f) => (
          <label key={f} className="flex cursor-pointer items-center gap-3 py-2.5 text-sm text-zinc-800 dark:text-zinc-200">
            <input type="checkbox" checked={!!a[f]} onChange={(e) => setA((x) => ({ ...x, [f]: e.target.checked }))} className="h-5 w-5 accent-indigo-600" />
            {u.safety[f]}
          </label>
        ))}
      </div>
      <button type="button" onClick={() => onDone(a)} className="mt-4 w-full rounded-2xl bg-indigo-600 py-3 font-semibold text-white">{u.continue}</button>
      <button type="button" onClick={() => onDone({})} className="mt-2 w-full rounded-2xl border border-indigo-600 py-2.5 font-semibold text-indigo-600 dark:text-indigo-300">{u.noneOfThese}</button>
    </>
  );
}

function CrisisNote({ onBack }: { onBack: () => void }) {
  const r = getCrisisResourcesForCountry(detectCountryCode());
  const { L: { ui: u } } = useYoga();
  return (
    <>
      <button type="button" onClick={onBack} className="mb-3 text-sm font-medium text-indigo-600 dark:text-indigo-300">‹ {u.back}</button>
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100">
        <p className="font-semibold">{u.crisis1}</p>
        <p className="mt-2">{u.crisis2}</p>
        <ul className="mt-2 space-y-1">
          {r.emergency && <li><b>{r.emergency.label}:</b> {r.emergency.contact}</li>}
          {r.primary.slice(0, 3).map((x) => <li key={x.id}><b>{x.label}:</b> {x.contact}</li>)}
        </ul>
        <ChatLink className="mt-3 inline-block font-semibold underline">{u.talk}</ChatLink>
      </div>
    </>
  );
}

function Detail({ p, onBack, onStart }: { p: YogaPractice | undefined; onBack: () => void; onStart: () => void }) {
  const [tab, setTab] = useState<"steps" | "why" | "not">("steps");
  const { L } = useYoga();
  const u = L.ui;
  if (!p) return null;
  const t = L.practices[p.id];
  const isMudra = p.kind === "mudra";
  const tabs: [typeof tab, string][] = [["steps", isMudra ? u.tabHow : u.tabSteps], ["why", isMudra ? u.tabBelief : u.tabWhy], ["not", isMudra ? u.tabCare : u.tabNot]];
  return (
    <>
      <button type="button" onClick={onBack} className="mb-3 text-sm font-medium text-indigo-600 dark:text-indigo-300">‹ {u.back}</button>
      <Picture p={p} size="lg" />
      <h1 className="mt-3 text-xl font-bold text-zinc-900 dark:text-zinc-50">{p.name} · <span lang="hi">{p.deva}</span></h1>
      <p className="text-sm text-zinc-500">{t.common} · {p.level === "gentle" ? u.gentle : p.level === "beginner" ? u.beginner : u.advanced}{p.minutes ? ` · ${fill(u.minutes, p.minutes, L)}` : ""}</p>
      <div className="my-3 flex gap-1.5">
        {tabs.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={`flex-1 rounded-xl py-1.5 text-xs font-bold ${tab === k ? "bg-indigo-600 text-white" : "bg-indigo-50 text-zinc-600 dark:bg-white/5 dark:text-zinc-300"}`}>{label}</button>
        ))}
      </div>
      {tab === "steps" && (t.steps.length ? (
        <ol className="list-decimal space-y-1 ps-5 text-sm text-zinc-800 dark:text-zinc-200">{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      ) : <p className="text-sm text-zinc-600 dark:text-zinc-300">{u.advancedNote}</p>)}
      {tab === "why" && <p className="text-sm text-zinc-800 dark:text-zinc-200">{t.why}</p>}
      {tab === "not" && (
        <ul className="list-disc space-y-1 ps-5 text-sm text-zinc-800 dark:text-zinc-200">{(t.notFor.length ? t.notFor : [u.suitableMost]).map((x) => <li key={x}>{x}</li>)}</ul>
      )}
      {p.level !== "advanced" && (
        <button type="button" onClick={onStart} className="mt-4 w-full rounded-2xl bg-indigo-600 py-3 font-semibold text-white">▶ {u.startVoice}</button>
      )}
      <StopLine />
    </>
  );
}

// ───────────── Guided player ─────────────
// Speaks each step with the natural voice (/api/tts, the person's own allowance: a whole session counts as ONE
// voice reply — only the first clip carries chunkIndex 0). Breathing rounds re-use two cached clips.
// If the natural voice can't be had (limit / offline), the steps still run on screen with the browser's voice.
async function voiceHeaders(): Promise<Record<string, string>> {
  const app = appToken();
  if (app) return { Authorization: `Bearer ${app}` };
  const g = await guestChatToken(); // a real action (pressed Start) — allowed to make the guest identity (#352)
  return g ? { "x-imotara-guest-token": g } : {};
}

/** Words only — so a breathing cue that just repeats the big label isn't written twice. */
const bare = (t?: string) => String(t ?? "").replace(/[\s.…!।,:;—-]+/gu, "").toLowerCase();

function Player({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const { L, lang, tv } = useYoga();
  const u = L.ui;
  const lines = useMemo(() => sessionLines(ids, L), [ids, L]);
  const [i, setI] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);
  // #361 step 24 (mock-up screen 6): tokens on ⇒ the guided voice costs 5 and is never spent without a tap —
  // it starts OFF and its button shows the price; the steps on screen stay free. Switch off ⇒ voice on as before.
  const tokenStatus = useTokenStatus(0);
  const tokensOn = tokenStatus?.enabled === true;
  const { t: tokT } = useTokenText();
  const yogaVoicePrice = tokenStatus?.prices?.yogaVoice ?? 5;
  const voiceTouched = useRef(false);
  const [voiceShort, setVoiceShort] = useState(false);
  useEffect(() => { if (tokensOn && !voiceTouched.current) setVoiceOn(false); }, [tokensOn]);
  const [paused, setPaused] = useState(false);
  const [voiceWait, setVoiceWait] = useState(false);
  const statusT = useStatusText();
  const [finished, setFinished] = useState(false);
  const genRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cache = useRef(new Map<string, string>()); // text → object URL
  const firstClip = useRef(true);
  const listenId = useRef(newListenId()); // #361 step 18: one id for this whole guided session
  const naturalOk = useRef(true);

  const stopAudio = useCallback(() => {
    const a = audioRef.current; audioRef.current = null;
    if (a) a.pause();
    try { window.speechSynthesis?.cancel(); } catch { /* none */ }
  }, []);

  const clip = useCallback(async (text: string): Promise<string | null> => {
    const hit = cache.current.get(text);
    if (hit) return hit;
    if (!naturalOk.current) return null;
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await voiceHeaders()) },
        body: JSON.stringify({ text, lang, purpose: "yoga", session: listenId.current, chunkIndex: firstClip.current ? 0 : 1 }),
      });
      firstClip.current = false;
      if (!res.ok) { naturalOk.current = false; if (res.status === 402) setVoiceShort(true); return null; }
      const url = URL.createObjectURL(await res.blob());
      cache.current.set(text, url);
      return url;
    } catch { naturalOk.current = false; return null; }
  }, [lang]);

  /** Say a line; resolves when it has been said (or right away when the voice is off). */
  const say = useCallback(async (text: string, gen: number) => {
    if (!voiceOn || !text) return;
    // #371: while a new clip is fetched the page says "Getting the voice ready…" (cached breathing clips: no line)
    const fresh = !cache.current.has(text) && naturalOk.current;
    if (fresh) setVoiceWait(true);
    const url = await clip(text);
    if (fresh) setVoiceWait(false);
    if (gen !== genRef.current) return;
    await new Promise<void>((done) => {
      if (url) {
        const a = new Audio(url); audioRef.current = a;
        a.onended = () => done(); a.onerror = () => done();
        a.play().catch(() => done());
      } else if (typeof window !== "undefined" && window.speechSynthesis) {
        const utt = new SpeechSynthesisUtterance(text); utt.lang = YOGA_SPEECH_TAG[lang] ?? "en-IN"; utt.rate = 0.9;
        utt.onend = () => done(); utt.onerror = () => done();
        window.speechSynthesis.speak(utt);
      } else done();
    });
  }, [clip, voiceOn, lang]);

  useEffect(() => {
    if (paused || finished) return;
    const gen = ++genRef.current;
    const line = lines[i];
    if (!line) { const id = window.setTimeout(() => setFinished(true), 0); return () => window.clearTimeout(id); }
    let timer = 0;
    void (async () => {
      const t0 = Date.now();
      await say(line.text, gen);
      if (gen !== genRef.current) return;
      // breathing phases: the hold is the whole phase, the cue is inside it
      const wait = line.phase ? Math.max(0, line.hold * 1000 - (Date.now() - t0)) : line.hold * 1000;
      timer = window.setTimeout(() => { if (gen === genRef.current) setI((x) => x + 1); }, wait);
    })();
    return () => { window.clearTimeout(timer); genRef.current++; stopAudio(); };
  }, [i, paused, finished, lines, say, stopAudio]);

  useEffect(() => () => { stopAudio(); cache.current.forEach((u) => URL.revokeObjectURL(u)); }, [stopAudio]);

  const line = lines[Math.min(i, lines.length - 1)];
  const phase = line?.phase;
  if (finished) {
    return (
      <div className="py-10 text-center">
        <p className="text-4xl">🌿</p>
        <h1 className="mt-2 text-xl font-bold text-zinc-900 dark:text-zinc-50">{u.wellDone}</h1>
        <p className="mt-1 text-sm text-zinc-500">{u.notice}</p>
        <button type="button" onClick={onDone} className="mt-6 w-full rounded-2xl bg-indigo-600 py-3 font-semibold text-white">{u.done}</button>
        <ChatLink className="mt-3 block w-full text-sm font-semibold text-indigo-600 dark:text-indigo-300">{u.talkFeel}</ChatLink>
      </div>
    );
  }
  // #358 (owner 28 Dec, mock-up A): picture + written steps + voice together — the big picture of the practice,
  // every step written with the one being spoken lit up; breathing keeps its circle with the picture inside.
  const p = line?.id ? PRACTICE_BY_ID[line.id] : undefined;
  const steps = p ? (L.practices[p.id]?.steps ?? []) : [];
  const showSteps = !!p && !phase && steps.length > 0 && (line?.step !== undefined || lines[i + 1]?.step === 0);
  // counter + buttons: under everything on phones; on TV in the right column so the whole guide fits one screen
  const controls = (
    <>
      <p className="mt-1 text-xs text-zinc-400">{num(Math.min(i + 1, lines.length), L)} / {num(lines.length, L)}</p>
      <div className={`${tv ? "mt-3" : "mt-5"} flex justify-center gap-2`}>
        <button type="button" onClick={() => { voiceTouched.current = true; setVoiceOn((v) => !v); }} className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm dark:border-white/10 dark:text-zinc-200">{voiceOn ? `🔊 ${u.voiceOn}` : tokensOn ? `🎧 ${fmtTok(tokT.guidedVoice, { n: yogaVoicePrice })}` : `🔇 ${u.voiceOff}`}</button>
        <button type="button" onClick={() => setPaused((v) => !v)} className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm dark:border-white/10 dark:text-zinc-200">{paused ? `▶ ${u.resume}` : `⏸ ${u.pause}`}</button>
        <button type="button" onClick={() => setI((x) => x + 1)} className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm dark:border-white/10 dark:text-zinc-200">⏭ {u.next}</button>
      </div>
      {voiceWait && voiceOn && !paused && <StatusLine text={statusT.voiceReady} className="mt-2" testId="yoga-voice-status" />}
      {tokensOn && voiceShort && voiceOn && (
        <p className="mt-2 text-center text-xs text-zinc-500" data-testid="yoga-voice-short">
          {tokT.yogaVoiceShort} <a href="/tokens" onClick={(e) => { if (inApp()) { e.preventDefault(); askApp({ type: "upgrade", to: "credits" }); } }} className="font-semibold underline">{tokT.buy}</a>
        </p>
      )}
      <button type="button" onClick={() => { genRef.current++; stopAudio(); onDone(); }} className={`${tv ? "mt-3 py-2.5" : "mt-6 py-3"} w-full rounded-2xl bg-rose-500 font-semibold text-white`}>■ {u.stop}</button>
    </>
  );
  return (
    <div className="text-center" data-yoga-player>
      <p className="text-sm font-semibold text-zinc-500">{line?.title}</p>
      {/* TV (wide screen): picture on the left, steps on the right */}
      <div className={tv ? "grid grid-cols-2 items-center gap-6" : undefined}>
      {phase || !p ? (
        <div className={`mx-auto my-8 flex h-52 w-52 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-300 to-violet-500 text-lg font-bold text-white shadow-[0_0_0_18px_rgba(129,140,248,0.15)] transition-transform ease-in-out ${phase === "in" ? "scale-110" : phase === "out" ? "scale-90" : "scale-100"}`}
          style={{ transitionDuration: `${(line?.hold ?? 2) * 1000}ms` }} aria-hidden>
          {p && YOGA_IMAGES.has(p.id)
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={`/yoga/${p.id}.webp`} alt="" className="h-40 w-40 rounded-full bg-[#fbf8ff] object-cover" />
            : "🧘"}
        </div>
      ) : (
        <div className="mt-3"><Picture p={p} size={tv ? "md" : "lg"} /></div>
      )}
      <div>
      {phase ? <p className="text-lg font-bold text-zinc-900 dark:text-zinc-50" aria-live="polite">{phase === "in" ? u.breatheIn : u.breatheOut}</p> : null}
      {showSteps ? (
        <ol className="mt-4 space-y-1 text-start" aria-live="polite">
          {steps.map((s, k) => {
            const now = line?.step === k;
            const done = line?.step !== undefined && k < line.step;
            return (
              <li key={k} ref={now ? (el) => el?.scrollIntoView({ block: "nearest", behavior: "smooth" }) : undefined}
                className={`flex gap-2.5 rounded-xl px-3 py-2 ${now ? "bg-indigo-100 text-base font-semibold text-zinc-900 dark:bg-indigo-400/20 dark:text-white" : done ? "text-sm text-zinc-400 dark:text-zinc-500" : "text-sm text-zinc-600 dark:text-zinc-300"}`}>
                <span className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] ${now ? "bg-indigo-500 text-white" : "bg-zinc-200 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"}`}>{num(k + 1, L)}</span>
                <span>{s}</span>
              </li>
            );
          })}
        </ol>
      ) : phase && bare(line?.text) === bare(phase === "in" ? u.breatheIn : u.breatheOut) ? null : (
        <p className="mt-4 min-h-[4.5rem] rounded-xl bg-indigo-50 px-3 py-3 text-base font-semibold text-zinc-800 dark:bg-indigo-400/15 dark:text-zinc-100" aria-live="polite">{line?.text}</p>
      )}
      {tv && controls}
      </div>
      </div>
      {!tv && controls}
      <StopLine />
    </div>
  );
}
