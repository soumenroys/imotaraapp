/**
 * Web voice conversation (owner, 13 Dec 2026, "ChatGPT-like") — the big mic button.
 *
 * Owner's preview test on a laptop: "after the first letter it submits — I can't finish what I'm
 * saying", "every time I have to tap again", "I can't tell when it is listening". Cause: #185 voice
 * mode used ONE-SHOT recognition (continuous=false) and sent whatever Chrome finished first; the mic
 * reopened only in hands-free; the label had only Tap / Listening.
 *
 * Now: one tap starts a conversation — words shown live, sent after ~2 s of quiet (a pause to think
 * mid-sentence does not send it), mic reopens after each reply, Listening / Thinking / Speaking.
 * Silent tests: no audio, no network.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  createSentenceGatherer,
  finalPiecesFrom,
  interimTextFrom,
  VOICE_MODE_SEND_PAUSE_MS,
  HANDSFREE_SEND_PAUSE_MS,
} from "@/lib/imotara/handsfreeSentence";
import { VOICE_FIRST } from "@/lib/imotara/voiceFirstStrings";

function fakeClock() {
  let now = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  let id = 0;
  return {
    setTimer: (fn: () => void, ms: number) => { timers.set(++id, { at: now + ms, fn }); return id; },
    clearTimer: (t: unknown) => { timers.delete(t as number); },
    advance(ms: number) {
      now += ms;
      for (const [k, t] of [...timers]) if (t.at <= now) { timers.delete(k); t.fn(); }
    },
  };
}
const piece = (t: string, isFinal = true) => Object.assign([{ transcript: t }], { isFinal });

describe("the pause before sending", () => {
  it("is ~2 s for the conversation — longer than hands-free's, which is unchanged", () => {
    expect(VOICE_MODE_SEND_PAUSE_MS).toBe(2000);
    expect(HANDSFREE_SEND_PAUSE_MS).toBe(1200);
  });

  it("a 1.8 s thinking pause mid-sentence does NOT send half a sentence", () => {
    const sent: string[] = [];
    const c = fakeClock();
    const g = createSentenceGatherer((t) => sent.push(t), { ...c, pauseMs: VOICE_MODE_SEND_PAUSE_MS });
    g.add("I had a really long day");
    c.advance(1800);
    expect(sent).toEqual([]);
    g.add("at work today, and now I feel very tired.");
    c.advance(VOICE_MODE_SEND_PAUSE_MS - 1);
    expect(sent).toEqual([]);
    c.advance(1);
    expect(sent).toEqual(["I had a really long day at work today, and now I feel very tired."]);
  });

  it("words still being heard (interim) hold the send back", () => {
    const sent: string[] = [];
    const c = fakeClock();
    const g = createSentenceGatherer((t) => sent.push(t), { ...c, pauseMs: VOICE_MODE_SEND_PAUSE_MS });
    g.add("I");
    for (let i = 0; i < 5; i++) { c.advance(1500); g.touch(); } // still talking, 7.5 s
    expect(sent).toEqual([]);
    g.add("had a long day");
    c.advance(VOICE_MODE_SEND_PAUSE_MS);
    expect(sent).toEqual(["I had a long day"]);
  });

  it("touch with nothing gathered starts nothing (no empty send)", () => {
    const sent: string[] = [];
    const c = fakeClock();
    const g = createSentenceGatherer((t) => sent.push(t), { ...c, pauseMs: VOICE_MODE_SEND_PAUSE_MS });
    g.touch();
    c.advance(10_000);
    expect(sent).toEqual([]);
  });
});

describe("reading Chrome's results", () => {
  it("interim words are shown, never sent; finished words are sent, never shown twice", () => {
    const results = [piece("I had a long day"), piece("at work", false)];
    expect(finalPiecesFrom(results, 0)).toEqual(["I had a long day"]);
    expect(interimTextFrom(results, 0)).toBe("at work");
    expect(interimTextFrom(results, 1)).toBe("at work");
    expect(interimTextFrom(null, 0)).toBe("");
  });
  it("works for every script (Bengali, Hindi, curly apostrophe)", () => {
    const results = [piece("আজ আমার মন ভালো নেই"), piece("मैं ठीक", false), piece("I don’t", false)];
    expect(finalPiecesFrom(results, 0)).toEqual(["আজ আমার মন ভালো নেই"]);
    expect(interimTextFrom(results, 0)).toBe("मैं ठीक I don’t");
  });
});

describe("Listening / Thinking / Speaking in all 22 languages", () => {
  const langs = Object.keys(VOICE_FIRST);
  it("22 languages, each with both new labels, none left in English", () => {
    expect(langs.length).toBe(22);
    for (const l of langs) {
      const s = VOICE_FIRST[l];
      expect(s.thinking.trim(), l).not.toBe("");
      expect(s.speaking.trim(), l).not.toBe("");
      if (l !== "en") {
        expect(s.thinking, l).not.toBe(VOICE_FIRST.en.thinking);
        expect(s.speaking, l).not.toBe(VOICE_FIRST.en.speaking);
      }
      expect(s.thinking.endsWith("…"), l).toBe(true);
    }
  });
  it("keeps the speaker's gender as in 'Listening' (hi/pa/ur/he feminine)", () => {
    expect(VOICE_FIRST.hi.thinking).toContain("रही");
    expect(VOICE_FIRST.hi.speaking).toContain("रही");
    expect(VOICE_FIRST.pa.thinking).toContain("ਰਹੀ");
    expect(VOICE_FIRST.ur.thinking).toContain("رہی");
    expect(VOICE_FIRST.he.thinking).toBe("חושבת…");
    expect(VOICE_FIRST.he.speaking.startsWith("מדברת")).toBe(true);
  });
  it("no 'AI' in any label", () => {
    for (const l of langs) {
      expect(`${VOICE_FIRST[l].thinking} ${VOICE_FIRST[l].speaking}`).not.toMatch(/\bAI\b/);
    }
  });
});

describe("wiring in the chat page", () => {
  const CODE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
  const start = CODE.indexOf("function toggleVoice()");
  const TV = CODE.slice(start, CODE.indexOf("function handleUndo()", start));
  const onresult = TV.slice(TV.indexOf("rec.onresult"), TV.indexOf("rec.onerror"));

  it("voice mode is a conversation unless the person asked to confirm each sentence", () => {
    expect(TV).toContain('const conversational = !handsfreeRef.current && inputModeRef.current === "voice" && !voiceConfirmEnabled;');
    expect(TV).toContain("rec.continuous = handsfreeRef.current || conversational;");
    expect(TV).toContain("rec.interimResults = conversational;");
  });

  it("typing mode's mic and hands-free are unchanged (no interim results there)", () => {
    // interimResults is ONLY on for the conversation; the other branches still read finished words
    expect(TV).not.toMatch(/rec\.interimResults = true/);
    expect(onresult).toContain("for (const p of pieces) handsfreeGatherRef.current?.add(p);");
    expect(onresult).toContain("setDraft((prev) =>");
  });

  it("the conversation never takes words while we talk or while a reply is on its way", () => {
    const i = onresult.indexOf("if (speakingRef.current) return;");
    const j = onresult.indexOf("if (conversational) {");
    expect(i).toBeGreaterThan(-1);
    expect(j).toBeGreaterThan(i);
    expect(onresult.slice(j, j + 300)).toContain("if (analyzingRef.current) return;");
  });

  it("the mic reopens after a spoken reply — for hands-free AND the conversation", () => {
    expect(CODE).toContain("if (rec && recognitionRef.current === rec && (handsfreeRef.current || conversationRef.current)) {");
  });

  it("a tap while speaking interrupts the reading and keeps listening", () => {
    const i = TV.indexOf("if (isListening && conversationRef.current && speakingRef.current) {");
    expect(i).toBeGreaterThan(-1);
    expect(TV.slice(i, i + 120)).toContain("stopAutoSpeech();");
    expect(i).toBeLessThan(TV.indexOf("if (isListening) {"));
  });

  it("an explicit stop still sends what was already said, and ends the conversation", () => {
    expect(TV).toMatch(/handsfreeGatherRef\.current\?\.flush\(\);\s*voiceGatherRef\.current\?\.flush\(\);\s*conversationRef\.current = false;/);
  });

  it("quiet ('no-speech') does not end the conversation; the limit counts quiet, not total time", () => {
    expect(TV).toContain('if (conversational && e?.error === "no-speech" && recognitionRef.current === rec) return;');
    // counted from the last real activity — Chrome's ~8 s restarts must NOT reset it (found in the
    // scripted check: with restarts re-arming the full time, the limit never fired)
    expect(TV).toContain("const left = durSecs * 1000 - (Date.now() - voiceLastActivityRef.current);");
    expect(TV).toContain("voiceAutoStopTimerRef.current = setTimeout(endConversationForQuiet, Math.max(0, left));");
    expect(onresult).toContain("armQuietLimit();");
  });

  it("the label says Listening / Thinking / Speaking, and the words show live", () => {
    expect(CODE).toMatch(/const voiceStatus = !isListening \? voiceUi\.tap\s*: voiceSpeaking \? voiceUi\.speaking\s*: \(analyzing \|\| voiceMicShut \|\| voiceTranscribing\) \? voiceUi\.thinking\s*: voiceUi\.listening;/);
    // "Speaking…" only once sound really plays — all three playback paths report it
    expect((CODE.match(/audio\.onplaying = noteAutoSpeechSound;/g) ?? []).length).toBe(2);
    expect(CODE).toContain("utt.onstart = noteAutoSpeechSound;");
    // Owner 18 Dec 2026: shown when the status capsule above the mic is hidden (no repeat while it shows)
    expect(CODE).toContain('{!voiceStripShown && <span className="mt-1 text-[11px] text-zinc-300" aria-live="polite" data-testid="voice-mic-status">{voiceStatus}</span>}');
    expect(CODE).toContain("{voicePanelShown && isListening && voiceLiveText && (");
  });
});
