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
    expect(body("async function autoSpeakText(", 300)).toMatch(/stopBubbleSpeech\(\);[^\n]*\n\s*const abort = new AbortController\(\);\s*\n\s*currentAutoSpeech = abort;/);
    expect(body("function startStreamingAutoSpeech(", 400)).toMatch(/stopBubbleSpeech\(\);[^\n]*\n\s*const abort = new AbortController\(\);\s*\n\s*currentAutoSpeech = abort;/);
  });

  it("a speaker button that was stopped by another reading does not stay on 'speaking'", () => {
    const b = body("async function doSpeak() {", 1800);
    expect(b).toMatch(/if \(abort\.signal\.aborted && ttsAbortRef\.current === abort\)/);
    expect(b).toMatch(/setSpeaking\(false\);/);
  });
});
