// 🔑 Owner, 29 Nov 2026: ask once, at the first mic tap with no language chosen, which language will be spoken.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { needsVoiceLangChoice, LANG_NATIVE_NAMES, VOICE_FIRST } from "@/lib/imotara/voiceFirstStrings";
const PAGE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");

describe("ask which language will be spoken — once (website)", () => {
  it("only while no language is chosen and never answered", () => {
    expect(needsVoiceLangChoice("auto", null)).toBe(true);
    expect(needsVoiceLangChoice("", null)).toBe(true);
    expect(needsVoiceLangChoice("auto", "1")).toBe(false);
    expect(needsVoiceLangChoice("bn", null)).toBe(false);
  });
  it("all 22 languages, in their own scripts", () => {
    expect(LANG_NATIVE_NAMES.map((l) => l.code).sort()).toEqual(Object.keys(VOICE_FIRST).sort());
  });
  it("the mic asks BEFORE creating the recogniser", () => {
    const tv = PAGE.slice(PAGE.indexOf("  function toggleVoice() {"));
    const ask = tv.indexOf("if (needsVoiceLangChoice(getImotaraProfile()?.user?.preferredLang ?? \"\", asked)) { setAskVoiceLang(true); return; }");
    expect(ask).toBeGreaterThan(-1);
    expect(ask).toBeLessThan(tv.indexOf("const rec = new SpeechRecognition();"));
  });
  it("🔑 13 Dec 2026 (owner: Auto by default): the transcriber conversation never asks — it finds the language itself", () => {
    const tv = PAGE.slice(PAGE.indexOf("  function toggleVoice() {"));
    const decide = tv.indexOf("useTranscriber = !handsfreeRef.current && inputModeRef.current === \"voice\" && !confirmOn && serverVoiceTurnsSupported();");
    const ask = tv.indexOf("if (!askVoiceLang && !useTranscriber) {");
    const start = tv.indexOf("if (useTranscriber) {\n      startTranscriberConversation();");
    expect(decide).toBeGreaterThan(-1);
    expect(ask).toBeGreaterThan(decide);          // decided first …
    expect(start).toBeGreaterThan(ask);           // … asked only on the other paths …
    expect(start).toBeLessThan(tv.indexOf("const rec = new SpeechRecognition();")); // … the browser recogniser still asks
  });
  it("the answer is saved as the person's language and listening starts from the SAME tap (Safari)", () => {
    const pick = PAGE.slice(PAGE.indexOf("function pickVoiceLang(code: string | null) {"), PAGE.indexOf("function toggleVoiceReadAloud() {"));
    expect(pick).toContain('localStorage.setItem("imotara.profile.v1", JSON.stringify(next));');
    expect(pick).toContain('window.dispatchEvent(new CustomEvent("imotara:profile-updated", { detail: next }));');
    expect(pick).toContain("localStorage.setItem(VOICE_LANG_ASKED_KEY, \"1\");");
    expect(pick).toMatch(/setAskVoiceLang\(false\);\n\s+toggleVoice\(\);/);
    expect(pick).not.toContain("setTimeout");
  });
});
