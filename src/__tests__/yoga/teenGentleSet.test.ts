// Owner 02 Jan 2027 (#358): someone who said 13–17 sees ONLY the gentle set (study §7):
// no beginner poses, no fast breathing, no breath holds. The phone/TV app passes its age as ?age=.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PRACTICES } from "@/lib/yoga/practices";
import { PROBLEMS, browse, suggest, moreFor } from "@/lib/yoga/suggest";
import { yogaLang } from "@/lib/yoga/i18n";

const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "kn", "ml", "gu", "pa", "or", "ur", "ar", "he", "de", "es", "fr", "pt", "ru", "zh", "ja", "id"];

describe("Yoga for 13–17: gentle set only", () => {
  it("only gentle practices are teenOk", () => {
    for (const p of PRACTICES) expect(p.teenOk, p.id).toBe(p.level === "gentle");
  });
  it("browse lists for a teen hold only gentle practices, and no fast breathing", () => {
    for (const kind of ["posture", "breath", "mudra"] as const) {
      const list = browse(kind, {}, { minor: true });
      expect(list.length).toBeGreaterThan(0);
      for (const p of list) expect(p.level, p.id).toBe("gentle");
    }
    const ids = browse("breath", {}, { minor: true }).map((p) => p.id);
    for (const no of ["kapalabhati", "bhastrika", "nadi-shodhana-kumbhaka", "ujjayi", "chandra-bhedana"]) expect(ids).not.toContain(no);
  });
  it("every problem still gives a teen a posture, a breath and a mudra — all gentle", () => {
    for (const pr of PROBLEMS) {
      const s = suggest(pr.id, {}, { minor: true });
      for (const k of ["posture", "breath", "mudra"] as const) {
        expect(s[k], `${pr.id} ${k}`).not.toBeNull();
        expect(s[k]!.level).toBe("gentle");
      }
      for (const p of moreFor(pr.id, {}, { minor: true })) expect(p.level).toBe("gentle");
    }
  });
  it("adults still see gentle + beginner", () => {
    expect(browse("posture", {}, {}).some((p) => p.level === "beginner")).toBe(true);
  });
  it("the under-18 line exists in all 22 languages", () => {
    for (const l of LANGS) expect(yogaLang(l).ui.teenNote, l).toMatch(/18|১৮|୧୮/);
  });
  it("the page takes the app's ?age= and can only make it stricter", () => {
    const src = readFileSync("src/app/yoga/YogaClient.tsx", "utf8");
    expect(src).toMatch(/get\("age"\)/);
    expect(src).toMatch(/ages\.some\(\(a\) => a === "13_17" \|\| a === "under_13"\)/);
  });
});
