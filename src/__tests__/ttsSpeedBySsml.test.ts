// Option A (owner, 13 Dec 2026): voice speed is made by Azure (SSML rate), not by stretching the
// finished audio on the device — stretching is what sounded "metallic". Standing rule: reply quality
// and UX same-or-better ⇒ an app that sends NO speed must get byte-identical SSML to before.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  AZURE_VOICES, resolveVoice, resolveStyle, resolveProsody, loudnessLift,
  speedToSsmlPercent, combineRate, buildSpeechBody,
} from "@/lib/azure-tts/voices";

/** The route's inline construction as it was on main ff4f9b0d (before 13 Dec), verbatim. */
function oldBodies(escapedText: string, style?: string, styleLift?: string, prosody?: { rate: string; pitch: string }, plainLift?: string) {
  const plainXml = plainLift ? `<prosody volume="${plainLift}">${escapedText}</prosody>` : escapedText;
  const bodyXml = style
    ? `<mstts:express-as style="${style}" styledegree="1.4">${styleLift ? `<prosody volume="${styleLift}">${escapedText}</prosody>` : escapedText}</mstts:express-as>`
    : prosody
    ? `<prosody rate="${prosody.rate}" pitch="${prosody.pitch}"${plainLift ? ` volume="${plainLift}"` : ""}>${escapedText}</prosody>`
    : plainXml;
  return { bodyXml, plainXml };
}

const EMOTIONS = [undefined, "sadness", "anger", "fear", "disgust", "joy", "gratitude", "surprise", "neutral"];
const GENDERS = ["male", "female", "neutral", undefined];

describe("no speed sent (every app before Option A) ⇒ SSML unchanged", () => {
  it("all 22 languages × genders × emotions are byte-identical to the old route", () => {
    let n = 0;
    for (const lang of Object.keys(AZURE_VOICES)) {
      for (const g of GENDERS) {
        for (const e of EMOTIONS) {
          const voice = resolveVoice(lang, g);
          const style = resolveStyle(lang, g, e);
          const prosody = style ? undefined : resolveProsody(lang, g, e);
          const styleLift = style ? loudnessLift(voice, style) : undefined;
          const plainLift = loudnessLift(voice);
          const got = buildSpeechBody("আমি আছি &amp; শুনছি", { style, styleLift, prosody, plainLift, speedPct: speedToSsmlPercent(undefined) });
          expect(got, `${lang}/${g}/${e}`).toEqual(oldBodies("আমি আছি &amp; শুনছি", style, styleLift, prosody, plainLift));
          n++;
        }
      }
    }
    expect(n).toBeGreaterThanOrEqual(22 * 4 * 9);
  });
  it("speed exactly 1.0, junk or missing ⇒ no rate at all", () => {
    for (const s of [undefined, null, 1, 1.0001, "0.95", NaN, Infinity, {}]) expect(speedToSsmlPercent(s), String(s)).toBeUndefined();
  });
});

describe("speed sent ⇒ Azure makes the pace", () => {
  it("0.95 ⇒ -5%, 1.2 ⇒ +20%, clamped to the clients' 0.5–1.5", () => {
    expect(speedToSsmlPercent(0.95)).toBe(-5);
    expect(speedToSsmlPercent(0.9)).toBe(-10);
    expect(speedToSsmlPercent(1.2)).toBe(20);
    expect(speedToSsmlPercent(0.1)).toBe(-50);
    expect(speedToSsmlPercent(9)).toBe(50);
  });
  it("emotion nudge and speed combine into ONE rate (sad Bengali at 0.95 ⇒ -11%)", () => {
    expect(combineRate("-6%", -5)).toBe("-11%");
    expect(combineRate("+5%", -5)).toBe("+0%");
    expect(combineRate(undefined, -5)).toBe("-5%");
    expect(combineRate("-6%", undefined)).toBe("-6%");
    const p = resolveProsody("bn", "female", "sadness")!;
    const { bodyXml } = buildSpeechBody("x", { prosody: p, plainLift: "+21%", speedPct: -5 });
    expect(bodyXml).toBe('<prosody rate="-11%" pitch="-2%" volume="+21%">x</prosody>');
  });
  it("plain and styled bodies carry the rate inside the same single prosody as the lift", () => {
    expect(buildSpeechBody("x", { plainLift: "+21%", speedPct: -5 }).bodyXml).toBe('<prosody rate="-5%" volume="+21%">x</prosody>');
    expect(buildSpeechBody("x", { speedPct: -5 }).bodyXml).toBe('<prosody rate="-5%">x</prosody>');
    expect(buildSpeechBody("x", { style: "sad", speedPct: -5 }).bodyXml)
      .toBe('<mstts:express-as style="sad" styledegree="1.4"><prosody rate="-5%">x</prosody></mstts:express-as>');
  });
  it("the no-emotion retry keeps the chosen speed", () => {
    expect(buildSpeechBody("x", { style: "sad", plainLift: "+21%", speedPct: -5 }).plainXml).toBe('<prosody rate="-5%" volume="+21%">x</prosody>');
  });
});

describe("route wiring", () => {
  const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/tts/route.ts"), "utf8");
  it("builds both bodies through buildSpeechBody with the client's speed", () => {
    expect(ROUTE).toContain("buildSpeechBody(escapedText, {");
    expect(ROUTE).toContain("speedPct: speedToSsmlPercent(body.speed)");
  });
});

describe("the client is told when the speed is already in the audio", () => {
  const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/tts/route.ts"), "utf8");
  it("X-Imotara-Speed: applied only when the client sent a numeric speed", () => {
    expect(ROUTE).toContain('...(typeof body.speed === "number" && isFinite(body.speed) ? { "X-Imotara-Speed": "applied" } : {}),');
  });
});
