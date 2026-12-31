// Owner 31 Dec 2026 (mock-up A): Your stars → 🗂️ earlier conversations as one chat trail.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { trailStrings, TRAIL_LANGS, groupTrail, dayLabel, dayKey, type TrailItem } from "@/lib/astro/trailStrings";

const LANGS = ["en", "bn", "hi", "mr", "ta", "te", "kn", "ml", "gu", "pa", "or", "ur", "ar", "he", "zh", "ja", "id", "es", "fr", "de", "pt", "ru"];
const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

describe("trail words", () => {
  it("has all 22 languages, every word filled, none English outside en", () => {
    expect([...TRAIL_LANGS].sort()).toEqual([...LANGS].sort());
    const en = trailStrings("en");
    for (const l of LANGS) {
      const s = trailStrings(l);
      for (const k of Object.keys(en) as (keyof typeof en)[]) {
        expect(s[k].trim().length, `${l}.${k}`).toBeGreaterThan(0);
        if (l !== "en") expect(s[k], `${l}.${k}`).not.toBe(en[k]);
      }
      expect(JSON.stringify(s)).not.toMatch(/\bAI\b|chatbot|\bbot\b/i);
    }
  });
  it("Bengali title matches the mock-up the owner picked", () => {
    expect(trailStrings("bn").btn).toBe("পুরনো আলোচনা");
    expect(trailStrings("xx").btn).toBe(trailStrings("en").btn);
  });
});

describe("grouping", () => {
  const mk = (id: string, at: string, q = "q", a = "a"): TrailItem => ({ id, at, system: "vedic", topic: null, question: q, answer: a });
  const items = [
    mk("3", "2026-12-30T10:00:00"), mk("1", "2026-12-28T09:00:00", "career this year", "Jupiter"), mk("2", "2026-12-28T09:05:00"),
    mk("4", "2026-12-30T11:00:00", "health", "doctor first"),
  ];
  it("oldest day first, oldest question first inside a day (reads like chat)", () => {
    const d = groupTrail(items);
    expect(d.map((x) => x.key)).toEqual(["2026-12-28", "2026-12-30"]);
    expect(d[0].items.map((x) => x.id)).toEqual(["1", "2"]);
    expect(d[1].items.map((x) => x.id)).toEqual(["3", "4"]);
  });
  it("search looks in questions and answers", () => {
    expect(groupTrail(items, "JUPITER").flatMap((x) => x.items.map((i) => i.id))).toEqual(["1"]);
    expect(groupTrail(items, "doctor").flatMap((x) => x.items.map((i) => i.id))).toEqual(["4"]);
    expect(groupTrail(items, "zzz")).toEqual([]);
  });
  it("labels today / yesterday / a date", () => {
    const now = new Date(2026, 11, 31, 12);
    expect(dayLabel(dayKey(now.toISOString()), "bn", now)).toBe("আজ");
    expect(dayLabel("2026-12-30", "en", now)).toBe("Yesterday");
    expect(dayLabel("2026-12-28", "en", now)).toMatch(/28/);
  });
});

describe("wiring", () => {
  const client = read("app/stars/StarsClient.tsx");
  const trail = read("components/astro/StarsTrail.tsx");
  it("big button at the top + small button both open the trail; old inline list gone", () => {
    expect(client).toContain('data-testid="stars-trail-open"');
    expect(client).toContain("<StarsTrail ");
    expect(client).toContain("<StarsTrailTv ");
    expect(client).not.toContain("function History(");
  });
  it("reads only the person's own history, without making a guest", () => {
    expect(trail).toContain('fetch("/api/astro/history"');
    expect(client).toMatch(/StarsTrail[^>]*headers=\{peekHeaders\}/);
  });
  it("TV has its own button and closes with Back", () => {
    expect(read("app/stars/StarsTv.tsx")).toContain('data-testid="stars-tv-history-btn"');
    expect(trail).toContain('"GoBack"');
  });
  it("history API returns up to 500 of the caller's own rows", () => {
    const api = read("app/api/astro/history/route.ts");
    expect(api).toContain('.eq("user_id", uid)');
    expect(api).toContain(".limit(500)");
  });
});
