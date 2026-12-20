// src/components/imotara/FirstMessageBox.tsx — #130 D (11 Nov 2026)
// A message box right on the landing page: say the first thing here, press send, and the
// chat opens with those words already in its box. ⇒ lib/imotara/landingDraft.ts
//
// ⛔ The words never go in the URL — sessionStorage only (read once by the chat page).
// ⛔ Nothing is sent from here: the chat page's own consent screen and send button still apply.
//
// 12 Nov 2026 (owner, option A): the home page had THREE ways in stacked up (this box + three
// openers, the mood row, a big "Start talking"). Now the box is the one way in; on the home page
// the moods sit under it. And the words are kept AS THEY TYPE, so every way into the chat —
// Send, Enter, a mood, the Chat menu — carries them (only Send did, and the rest lost them).
"use client";

import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { LANDING_CHAT_URL, LANDING_DRAFT_MAX, LANDING_OPENERS, keepLandingDraft, saveLandingDraft } from "@/lib/imotara/landingDraft";
import { HOME_MOODS } from "@/lib/imotara/homeMoods";
import { tallyFunnel } from "@/lib/analytics/visitTallyClient";
import { gaEvent } from "@/lib/analytics/gaEvent";

/** #186 (30 Nov 2026): the box's own words, so a blog post in Hindi / Arabic / … can show it in that language. */
export type FirstMessageCopy = { label: string; placeholder: string; send: string; footer: string; speak?: string; start?: string };
const EN_COPY: FirstMessageCopy = {
  label: "What's on your mind?",
  placeholder: "Type it the way you'd say it…",
  send: "Send",
  speak: "Speak",
  start: "Start here — type or tap Speak",
  footer: "Free · no sign-up · Send opens the chat and sends it; a mood just starts the sentence for you.",
};

/** Owner 18 Dec 2026: the home page had no way to SPEAK — the mic opens the chat ready for voice. */
export const LANDING_VOICE_URL = "/chat?voice=1";

export default function FirstMessageBox({ from, openers = true, moods = false, mic = false, startHere = false, copy, lang, dir }: {
  from: string; openers?: boolean; moods?: boolean;
  /** Owner 18 Dec 2026: "on the home page a visitor can't tell where to begin" — a "Start here" marker
   *  pointing at the box, and a soft glow on it until they start typing. */
  startHere?: boolean;
  /** Show a "Speak" mic beside Send (only where the browser can take speech). */
  mic?: boolean;
  /** Overrides for the visible words (defaults: English, as on the home page). */
  copy?: Partial<FirstMessageCopy>;
  lang?: string; dir?: "ltr" | "rtl";
}) {
  const c: FirstMessageCopy = { ...EN_COPY, ...copy };
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const ready = text.trim().length > 0;
  const [canSpeak, setCanSpeak] = useState(false);
  useEffect(() => {
    if (!mic) return;
    const w = window as unknown as Record<string, unknown>;
    const t = window.setTimeout(() => setCanSpeak(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition)), 0);
    return () => window.clearTimeout(t);
  }, [mic]);

  function speak() {
    // Words already typed are kept as they type (keepLandingDraft) — the chat shows them in its box.
    gaEvent("landing_speak", { from });
    router.push(LANDING_VOICE_URL);
  }

  function go() {
    if (!saveLandingDraft(text)) return;
    tallyFunnel("landing_send"); // anonymous count, never the words
    gaEvent("landing_first_message", { from });
    router.push(LANDING_CHAT_URL);
  }

  /** A mood: their own words win if they typed any; otherwise the chat writes the mood's first line in their language. */
  function pickMood(key: string) {
    gaEvent("home_mood", { mood: key });
    if (ready) { go(); return; }
    router.push(`/chat?mood=${key}`);
  }

  function change(v: string) {
    setText(v);
    keepLandingDraft(v);
  }

  return (
    <form
      className="mt-7"
      onSubmit={(e) => { e.preventDefault(); go(); }}
      aria-label="Say the first thing"
      lang={lang}
      dir={dir}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label htmlFor={`first-message-${from}`} className="text-sm font-medium text-zinc-200">
          {c.label}
        </label>
        {startHere && !ready && (
          <span data-testid="start-here" className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/40 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-300/40 dark:text-emerald-100">
            <span aria-hidden="true" className="motion-safe:animate-bounce">👇</span>
            {c.start ?? EN_COPY.start}
          </span>
        )}
      </div>
      <div className={`mt-3 flex flex-wrap items-end justify-end gap-2 sm:flex-nowrap rounded-2xl border bg-white/5 p-2 focus-within:ring-2 focus-within:ring-sky-400/60 ${startHere && !ready ? "border-emerald-300/50 shadow-[0_0_0_4px_rgba(52,211,153,0.12)]" : "border-white/15"}`}>
        <textarea
          id={`first-message-${from}`}
          ref={ref}
          rows={2}
          maxLength={LANDING_DRAFT_MAX}
          value={text}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(); }
          }}
          placeholder={c.placeholder}
          className="min-h-[3rem] min-w-0 basis-full flex-1 sm:basis-auto resize-none bg-transparent px-2 py-1.5 text-base text-zinc-50 placeholder:text-zinc-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!ready}
          className="shrink-0 rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 px-4 py-2 text-sm font-medium text-white shadow transition hover:brightness-110 disabled:opacity-40"
        >
          {c.send}
        </button>
        {/* Light theme (owner 20 Dec 2026): sky-100 / emerald-100 are not remapped for light, so the
            Speak label and the Start-here chip were near-white on white. Dark shades for light, the
            original colours kept for dark via dark:. */}
        {canSpeak && (
          <button
            type="button"
            onClick={speak}
            aria-label={c.speak ?? "Speak"}
            data-testid="landing-speak"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky-600/50 bg-sky-500/15 px-4 py-2 text-sm font-medium text-sky-800 transition hover:bg-sky-500/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 dark:border-sky-400/50 dark:text-sky-100"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            {c.speak ?? "Speak"}
          </button>
        )}
      </div>
      {openers && (
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Or start with one of these">
          {LANDING_OPENERS.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => { change(o); ref.current?.focus(); }}
              className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm text-zinc-200 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
            >
              {o}
            </button>
          ))}
        </div>
      )}
      {moods && (
        <div className="mt-4">
          <p className="text-xs text-zinc-400">Or start with how you feel:</p>
          <div className="mt-2 flex flex-wrap gap-2" role="list" aria-label="Pick how you feel to start talking">
            {HOME_MOODS.map((m) => (
              <button
                key={m.key}
                type="button"
                role="listitem"
                onClick={() => pickMood(m.key)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-sm text-zinc-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
              >
                <span aria-hidden="true">{m.emoji}</span>
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-zinc-400">{c.footer}</p>
    </form>
  );
}
