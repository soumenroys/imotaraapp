// 29 Nov 2026 (owner: "some replies sounded very faint, some were clear"): measured loudness lift.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { TTS_LOUDNESS_LIFT, loudnessLift, AZURE_VOICES, buildSpeechBody, STANDARD_VOICE_BEFORE_HD } from "@/lib/azure-tts/voices";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/tts/route.ts"), "utf8");
// 13 Dec 2026: the voices bn/hi/ta/te/kn used before the HD switch are still used — as the backup when an
// HD request fails — so their lift entries stay valid.
const ALL_VOICES = new Set([
  ...Object.values(AZURE_VOICES).flatMap((v) => [v.male, v.female, v.neutral]),
  ...Object.values(STANDARD_VOICE_BEFORE_HD).flatMap((v) => [v.male, v.female]),
]);

describe("TTS loudness lift table", () => {
  it("only ever LIFTS, and never by more than +45%", () => {
    for (const [k, v] of Object.entries(TTS_LOUDNESS_LIFT)) {
      expect(v, k).toMatch(/^\+\d{1,2}%$/);
      expect(parseInt(v.slice(1)), k).toBeLessThanOrEqual(45);
    }
  });
  it("every entry names a voice Imotara actually uses", () => {
    for (const k of Object.keys(TTS_LOUDNESS_LIFT)) expect(ALL_VOICES.has(k.split("|")[0]), k).toBe(true);
  });
  it("lookup by voice + style, plain when no style", () => {
    expect(loudnessLift("kn-IN-SapnaNeural")).toBe(TTS_LOUDNESS_LIFT["kn-IN-SapnaNeural|plain"]);
    expect(loudnessLift("en-US-Olivia:MAI-Voice-2", "softvoice")).toBe(TTS_LOUDNESS_LIFT["en-US-Olivia:MAI-Voice-2|softvoice"]);
    expect(loudnessLift("en-US-Olivia:MAI-Voice-2")).toBeUndefined(); // already loud enough — untouched
  });
});

describe("/api/tts applies it without changing anything else", () => {
  it("styled, prosody and plain bodies each carry their lift", () => {
    expect(ROUTE).toContain("const styleLift = style ? loudnessLift(voice, style) : undefined;");
    expect(ROUTE).toContain("const plainLift = loudnessLift(voice);");
    // 13 Dec 2026: the markup moved into buildSpeechBody (voices.ts); byte-identity with the old
    // inline strings for every voice × emotion is proved in ttsSpeedBySsml.test.ts.
    expect(ROUTE).toContain("style, styleLift, prosody, plainLift,");
    expect(buildSpeechBody("t", { style: "sad", styleLift: "+9%" }).bodyXml).toContain('<prosody volume="+9%">t</prosody>');
    expect(buildSpeechBody("t", { prosody: { rate: "-6%", pitch: "-2%" }, plainLift: "+21%" }).bodyXml).toContain(' volume="+21%"');
    expect(buildSpeechBody("t", { plainLift: "+21%" }).bodyXml).toBe('<prosody volume="+21%">t</prosody>');
  });
  it("the plain retry keeps the voice's lift, and only runs when there WAS an emotion wrapper", () => {
    expect(ROUTE).toContain("if (!azureRes.ok && hadEmotionWrapper) {");
    expect(ROUTE).toContain("azureRes = await synthesize(plainXml);");
    expect(ROUTE).toContain("const hadEmotionWrapper = !!(style || prosody);");
  });
  it("leading/trailing silence trimming and the output format are unchanged", () => {
    expect(ROUTE).toContain('<mstts:silence type="Leading-exact" value="0ms"/><mstts:silence type="Tailing-exact" value="0ms"/>');
    expect(ROUTE).toContain('"X-Microsoft-OutputFormat":  "audio-24khz-48kbitrate-mono-mp3"');
  });
});
