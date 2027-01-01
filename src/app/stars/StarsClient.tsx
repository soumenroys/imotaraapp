"use client";
// #334 "Your stars" — owner-approved mock-up (26 Dec 2026): birth form → Western wheel / Vedic chart →
// today / this week / this month → "Ask about your chart" (type or speak, answer read aloud, next
// questions to tap) → "Talk about this with Imotara". The disclaimer is on every screen.
// 26 Dec (2nd mock-up, approved): a big "Talk about your stars" button + voice mode with a big mic, and
// "Show the full calculation" (house by house, planet by planet — calculated, never written by a model).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import StatusLine, { useStatusText, useSteps } from "@/components/imotara/StatusLine";
import { speechPieces } from "@/lib/voice/speechPieces";
import { useRouter } from "next/navigation";
import type { Chart } from "@/lib/astro/chart";
import { starsStrings, type StarsStrings } from "@/lib/astro/strings";
import { WesternWheel, NorthIndianChart, SIGN_GLYPHS } from "@/components/astro/ChartViews";
import { existingGuestChatToken, guestChatToken } from "@/lib/imotara/guestChatIdentity";
import { saveLandingDraft } from "@/lib/imotara/landingDraft";
import { serverVoiceTurnsSupported, startVoiceTurnRecorder, type VoiceTurnRecorder } from "@/lib/imotara/voiceTurnRecorder";
import type { Breakdown } from "@/lib/astro/breakdown";
import { RTL_LANGUAGES } from "@/lib/social/languages";
import { signName } from "@/lib/astro/signNames";
import { round3Strings, type Round3Strings, type TopicKey } from "@/lib/astro/strings3";
import LanguageButton from "@/components/imotara/LanguageButton";
import { useImotaraLang } from "@/lib/lang/imotaraLang";
import BirthForm, { type Profile, type TimeInfo, type SavedPayload } from "@/components/astro/BirthForm";
import PeopleSelect, { type PersonBrief, type MeBrief } from "@/components/astro/PeopleSelect";
import { peopleStrings, fillPeople } from "@/lib/astro/peopleStrings";
import { BUSINESS } from "@/lib/imotara/businessIdentity";
import { appToken, askApp, followAppDraft, followAppVoice, inApp, tvMode } from "@/lib/astro/inApp";
import { PERSON_CHANGED, followWebSignIn } from "@/lib/astro/personSwitch";
import { round5Strings, VEDIC_FIRST_LANGS, edgeNeighbour, type Round5Strings } from "@/lib/astro/strings5";
import { STARS_ANSWER_COST, starsAnswersLeft } from "@/lib/astro/sharedQuota";
import StarsTv, { type TvAnswer } from "@/app/stars/StarsTv";
import { StarsTrail, StarsTrailTv } from "@/components/astro/StarsTrail";
import { trailStrings } from "@/lib/astro/trailStrings";
import { fullDateYmd, fullDateTime, monthYear, clockText } from "@/lib/astro/fullDate";
import { takeStarsDraft } from "@/lib/imotara/nextStepClient";
import { nextStepStrings } from "@/lib/imotara/nextStepStrings";
import { readShowConnect } from "@/lib/imotara/connectVisibility";
import TrendsCard from "@/components/astro/TrendsCard";
import TodaySky from "@/components/astro/TodaySky";
import { round4Strings, type Round4Strings } from "@/lib/astro/strings4";
import { term, num, nakshatraName } from "@/lib/astro/names";
import { isStopPhrase, voiceStopStrings } from "@/lib/imotara/voiceStop";
import VoiceStatusStrip, { type VoicePhase } from "@/components/imotara/VoiceStatusStrip";
import { getVoiceStatusStrings } from "@/lib/imotara/voiceStatusStrings";
import { readGuidance, writeGuidance, readVoiceStatusOn, writeVoiceStatus } from "@/lib/imotara/guidance";
import type { KpCusp, KpPlanet, KpNow } from "@/lib/astro/kp";
import { useTokenStatus } from "@/hooks/useTokenStatus";
import { useTokenText } from "@/lib/imotara/tokenText";
import { fmt as fmtTok } from "@/lib/lang/pageText";

const RASHIS = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrischika", "Dhanu", "Makara", "Kumbha", "Meena"];

type System = "western" | "vedic" | "kp";
/** Round 4: KP tables + significators + ruling planets, all calculated on the server. */
interface KpPanelData { cusps: KpCusp[]; planets: KpPlanet[]; significators: Record<string, string[]>; ayanamsa: number; ruling: Record<string, string>; now?: KpNow[] }
type Period = "today" | "week" | "month";
interface DashaNow { maha: string; antar: string; until: string }
interface Ref { at: string; question: string; said: string; status: "same" | "changed" }
interface Usage { used: number; limit: number; credits?: number }
type QA =
  | { q: string; kind: "answer"; answer: string; offer: string; next: string[]; system: System; ref: Ref | null }
  | { q: string; kind: "care"; helpline: string }
  | { q: string; kind: "not_here" | "limit" | "error" | "pending" | "needsTime" | "bye" }
  // #361 step 24: tokens on and not enough for a question (18).
  | { q: string; kind: "needsTokens"; need: number };

async function authHeaders(): Promise<Record<string, string>> {
  const app = appToken(); // inside the Android app (/embed/stars): the app's own sign-in
  if (app) return { Authorization: `Bearer ${app}` };
  const g = await guestChatToken();
  return g ? { "x-imotara-guest-token": g } : {};
}

/**
 * #352 (owner 27 Dec 2026): reads made just because the page OPENED never create a guest identity —
 * an identity is made only by a real action (save birth details, ask, mic, read aloud). Opening the
 * page used to make an empty guest account for every visitor, which inflated the user count.
 */
async function peekHeaders(): Promise<Record<string, string>> {
  const app = appToken();
  if (app) return { Authorization: `Bearer ${app}` };
  const g = await existingGuestChatToken();
  return g ? { "x-imotara-guest-token": g } : {};
}

/** TV: what the big answer box shows for the newest question (null while it is being answered). */
function tvAnswerOf(qa: QA[], t: StarsStrings, t3: Round3Strings, t4: Round4Strings, limitText: string, bye: string, tokShort: (n: number) => string = (n) => `Not enough tokens — a question uses ${n}.`): TvAnswer | null {
  const x = qa[qa.length - 1];
  if (!x || x.kind === "pending") return null;
  if (x.kind === "answer") return { q: x.q, text: `${x.answer} ${x.offer}`.trim(), kind: "answer" };
  if (x.kind === "care") return { q: x.q, text: `${t.care} ${x.helpline}`, kind: "care" };
  if (x.kind === "bye") return { q: x.q, text: bye, kind: "other" };
  if (x.kind === "needsTokens") return { q: x.q, text: tokShort(x.need), kind: "other" };
  const text = x.kind === "limit" ? `🌙 ${limitText}` : x.kind === "not_here" ? t.notHere : x.kind === "needsTime" ? t4.kpNeedsTime : t.askFailed;
  return { q: x.q, text, kind: "other" };
}

/** Owner 27 Dec 2026: the person's own Vedic / Western / KP tab choice (a preference, nothing personal). */
const SYSTEM_KEY = "imotara.stars.system.v1";

// Owner 31 Dec 2026: a whole month in full ("March 2027"); single days in full with the weekday (fullDate).
const fmtMonth = (iso: string, lang: string) => monthYear(iso, lang);

/**
 * Owner 27 Dec 2026 — privacy: everything below belongs to ONE person. When the person changes (sign-out,
 * another account, the app's fresh guest) the whole page is thrown away and built again from the server,
 * so nothing of the previous person's chart, readings, questions or answers can stay on screen.
 */
export default function StarsClient() {
  const [person, setPerson] = useState(0);
  // Saved people (owner 31 Dec 2026, mock-up B): whose chart is shown — null = "Me", "new" = the add form.
  // A different chart rebuilds the whole page too, so one person's readings and answers never mix with another's.
  const [who, setWho] = useState<string | null>(null);
  useEffect(() => {
    const bump = () => { setPerson((n) => n + 1); setWho(null); };
    window.addEventListener(PERSON_CHANGED, bump);
    const stopWeb = inApp() ? () => {} : followWebSignIn();
    return () => { window.removeEventListener(PERSON_CHANGED, bump); stopWeb(); };
  }, []);
  return <StarsForOnePerson key={`${person}:${who ?? "me"}`} who={who} onPick={setWho} />;
}

function StarsForOnePerson({ who, onPick }: { who: string | null; onPick: (w: string | null) => void }) {
  const pq = who && who !== "new" ? who : null; // the saved person shown (null = "Me")
  const tp = peopleStrings(useImotaraLang());
  const router = useRouter();
  // #362 (owner 31 Dec 2026): ONE language for all of Imotara — Your stars follows it, and the 🌐 button here
  // changes it everywhere. (Replaces the 26 Dec "own language for Your stars"; a language saved with old birth
  // details is now ignored.)
  const lang = useImotaraLang();
  const t: StarsStrings = starsStrings(lang);
  const t3: Round3Strings = round3Strings(lang);
  const vs = voiceStopStrings(lang);
  const t4: Round4Strings = round4Strings(lang);
  const t5: Round5Strings = round5Strings(lang);
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [chart, setChart] = useState<Chart | null>(null);
  const [dashaNow, setDashaNow] = useState<DashaNow | null>(null);
  const [editing, setEditing] = useState(false);
  const [system, setSystemRaw] = useState<System>("western");
  // Owner 27 Dec 2026: Indian languages (or a birth place in India) open on Vedic — that is the chart their
  // rashi and lagna come from. The person's own tab choice is remembered (a preference, nothing personal).
  const systemChosen = useRef(false);
  const setSystem = (s: System) => {
    systemChosen.current = true;
    setSystemRaw(s);
    try { window.localStorage.setItem(SYSTEM_KEY, s); } catch { /* private mode */ }
  };
  const [period, setPeriod] = useState<Period>("today");
  const [reading, setReading] = useState<{ text: string; key: string } | null>(null);
  const [readingState, setReadingState] = useState<"idle" | "loading" | "failed" | "needsTime" | "needsTokens">("idle");
  // #361 step 24: a NEW reading for another saved person is priced (6) — never spent until the person taps
  // "See reading · 6 tokens" (the page then asks again with pay=1). enough:false ⇒ "Not enough · Buy".
  const [readingNeed, setReadingNeed] = useState<{ need: number; enough: boolean } | null>(null);
  const [payReading, setPayReading] = useState(0);
  const [kpPanel, setKpPanel] = useState<KpPanelData | null>(null);
  const [breakdown, setBreakdown] = useState<Breakdown | null>(null);
  const [showCalc, setShowCalc] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeInfo, setTimeInfo] = useState<TimeInfo | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [people, setPeople] = useState<PersonBrief[]>([]);
  const [me, setMe] = useState<MeBrief>(null);
  const [maxPeople, setMaxPeople] = useState(9);
  const applySaved = useCallback((j: SavedPayload & { usage?: Usage | null }) => {
    setProfile(j.profile); setChart(j.chart); setDashaNow(j.dashaNow); setTimeInfo(j.timeInfo ?? null);
    if (j.usage !== undefined) setUsage(j.usage ?? null);
  }, []);

  // Default tab, decided once the language and the saved birth place are known.
  useEffect(() => {
    if (!loaded || systemChosen.current) return;
    const id = window.setTimeout(() => {
      if (systemChosen.current) return;
      let saved = "";
      try { saved = window.localStorage.getItem(SYSTEM_KEY) ?? ""; } catch { /* private mode */ }
      const pick: System = saved === "western" || saved === "vedic" || saved === "kp" ? saved
        : VEDIC_FIRST_LANGS.includes(lang) || profile?.country === "IN" ? "vedic" : "western";
      systemChosen.current = true;
      setSystemRaw(pick);
    }, 0);
    return () => window.clearTimeout(id);
  }, [loaded, lang, profile]);

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const res = await fetch(pq ? `/api/astro/profile?person=${encodeURIComponent(pq)}` : "/api/astro/profile", { headers: await peekHeaders(), cache: "no-store" });
        const j = await res.json().catch(() => ({}));
        if (gone) return;
        if (res.ok) { setPeople(Array.isArray(j.people) ? j.people : []); setMe(j.me ?? null); if (typeof j.maxPeople === "number") setMaxPeople(j.maxPeople); }
        if (res.ok && j.personMissing) { onPick(null); return; } // deleted elsewhere ⇒ back to "Me"
        if (res.ok && j.profile && who !== "new") applySaved(j);
        else if (res.ok) setUsage(j.usage ?? null);
      } finally { if (!gone) setLoaded(true); }
    })();
    return () => { gone = true; };
  }, [applySaved, pq, who, onPick]);

  // The reading for the chosen system + period (cached on the server: one paid write per period).
  useEffect(() => {
    if (!profile || editing) return;
    let gone = false;
    const id = window.setTimeout(async () => {
      setReadingState("loading"); setReading(null);
      try {
        const qs = new URLSearchParams({ period, system, lang, ...(pq ? { person: pq } : {}), ...(payReading > 0 && pq ? { pay: "1" } : {}) });
        const res = await fetch(`/api/astro/reading?${qs}`, { headers: await peekHeaders(), cache: "no-store" });
        const j = await res.json().catch(() => ({}));
        if (gone) return;
        if (res.ok && j.reading) { setReading({ text: j.reading, key: j.periodKey }); setBreakdown(j.breakdown ?? null); setKpPanel(j.kp ?? null); setReadingNeed(null); setReadingState("idle"); }
        else if (res.status === 402 && j.kind === "needsTokens") { setBreakdown(j.breakdown ?? null); setKpPanel(j.kp ?? null); setReadingNeed({ need: Number(j.need) || 6, enough: j.enough !== false }); setReadingState("needsTokens"); }
        else if (res.status === 409) { setKpPanel(null); setReadingState("needsTime"); }
        else setReadingState("failed");
      } catch { if (!gone) setReadingState("failed"); }
    }, 0);
    return () => { gone = true; window.clearTimeout(id); };
  }, [profile, editing, period, system, lang, pq, payReading]);
  // A different person / period / system is a new price question: the tap is never carried over.
  useEffect(() => { setPayReading(0); }, [pq, period, system, lang]);

  // ── read aloud ──
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const speakingRef = useRef(false); // the voice conversation's mic hears nothing while we speak
  // Owner 27 Dec 2026 ("after I stopped, it started talking again"): every stop also cancels a voice that is
  // still being fetched — a voice that arrives after Stop is thrown away, never played.
  const speakGenRef = useRef(0);
  // #371 (owner 01 Jan 2027): true while the voice is being prepared (before the first sound) — the line
  // says "Getting the voice ready…" instead of a silent wait.
  const [voicePreparing, setVoicePreparing] = useState(false);
  const stopSpeaking = useCallback(() => {
    speakGenRef.current += 1;
    speakingRef.current = false;
    const a = audioRef.current; audioRef.current = null;
    if (a) { a.pause(); try { URL.revokeObjectURL(a.src); } catch { /* gone */ } a.dispatchEvent(new Event("ended")); }
    setSpeakingId(null);
    setVoicePreparing(false);
  }, []);
  /** `onDone` runs when the voice finished playing (voice mode then opens the mic again).
   *  #371: spoken in pieces — the first (short) piece plays as soon as it is ready and the next is fetched
   *  while it plays, instead of waiting for the voice of the whole text. Only piece 0 carries chunkIndex 0,
   *  so the daily voice allowance counts one listen, as before. */
  const speak = useCallback(async (id: string, text: string, onDone?: () => void) => {
    stopSpeaking();
    const my = speakGenRef.current;
    speakingRef.current = true;
    setSpeakingId(id);
    setVoicePreparing(true);
    const pieces = speechPieces(text);
    try {
      const fetchPiece = async (i: number): Promise<Blob> => {
        const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify({ text: pieces[i], lang, chunkIndex: i }) });
        if (!res.ok) throw new Error(String(res.status));
        return res.blob();
      };
      let next: Promise<Blob> | null = fetchPiece(0);
      for (let i = 0; i < pieces.length; i++) {
        if (my !== speakGenRef.current) return; // stopped between pieces
        const blob: Blob = await next!;
        if (my !== speakGenRef.current) return; // stopped while the voice was on its way
        next = i + 1 < pieces.length ? fetchPiece(i + 1) : null;
        next?.catch(() => { /* seen when awaited */ });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        await new Promise<void>((resolve, reject) => {
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error("audio"));
          audio.play().then(() => { if (my === speakGenRef.current) setVoicePreparing(false); }, reject);
        });
        try { URL.revokeObjectURL(url); } catch { /* gone */ }
      }
      if (my === speakGenRef.current) { stopSpeaking(); onDone?.(); }
    } catch {
      if (my !== speakGenRef.current) return;
      speakingRef.current = false;
      setSpeakingId(null);
      setVoicePreparing(false);
      setError(t.voiceFailed);
    }
  }, [lang, stopSpeaking, t.voiceFailed]);
  useEffect(() => () => stopSpeaking(), [stopSpeaking]);

  // ── questions ──
  const [qa, setQa] = useState<QA[]>([]);
  // #361 step 24 (mock-up screen 5): tokens on ⇒ the price is on the button ("➤ 18 tokens"). Switch off ⇒ as before.
  const tokenStatus = useTokenStatus(qa.length);
  const tokensOn = tokenStatus?.enabled === true;
  const { t: tokT } = useTokenText();
  const askPrice = tokenStatus?.prices?.starsQuestion ?? 18;
  const [draft, setDraft] = useState("");
  // #335: a topic carried over from chat lands in the box (the person still presses Send).
  useEffect(() => { const d = takeStarsDraft(); if (d) setDraft(d); }, []);
  useEffect(() => (inApp() ? followAppDraft((d) => setDraft(d)) : undefined), []); // app chat → Your stars, page already open
  const [connectShown, setConnectShown] = useState(false);
  useEffect(() => { setConnectShown(readShowConnect()); }, []);
  const asking = qa.some((x) => x.kind === "pending");
  // #371: the live line's words at each step (look A, owner 01 Jan 2027).
  const st = useStatusText();
  const readingStep = useSteps(readingState === "loading", [st.workingChart, st.writingReading]);
  const askStep = useSteps(asking, [st.workingChart, st.writingAnswer]);
  // Voice conversation (owner 26 Dec 2026, like AstroSage): a spoken question is answered aloud,
  // then the mic opens by itself so they can just say "yes" to the offered next step.
  const voiceModeRef = useRef(false);
  const [voiceOn, setVoiceOn] = useState(false); // shows the big-mic panel
  const listenRef = useRef<() => void>(() => {});
  const endVoiceRef = useRef<() => void>(() => {});
  // TV (owner 27 Dec 2026, "exactly as on the web"): one press of the mic starts a conversation — each answer is
  // read and then the TV's mic listens again, until Stop (OK on the remote), a spoken stop phrase, or silence.
  const tvConvRef = useRef(false);
  const [tvListening, setTvListening] = useState(false);
  const askingRef = useRef(false); // set at once (state would lag a render): the mic must not hear the wait
  const voiceGenRef = useRef(0); // +1 on every Stop: an answer still on its way is then shown, not read aloud
  const ask = useCallback(async (question: string, readAloud: boolean, accepted = "") => {
    const q = question.replace(/\s+/g, " ").trim().slice(0, 300);
    if (!q || asking) return;
    const idx = qa.length;
    // Owner 26 Dec 2026: "থামো" / "that's all for today" … ⇒ a short goodbye, voice off, nothing sent (no cost).
    if (isStopPhrase(q, "stars")) {
      setDraft("");
      setQa((list) => [...list, { q, kind: "bye" }]);
      endVoiceRef.current();
      if (readAloud) void speak(`qa-${idx}`, voiceStopStrings(lang).bye);
      return;
    }
    const gen = voiceGenRef.current;
    askingRef.current = true;
    // The last few turns go back with the question so "yes" makes sense — kept on this page only.
    const turns = qa.flatMap((x) => (x.kind === "answer" ? [{ q: x.q, a: `${x.answer} ${x.offer}`.trim() }] : [])).slice(-4);
    setDraft("");
    setQa((list) => [...list, { q, kind: "pending" }]);
    let item: QA;
    try {
      const res = await fetch("/api/astro/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ question: q, system, lang, turns, accepted, person: pq, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.usage !== undefined) setUsage(j.usage ?? null);
      if (res.ok && j.kind === "answer") item = { q, kind: "answer", answer: j.answer, offer: j.offer ?? "", next: j.next ?? [], system, ref: j.ref ?? null };
      else if (res.ok && j.kind === "care") item = { q, kind: "care", helpline: j.helpline };
      else if (res.ok && j.kind === "limit" && j.code === "needs_tokens") item = { q, kind: "needsTokens", need: Number(j.need) || 18 };
      else if (res.ok && (j.kind === "not_here" || j.kind === "limit")) item = { q, kind: j.kind };
      else if (res.status === 409) item = { q, kind: "needsTime" };
      else item = { q, kind: "error" };
    } catch { item = { q, kind: "error" }; }
    askingRef.current = false;
    setQa((list) => [...list.slice(0, -1), item]);
    if (readAloud && item.kind === "answer" && gen === voiceGenRef.current) { // not after they pressed Stop
      void speak(`qa-${idx}`, `${item.answer} ${item.offer}`.trim(), () => { if (voiceModeRef.current || tvConvRef.current) listenRef.current(); });
    }
  }, [asking, qa, system, lang, speak, pq]);

  // ── speak the question ──
  // Owner 26 Dec 2026 (mock-up "the same mic as Imotara chat"): ONE continuous conversation, as in chat — the mic
  // stays open, hears nothing while we write or speak (never hears itself), a sound bar shows it hears you,
  // and a tap while we speak cuts in. Quiet time follows chat's voice setting (default 60 s).
  const [listening, setListening] = useState(false);
  const recRef = useRef<VoiceTurnRecorder | null>(null);
  const openingRef = useRef(false);
  const [transcribing, setTranscribing] = useState(false);
  const transcribingRef = useRef(false);
  const levelRef = useRef<HTMLDivElement | null>(null);
  const lastActivityRef = useRef(0);
  const [canMic, setCanMic] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setCanMic(serverVoiceTurnsSupported()), 0); return () => window.clearTimeout(id); }, []);
  const transcribe = useCallback(async (blob: Blob) => {
    if (blob.size < 1200) return;
    const gen = voiceGenRef.current; // Stop while we write out what they said ⇒ those words are dropped, never asked
    transcribingRef.current = true;
    setTranscribing(true);
    try {
      const fd = new FormData();
      fd.append("file", blob, "voice");
      if (lang !== "en") fd.append("lang", lang);
      const res = await fetch("/api/voice/transcribe", { method: "POST", body: fd, headers: await authHeaders() });
      const j = await res.json().catch(() => ({}));
      const text = String(j?.text ?? "").trim();
      if (gen !== voiceGenRef.current || !voiceModeRef.current) return;
      if (res.ok && text) { lastActivityRef.current = Date.now(); void ask(text, true); }
      else if (!res.ok) setError(t.micDenied); // a cough or a noise (no words) is simply ignored
    } catch { setError(t.micDenied); }
    finally { transcribingRef.current = false; setTranscribing(false); }
  }, [ask, lang, t.micDenied]);
  const quietTimerRef = useRef<number | null>(null);
  const clearQuiet = () => { if (quietTimerRef.current) { window.clearTimeout(quietTimerRef.current); quietTimerRef.current = null; } };
  /** Nobody speaks for the quiet time ⇒ the conversation ends (time spent writing or speaking does not count). */
  const armQuiet = useCallback(() => {
    let secs = 60;
    try { secs = parseInt(window.localStorage.getItem("imotara.voice.maxDuration.v1") ?? "60", 10); } catch { /* blocked */ }
    if (!(isFinite(secs) && secs > 0)) return;
    const ms = secs * 1000;
    clearQuiet();
    const check = () => {
      quietTimerRef.current = null;
      if (!recRef.current) return;
      if (speakingRef.current || askingRef.current || transcribingRef.current) lastActivityRef.current = Date.now();
      const left = ms - (Date.now() - lastActivityRef.current);
      if (left > 0) { quietTimerRef.current = window.setTimeout(check, left); return; }
      endVoiceRef.current();
    };
    quietTimerRef.current = window.setTimeout(check, ms);
  }, []);
  const closeMic = useCallback((sendWhatWasSaid: boolean) => {
    clearQuiet();
    recRef.current?.stop({ sendWhatWasSaid });
    recRef.current = null;
    setListening(false);
  }, []);
  const startListening = useCallback(async () => {
    if (recRef.current || openingRef.current) return;
    openingRef.current = true;
    lastActivityRef.current = Date.now();
    setListening(true);
    try {
      const r = await startVoiceTurnRecorder({
        shouldListen: () => voiceModeRef.current && !speakingRef.current && !askingRef.current && !transcribingRef.current,
        onSpeechStart: () => { lastActivityRef.current = Date.now(); },
        onTurn: (blob) => { void transcribe(blob); },
        onLevel: (lv) => { // drawn directly — no page re-render 20×/s
          const el = levelRef.current;
          if (el) el.style.transform = `scaleX(${Math.min(1, lv * 12).toFixed(3)})`;
        },
      });
      openingRef.current = false;
      if (!voiceModeRef.current) { r.stop(); setListening(false); return; } // stopped while the mic was opening
      recRef.current = r;
      armQuiet();
    } catch { openingRef.current = false; setListening(false); recRef.current = null; voiceModeRef.current = false; setVoiceOn(false); setError(t.micDenied); }
  }, [transcribe, armQuiet, t.micDenied]);
  useEffect(() => {
    listenRef.current = () => {
      if (tvConvRef.current) { setTvListening(true); askApp({ type: "voice", lang }); return; }
      void startListening();
    };
  }, [startListening, lang]);
  const toggleMic = useCallback(() => {
    if (recRef.current) { closeMic(true); return; } // "I'm done talking": what was said is sent
    voiceModeRef.current = true;
    setVoiceOn(true);
    void startListening();
  }, [closeMic, startListening]);
  /** Voice mode off: mic closed (nothing sent), voice stopped, panel hidden. */
  const endVoice = useCallback(() => {
    voiceGenRef.current += 1;
    if (tvConvRef.current) { tvConvRef.current = false; setTvListening(false); askApp({ type: "voiceStop" }); }
    voiceModeRef.current = false;
    setVoiceOn(false);
    closeMic(false);
    stopSpeaking();
  }, [closeMic, stopSpeaking]);
  useEffect(() => { endVoiceRef.current = endVoice; }, [endVoice]);
  /** The big mic: listening ⇒ "done talking" (sent) · speaking ⇒ cut in · closed ⇒ open it. */
  const bigMic = useCallback(() => {
    if (speakingRef.current) { stopSpeaking(); lastActivityRef.current = Date.now(); if (!recRef.current) void startListening(); return; }
    if (recRef.current) { closeMic(true); return; }
    void startListening();
  }, [stopSpeaking, startListening, closeMic]);
  // Chat's status capsule (same texts, 22 languages; its ⋮ menu hides tips / the capsule, shared with chat).
  const [stripOn, setStripOn] = useState(false);
  const [guideOn, setGuideOn] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => { setStripOn(readVoiceStatusOn()); setGuideOn(readGuidance()); }, 0); return () => window.clearTimeout(id); }, []);
  const phase: VoicePhase = speakingId ? (voicePreparing ? "aboutToSpeak" : "speaking") : transcribing ? "heard" : asking ? "writing" : listening ? "listening" : "yourTurn";
  const askRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  /** The big "Talk about your stars" button: straight into voice mode. */
  const startTalking = useCallback(() => {
    askRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    voiceModeRef.current = true;
    setVoiceOn(true);
    void startListening();
  }, [startListening]);
  useEffect(() => () => closeMic(false), [closeMic]);

  // ── hand-off to chat (the words go through this tab's storage, never the URL; they press send) ──
  const talk = useCallback((label: string, text: string) => {
    const first = text.split(/(?<=[.!?।])\s/)[0]?.slice(0, 220) ?? "";
    if (inApp()) { askApp({ type: "talk", text: first ? t.chatDraft(label, first) : "" }); return; } // the app opens its chat
    saveLandingDraft(first ? t.chatDraft(label, first) : "");
    router.push("/chat");
  }, [router, t]);

  // ── TV (#334 option A): same page, remote-friendly layout; the TV app's microphone hears the question ──
  const [tv, setTv] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => { if (tvMode()) { setTv(true); systemChosen.current = true; setSystemRaw("vedic"); } }, 0); return () => window.clearTimeout(id); }, []);
  const askForTvRef = useRef<(q: string) => void>(() => {});
  useEffect(() => { askForTvRef.current = (q: string) => void ask(q, true); }, [ask]);
  useEffect(() => (tv ? followAppVoice({
    listening: (b) => setTvListening(b),
    // nothing heard ⇒ the conversation ends (as on the web after the quiet time)
    text: (q) => { if (!tvConvRef.current) return; if (q.trim()) askForTvRef.current(q); else tvConvRef.current = false; },
  }) : undefined), [tv]);

  /** OK on the remote: idle ⇒ start the conversation · listening or speaking or writing ⇒ stop it (nothing more is said). */
  const tvMic = useCallback(() => {
    if (tvConvRef.current || speakingId || tvListening) { endVoiceRef.current(); return; } // owner 26 Dec: OK while it speaks = stop
    stopSpeaking();
    voiceGenRef.current += 1;
    tvConvRef.current = true;
    setTvListening(true);
    askApp({ type: "voice", lang });
  }, [stopSpeaking, tvListening, lang, speakingId]);
  const tvListen = useCallback((text: string) => {
    if (speakingId) stopSpeaking();
    else if (text) void speak("tv", text);
  }, [speakingId, stopSpeaking, speak]);

  const whoName = pq ? (people.find((p) => p.id === pq)?.label ?? "") : "";
  const del = useCallback(async () => {
    if (!window.confirm(pq ? fillPeople(tp.delConfirm, { name: whoName }) : t.deleteConfirm)) return;
    const res = await fetch(pq ? `/api/astro/profile?person=${encodeURIComponent(pq)}` : "/api/astro/profile", { method: "DELETE", headers: await peekHeaders() });
    if (res.ok && pq) { onPick(null); return; } // a saved person is gone ⇒ back to "Me"
    if (res.ok) { setProfile(null); setChart(null); setDashaNow(null); setReading(null); setQa([]); setEditing(false); setTimeInfo(null); setShowHistory(false); }
  }, [t.deleteConfirm, pq, tp.delConfirm, whoName, onPick]);

  const periodLabel = { today: t.today, week: t.week, month: t.month }[period];
  const sysLabel = system === "kp" ? t4.kp : system === "vedic" ? t.vedic : t.western;
  const timeTag = timeInfo?.mode === "estimated" ? ` (${t3.estimatedTag})` : timeInfo?.mode === "rough" ? ` (${t3.roughTag})` : "";
  const placeLine = profile ? `${profile.place_name} · ${fullDateYmd(profile.birth_date, lang)} · ${profile.time_known && profile.birth_time ? `${clockText(profile.birth_time.slice(0, 5), lang)}${timeTag}` : t.unknownTime}` : t.subtitle;

  const Disclaimer = <p className="my-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs leading-5 text-amber-800 dark:text-amber-200">ⓘ {t.disclaimer}</p>;
  const Foot = (
    <p className="mt-4 text-center text-[11px] leading-5 text-zinc-500">
      {profile && <>{t.privateFoot} · <button type="button" onClick={del} data-testid="stars-delete" className="underline hover:text-zinc-300">{pq ? tp.delThis : t.deleteDetails}</button><br /></>}
      {t.placeCredit}
    </p>
  );

  // TV layout values (computed always; used only when tv).
  const freeLeft = Math.max(0, (usage?.limit ?? 20) - (usage?.used ?? 20));
  const limitText = useMemo(() => round5Strings(lang).limit3(num(freeLeft, lang)), [lang, freeLeft]);
  const tvAnswer = useMemo(() => tvAnswerOf(qa, t, t3, t4, limitText, voiceStopStrings(lang).bye, (n) => fmtTok(tokT.questionShort, { n })), [qa, t, t3, t4, limitText, lang, tokT]);
  const tvListenText = tvAnswer?.text ?? reading?.text ?? "";

  return tv ? (
    !loaded ? <div className="px-6 py-16 text-center text-2xl"><StatusLine text={st.openingStars} className="text-lg" /></div> : showHistory && profile ? (
      <StarsTrailTv lang={lang} t={t} t3={t3} t4={t4} headers={peekHeaders} onClose={() => setShowHistory(false)} person={pq} who={whoName || null} />
    ) : (
      <StarsTv lang={lang} t={t} t4={t4} hasProfile={Boolean(profile)} chart={chart} system={system} setSystem={(s) => setSystem(s)}
        reading={reading?.text ?? null} readingLoading={readingState === "loading"} answer={tvAnswer} asking={asking} status={readingStep ?? askStep ?? (transcribing ? st.understanding : voicePreparing ? st.voiceReady : null)}
        listening={tvListening} speaking={Boolean(speakingId)} headers={authHeaders}
        onMic={tvMic} onListen={() => tvListen(tvListenText)} onTalk={() => talk(t.title, tvListenText)} onHistory={() => setShowHistory(true)} historyLabel={trailStrings(lang).btn}
        onNextPerson={people.length ? () => { const order = [null, ...people.map((x) => x.id)]; onPick(order[(order.indexOf(pq) + 1) % order.length]); } : undefined}
        personLabel={`${tp.whose}: ${pq ? whoName : tp.me}`} />
    )
  ) : (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6" dir={RTL_LANGUAGES.has(lang) ? "rtl" : undefined} lang={lang}>
      <header className="mb-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-zinc-50">✨ {t.title}</h1>
          <div className="flex items-center gap-2">
            {/* Owner 31 Dec 2026 (mock-up A): the earlier conversations, easy to find at the top. */}
            {loaded && profile && !editing && (
              <button type="button" onClick={() => setShowHistory(true)} data-testid="stars-trail-open"
                className="rounded-full bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500">🗂️ {trailStrings(lang).btn}</button>
            )}
            <LanguageButton />
          </div>
        </div>
        {loaded && (
          <PeopleSelect lang={lang} unknownTime={t.unknownTime} who={who} people={people} me={me} max={maxPeople}
            num={(n) => num(n, lang)} onPick={onPick} onEdit={() => setEditing(true)} />
        )}
        {who !== "new" && <p className="text-sm text-zinc-400" data-testid="stars-place-line">{placeLine}</p>}
      </header>
      {error && (
        <div role="status" className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-rose-400/40 bg-rose-400/10 px-3 py-2 text-sm text-rose-800 dark:text-rose-200">
          <span>{error}</span><button type="button" onClick={() => setError(null)} aria-label="close">✕</button>
        </div>
      )}

      {!loaded ? <div className="py-10 text-center"><StatusLine text={st.openingStars} /></div> : !profile || editing ? (
        <div className="mx-auto max-w-md">
          {Disclaimer}
          <BirthForm t={t} t3={t3} lang={lang} initial={who === "new" ? null : profile} headers={authHeaders} who={who === "new" ? "new" : pq}
            onSaved={(j) => {
              if (who === "new") { if (j.person) onPick(j.person); return; } // the new person's own page
              applySaved(j); setEditing(false); setQa([]);
              if (pq && j.profile?.label) setPeople((ps) => ps.map((x) => (x.id === pq ? { ...x, label: j.profile.label ?? x.label, birth_date: j.profile.birth_date, birth_time: j.profile.birth_time, time_known: j.profile.time_known } : x)));
            }}
            onCancel={who === "new" ? () => onPick(null) : profile ? () => setEditing(false) : undefined} />
          {Foot}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <section>
            <Tabs t={t} t4={t4} system={system} setSystem={setSystem} />
            {chart && (
              <div className="my-3 flex justify-center">
                {system === "kp"
                  ? (kpPanel ? <KpTables t4={t4} lang={lang} kp={kpPanel} /> : readingState === "needsTime" ? <p className="rounded-xl border border-zinc-500/30 px-3 py-2 text-sm text-zinc-300">ⓘ {t4.kpNeedsTime}</p> : null)
                  : system === "western"
                  ? <WesternWheel chart={chart} label={`${t.western} chart`} />
                  : <NorthIndianChart chart={chart} label={`${t.vedic} chart`} firstLabel={chart.vedic.lagna !== null ? t.lagna : t.moon} lang={lang} />}
              </div>
            )}
            {chart && system !== "western" && (
              <TodaySky chart={chart} lang={lang} headers={authHeaders} firstLabel={chart.vedic.lagna !== null ? t.lagna : t.moon} />
            )}
            {chart && <KeyFacts t={t} t5={t5} chart={chart} system={system} dashaNow={dashaNow} lang={lang} />}
            <button type="button" onClick={() => setEditing(true)} className="mt-2 text-xs text-zinc-400 underline hover:text-zinc-200">{t.editDetails}</button>
          </section>

          <section>
            <div className="mb-2 flex gap-2" role="tablist">
              {(["today", "week", "month"] as Period[]).map((p) => (
                <button key={p} type="button" role="tab" aria-selected={period === p} onClick={() => setPeriod(p)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${period === p ? "border-indigo-500 bg-indigo-500 text-white" : "border-zinc-500/40 text-zinc-300"}`}>
                  {{ today: t.today, week: t.week, month: t.month }[p]}
                </button>
              ))}
            </div>
            <div className="imotara-glass-soft rounded-2xl p-4">
              <p className="mb-1 text-xs text-indigo-600 dark:text-indigo-300">{sysLabel} · {periodLabel}{tokensOn && !pq && <span className="ms-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300" data-testid="stars-free-tag">{tokT.free}</span>}</p>
              {readingState === "loading" && <StatusLine text={readingStep} testId="stars-reading-status" />}
              {readingState === "failed" && <p className="text-sm text-zinc-300">{t.readingFailed}</p>}
              {readingState === "needsTime" && <p className="text-sm text-zinc-300">{t4.kpNeedsTime}</p>}
              {readingState === "needsTokens" && readingNeed && (
                readingNeed.enough ? (
                  <button type="button" data-testid="stars-see-reading" onClick={() => setPayReading((n) => n + 1)}
                    className="rounded-xl border border-violet-500/60 bg-violet-500/10 px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-500/20 dark:text-violet-100">
                    {fmtTok(tokT.seeReading, { n: readingNeed.need })}
                  </button>
                ) : (
                  <p className="text-sm text-zinc-300" data-testid="stars-reading-short">
                    {fmtTok(tokT.readingShort, { n: readingNeed.need })}{" "}
                    <a href="/tokens" onClick={(e) => { if (inApp()) { e.preventDefault(); askApp({ type: "upgrade", to: "credits" }); } }} className="font-semibold text-violet-600 underline dark:text-violet-300">{tokT.buy}</a>
                  </p>
                )
              )}
              {reading && <p className="whitespace-pre-line text-[15px] leading-7 text-zinc-100">{reading.text}</p>}
              {reading && (
                <div className="flex flex-wrap items-center gap-2">
                  <ListenButton t={t} on={speakingId === "reading"} onClick={() => speakingId === "reading" ? stopSpeaking() : void speak("reading", reading.text)} />
                  {speakingId === "reading" && voicePreparing && <StatusLine text={st.voiceReady} testId="stars-voice-status" />}
                  {breakdown && (
                    <button type="button" onClick={() => setShowCalc((v) => !v)} aria-expanded={showCalc}
                      className="mt-2 rounded-full border border-violet-500/60 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-800 hover:bg-violet-500/20 dark:text-violet-200">
                      🔍 {showCalc ? t.hideCalc : t.showCalc}
                    </button>
                  )}
                </div>
              )}
              {reading && breakdown && showCalc && (system === "kp" && kpPanel
                ? <KpCalcPanel t={t} t4={t4} lang={lang} b={breakdown} kp={kpPanel} />
                : <CalcPanel t={t} t5={t5} lang={lang} b={breakdown} />)}
              {reading && <ProContact t4={t4} className="mt-3 border-t border-dashed border-zinc-500/40 pt-2" />}
            </div>
            {reading && canMic && (
              <div className="mt-3">
                <button type="button" onClick={startTalking}
                  className="flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-violet-400 to-teal-300 px-4 py-3.5 text-base font-semibold text-white shadow-md hover:opacity-95">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/25 text-xl">🎙️</span>{t.talkStars}
                </button>
                <p className="mt-1.5 text-center text-xs text-zinc-500">{t.talkStarsHint}</p>
              </div>
            )}
            {reading && (
              <button type="button" onClick={() => talk(`${periodLabel} · ${sysLabel}`, reading.text)}
                className="mt-3 w-full rounded-2xl border border-indigo-400/50 bg-indigo-500/15 px-4 py-3 text-sm font-medium text-indigo-900 hover:bg-indigo-500/25 dark:text-zinc-100">
                💬 {t.talk}
              </button>
            )}

            <div ref={askRef} className="imotara-glass-soft mt-4 scroll-mt-20 rounded-2xl p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs text-zinc-400">{t.askTitle}</p>
                <button type="button" onClick={() => setShowHistory(true)} data-testid="stars-history-small"
                  className="shrink-0 rounded-full border border-zinc-500/40 px-2.5 py-1 text-xs text-zinc-300 hover:bg-white/5">🗂️ {t3.historyBtn}</button>
              </div>
              {usage && (
                <div className="mb-3" data-testid="stars-usage">
                  <p className="text-[11px] text-zinc-400">💬 {t3.usedToday(usage.used, usage.limit)}</p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-500/20"><div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-teal-300" style={{ width: `${Math.min(100, (usage.used / usage.limit) * 100)}%` }} /></div>
                  {/* Owner 27 Dec 2026: a stars answer uses 3 of the free messages (then 3 credits) — said plainly. */}
                  {starsAnswersLeft(usage.used, usage.limit) > 0 || (usage.credits ?? 0) < STARS_ANSWER_COST
                    ? <p className="mt-1.5 text-[12px] text-amber-700 dark:text-amber-200" data-testid="stars-cost">{t5.costLine(num(starsAnswersLeft(usage.used, usage.limit), lang))}</p>
                    : <p className="mt-1.5 text-[12px] text-amber-700 dark:text-amber-200" data-testid="stars-cost">{t5.creditLine(num(usage.credits ?? 0, lang))}</p>}
                  <p className="text-[11px] text-zinc-500">{t5.costFoot}</p>
                </div>
              )}
              {qa.map((x, i) => (
                <div key={i} className="mb-3">
                  <p className="ms-auto mb-2 w-fit max-w-[85%] rounded-2xl bg-indigo-500/35 px-3 py-2 text-sm text-zinc-50">{x.q}</p>
                  {x.kind === "pending" && <StatusLine text={askStep} testId="stars-ask-status" />}
                  {x.kind === "answer" && x.ref && <RefCard t3={t3} lang={lang} r={x.ref} />}
                  {x.kind === "answer" && (
                    <div className="rounded-2xl border border-zinc-500/30 bg-black/20 px-3 py-2">
                      <p className="mb-1 text-xs text-indigo-600 dark:text-indigo-300">{x.system === "kp" ? t4.kp : x.system === "vedic" ? t.vedic : t.western} · {t.fromYourChart}</p>
                      <p className="text-[15px] leading-7 text-zinc-100">{x.answer}</p>
                      {x.offer && <p className="mt-2 text-[15px] leading-7 text-amber-700 dark:text-amber-200">{x.offer}</p>}
                      <ListenButton t={t} on={speakingId === `qa-${i}`} onClick={() => speakingId === `qa-${i}` ? stopSpeaking() : void speak(`qa-${i}`, `${x.answer} ${x.offer}`.trim())} />
                      {!voiceOn && speakingId === `qa-${i}` && voicePreparing && <StatusLine text={st.voiceReady} className="ms-2" testId="stars-voice-status" />}
                      <ProContact t4={t4} className="mt-2" />
                      {/* #335: from the newest answer, back to Imotara — and Connect when it is shown for this person */}
                      {i === qa.length - 1 && (
                        <div className="mt-2 flex flex-wrap gap-2" data-testid="stars-crosslinks">
                          <button type="button" onClick={() => talk(t.title, x.answer)}
                            className="rounded-full border border-violet-300 bg-violet-100 px-3 py-1.5 text-[12.5px] font-semibold text-violet-800 dark:border-violet-400/50 dark:bg-violet-400/15 dark:text-violet-200">💬 {t.talk}</button>
                          {connectShown && !inApp() && (
                            <a href="/connect" data-testid="stars-connect"
                              className="rounded-full border border-teal-300 bg-teal-100 px-3 py-1.5 text-[12.5px] font-semibold text-teal-800 dark:border-teal-400/50 dark:bg-teal-400/15 dark:text-teal-200">🤝 {nextStepStrings(lang).linkConnect}</a>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  {x.kind === "care" && (
                    <div className="rounded-2xl border border-rose-400/40 bg-rose-400/10 px-3 py-2 text-sm text-rose-800 dark:text-rose-100">
                      <p>{t.care}</p><p className="mt-1 font-medium">{x.helpline}</p>
                      <button type="button" onClick={() => talk(t.title, x.q)} className="mt-2 underline">💬 {t.talk}</button>
                    </div>
                  )}
                  {x.kind === "bye" && <p className="rounded-2xl border border-teal-400/40 bg-teal-400/10 px-3 py-2 text-sm text-teal-900 dark:text-teal-100" data-testid="stars-bye">{voiceStopStrings(lang).bye}</p>}
                  {x.kind === "not_here" && <p className="rounded-2xl border border-zinc-500/30 px-3 py-2 text-sm text-zinc-300">{t.notHere}</p>}
                  {x.kind === "limit" && (
                    <div className="rounded-2xl border border-rose-400/50 bg-rose-400/10 px-3 py-2 text-sm text-rose-900 dark:text-rose-100" data-testid="stars-limit">
                      <p>🌙 {limitText}</p>
                      <div className="mt-2 flex gap-2">
                        {tokensOn ? (
                        /* #361 step 33 (owner OK 01 Jan): tokens, not "Top up · Get Plus" */
                        <a href="/tokens" onClick={(e) => { if (inApp()) { e.preventDefault(); askApp({ type: "upgrade", to: "credits" }); } }} className="rounded-lg bg-violet-600 px-3 py-1 font-semibold text-white" data-testid="stars-limit-tokens">{tokT.addTokens}</a>
                        ) : (<>
                        <a href="/upgrade#credits" onClick={(e) => { if (inApp()) { e.preventDefault(); askApp({ type: "upgrade", to: "credits" }); } }} className="rounded-lg bg-violet-600 px-3 py-1 font-semibold text-white">⚡ {t3.recharge}</a>
                        <a href="/upgrade" onClick={(e) => { if (inApp()) { e.preventDefault(); askApp({ type: "upgrade", to: "plus" }); } }} className="rounded-lg border border-zinc-400/60 px-3 py-1">{t3.seePlus}</a>
                        </>)}
                      </div>
                    </div>
                  )}
                  {x.kind === "needsTokens" && (
                    <p className="rounded-2xl border border-amber-400/50 bg-amber-400/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-100" data-testid="stars-needs-tokens">
                      {fmtTok(tokT.questionShort, { n: x.need })}{" "}
                      <a href="/tokens" onClick={(e) => { if (inApp()) { e.preventDefault(); askApp({ type: "upgrade", to: "credits" }); } }} className="font-semibold underline">{tokT.buy}</a>
                    </p>
                  )}
                  {x.kind === "error" && <p className="text-sm text-zinc-300">{t.askFailed}</p>}
                  {x.kind === "needsTime" && <p className="text-sm text-zinc-300">{t4.kpNeedsTime}</p>}
                  {x.kind === "answer" && i === qa.length - 1 && (x.offer || x.next.length > 0) && (
                    <div className="mt-3">
                      <p className="mb-1.5 text-xs text-zinc-400">{t.alsoAsk}</p>
                      <div className="flex flex-col gap-1.5">
                        {x.offer && (
                          <button type="button" disabled={asking} onClick={() => void ask(t.yesLook, voiceModeRef.current, x.offer)}
                            className="w-fit rounded-xl border border-amber-400/60 bg-amber-400/15 px-3 py-2 text-start text-sm font-semibold text-amber-800 hover:bg-amber-400/25 disabled:opacity-50 dark:text-amber-200">
                            ✓ {t.yesLook}
                          </button>
                        )}
                        {x.next.map((n) => (
                          <button key={n} type="button" disabled={asking} onClick={() => void ask(n, voiceModeRef.current)}
                            className="w-fit rounded-xl border border-indigo-400/50 bg-indigo-500/10 px-3 py-2 text-start text-sm text-indigo-800 hover:bg-indigo-500/20 disabled:opacity-50 dark:text-indigo-100">
                            💬 {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {voiceOn && (
                <div className="my-3 flex flex-col items-center gap-2 py-3" data-testid="stars-voice-panel" data-phase={phase}>
                  {/* Owner 26 Dec 2026 (mock-up "the same mic as Imotara chat"): chat's capsule, sound bar and cut-in. */}
                  {stripOn && (
                    <VoiceStatusStrip phase={phase} strings={getVoiceStatusStrings(lang)} showGuide={guideOn} rtl={RTL_LANGUAGES.has(lang)}
                      onHideGuide={() => { writeGuidance(false); setGuideOn(false); }}
                      onHideForNow={() => setStripOn(false)}
                      onHideForever={() => { writeVoiceStatus(false); setStripOn(false); }} />
                  )}
                  {!stripOn && (
                    <StatusLine testId="stars-voice-line" text={phase === "listening" ? st.listening : phase === "heard" ? st.understanding : phase === "writing" ? askStep : phase === "aboutToSpeak" ? st.voiceReady : phase === "speaking" ? st.speaking : null} />
                  )}
                  {phase === "heard" || phase === "writing" || phase === "aboutToSpeak" ? (
                    <button type="button" onClick={endVoice} aria-label={vs.stop} data-testid="stars-voice-stop-big"
                      className="flex h-24 w-24 items-center justify-center rounded-full bg-[radial-gradient(circle,#fb7185,#e11d48)] text-3xl text-white shadow-[0_0_0_14px_rgba(244,63,94,0.2),0_0_0_28px_rgba(244,63,94,0.1)]">■</button>
                  ) : phase === "listening" ? (
                    <button type="button" onClick={bigMic} aria-label={t.listeningBig} data-testid="stars-voice-mic-live"
                      className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-rose-400/60 bg-rose-500/25 text-4xl shadow-[0_0_0_12px_rgba(244,63,94,0.12)] motion-safe:animate-pulse">🎤</button>
                  ) : (
                    <button type="button" onClick={bigMic} aria-label={phase === "speaking" ? vs.cutIn : t.talkStars} data-testid="stars-voice-mic"
                      className="flex h-24 w-24 items-center justify-center rounded-full bg-[radial-gradient(circle,#5eead4,#a78bfa)] text-4xl text-white shadow-[0_0_0_14px_rgba(94,234,212,0.2),0_0_0_28px_rgba(167,139,250,0.12)]">🎙️</button>
                  )}
                  {phase === "listening" ? (
                    <div className="h-1 w-28 overflow-hidden rounded-full bg-zinc-500/25" aria-hidden="true">
                      <div ref={levelRef} className="h-full w-full origin-left rounded-full bg-rose-400/80 transition-transform duration-75" style={{ transform: "scaleX(0)" }} />
                    </div>
                  ) : (
                    <p className="text-center text-sm font-semibold text-zinc-100" aria-live="polite">
                      {phase === "heard" || phase === "writing" ? vs.stop : phase === "speaking" ? vs.cutIn : t.talkStars}
                    </p>
                  )}
                  <button type="button" onClick={endVoice} data-testid="stars-voice-stop"
                    className="rounded-full border-2 border-rose-200 bg-rose-600 px-4 py-1.5 text-sm font-bold text-white">■ {t.stopVoice}</button>
                  <p className="text-center text-xs text-zinc-500">{vs.sayStop}</p>
                  <p className="text-center text-xs text-zinc-500">
                    <button type="button" onClick={() => { endVoice(); inputRef.current?.focus(); }} className="underline">⌨️ {t.typeInstead}</button>
                  </p>
                </div>
              )}
              <form className="mt-2 flex items-center gap-2 rounded-xl border border-zinc-500/40 px-3 py-1.5"
                onSubmit={(e) => { e.preventDefault(); endVoice(); void ask(draft, false); }}>
                <input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} placeholder={listening && !voiceOn ? t.listening : t.askPlaceholder}
                  aria-label={t.askPlaceholder} className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-500" />
                {canMic && (
                  <button type="button" onClick={toggleMic} aria-pressed={listening} aria-label="mic"
                    className={`rounded-full px-2 py-1 text-lg ${listening ? "animate-pulse bg-teal-400/40" : "bg-teal-400/15"}`}>🎤</button>
                )}
                <button type="submit" disabled={asking || !draft.trim()} aria-label={t.send} className="px-1 text-lg text-zinc-300 disabled:opacity-40">➤{tokensOn ? <span className="ms-0.5 align-middle text-[10px] text-amber-700 dark:text-amber-200" data-testid="stars-send-cost">{fmtTok(tokT.nTokens, { n: askPrice })}</span> : usage && <span className="ms-0.5 align-middle text-[10px] text-amber-700 dark:text-amber-200" data-testid="stars-send-cost">{num(STARS_ANSWER_COST, lang)}💬</span>}</button>
              </form>
              {canMic && !voiceOn && <p className="mt-1.5 text-xs text-teal-700 dark:text-teal-300">{listening ? t.listening : t.askHint}</p>}
            </div>
            <p className="mt-2 text-[11px] leading-5 text-zinc-400">{t.notAnswered}</p>
            {Disclaimer}
          </section>
          {/* Round 4: life trends — calculated from the chart, for the system chosen above */}
          <section className="md:col-span-2">
            <TrendsCard system={system} lang={lang} t={t4} headers={authHeaders} person={pq}
              onTalk={(q) => { askRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); void ask(q, false); }} />
          </section>
          <div className="md:col-span-2">{Foot}</div>
        </div>
      )}
      {showHistory && profile && (
        <StarsTrail lang={lang} t={t} t3={t3} t4={t4} headers={peekHeaders} onClose={() => setShowHistory(false)} person={pq} who={whoName || null} />
      )}
    </main>
  );
}

function Tabs({ t, t4, system, setSystem }: { t: StarsStrings; t4: Round4Strings; system: System; setSystem: (s: System) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/25 p-1" role="tablist">
      {(["western", "vedic", "kp"] as System[]).map((s) => (
        <button key={s} type="button" role="tab" aria-selected={system === s} onClick={() => setSystem(s)}
          className={`rounded-lg py-2 text-sm ${system === s ? "bg-indigo-500 text-white" : "text-zinc-400"}`}>
          {s === "western" ? t.western : s === "vedic" ? t.vedic : t4.kp}
        </button>
      ))}
    </div>
  );
}

function ListenButton({ t, on, onClick }: { t: StarsStrings; on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-2 rounded-full border border-teal-500/60 px-3 py-1 text-xs text-teal-700 hover:bg-teal-400/10 dark:text-teal-200">
      {on ? `⏹ ${t.stop}` : `🔊 ${t.listen}`}
    </button>
  );
}

/** "Show the full calculation" — every number straight from breakdownFor (server), nothing written by a model.
 *  Round 4: every planet, sign, rashi and nakshatra in the page language (term), numbers in its digits (num);
 *  KP adds its significators and ruling planets. */
function CalcPanel({ t, t5, lang, b }: { t: StarsStrings; t5: Round5Strings; lang: string; b: Breakdown }) {
  const th = "border-b border-zinc-500/30 px-1.5 py-1 text-start font-semibold text-zinc-400";
  const td = "border-b border-zinc-500/15 px-1.5 py-1 align-top text-zinc-200";
  const fromLine = b.housesFrom === "lagna" ? t.housesFromLagna : b.housesFrom === "moon" ? t.housesFromMoon : b.housesFrom === "rising" ? t.housesFromRising : t.noHouses;
  const step = "mt-3 mb-1 text-xs font-bold text-teal-700 dark:text-teal-300";
  const moving = b.planets.filter((p) => p.nowSign);
  const T = (w: string) => term(w, lang);
  const N = (n: number) => num(n, lang);
  // basics values: "Uttara Ashadha · 2", "Lahiri 23.7°", a rashi … — translate the astrology words, keep the rest
  const val = (v: string) => v.split(" · ").map((part) => (/^\d/.test(part) ? part.replace(/\d+/g, (d) => N(Number(d))) : T(part))).join(" · ");
  const hl = t.colHouse.toLowerCase();
  // Owner 27 Dec 2026: Western basics never say "lagna" (the Western rising sign is not the kundali's lagna).
  const western = b.basics.some((x) => x.label === "rising");
  const label = (l: string) => western && (l === "sun" || l === "moon") ? `${t.basicLabels[l] ?? l} (${t.western})`
    : western && l === "rising" ? `${t5.risingWord} (${t.western})` : (t.basicLabels[l] ?? l);
  return (
    <div className="mt-3 rounded-xl border border-violet-400/40 bg-black/10 p-3 text-xs leading-5" data-testid="astro-calc">
      <p className={step}>{t.calcBasics}</p>
      <p className="text-zinc-200">
        {b.basics.map((x) => <span key={x.label} className="me-3 inline-block">{label(x.label)}: <b>{val(x.value)}</b></span>)}
        {b.dasha && <span className="inline-block">{t.runningPeriod}: <b>{T(b.dasha.maha)} → {T(b.dasha.antar)}</b> ({t.until} {b.dasha.until})</span>}
      </p>

      <p className={step}>{t.calcHouses}</p>
      <p className="mb-1 text-zinc-400">{fromLine}</p>
      {b.houses.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>{t.colHouse}</th><th className={th}>{t.colSign}</th><th className={th}>{t.colRuledBy}</th><th className={th}>{t.colPlanetsIn}</th><th className={th}>{t.colArea}</th></tr></thead>
            <tbody>
              {b.houses.map((h) => (
                <tr key={h.house}>
                  <td className={`${td} font-bold`}>{N(h.house)}</td><td className={td}>{T(h.sign)}</td><td className={td}>{T(h.lord)}</td>
                  <td className={td}>{h.planets.map(T).join(", ") || "—"}</td><td className={`${td} text-zinc-400`}>{t.houseAreas[h.house - 1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className={step}>{t.calcPlanets}</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead><tr><th className={th}>{t.colPlanet}</th><th className={th}>{t.colBirthSign}</th><th className={th}>{t.colInHouse}</th><th className={th}>{t.colRules}</th><th className={th}>{t.colNow}</th></tr></thead>
          <tbody>
            {b.planets.map((p) => (
              <tr key={p.name}>
                <td className={`${td} font-bold`}>{T(p.name)}</td>
                <td className={td}>{T(p.sign)} {N(Math.floor(p.deg))}°{p.retro && p.name !== "Rahu" && p.name !== "Ketu" ? ` (${t.retro})` : ""}</td>
                <td className={td}>{p.house ? N(p.house) : "—"}</td>
                <td className={td}>{p.rules.map(N).join(", ") || "—"}</td>
                <td className={td}>{p.nowSign ? `${T(p.nowSign)}${p.nowHouse ? ` · ${hl} ${N(p.nowHouse)}` : ""}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {b.aspects.length > 0 && (
        <>
          <p className={step}>{t.calcAspects}</p>
          <p className="text-zinc-200">{b.aspects.map((a) => `${T(a.a)} ${t.aspectWords[a.kind] ?? a.kind} ${T(a.b)} (${a.orb}°)`).join(" · ")}</p>
        </>
      )}

      <p className={step}>{t.calcNow}</p>
      <ul className="list-disc rounded-lg border border-teal-400/40 bg-teal-400/10 py-2 ps-6 pe-2 text-zinc-200">
        {moving.map((p) => (
          <li key={p.name}>{T(p.name)}: {T(p.nowSign!)}{p.nowHouse ? ` → ${hl} ${N(p.nowHouse)} (${t.houseAreas[p.nowHouse - 1]})` : ""}</li>
        ))}
        {b.moonNowNakshatra && <li>{t.moonNakNow}: {T(b.moonNowNakshatra)}</li>}
        {b.dasha && <li>{t.runningPeriod}: {T(b.dasha.maha)} → {T(b.dasha.antar)}</li>}
      </ul>
      <p className="mt-2 text-[11px] text-zinc-500">{t.skyAsOf} {fullDateTime(new Date(b.asOf), lang)} · {t.calcNote}</p>
    </div>
  );
}

/** Owner 26 Dec 2026 (approved mock-up): under every prediction — for anyone who wants a real astrologer. */
function ProContact({ t4, className = "" }: { t4: Round4Strings; className?: string }) {
  const [before, after = ""] = t4.proContact.split("{email}");
  return (
    <p className={`text-[12.5px] leading-5 text-zinc-300 ${className}`} data-testid="astro-pro-contact">
      🧑‍🏫 {before}<a href={`mailto:${BUSINESS.email}`} className="text-teal-700 underline dark:text-teal-300">{BUSINESS.email}</a>{after}
    </p>
  );
}

/** Round 4 (owner 26 Dec 2026, approved mock-up): the KP tab's full calculation — every step on the KP chart
 *  (Placidus cusps on the KP ayanamsa, houses counted cusp to cusp), never the whole-sign Vedic houses. */
function KpCalcPanel({ t, t4, lang, b, kp }: { t: StarsStrings; t4: Round4Strings; lang: string; b: Breakdown; kp: KpPanelData }) {
  const th = "border-b border-zinc-500/30 px-1.5 py-1 text-start font-semibold text-zinc-400";
  const td = "border-b border-zinc-500/15 px-1.5 py-1 align-top text-zinc-200";
  const step = "mt-3 mb-1 text-xs font-bold text-teal-700 dark:text-teal-300";
  const T = (w: string) => term(w, lang);
  const N = (n: number) => num(n, lang);
  const pos = (sign: string, deg: number) => `${T(sign)} ${N(Math.floor(deg))}°${N(Math.floor((deg % 1) * 60)).padStart(2, N(0))}′`;
  const owns = (p: string) => kp.cusps.filter((c) => c.lord === p).map((c) => N(c.house)).join(", ") || "—";
  const hl = t.colHouse.toLowerCase();
  const now = kp.now ?? [];
  const ay = kp.ayanamsa.toFixed(2).split(".");
  return (
    <div className="mt-3 rounded-xl border border-violet-400/40 bg-black/10 p-3 text-xs leading-5" data-testid="astro-calc-kp">
      <p className={step}>{t.calcBasics}</p>
      <p className="text-zinc-200">
        <span className="me-3 inline-block">{t.basicLabels.lagna} ({t4.colCusp} {N(1)}): <b>{pos(kp.cusps[0].sign, kp.cusps[0].deg)}</b></span>
        <span className="me-3 inline-block">{t4.kpAyanamsaLabel}: <b>{N(Number(ay[0]))}.{ay[1].split("").map((d) => N(Number(d))).join("")}°</b></span>
        <span className="me-3 inline-block">{t.basicLabels.houseSystem}: <b>KP · Placidus</b></span>
        {b.dasha && <span className="inline-block">{t.runningPeriod}: <b>{T(b.dasha.maha)} → {T(b.dasha.antar)}</b> ({t.until} {b.dasha.until})</span>}
      </p>

      <p className={step}>{t.calcHouses}</p>
      <p className="mb-1 text-zinc-400">{t4.kpHousesNote}</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" data-testid="kp-calc-houses">
          <thead><tr><th className={th}>{t.colHouse}</th><th className={th}>{t4.colCusp}°</th><th className={th}>{t.colRuledBy}</th><th className={th}>{t4.colStar}</th><th className={th}>{t4.colSub}</th><th className={th}>{t.colPlanetsIn}</th><th className={th}>{t.colArea}</th></tr></thead>
          <tbody>
            {kp.cusps.map((c) => (
              <tr key={c.house}>
                <td className={`${td} font-bold`}>{N(c.house)}</td><td className={td}>{pos(c.sign, c.deg)}</td><td className={td}>{T(c.lord)}</td>
                <td className={td}>{T(c.star)}</td><td className={`${td} font-semibold`}>{T(c.sub)}</td>
                <td className={td}>{kp.planets.filter((p) => p.house === c.house).map((p) => T(p.name)).join(", ") || "—"}</td>
                <td className={`${td} text-zinc-400`}>{t.houseAreas[c.house - 1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={step}>{t.calcPlanets}</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" data-testid="kp-calc-planets">
          <thead><tr><th className={th}>{t.colPlanet}</th><th className={th}>{t.colBirthSign}</th><th className={th}>{t.colInHouse}</th><th className={th}>{t.colRules}</th><th className={th}>{t4.colStar}</th><th className={th}>{t4.colSub}</th><th className={th}>{t.colNow}</th></tr></thead>
          <tbody>
            {kp.planets.map((p) => {
              const n = now.find((x) => x.name === p.name);
              return (
                <tr key={p.name}>
                  <td className={`${td} font-bold`}>{T(p.name)}</td>
                  <td className={td}>{pos(p.sign, p.deg)}{p.retro && p.name !== "Rahu" && p.name !== "Ketu" ? ` (${t.retro})` : ""}</td>
                  <td className={td}>{N(p.house)}</td><td className={td}>{owns(p.name)}</td>
                  <td className={td}>{T(p.star)}</td><td className={`${td} font-semibold`}>{T(p.sub)}</td>
                  <td className={td}>{n ? `${T(n.sign)} · ${hl} ${N(n.house)}` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className={step}>{t4.kpSignificators}</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" data-testid="kp-significators">
          <tbody>
            {Object.entries(kp.significators).map(([h, list]) => (
              <tr key={h}><td className={`${td} w-16 font-bold`}>{N(Number(h))}</td><td className={td}>{list.map(T).join(", ")}</td><td className={`${td} text-zinc-400`}>{t.houseAreas[Number(h) - 1]}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={step}>{t4.rulingTitle}</p>
      <p className="text-zinc-200" data-testid="kp-ruling">
        {(Object.keys(t4.ruling) as (keyof Round4Strings["ruling"])[]).map((k) => kp.ruling[k] ? <span key={k} className="me-3 inline-block">{t4.ruling[k]}: <b>{T(kp.ruling[k])}</b></span> : null)}
      </p>

      <p className={step}>{t.calcNow}</p>
      <ul className="list-disc rounded-lg border border-teal-400/40 bg-teal-400/10 py-2 ps-6 pe-2 text-zinc-200">
        {now.map((p) => (
          <li key={p.name}>{T(p.name)}: {pos(p.sign, p.deg)} → {hl} {N(p.house)} ({t.houseAreas[p.house - 1]}) · {t4.colStar} {T(p.star)} · {t4.colSub} {T(p.sub)}</li>
        ))}
        {b.moonNowNakshatra && <li>{t.moonNakNow}: {T(b.moonNowNakshatra)}</li>}
        {b.dasha && <li>{t.runningPeriod}: {T(b.dasha.maha)} → {T(b.dasha.antar)}</li>}
      </ul>
      <p className="mt-2 text-[11px] text-zinc-500">{t.skyAsOf} {fullDateTime(new Date(b.asOf), lang)} · {t.calcNote}</p>
    </div>
  );
}

/** Round 4 — the KP "chart": cusps and planets with their star and sub lords (KP astrologers read tables). */
function KpTables({ t4, lang, kp }: { t4: Round4Strings; lang: string; kp: KpPanelData }) {
  const th = "border-b border-zinc-500/30 px-1.5 py-1 text-start font-semibold text-zinc-400";
  const td = "border-b border-zinc-500/15 px-1.5 py-0.5 text-zinc-200";
  const T = (w: string) => term(w, lang);
  const pos = (sign: string, deg: number) => `${T(sign)} ${num(Math.floor(deg), lang)}°${num(Math.floor((deg % 1) * 60), lang).padStart(2, "0")}′`;
  return (
    <div className="w-full space-y-3 text-xs" data-testid="kp-tables">
      <p className="text-[11px] text-zinc-400">{t4.kpAyanamsaLabel} {kp.ayanamsa.toFixed(2)}°</p>
      <div className="overflow-x-auto rounded-xl border border-zinc-500/25 p-2">
        <b className="text-zinc-100">{t4.kpCusps}</b>
        <table className="mt-1 w-full border-collapse">
          <thead><tr><th className={th}>{t4.colCusp}</th><th className={th}>{t4.colCusp}°</th><th className={th}>{t4.colStar}</th><th className={th}>{t4.colSub}</th></tr></thead>
          <tbody>{kp.cusps.map((c) => <tr key={c.house}><td className={`${td} font-bold`}>{num(c.house, lang)}</td><td className={td}>{pos(c.sign, c.deg)}</td><td className={td}>{T(c.star)}</td><td className={`${td} font-semibold`}>{T(c.sub)}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="overflow-x-auto rounded-xl border border-zinc-500/25 p-2">
        <b className="text-zinc-100">{t4.kpPlanets}</b>
        <table className="mt-1 w-full border-collapse">
          <thead><tr><th className={th}>{t4.kpPlanets}</th><th className={th}>°</th><th className={th}>{t4.colCusp}</th><th className={th}>{t4.colStar}</th><th className={th}>{t4.colSub}</th></tr></thead>
          <tbody>{kp.planets.map((p) => <tr key={p.name}><td className={`${td} font-bold`}>{T(p.name)}</td><td className={td}>{pos(p.sign, p.deg)}</td><td className={td}>{num(p.house, lang)}</td><td className={td}>{T(p.star)}</td><td className={`${td} font-semibold`}>{T(p.sub)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

function Tile({ k, v, warn }: { k: string; v: string; warn?: string }) {
  return <div className="rounded-xl border border-zinc-500/30 bg-black/20 px-2 py-2 text-center"><p className="text-[11px] text-zinc-400">{k}</p><p className="text-sm text-zinc-100">{v}</p>{warn && <p className="mt-1 text-[11px] leading-4 text-amber-700 dark:text-amber-300" data-testid="stars-edge">{warn}</p>}</div>;
}

function KeyFacts({ t, t5, chart, system, dashaNow, lang }: { t: StarsStrings; t5: Round5Strings; chart: Chart; system: System; dashaNow: DashaNow | null; lang: string }) {
  if (system === "western") {
    const sun = chart.western.planets.find((p) => p.name === "Sun")!;
    const moon = chart.western.planets.find((p) => p.name === "Moon")!;
    const asc = chart.western.ascendant;
    const f = (lon: number) => `${SIGN_GLYPHS[Math.floor(lon / 30)]} ${signName(Math.floor(lon / 30), lang)} ${Math.floor(lon % 30)}°`;
    return (
      <div>
        {/* Owner 27 Dec 2026: Western never says "lagna" — its zodiac is ~24° from the kundali's. */}
        <div className="grid grid-cols-3 gap-2">
          <Tile k={`${t.sun} (${t.western})`} v={f(sun.lon)} /><Tile k={`${t.moon} (${t.western})`} v={f(moon.lon)} /><Tile k={`${t5.risingWord} (${t.western})`} v={asc === null ? "—" : f(asc)} />
        </div>
        <p className="mt-2 text-[11.5px] leading-5 text-zinc-400" data-testid="stars-west-note">ℹ️ {t5.westNote(t.vedic)}</p>
      </div>
    );
  }
  const v = chart.vedic;
  // English keeps the Sanskrit rashi names (Mesha …); every other language its own sign names.
  const rashi = (i: number) => (lang === "en" ? RASHIS[i] : signName(i, lang));
  // Owner 27 Dec 2026: degree inside the sign, and a warning only when it sits within 1° of the next sign.
  const moonV = v.planets.find((p) => p.name === "Moon")?.lon ?? null;
  const dm = (lon: number) => { const x = ((lon % 30) + 30) % 30; const d = Math.floor(x); const m = Math.floor((x - d) * 60); return `${num(d, lang)}°${num(m, lang).padStart(2, num(0, lang))}′`; };
  return (
    <div className="grid grid-cols-2 gap-2">
      <Tile k={t.lagna} v={v.lagna === null ? "—" : `${rashi(Math.floor(v.lagna / 30))} ${dm(v.lagna)}`}
        warn={v.lagna === null || edgeNeighbour(v.lagna) === null ? undefined : t5.edgeLagna(rashi(edgeNeighbour(v.lagna)!))} />
      <Tile k={t.rashi} v={moonV === null ? rashi(v.rashi) : `${rashi(v.rashi)} ${dm(moonV)}`}
        warn={moonV === null || edgeNeighbour(moonV) === null ? undefined : t5.edgeRashi(rashi(edgeNeighbour(moonV)!))} />
      <Tile k={t.nakshatra} v={`${nakshatraName(v.nakshatra, lang)} · ${t.pada} ${num(v.pada, lang)}`} />
      <Tile k={t.dashaNow} v={dashaNow ? `${term(dashaNow.maha, lang)} → ${term(dashaNow.antar, lang)} (${t.until} ${fmtMonth(dashaNow.until, lang)})` : "—"} />
    </div>
  );
}

/** "On 14 Dec 2026, 9:40 pm" in the reader's own clock and language. */
function whenLocal(iso: string, lang: string): string {
  return fullDateTime(new Date(iso), lang) || iso.slice(0, 16);
}

/** Round 3: "📅 You asked this on 14 Dec, 9:40 pm — I said: … — ✓ Still holds / ↻ Changed" above the new answer. */
function RefCard({ t3, lang, r }: { t3: Round3Strings; lang: string; r: Ref }) {
  const said = r.said.length > 220 ? `${r.said.slice(0, 220).replace(/\s+\S*$/, "")}…` : r.said;
  return (
    <div className="mb-2 rounded-xl border-s-4 border-violet-400 bg-violet-500/10 px-3 py-2 text-xs leading-5 text-zinc-200" data-testid="stars-ref">
      <p className="font-semibold text-violet-800 dark:text-violet-200">📅 {t3.youAsked(whenLocal(r.at, lang))}</p>
      <p className="text-zinc-400">“{r.question}”</p>
      <p className="mt-1">{t3.iSaid} “{said}”</p>
      <p className={`mt-1 font-bold ${r.status === "same" ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}>
        {r.status === "same" ? `✓ ${t3.stillHolds}` : `↻ ${t3.changed}`}
      </p>
    </div>
  );
}

