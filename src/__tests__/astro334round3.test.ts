// #334 round 3 (owner 26 Dec 2026, approved mock-up): own language · saved history + "last time I said" ·
// ≈238k places + map · rough birth time + "Help me narrow the time" · stars questions inside the free 20.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { searchPlaces, nearestPlace, indicSkeleton, latinSkeleton } from "@/lib/astro/places";
import { rectify, risingRanges, windowMid, TIME_WINDOWS, LIFE_EVENTS } from "@/lib/astro/rectify";
import { similarPast, cleanRef, cleanTopic, askPrompt, pastBlock, type PastAsk } from "@/lib/astro/ask";
import { round3Strings, ROUND3_LANGS } from "@/lib/astro/strings3";
import { signName, signNameOf, SIGN_LANGS } from "@/lib/astro/signNames";
import { SOCIAL_LANGUAGE_CODES } from "@/lib/social/languages";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("③ places worldwide", () => {
  it("finds a small town, other spellings and Indian-script spellings", () => {
    expect(searchPlaces("Bishnupur", 3)[0]).toMatchObject({ name: "Bishnupur", country: "IN", tz: "Asia/Kolkata" });
    expect(searchPlaces("Vishnupur", 3).some((p) => p.name === "Bishnupur")).toBe(true);
    expect(searchPlaces("বিষ্ণুপুর", 3)[0].name).toBe("Bishnupur");
    expect(searchPlaces("हलदिया", 3)[0].name).toBe("Haldia");
    expect(searchPlaces("東京", 3)[0].name).toBe("Tokyo");
    expect(searchPlaces("Arambagh", 3)[0].near).toBeTruthy(); // "near" tells same-name places apart
  }, 30_000); // first call loads the town + village lists (~1 s locally, ~5 s on CI)
  it("narrows by the nearby city after a comma", () => {
    const r = searchPlaces("Bishnupur, Bankura", 5);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((p) => p.near.startsWith("B"))).toBe(true);
  });
  it("sound skeletons line up across scripts", () => {
    expect(indicSkeleton("বিষ্ণুপুর")).toBe(latinSkeleton("Bishnupur"));
    expect(indicSkeleton("कोलकाता")).toBe(latinSkeleton("Kolkata"));
  });
  it("a map pin is named by the nearest town and gets its time zone", () => {
    const p = nearestPlace(23.07, 87.32)!;
    expect(p.name).toBe("Bishnupur");
    expect(p.tz).toBe("Asia/Kolkata");
    expect(nearestPlace(200, 0)).toBeNull();
  });
  it("the place list ships compressed and the pin is never cached", () => {
    expect(fs.existsSync(path.join(process.cwd(), "src/lib/astro/data/cities.tsv.gz"))).toBe(true);
    expect(read("src/app/api/astro/places/route.ts")).toMatch(/nearestPlace[\s\S]*private, no-store/);
  });
});

describe("④ rough time + Help me narrow the time", () => {
  const p = { date: "1988-03-14", lat: 23.07, lon: 87.32, tz: "Asia/Kolkata" };
  it("the middle of each part of the day", () => {
    expect(windowMid("morning")).toBe("10:00");
    expect(windowMid("latenight")).toBe("02:00");
    expect(windowMid("night")).toBe("22:00");
    expect(Object.keys(TIME_WINDOWS)).toHaveLength(6);
  });
  it("possible rising signs cover the window without gaps", () => {
    const r = risingRanges(p.date, "morning", p.lat, p.lon, p.tz, "vedic");
    expect(r.length).toBeGreaterThanOrEqual(2);
    expect(r[0].from).toBe("08:00");
    for (let i = 1; i < r.length; i++) expect(r[i].from).toBe(r[i - 1].to);
  });
  it("finds a best time inside the window, a next best with another sign, and honours the chosen sign", () => {
    const moments = [{ type: "marriage" as const, year: 2014, month: 2 }, { type: "firstJob" as const, year: 2010, month: 8 }, { type: "class10" as const, year: 2004, month: null }];
    const r = rectify(p, "morning", moments);
    expect(r.best).not.toBeNull();
    expect(r.best!.time >= "08:00" && r.best!.time < "12:00").toBe(true);
    expect(r.best!.total).toBe(3);
    if (r.next) expect(r.next.sign).not.toBe(r.best!.sign);
    const g = rectify(p, "morning", moments, "Gemini");
    expect(g.best!.sign).toBe("Gemini");
  });
  it("every life moment on the page has houses to check", () => {
    for (const k of ["marriage", "class10", "class12", "graduation", "firstJob", "promotion", "child", "moved", "abroad", "fatherLoss", "motherLoss", "illness", "home", "other"]) {
      expect((LIFE_EVENTS as Record<string, readonly number[]>)[k]?.length).toBeGreaterThan(0);
    }
  });
  it("rough / estimated times are told to the writer, and the rectify route stores nothing", () => {
    expect(read("src/lib/astro/server.ts")).toMatch(/do not build on the exact rising degree/);
    for (const f of ["reading", "ask"]) expect(read(`src/app/api/astro/${f}/route.ts`)).toMatch(/systemFacts\(/);
    expect(read("src/lib/astro/server.ts")).toMatch(/timeNote\(p, base\)/); // round 4: systemFacts adds it
    const r = read("src/app/api/astro/rectify/route.ts");
    expect(r).toMatch(/astroGate/);
    expect(r).not.toMatch(/\.insert\(|\.upsert\(/);
  });
});

describe("② history + 'last time I said'", () => {
  const past: PastAsk[] = [
    { id: "a", at: "2026-12-14T16:10:00Z", system: "vedic", topic: "work", question: "When will my job situation get better?", answer: "From mid-January…" },
    { id: "b", at: "2026-12-08T01:32:00Z", system: "vedic", topic: "family", question: "Will things calm down with my brother?", answer: "…" },
  ];
  it("finds the earlier question on the same matter", () => {
    expect(similarPast(past, "when will my job get better")[0].id).toBe("a");
    expect(similarPast(past, "something totally different here")).toHaveLength(0);
  });
  it("cleans the writer's ref and topic", () => {
    expect(cleanRef(1, "changed", 2)).toEqual({ index: 1, status: "changed" });
    expect(cleanRef(5, "same", 2)).toBeNull();
    expect(cleanRef(null, null, 2)).toBeNull();
    expect(cleanTopic("WORK")).toBe("work");
    expect(cleanTopic("astrology")).toBe("other");
  });
  it("the writer is told to compare only when there is history", () => {
    expect(askPrompt("en", "vedic", false, true)).toMatch(/EARLIER QUESTIONS/);
    expect(askPrompt("en", "vedic", false, false)).not.toMatch(/EARLIER QUESTIONS/);
    expect(pastBlock(past.slice(0, 1), past, "Asia/Kolkata")).toMatch(/14 Dec 2026, 9:40 pm/);
  });
  it("saved privately, read only by the owner, deleted with the details", () => {
    const sql = read("docs/sql/astro_v334b.sql");
    expect(sql).toMatch(/astro_asks enable row level security/);
    expect(sql).toMatch(/revoke all on public\.astro_asks from public, anon, authenticated/);
    expect(read("src/app/api/astro/profile/route.ts")).toMatch(/from\("astro_asks"\)\.delete\(\)/);
    const h = read("src/app/api/astro/history/route.ts");
    expect(h).toMatch(/astroGate/);
    expect(h).toMatch(/\.eq\("user_id", uid\)/);
    expect(h).toMatch(/private, no-store/);
    const ask = read("src/app/api/astro/ask/route.ts");
    expect(ask).toMatch(/from\("astro_asks"\)\.insert/);
    expect(ask).not.toMatch(/console\.log\([^)]*question/);
  });
});

describe("⑤ inside the free 20", () => {
  it("the ask route uses the shared counter and spends credits past 20", () => {
    const a = read("src/app/api/astro/ask/route.ts");
    expect(a).toMatch(/starsQuota\(uid\)/);
    expect(a).toMatch(/kind: "limit"/);
    expect(a).toMatch(/spendCredit/);
    expect(a).not.toMatch(/ASK_DAILY_LIMIT/);
  });
  it("the page offers recharge and Plus", () => {
    const s = read("src/app/stars/StarsClient.tsx");
    expect(s).toMatch(/\/upgrade#credits/);
    expect(s).toMatch(/t3\.usedToday/);
  });
});

describe("① own language + every screen in 22 languages", () => {
  // #362 (owner 31 Dec 2026) replaced the Stars-only language: Stars follows the ONE Imotara language
  // (oneLanguageEverywhere362.test.ts). The route still accepts a valid lang (old apps), the page sends none.
  it("the route still validates a sent language; the page now follows the one Imotara language", () => {
    expect(read("src/app/api/astro/profile/route.ts")).toMatch(/lang = langIn && isSupportedLanguage\(langIn\)/);
    expect(read("src/app/stars/StarsClient.tsx")).toMatch(/const lang = useImotaraLang\(\)/);
    // a language change alone keeps the cached readings (they are kept per language)
    expect(read("src/app/api/astro/profile/route.ts")).toMatch(/if \(!sameBirth\(before, row\)\) await db\.from\("astro_readings"\)\.delete\(\)/);
  });
  it("all 22 languages have every round-3 key, no AI / bot / vendor words", () => {
    const en = round3Strings("en");
    const keys = Object.keys(en).sort();
    for (const code of SOCIAL_LANGUAGE_CODES) {
      expect(ROUND3_LANGS).toContain(code);
      const s = round3Strings(code);
      expect(Object.keys(s).sort()).toEqual(keys);
      for (const k of keys) {
        const v = (s as unknown as Record<string, unknown>)[k];
        const ev = (en as unknown as Record<string, unknown>)[k];
        if (typeof ev === "object") expect(Object.keys(v as object).sort()).toEqual(Object.keys(ev as object).sort());
      }
      const text = JSON.stringify(s) + s.roughNote("10:00", "X") + s.bestFit("09:48", "X", 3, 4) + s.limitShared(20) + s.usedToday(3, 20);
      expect(text).not.toMatch(/\bAI\b|chatbot|\bbot\b|OpenAI|Azure|Razorpay/i);
      expect(s.bestFit("09:48", "SIGNX", 3, 4)).toMatch(/09:48[\s\S]*SIGNX|SIGNX[\s\S]*09:48/);
    }
  });
  it("sign names in all 22 languages", () => {
    for (const code of SOCIAL_LANGUAGE_CODES) {
      expect(SIGN_LANGS).toContain(code);
      expect(new Set(Array.from({ length: 12 }, (_, i) => signName(i, code))).size).toBe(12);
    }
    expect(signNameOf("Taurus", "bn")).toBe("বৃষ");
    expect(signNameOf("nope", "bn")).toBe("nope");
  });
  it("the map credits its pictures (licence) and the form asks no name or gender", () => {
    expect(read("src/components/astro/PlaceMap.tsx")).toMatch(/© OpenStreetMap contributors/);
    expect(read("src/components/astro/BirthForm.tsx")).not.toMatch(/id="(name|gender)"/);
  });
  it("map pictures come through our server — the browser never contacts the map company (owner 26 Dec)", () => {
    const map = read("src/components/astro/PlaceMap.tsx");
    expect(map).toMatch(/`\/api\/astro\/tile\/\$\{z\}\/\$\{x\}\/\$\{y\}`/);
    expect(map).not.toMatch(/https:\/\/tile\.openstreetmap\.org/);
    const tile = read("src/app/api/astro/tile/[z]/[x]/[y]/route.ts");
    expect(tile).toMatch(/astroGate\(req\)/);
    expect(tile).toMatch(/"User-Agent": UA/);
    expect(tile).toMatch(/cross-site/);
  });
});
