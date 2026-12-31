// Owner 31 Dec 2026 (mock-up A): Your stars → 🗂️ earlier conversations as one chat trail.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { trailStrings, TRAIL_LANGS, groupTrail, dayLabel, dayKey, questionCount, dateOfKey, type TrailItem } from "@/lib/astro/trailStrings";
import { fullDate, fullDateYmd, fullDateTime, monthYear, dayMonthWeekday, timeOfDay, clockText } from "@/lib/astro/fullDate";
import { num } from "@/lib/astro/names";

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
        const sameOk = l === "fr" && (k === "one" || k === "many"); // "question(s)" is French too
        if (l !== "en" && !sameOk) expect(s[k], `${l}.${k}`).not.toBe(en[k]);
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
  it("history opens on the DATE LIST; a date opens only that day, with ‹ › and ← back (owner 31 Dec)", () => {
    expect(trail).toContain('data-testid="trail-date"');
    expect(trail).toContain('data-testid="trail-older"');
    expect(trail).toContain('data-testid="trail-newer"');
    expect(trail).toMatch(/useState<string \| null>\(null\)/); // nothing open at first ⇒ dates only
  });
  it("big button at the top + small button both open the trail; old inline list gone", () => {
    expect(client).toContain('data-testid="stars-trail-open"');
    expect(client).toContain("<StarsTrail ");
    expect(client).toContain("<StarsTrailTv ");
    expect(client).not.toContain("function History(");
  });
  it("reads only the person's own history, without making a guest", () => {
    expect(trail).toContain('fetch(person ? `/api/astro/history?person=${encodeURIComponent(person)}` : "/api/astro/history"');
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

describe("full dates with the weekday (owner 31 Dec 2026)", () => {
  const d = new Date(2026, 11, 24, 12);
  it("English: 24th December 2026 (Thursday)", () => {
    expect(fullDate(d, "en")).toBe("24th December 2026 (Thursday)");
    expect(fullDate(new Date(2026, 11, 1, 12), "en")).toBe("1st December 2026 (Tuesday)");
    expect(fullDate(new Date(2026, 11, 12, 12), "en")).toBe("12th December 2026 (Saturday)");
    expect(fullDate(new Date(2026, 11, 22, 12), "en")).toBe("22nd December 2026 (Tuesday)");
  });
  it("Bengali, Hindi, Arabic, Japanese write their own month and weekday", () => {
    expect(fullDate(d, "bn")).toBe("২৪ ডিসেম্বর, ২০২৬ (বৃহস্পতিবার)");
    expect(fullDate(d, "hi")).toContain("गुरुवार");
    expect(fullDate(d, "ar")).toContain("الخميس");
    expect(fullDate(d, "ja")).toMatch(/2026年12月24日（木曜日）/);
  });
  it("every language has a weekday and no slashes", () => {
    for (const l of LANGS) {
      const s = fullDate(d, l);
      expect(s, l).not.toMatch(/\//);
      expect(s, l).toMatch(/[（(].+[)）]$/);
    }
  });
  it("birth date: no time-zone slip; months in full; date + time", () => {
    expect(fullDateYmd("1990-05-15", "en")).toBe("15th May 1990 (Tuesday)");
    expect(monthYear("2027-03", "en")).toBe("March 2027");
    expect(monthYear("2027-03", "bn")).toBe("মার্চ ২০২৭");
    expect(fullDateTime(new Date(2026, 11, 28, 9, 4), "en")).toMatch(/^28th December 2026 \(Monday\), 9:04/);
    expect(dayMonthWeekday(dateOfKey("2026-12-24"), "bn")).toBe("২৪ ডিসেম্বর (বৃহস্পতিবার)");
  });
  it("times say morning / evening in words in Indian languages (no AM/PM)", () => {
    expect(timeOfDay(new Date(2026, 11, 28, 9, 4), "bn")).toBe("৯:০৪ সকাল");
    expect(timeOfDay(new Date(2026, 11, 28, 18, 0), "hi")).toBe("शाम 6:00");
    expect(timeOfDay(new Date(2026, 11, 28, 9, 4), "or")).toBe("ସକାଳ 9:04");
    expect(clockText("08:30", "bn")).toBe("৮:৩০ সকাল");
    for (const l of ["bn", "hi", "mr", "ta", "te", "kn", "ml", "gu", "pa", "or", "ur"]) {
      expect(timeOfDay(new Date(2026, 11, 28, 18, 0), l), l).not.toMatch(/AM|PM/i);
    }
  });
  it("question counts", () => {
    expect(questionCount(1, "en", num)).toBe("1 question");
    expect(questionCount(3, "en", num)).toBe("3 questions");
    expect(questionCount(2, "bn", num)).toBe("২টি প্রশ্ন");
  });
  it("Stars page has no number/slash dates left", () => {
    const c = read("app/stars/StarsClient.tsx");
    expect(c).not.toContain('.reverse().join(" / ")');
    expect(c).not.toMatch(/toLocaleString\(lang\)/);
    expect(read("components/astro/TodaySky.tsx")).toContain("fullDate(");
  });
});
