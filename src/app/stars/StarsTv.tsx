"use client";
// #334 TV (owner 26 Dec 2026, mock-up option A — Reports/334_TV_YourStars_Mockup_26Dec2026): Your stars on the
// TV app = this page at /embed/stars?tv=1. Everything works with the remote: ◀ ▶ ▲ ▼ move between big buttons,
// OK presses. Left: the chart (Vedic / KP: North Indian; Western: the wheel) + Today's sky; right: this
// period's reading (or the newest answer), the astrologer line, and 🎙️ ask · 🔊 listen · 💬 Imotara.
// 🎙️ asks the TV app to listen with ITS microphone (remote or USB mic — the same recorder the TV chat uses);
// the app sends the words back and they are asked exactly like a typed question. Birth details are entered on
// the phone or web: with none saved, the TV shows a QR code to Your stars instead.
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import type { Chart } from "@/lib/astro/chart";
import type { StarsStrings } from "@/lib/astro/strings";
import type { Round4Strings } from "@/lib/astro/strings4";
import { WesternWheel, NorthIndianChart } from "@/components/astro/ChartViews";
import TodaySky from "@/components/astro/TodaySky";
import { BUSINESS } from "@/lib/imotara/businessIdentity";
import { RTL_LANGUAGES } from "@/lib/social/languages";
import { starsTvStrings } from "@/lib/astro/starsTvStrings";
import { chartLegend } from "@/lib/astro/chartLegend";
import { MARK_SYMBOL, MARKS } from "@/lib/astro/dignity";
import StatusLine from "@/components/imotara/StatusLine";

type System = "western" | "vedic" | "kp";
export interface TvAnswer { q: string; text: string; kind: "answer" | "care" | "other" }

/** Big, remote-friendly button: a thick yellow ring shows where the remote is. */
const RING = "rounded-2xl border-2 font-bold outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-300/50 focus:scale-[1.03]";
const BTN = `${RING} border-white/25 bg-white/10 px-5 py-2.5 text-lg text-zinc-50`;
const TAB_ON = `${RING} border-white bg-white px-5 py-2 text-base text-zinc-900`;
const TAB_OFF = `${RING} border-white/25 bg-white/10 px-5 py-2 text-base text-zinc-50`;
const BTN_MAIN = "rounded-2xl border-2 border-violet-300 bg-violet-600 px-5 py-3 text-lg font-bold text-white outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-300/50 focus:scale-[1.03]";

export default function StarsTv(props: {
  lang: string; t: StarsStrings; t4: Round4Strings;
  hasProfile: boolean; chart: Chart | null; system: System; setSystem: (s: System) => void;
  reading: string | null; readingLoading: boolean; answer: TvAnswer | null; asking: boolean;
  listening: boolean; speaking: boolean;
  /** #371: the live line (working out the chart / writing / getting the voice ready), or null. */
  status?: string | null;
  headers: () => Promise<Record<string, string>>;
  onMic: () => void; onListen: () => void; onTalk: () => void;
  /** Owner 31 Dec 2026 (mock-up A): 🗂️ earlier conversations (TV: day list + chat). */
  onHistory?: () => void; historyLabel?: string;
  /** Saved people (owner 31 Dec 2026): each OK on this button shows the next person's chart (Me → … → Me). */
  onNextPerson?: () => void; personLabel?: string;
}) {
  const { lang, t, t4, chart, system } = props;
  const tv = starsTvStrings(lang);
  const micRef = useRef<HTMLButtonElement | null>(null);
  const [skyBig, setSkyBig] = useState(false);
  const [qr, setQr] = useState("");

  // The remote starts on 🎙️ (the main thing to do here).
  useEffect(() => { if (props.hasProfile) micRef.current?.focus(); }, [props.hasProfile]);
  useEffect(() => {
    if (props.hasProfile) return;
    QRCode.toDataURL("https://www.imotara.com/stars", { margin: 1, width: 360 }).then(setQr).catch(() => setQr(""));
  }, [props.hasProfile]);
  // ▼ opens Today's sky full screen; Back / ▲ closes it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (skyBig && (e.key === "ArrowUp" || e.key === "Escape" || e.key === "Backspace" || e.key === "GoBack")) { e.preventDefault(); setSkyBig(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skyBig]);

  const dir = RTL_LANGUAGES.has(lang) ? "rtl" : undefined;
  if (!props.hasProfile) {
    return (
      <main data-testid="stars-tv-qr" dir={dir} lang={lang} className="flex min-h-screen flex-col items-center justify-center gap-5 px-10 text-center text-zinc-50">
        <h1 className="text-3xl font-semibold">✨ {t.title}</h1>
        {qr && <img src={qr} alt="" width={240} height={240} className="rounded-xl bg-white p-2" />}
        <p className="text-2xl font-bold">{tv.scanTitle}</p>
        <p className="max-w-xl text-lg text-zinc-300">{tv.scanBody}</p>
      </main>
    );
  }

  const legend = chartLegend(lang);
  const firstLabel = chart?.vedic.lagna !== null ? t.lagna : t.moon;
  const sysLabel = system === "kp" ? t4.kp : system === "vedic" ? t.vedic : t.western;
  const shown = props.answer ?? null;
  const [proBefore, proAfter = ""] = t4.proContact.split("{email}");
  const micLabel = props.listening ? t.listeningBig : props.asking ? t.thinkingBig : t.talkStars;

  if (skyBig && chart) {
    return (
      <main data-testid="stars-tv-sky" dir={dir} lang={lang} className="flex min-h-screen items-center justify-center p-6 text-zinc-50">
        <div className="w-full max-w-3xl">
          <TodaySky chart={chart} lang={lang} headers={props.headers} firstLabel={firstLabel} />
          <button type="button" autoFocus onClick={() => setSkyBig(false)} className={`${BTN} mt-4`}>◀ {t.title}</button>
        </div>
      </main>
    );
  }

  return (
    <main data-testid="stars-tv" dir={dir} lang={lang} className="grid h-screen grid-cols-[minmax(0,36%)_minmax(0,1fr)] gap-8 overflow-hidden px-10 py-6 text-zinc-50">
      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">✨ {t.title}</h1>
        {chart && (
          <div className="mx-auto w-full max-w-[300px]">
            {system === "western"
              ? <WesternWheel chart={chart} label={`${t.western} chart`} />
              : <NorthIndianChart chart={chart} label={`${t.vedic} chart`} firstLabel={firstLabel} lang={lang} legend={false} />}
          </div>
        )}
        {chart && system !== "western" && (
          <p data-testid="stars-tv-marks" className="text-sm text-zinc-400">{MARKS.map((m) => `${MARK_SYMBOL[m]} ${legend.mark[m].replace(/\s*[(（].*$/, "")}`).join("  ")}</p>
        )}
        {chart && system !== "western" && (
          <button type="button" data-testid="stars-tv-sky-btn" onClick={() => setSkyBig(true)} className={BTN}>🌌 {tv.sky}</button>
        )}
        {props.onHistory && (
          <button type="button" data-testid="stars-tv-history-btn" onClick={props.onHistory} className={BTN}>🗂️ {props.historyLabel}</button>
        )}
        {props.onNextPerson && (
          <button type="button" data-testid="stars-tv-person-btn" onClick={props.onNextPerson} className={BTN} dir="auto">👤 {props.personLabel} ›</button>
        )}
      </section>

      <section className="flex min-w-0 flex-col gap-4">
        <div role="tablist" className="flex gap-3">
          {(["vedic", "kp", "western"] as const).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={system === s} onClick={() => props.setSystem(s)}
              className={system === s ? TAB_ON : TAB_OFF}>
              {s === "western" ? t.western : s === "vedic" ? t.vedic : t4.kp}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/15 bg-white/5 px-6 py-4" aria-live="polite">
          {shown ? (
            <>
              <p className="mb-2 text-base text-violet-200">“{shown.q}”</p>
              <p data-testid="stars-tv-answer" className={`text-2xl leading-relaxed ${shown.kind === "care" ? "text-rose-200" : ""}`}>{shown.text}</p>
            </>
          ) : (
            <>
              <p className="mb-2 text-base text-indigo-200">{sysLabel} · {t.fromYourChart}</p>
              <p data-testid="stars-tv-reading" className="text-2xl leading-relaxed">{props.reading ?? (props.readingLoading && !props.status ? "…" : "")}</p>
              {props.status && <StatusLine text={props.status} className="mt-3 text-lg" testId="stars-tv-status" />}
            </>
          )}
        </div>
        <p className="text-sm text-zinc-400">🧑‍🏫 {proBefore}{BUSINESS.email}{proAfter}</p>
        <p className="text-xs leading-snug text-amber-200/80">ⓘ {t.disclaimer}</p>
        <div className="grid grid-cols-[1.3fr_0.7fr_1.3fr] gap-3">
          <button ref={micRef} type="button" data-testid="stars-tv-mic" onClick={props.onMic} disabled={props.asking} className={`${BTN_MAIN} px-3 text-base leading-tight`}>🎙️ {micLabel}</button>
          <button type="button" data-testid="stars-tv-listen" onClick={props.onListen} className={`${BTN} px-3 text-base leading-tight`}>{props.speaking ? `⏹ ${t.stop}` : `🔊 ${t.listen}`}</button>
          <button type="button" data-testid="stars-tv-talk" onClick={props.onTalk} className={`${BTN} px-3 text-base leading-tight`}>💬 {t.talk}</button>
        </div>
      </section>
    </main>
  );
}
