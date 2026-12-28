/**
 * #357 (owner 28 Dec 2026): the natural voice is FREE for everyone (mobile VOICE_QUALITY_IS_TIER_BLIND; /api/tts
 * only limits anonymous guests). The upgrade page sold "A natural, warm voice for every reply" as Plus-only —
 * someone could pay for a voice they already have. Plus adds only the CHOICE of voice, speed and pitch.
 * Text only — the voices themselves (owner-chosen per language) are not touched.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const page = fs.readFileSync(path.join(__dirname, "../../app/upgrade/page.tsx"), "utf8");

describe("the upgrade page does not sell the free voice", () => {
  it("Plus list offers the choice of voice, not the natural voice", () => {
    expect(page).not.toContain('"A natural, warm voice for every reply"');
    expect(page).toContain(`"Choose your companion's voice, speed and pitch"`);
  });
  it("the compare table marks the natural voice free", () => {
    for (const label of ["Natural voice for every reply", "Natural cloud voices", "Language-matched TTS voices"]) {
      const i = page.indexOf(`label: "${label}"`);
      expect(i, label).toBeGreaterThan(-1);
      expect(page.slice(i, i + 400), label).toMatch(/free: true/);
    }
  });
});
