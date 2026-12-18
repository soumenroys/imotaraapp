/**
 * Website voice conversation → OUR transcriber (owner, 13 Dec 2026).
 *
 * Owner's preview test: with no language chosen Chrome's recogniser heard nothing useful (it cannot
 * detect a language and was told English), and it misheard local words (ব্যাটা → ব্যাটারি). Measured
 * the same day: the phones' transcriber, given NO language, was exact for 19 of 22 languages
 * (44 clips). So the big mic button now records each turn and sends it there.
 * Silent tests: no microphone, no audio, no network.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { createTurnDetector, pickRecordingMime, TURN_END_SILENCE_MS } from "@/lib/imotara/voiceTurnRecorder";
import { uploadNameFor } from "@/app/api/voice/transcribe/route";

/** Feed a timeline of [durationMs, level] at 50 ms steps; return the events with their times. */
function run(det: ReturnType<typeof createTurnDetector>, timeline: Array<[number, number]>) {
  const out: Array<[number, string]> = [];
  let t = 0;
  det.reset(0);
  for (const [ms, level] of timeline) {
    for (let i = 0; i < ms; i += 50) {
      t += 50;
      const ev = det.feed(level, t);
      if (ev !== "none") out.push([t, ev]);
    }
  }
  return out;
}
const QUIET = 0.002, VOICE = 0.08;

describe("when a turn starts and ends", () => {
  it("a sentence with a 1.8 s thinking pause is ONE turn, ending ~2 s after the last word", () => {
    const ev = run(createTurnDetector(), [[1000, QUIET], [1500, VOICE], [1800, QUIET], [1500, VOICE], [3000, QUIET]]);
    expect(ev.map((e) => e[1])).toEqual(["speech-start", "turn-end"]);
    const lastWord = 1000 + 1500 + 1800 + 1500;
    expect(ev[1][0] - lastWord).toBeGreaterThanOrEqual(TURN_END_SILENCE_MS);
    expect(ev[1][0] - lastWord).toBeLessThanOrEqual(TURN_END_SILENCE_MS + 100);
  });

  it("a click or a cough is not a turn", () => {
    expect(run(createTurnDetector(), [[500, QUIET], [100, VOICE], [3000, QUIET]]).map((e) => e[1])).not.toContain("turn-end");
  });

  it("long quiet with no speech restarts the recording (a long silence is not sent or billed)", () => {
    expect(run(createTurnDetector(), [[20_000, QUIET]]).map((e) => e[1])).toEqual(["idle-restart", "idle-restart"]);
  });

  it("a very long turn is sent anyway at 60 s", () => {
    const ev = run(createTurnDetector(), [[70_000, VOICE]]);
    // cut at 60 s, and the talking that continues is the next turn
    expect(ev.map((e) => e[1])).toEqual(["speech-start", "turn-end", "speech-start"]);
    expect(ev[1][0]).toBeLessThanOrEqual(61_000);
  });

  it("someone who starts talking the moment they tap is still heard", () => {
    const ev = run(createTurnDetector(), [[3000, VOICE], [3000, QUIET]]);
    expect(ev.map((e) => e[1])).toEqual(["speech-start", "turn-end"]);
  });

  it("works in a noisy room: steady background does not count as speech, louder voice does", () => {
    const NOISE = 0.02;
    const ev = run(createTurnDetector(), [[6000, NOISE], [1500, 0.15], [3000, NOISE]]);
    expect(ev.map((e) => e[1])).toEqual(["speech-start", "turn-end"]);
  });
});

describe("recording format and upload name", () => {
  it("Chrome records WebM-Opus, Safari MP4", () => {
    expect(pickRecordingMime((m) => m.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus");
    expect(pickRecordingMime((m) => m === "audio/mp4")).toBe("audio/mp4");
    expect(pickRecordingMime(() => false)).toBe("");
  });
  it("the transcriber is told the real format (a WebM named .m4a would be refused); phones unchanged", () => {
    expect(uploadNameFor("audio/webm;codecs=opus")).toBe("voice.webm");
    expect(uploadNameFor("audio/ogg;codecs=opus")).toBe("voice.ogg");
    expect(uploadNameFor("audio/mp4")).toBe("voice.m4a");
    expect(uploadNameFor("audio/m4a")).toBe("voice.m4a");
    expect(uploadNameFor("")).toBe("voice.m4a");
    expect(uploadNameFor(undefined)).toBe("voice.m4a");
  });
});

describe("wiring", () => {
  const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/voice/transcribe/route.ts"), "utf8");
  const PAGE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");

  it("website guests reach the transcriber (#230 lesson), only as anonymous, before the 401", () => {
    const g = ROUTE.indexOf('req.headers.get("x-imotara-guest-token")');
    expect(g).toBeGreaterThan(-1);
    expect(ROUTE.slice(g, g + 600)).toContain("if (guestUser?.is_anonymous) user = guestUser;");
    expect(g).toBeLessThan(ROUTE.indexOf('if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });'));
    expect(ROUTE).toContain('form.append("file", file!, uploadNameFor(file!.type));');
  });

  it("🔑 18 Dec 2026 (owner: Auto by default, never ask): EVERY mic uses the transcriber where the browser can record", () => {
    expect(PAGE).toContain("useTranscriber = serverVoiceTurnsSupported();");
    // hands-free and the voice-mode big mic converse; typing-mode mic fills the box; confirm-mode shows the banner
    expect(PAGE).toMatch(/transcriberMode = handsfreeRef\.current \|\| \(inputModeRef\.current === "voice" && !confirmOn\)\s*\? "conversation"\s*: confirmOn \? "confirm" : "draft";/);
    const i = PAGE.indexOf('if (useTranscriber) {\n      if (transcriberMode === "conversation") startTranscriberConversation();\n      else startTranscriberDictation(transcriberMode);\n      return;');
    expect(i).toBeGreaterThan(-1);
    expect(i).toBeLessThan(PAGE.indexOf("const rec = new SpeechRecognition();"));
  });

  it("a dictated turn goes where the browser recogniser put it: the text box (added to it) or the confirm banner", () => {
    const f = PAGE.slice(PAGE.indexOf("async function transcribeVoiceTurn"), PAGE.indexOf("function stopTranscriberConversation"));
    expect(f).toContain('if (text && voiceTurnModeRef.current === "draft") {\n        setDraft((prev) => (prev.trim() ? `${prev} ${text}` : text));\n        return;');
    expect(f).toContain('if (text && voiceTurnModeRef.current === "confirm") {\n        setPendingVoiceTranscript(text);\n        return;');
    // both come before anything is sent
    expect(f.indexOf('voiceTurnModeRef.current === "confirm"')).toBeLessThan(f.indexOf("sendMessageRef.current("));
    // the conversation always sends
    const conv = PAGE.slice(PAGE.indexOf("  function startTranscriberConversation() {"));
    expect(conv.slice(0, 400)).toContain('voiceTurnModeRef.current = "send";');
  });

  it("dictation is ONE turn: it stops after it, after 10 s of nothing, at the max duration, or when stopped while the mic opens", () => {
    const d = PAGE.slice(PAGE.indexOf("function startTranscriberDictation"), PAGE.indexOf("function startTranscriberConversation"));
    expect(d).toContain("onTurn: (blob) => { finish(); void transcribeVoiceTurn(blob); },");
    expect(d).toContain("shouldListen: () => open && !speakingRef.current,");
    expect(d).toContain("if (!open) { r.stop(); return; }");
    expect(d).toContain("}, 10_000);");
    expect(d).toContain("r.stop({ sendWhatWasSaid: true });");
    expect(PAGE).toContain("dictationCancelRef.current?.(); // a transcriber dictation still opening the mic");
  });

  it("a chosen language is passed on; on Auto the conversation's script may name one (owner 18 Dec), else the transcriber detects it", () => {
    expect(PAGE).toContain("const langHint = webTranscriptionLangHint(stated, lastTurnsRef.current.user);");
    expect(PAGE).toContain('if (langHint) fd.append("lang", langHint);');
  });

  it("nothing is recorded while we talk, while a reply is coming, or while a turn is being read", () => {
    expect(PAGE).toContain("shouldListen: () => conversationRef.current && !speakingRef.current && !analyzingRef.current && !voiceTranscribingRef.current,");
  });

  it("the guest identity is the chat's own (a spoken turn is a message)", () => {
    const f = PAGE.slice(PAGE.indexOf("async function transcribeVoiceTurn"), PAGE.indexOf("function stopTranscriberConversation"));
    expect(f).toContain("const guest = await guestChatToken();");
    expect(f).toContain('headers["x-imotara-guest-token"] = guest;');
  });

  it("a stop still sends what was already said, and leaving the page closes the mic", () => {
    expect(PAGE).toContain("r.stop({ sendWhatWasSaid: true });");
    expect(PAGE).toContain("useEffect(() => () => { voiceRecorderRef.current?.stop(); voiceRecorderRef.current = null; }, []);");
  });
});
