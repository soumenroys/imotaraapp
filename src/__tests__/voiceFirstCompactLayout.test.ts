// 29 Nov 2026 (owner: "give the messages and the writing the room"): compact voice row; "Talk" in the empty Send slot.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { VOICE_FIRST } from "@/lib/imotara/voiceFirstStrings";

const PAGE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");

describe("compact voice layout", () => {
  it("every language has a short 'talk' word", () => {
    for (const [l, v] of Object.entries(VOICE_FIRST)) {
      expect(v.talk.trim().length, l).toBeGreaterThan(0);
      expect(v.talk.length, l).toBeLessThanOrEqual(12);
    }
  });
  it("voice panel is one row: type · big mic · speaker", () => {
    expect(PAGE).toContain('<div className="flex items-center justify-center gap-8" dir={isRtlLang(voiceUiLang) ? "rtl" : undefined}>');
    expect(PAGE).not.toContain('<div className="flex flex-col items-center gap-2 py-1"');
  });
  it("layout A: the mic is INSIDE the box; ONE round button — waveform when empty, send arrow with text", () => {
    const box = PAGE.slice(PAGE.indexOf('<div className="relative flex-1">'), PAGE.indexOf("{/* Desktop-only: secondary buttons inline in composer row */}"));
    expect(box).toContain("<textarea");
    expect(box).toContain('aria-label={isListening ? "Stop voice input" : "Start voice input"}');
    expect(PAGE.match(/aria-label=\{isListening \? "Stop voice input" : "Start voice input"\}/g)).toHaveLength(1); // one dictation mic only
    expect(PAGE).toContain('{mounted && speechSupported && inputMode === "type" && !draft.trim() && !isListening ? (');
    expect(PAGE).toContain('<AudioLines className="h-5 w-5" />');
    expect(PAGE).toContain('aria-label="Send"');
    expect(PAGE).not.toContain("<Mic className=\"h-3 w-3\" /> {voiceUi.useVoice}");
  });
  it("the Send button's own rule is unchanged", () => {
    expect(PAGE).toContain("disabled={analyzing || !draft.trim() || streamingReply.length > 0}");
  });
});
