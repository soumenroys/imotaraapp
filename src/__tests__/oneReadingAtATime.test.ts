// #254 Preview 5 (owner, 18 Dec 2026): the speaker button started a second reading while the
// automatic one was still playing — "two companions reading the same reply at once".
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const SRC = fs.readFileSync(path.join(__dirname, "../app/chat/page.tsx"), "utf8");
const body = (start: string, len = 1600) => { const i = SRC.indexOf(start); expect(i, start).toBeGreaterThan(-1); return SRC.slice(i, i + len); };

describe("🔊 only one reading plays at a time", () => {
  it("the speaker button stops the automatic reading and any other message's reading", () => {
    const b = body("async function doSpeak() {", 900);
    expect(b).toMatch(/stopAutoSpeech\(\);/);
    expect(b).toMatch(/stopBubbleSpeech\(\);/);
    expect(b).toMatch(/currentBubbleSpeech = abort;/);
  });

  it("an automatic reading (whole reply, or read-while-arriving) stops a speaker reading first", () => {
    for (const [start, len] of [["async function autoSpeakText(", 700], ["function startStreamingAutoSpeech(", 500]] as const) {
      const b = body(start, len);
      const stopBubble = b.indexOf("stopBubbleSpeech();");
      const abortAt = b.indexOf("const abort = new AbortController();");
      expect(stopBubble, start).toBeGreaterThan(-1);
      expect(abortAt, start).toBeGreaterThan(stopBubble);
      expect(b.slice(abortAt)).toMatch(/^const abort = new AbortController\(\);\s*\n\s*currentAutoSpeech = abort;/);
    }
  });

  // Found by the 22-language test (18 Dec 2026): a message sent while the previous reply was still being
  // read started a second automatic reading on top of the first — two voices.
  it("a new reply's automatic reading stops the previous reply's reading before it starts", () => {
    for (const [start, len] of [["async function autoSpeakText(", 700], ["function startStreamingAutoSpeech(", 500]] as const) {
      const b = body(start, len);
      const stopAuto = b.indexOf("stopAutoSpeech();");
      expect(stopAuto, start).toBeGreaterThan(-1);
      expect(stopAuto, start).toBeLessThan(b.indexOf("currentAutoSpeech = abort;"));
    }
  });

  it("only the newest reading reopens the mic (an older one ending must not mark 'not speaking')", () => {
    const b = body("const speakWithMicShut = async", 2600);
    expect(b).toMatch(/const gen = \+\+micShutGenRef\.current;/);
    const fin = b.slice(b.indexOf("} finally {"));
    expect(fin).toMatch(/const latest = gen === micShutGenRef\.current;\s*\n\s*if \(latest\) \{\s*\n\s*speakingRef\.current = false;/);
    // the mic restart sits inside the same guard
    const guarded = fin.slice(fin.indexOf("if (latest) {"));
    expect(guarded.indexOf("restartSessionRef.current?.()")).toBeGreaterThan(-1);
    expect(SRC).toMatch(/const micShutGenRef = useRef\(0\);/);
  });

  it("a speaker button that was stopped by another reading does not stay on 'speaking'", () => {
    const b = body("async function doSpeak() {", 1800);
    expect(b).toMatch(/if \(abort\.signal\.aborted && ttsAbortRef\.current === abort\)/);
    expect(b).toMatch(/setSpeaking\(false\);/);
  });
});
