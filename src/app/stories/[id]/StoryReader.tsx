"use client";
// #360 one story — the approved mock-up "NEW · Story page" (owner 29 Dec 2026): picture header with Back,
// region + minutes, title, feelings, Listen + text size, the story, the yellow "What this story teaches" box,
// "Talk about this story with Imotara", Save, Next, the source line.
// A story counts as read (green mark on the list) once its lesson box has been on screen, or after listening
// to the end; "Mark as not read" undoes it. Kept on this device only.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import StatusLine, { useStatusText } from "@/components/imotara/StatusLine";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { REGION_TINT, nextStory, subKey, type Story, type StoryCard } from "@/lib/stories/catalog";
import { FEELING_ART, REGION_ART } from "@/lib/stories/art";
import { fill, storiesLang } from "@/lib/stories/i18n";
import { READ_KEY, SAVED_KEY, SIZE_KEY, useIdSet, usePerson } from "@/lib/stories/local";
import { saveLandingDraft } from "@/lib/imotara/landingDraft";
import { guestChatToken } from "@/lib/imotara/guestChatIdentity";
import { RTL_LANGUAGES } from "@/lib/social/languages";
import { useStoryText, useTranslatedTitles } from "@/lib/stories/useTranslation";
import { YOGA_SPEECH_TAG } from "@/lib/yoga/i18n";
import { Art, FEEL_TINT, Heart, ReadMark, titleFont } from "../ui";
import { appToken, askApp, inApp } from "@/lib/astro/inApp";
import LanguageButton from "@/components/imotara/LanguageButton";
import { newListenId } from "@/lib/imotara/listenId";
import { useTokenStatus } from "@/hooks/useTokenStatus";
import { useTokenText } from "@/lib/imotara/tokenText";
import { fmt as fmtTok } from "@/lib/lang/pageText";

const SIZES = ["text-[16px]", "text-[18px]", "text-[21px]"] as const;

async function voiceHeaders(): Promise<Record<string, string>> {
  const app = appToken(); // #364: inside the phone/TV app the app's own sign-in (like Yoga)
  if (app) return { Authorization: `Bearer ${app}` };
  const g = await guestChatToken(); // pressing Listen is a real action — allowed to make the guest identity (#352)
  return g ? { "x-imotara-guest-token": g } : {};
}

/** Read the story aloud, a paragraph at a time, with the natural voice (one voice reply from the person's
 *  allowance: only the first clip carries chunkIndex 0); the browser's voice if that can't be had. */
function useReadAloud(parts: string[], onEnd: () => void, vlang: string) {
  const [at, setAt] = useState(-1); // part being read, -1 = stopped
  // #361 step 24: tokens on and not enough for the natural voice (402) ⇒ the device voice reads it (free) and
  // the page says so once.
  const [short, setShort] = useState(false);
  // #371: true from "Listen" until the first sound — the page says "Getting the voice ready…".
  const [preparing, setPreparing] = useState(false);
  const gen = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const urls = useRef(new Map<number, Promise<string | null>>());
  const naturalOk = useRef(true);
  // #361 step 18: one id per listen (this story in this language) — the first clip asked for carries
  // chunkIndex 0 (whichever paragraph it is), so the listen is counted / charged once.
  const listen = useRef<{ key: string; id: string; first: boolean } | null>(null);

  const fetchPart = useCallback((i: number): Promise<string | null> => {
    const hit = urls.current.get(i);
    if (hit) return hit;
    const p = (async () => {
      if (!naturalOk.current || !parts[i]) return null;
      const key = `${vlang}|${parts[0] ?? ""}`;
      if (listen.current?.key !== key) listen.current = { key, id: newListenId(), first: true };
      const l = listen.current;
      const first = l.first;
      l.first = false;
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(await voiceHeaders()) },
          body: JSON.stringify({ text: parts[i], lang: vlang, purpose: "story", session: l.id, chunkIndex: first ? 0 : 1 }),
        });
        if (!res.ok) { naturalOk.current = false; if (res.status === 402) setShort(true); return null; }
        return URL.createObjectURL(await res.blob());
      } catch { naturalOk.current = false; return null; }
    })();
    urls.current.set(i, p);
    return p;
  }, [parts, vlang]);

  const stop = useCallback(() => {
    gen.current++;
    audio.current?.pause(); audio.current = null;
    try { window.speechSynthesis?.cancel(); } catch { /* none */ }
    setAt(-1);
    setPreparing(false);
  }, []);

  const play = useCallback(async (from = 0) => {
    const g = ++gen.current;
    setPreparing(true);
    const started = () => { if (g === gen.current) setPreparing(false); };
    for (let i = from; i < parts.length; i++) {
      if (g !== gen.current) return;
      setAt(i);
      const url = await fetchPart(i);
      void fetchPart(i + 1); // the next paragraph is ready when this one ends
      if (g !== gen.current) return;
      await new Promise<void>((done) => {
        if (url) {
          const a = new Audio(url); audio.current = a;
          a.onended = () => done(); a.onerror = () => done();
          a.play().then(started, () => { started(); done(); });
        } else if (window.speechSynthesis) {
          const u = new SpeechSynthesisUtterance(parts[i]); u.lang = YOGA_SPEECH_TAG[vlang] ?? "en-IN"; u.rate = 0.95;
          u.onend = () => done(); u.onerror = () => done();
          u.onstart = started;
          window.speechSynthesis.speak(u);
        } else { started(); done(); }
      });
    }
    if (g === gen.current) { setAt(-1); setPreparing(false); onEnd(); }
  }, [parts, fetchPart, onEnd, vlang]);

  useEffect(() => () => {
    gen.current++;
    audio.current?.pause();
    try { window.speechSynthesis?.cancel(); } catch { /* none */ }
    const all = urls.current; urls.current = new Map();
    all.forEach((p) => { void p.then((u) => u && URL.revokeObjectURL(u)); });
  }, []);
  return { at, play, stop, short, preparing };
}

/** The source line with its web addresses as short links (the site's name), opening in a new tab. */
function SourceText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s,;)]+[^\s,;).])/g);
  return <>{parts.map((p, i) => {
    if (!/^https?:\/\//.test(p)) return <span key={i}>{p}</span>;
    let host = p; try { host = new URL(p).hostname.replace(/^www\./, ""); } catch { /* keep */ }
    return <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="underline">{host}</a>;
  })}</>;
}

export default function StoryReader({ story: s, same, chunk, base = "/stories", q = "" }: { story: Story; same: StoryCard[]; chunk: number; base?: string; q?: string }) {
  const router = useRouter();
  const { lang, minor } = usePerson();
  // #361 step 24 (mock-up screen 6): reading is free; the natural voice shows its price. Switch off ⇒ as before.
  const tokenStatus = useTokenStatus(0);
  const tokensOn = tokenStatus?.enabled === true;
  const { t: tokT } = useTokenText();
  const storyVoicePrice = tokenStatus?.prices?.storyVoice ?? 8;
  const L = useMemo(() => storiesLang(lang), [lang]);
  const u = L.ui;
  const [read, setRead, readReady] = useIdSet(READ_KEY);
  const [saved, setSaved] = useIdSet(SAVED_KEY);
  const [size, setSize] = useState(0);
  useEffect(() => { const id = window.setTimeout(() => { try { setSize(Math.min(2, Math.max(0, Number(localStorage.getItem(SIZE_KEY)) || 0))); } catch { /* none */ } }, 0); return () => window.clearTimeout(id); }, []);
  const bigger = () => setSize((x) => { const n = (x + 1) % SIZES.length; try { localStorage.setItem(SIZE_KEY, String(n)); } catch { /* none */ } return n; });

  // owner answer ③: "teen: no" stories are not for 13–17 — back to the list
  useEffect(() => { if (minor && !s.teen) router.replace(`${base}${q}`); }, [minor, s.teen, router, base, q]);

  // read mark: the lesson box has been seen
  const lessonRef = useRef<HTMLDivElement | null>(null);
  const isRead = read.has(s.id);
  const autoMarked = useRef(false);
  useEffect(() => {
    const el = lessonRef.current;
    if (!el || !readReady || autoMarked.current || typeof IntersectionObserver === "undefined") return;
    const ob = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { autoMarked.current = true; if (!readIdsHas()) setRead(s.id, true); ob.disconnect(); }
    }, { threshold: 0.6 });
    const readIdsHas = () => read.has(s.id);
    ob.observe(el);
    return () => ob.disconnect();
  }, [readReady, read, s.id, setRead]);

  // the story in the person's language when it has been translated; "EN" switches to the English
  const { text: tr } = useStoryText(lang, chunk, s.id);
  const titles = useTranslatedTitles(lang);
  const [showEn, setShowEn] = useState(false);
  const T = useMemo(() => (tr && !showEn ? tr : { title: s.title, paras: s.paras, teaches: s.teaches }), [tr, showEn, s]);
  const tl = tr && !showEn ? lang : "en";
  const tdir = RTL_LANGUAGES.has(tl) ? "rtl" : "ltr";
  const parts = useMemo(() => [`${T.title}.\n\n${T.paras[0] ?? ""}`, ...T.paras.slice(1), `${u.teaches}. ${T.teaches}`], [T, u.teaches]);
  const onEnd = useCallback(() => setRead(s.id, true), [s.id, setRead]);
  const voice = useReadAloud(parts, onEnd, tl);
  const statusT = useStatusText();
  // which paragraph is lit while listening (part 0 = title + first paragraph)
  const lit = voice.at < 0 ? -1 : voice.at;

  const nxt = useMemo(() => nextStory(minor ? same.filter((x) => x.teen) : same, s, read), [same, s, read, minor]);
  const tint = REGION_TINT[s.region];
  const feel0 = s.feelings[0];

  const talk = () => {
    const draft = fill(u.talkDraft, { title: T.title }, L);
    // #364: inside the app the page can't leave /embed/ — the app opens its own chat with the line in the box
    if (inApp()) { askApp({ type: "talk", text: draft }); return; }
    saveLandingDraft(draft);
    router.push("/chat");
  };

  return (
    <div className="mx-auto w-full max-w-2xl pb-16" lang={lang} dir={RTL_LANGUAGES.has(lang) ? "rtl" : undefined}>
      {/* picture header: the region's drawing big, the story's feeling beside it */}
      <div className="relative flex h-48 items-end justify-center overflow-hidden rounded-b-[28px]"
        style={{ background: `linear-gradient(160deg, ${tint.bg} 0%, ${FEEL_TINT[feel0].bg} 100%)` }}>
        {/* a little scene: soft hills and twinkling stars around the region's drawing */}
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 192" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 150 C70 120 130 128 200 146 S330 120 400 138 V192 H0z" fill={tint.ring} opacity="0.16" />
          <path d="M0 168 C90 148 160 160 240 170 S350 156 400 164 V192 H0z" fill={tint.ring} opacity="0.22" />
          {[[40, 40, 3], [90, 78, 2], [150, 30, 2.5], [258, 52, 2], [312, 92, 3], [355, 40, 2]].map(([x, y, r], i) => (
            <path key={i} d={`M${x} ${y - r * 2}l${r * 0.6} ${r * 1.4} ${r * 1.4} ${r * 0.6} -${r * 1.4} ${r * 0.6} -${r * 0.6} ${r * 1.4} -${r * 0.6} -${r * 1.4} -${r * 1.4} -${r * 0.6} ${r * 1.4} -${r * 0.6}z`} fill="#f59e0b" opacity="0.7" />
          ))}
        </svg>
        <Link href={`${base}${q}`} className="absolute start-3 top-3 rounded-full bg-white/90 px-3 py-1.5 text-sm font-semibold text-zinc-800 shadow-sm">‹ {u.back}</Link>
        <div className="absolute bottom-3 end-3 z-10 rounded-full bg-white/90 shadow-sm empty:hidden dark:bg-zinc-900/80"><LanguageButton /></div>
        <Art art={FEELING_ART[feel0]} size={56} className="absolute end-6 top-6 opacity-90" />
        <Art art={REGION_ART[s.region]} size={150} className="mb-[-6px]" />
      </div>

      <div className="px-4 pt-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className="rounded-full px-2.5 py-1" style={{ background: tint.bg, color: tint.ink }}>{L.regions[s.region]} · {L.subs[subKey(s.region, s.sub)]}</span>
          <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700 dark:bg-white/10 dark:text-zinc-200">{fill(u.minutes, { n: s.minutes }, L)}</span>
          {isRead && <ReadMark label={u.read} />}
        </div>
        <h1 lang={tl} dir={tdir} className={`${titleFont.className} mt-2 text-[28px] font-extrabold leading-tight text-[#7c2d12] dark:text-amber-100`}>{T.title}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {s.feelings.map((k) => (
            <span key={k} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: FEEL_TINT[k].bg, color: FEEL_TINT[k].ink }}>
              <Art art={FEELING_ART[k]} size={16} /> {L.feelings[k]}
            </span>
          ))}
        </div>
        {lang !== "en" && !tr && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{u.englishOnly}</p>}

        <div className="mt-4 flex gap-2">
          {voice.at < 0 ? (
            <button type="button" onClick={() => void voice.play(0)} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-orange-600 py-3 font-semibold text-white hover:bg-orange-700">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l12-7z" fill="#ffffff" /></svg>{u.listen}{tokensOn && !voice.short ? ` · ${fmtTok(tokT.nTokens, { n: storyVoicePrice })}` : ""}
            </button>
          ) : (
            <button type="button" onClick={voice.stop} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-500 py-3 font-semibold text-white">■ {u.stopListening}</button>
          )}
          <button type="button" onClick={bigger} aria-label={u.textSize} title={u.textSize}
            className="rounded-2xl border-2 border-orange-200 px-4 font-bold text-[#9a3412] dark:border-orange-400/30 dark:text-orange-200">Aa</button>
          {tr && (
            <button type="button" onClick={() => { voice.stop(); setShowEn((x) => !x); }} aria-pressed={showEn}
              className="rounded-2xl border-2 border-orange-200 px-3 text-sm font-bold text-[#9a3412] dark:border-orange-400/30 dark:text-orange-200">{showEn ? lang.toUpperCase() : "EN"}</button>
          )}
        </div>
        {voice.preparing && <StatusLine text={statusT.voiceReady} className="mt-2" testId="story-voice-status" />}
        {tokensOn && voice.short && (
          <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400" data-testid="story-voice-short">
            {tokT.storyVoiceShort}{" "}
            <a href="/tokens" onClick={(e) => { if (inApp()) { e.preventDefault(); askApp({ type: "upgrade", to: "credits" }); } }} className="font-semibold underline">{tokT.buy}</a>
          </p>
        )}

        <article lang={tl} dir={tdir} className={`mt-5 space-y-4 leading-relaxed text-zinc-800 dark:text-zinc-200 ${SIZES[size]}`}>
          {T.paras.map((p, i) => (
            <p key={i} className={`rounded-lg transition-colors ${lit === i ? "bg-orange-100 dark:bg-orange-500/20" : ""}`}>{p}</p>
          ))}
        </article>

        <div ref={lessonRef} className={`mt-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-400/20 dark:bg-amber-500/10 ${lit === parts.length - 1 ? "ring-2 ring-orange-300" : ""}`}>
          <Art art={FEELING_ART.wisdom} size={40} className="flex-none" />
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-amber-800 dark:text-amber-200">{u.teaches}</p>
            <p lang={tl} dir={tdir} className={`mt-1 text-zinc-800 dark:text-zinc-100 ${size ? SIZES[size - 1] : "text-[15px]"}`}>{T.teaches}</p>
          </div>
        </div>

        <button type="button" onClick={talk} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>{u.talk}
        </button>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={saved.has(s.id)} onClick={() => setSaved(s.id, !saved.has(s.id))}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-rose-200 py-2.5 text-sm font-semibold text-rose-700 dark:border-rose-400/30 dark:text-rose-200">
            <Heart on={saved.has(s.id)} /> {saved.has(s.id) ? u.saved : u.save}
          </button>
          <button type="button" onClick={() => { autoMarked.current = true; setRead(s.id, !isRead); }}
            className="rounded-2xl border border-emerald-200 py-2.5 text-sm font-semibold text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-200">
            {isRead ? u.markUnread : `✓ ${u.markRead}`}
          </button>
        </div>
        {nxt && (
          <Link href={`${base}/${nxt.id}${q}`} className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-orange-200 px-4 py-3 text-sm dark:border-orange-400/30">
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-[#9a3412] dark:text-orange-300">{u.nextStory} · {L.feelings[feel0]}</span>
              <span lang={titles[nxt.id] ? lang : "en"} className="block truncate font-semibold text-zinc-900 dark:text-zinc-50">{titles[nxt.id] ?? nxt.title}</span>
            </span>
            <span aria-hidden className="text-lg text-[#9a3412] rtl:rotate-180">›</span>
          </Link>
        )}

        <p className="mt-6 text-xs text-zinc-500"><b>{u.source}:</b> <span lang="en"><SourceText text={s.source} /></span></p>
        <p className="mt-1 text-xs text-zinc-400">{u.retold}</p>
      </div>
    </div>
  );
}
