// #334 "Your stars" — the chart is calculated (never guessed), the safeguards hold, the switch hides it.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "fs";
import path from "path";
import * as A from "astronomy-engine";
import { buildChart, lahiri, tropicalPositions, dashaAt, RASHIS, NAKSHATRAS } from "@/lib/astro/chart";
import { localToUtc, tzOffsetMinutes } from "@/lib/astro/time";
import { forbiddenHits, periodKey } from "@/lib/astro/reading";
import { blockedTopic, cleanNext, cleanOffer, cleanTurns, dropTrailingQuestion, timelineFacts, askPrompt } from "@/lib/astro/ask";
import { starsStrings, STARS_LANGS_DONE } from "@/lib/astro/strings";

// Accounts for the internal-mode test: one flagged internal, one ordinary, no cookie session.
vi.mock("@/lib/supabaseServer", () => {
  const users: Record<string, unknown> = {
    "t-internal": { id: "u-int", is_anonymous: false, app_metadata: { imotara_internal: true } },
    "t-normal": { id: "u-norm", is_anonymous: false, app_metadata: {} },
  };
  const getUser = async (tok?: string) => ({ data: { user: (tok && users[tok]) || null } });
  return {
    getSupabaseAdmin: () => ({ auth: { getUser } }),
    getSupabaseUserServerClient: async () => ({ auth: { getUser: () => getUser() } }),
  };
});

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const near = (a: number, b: number, tol: number) => Math.abs(((a - b + 540) % 360) - 180) <= tol;

describe("#334 chart maths", () => {
  it("J2000 positions match published values", () => {
    const p = tropicalPositions(new Date("2000-01-01T12:00:00Z"));
    const at = (n: string) => p.find((x) => x.name === n)!.lon;
    expect(near(at("Sun"), 280.369, 0.05)).toBe(true);
    expect(near(at("Moon"), 223.324, 0.3)).toBe(true);
    expect(near(at("Mars"), 327.964, 0.1)).toBe(true);
    expect(near(at("Jupiter"), 25.254, 0.1)).toBe(true);
    expect(near(at("Saturn"), 40.396, 0.1)).toBe(true);
  });

  it("Lahiri ayanamsa for 1985 ≈ 23.66°", () => {
    expect(lahiri(A.MakeTime(new Date("1985-08-15T00:00:00Z")))).toBeCloseTo(23.656, 1);
  });

  it("sample birth: Kolkata 15 Aug 1985 05:30 → Leo rising, Simha lagna, Karka rashi, Pushya pada 3", () => {
    const utc = localToUtc("1985-08-15", "05:30", "Asia/Kolkata")!;
    const c = buildChart(utc, 22.5626, 88.363, true);
    expect(Math.floor(c.western.ascendant! / 30)).toBe(4);
    expect(RASHIS[Math.floor(c.vedic.lagna! / 30)]).toBe("Simha");
    expect(RASHIS[c.vedic.rashi]).toBe("Karka");
    expect(NAKSHATRAS[c.vedic.nakshatra]).toBe("Pushya");
    expect(c.vedic.pada).toBe(3);
    const d = dashaAt(c.vedic.dasha, new Date("2026-12-26T06:00:00Z"))!;
    expect([d.maha.lord, d.antar.lord]).toEqual(["Venus", "Rahu"]);
    expect(c.western.cusps).toHaveLength(12);
  });

  it("unknown birth time: no rising sign, no lagna, no houses", () => {
    const utc = localToUtc("1990-03-01", "12:00", "Europe/London")!;
    const c = buildChart(utc, 51.5, -0.12, false);
    expect(c.western.ascendant).toBeNull();
    expect(c.western.cusps).toBeNull();
    expect(c.vedic.lagna).toBeNull();
    expect(c.western.planets.every((p) => p.house === null)).toBe(true);
  });
});

describe("#334 time zones", () => {
  it("uses historical offsets (Kolkata 1943 war time +6:30)", () => {
    expect(tzOffsetMinutes("Asia/Kolkata", Date.parse("1943-06-01T00:00:00Z"))).toBe(390);
  });
  it("refuses impossible dates", () => {
    expect(localToUtc("1990-02-31", "10:00", "Asia/Kolkata")).toBeNull();
  });
  it("period keys follow the person's own date", () => {
    const now = new Date("2026-12-26T20:00:00Z"); // already 27 Dec in Kolkata
    expect(periodKey("today", now, "Asia/Kolkata")).toBe("2026-12-27");
    expect(periodKey("today", now, "America/New_York")).toBe("2026-12-26");
    expect(periodKey("month", now, "Asia/Kolkata")).toBe("2026-12");
  });
});

describe("#334 safeguards", () => {
  it("never answers health, death, accidents, legal or gambling questions (en/bn/hi)", () => {
    for (const q of ["When will I die?", "Will my health improve?", "Will I win my court case?", "which lottery number",
      "আমি কবে মারা যাব?", "আমার অসুখ কবে সারবে", "मेरी मौत कब होगी", "क्या मैं मुकदमा जीतूँगा"]) {
      expect(blockedTopic(q), q).toBe(true);
    }
    for (const q of ["When will I get a promotion at work?", "Will my salary go up?", "How will things be at home this year?",
      "Is my diet plan a good idea this month?", "আমার চাকরিতে প্রমোশন কবে হবে?", "मेरी तनख़्वाह कब बढ़ेगी?"]) {
      expect(blockedTopic(q), q).toBe(false);
    }
  });

  it("next questions: only the person's own life, never blocked topics, Imotara, or a repeat", () => {
    const asked = "When will I get a promotion at work?";
    const out = cleanNext([
      "When will I get a promotion at work?", "Will my health get better?", "Is Imotara right about this?",
      "Will my salary go up with it?", "How will things be at home this year?", "Is 2027 a good year to buy a house?", "Extra one?",
    ], asked);
    expect(out).toEqual(["Will my salary go up with it?", "How will things be at home this year?", "Is 2027 a good year to buy a house?"]);
    expect(cleanNext("nope", asked)).toEqual([]);
  });

  it("each answer ends with ONE offered next step in THEIR life (owner 26 Dec, like AstroSage), plus 2 other questions", () => {
    const p = askPrompt("en", "vedic");
    expect(p).toMatch(/"offer": ONE short question offering the next thing/);
    expect(p).toMatch(/a step deeper into what they just asked/);
    expect(p).toMatch(/FOLLOW THE PERSON[\s\S]*If they changed topic, follow the NEW topic/); // owner 26 Dec 2026
    expect(p).toMatch(/"next": exactly 2 other short questions/);
    expect(p).toMatch(/"yes" or a short reply means they accept what you last offered/);
    expect(p).toMatch(/never about Imotara/);
    expect(p).toMatch(/never a promise/);
    expect(p).toMatch(/donations/);
  });

  it("an answer never ends with its own question (paid test 26 Dec: Hindi repeated the offer)", () => {
    expect(dropTrailingQuestion("बचत की आदत डालें। क्या आप चाहेंगे कि मैं करियर देखूं?")).toBe("बचत की आदत डालें।");
    expect(dropTrailingQuestion("Track small expenses. Would you like me to look at work?")).toBe("Track small expenses.");
    expect(dropTrailingQuestion("A calm week for you.")).toBe("A calm week for you.");
    expect(dropTrailingQuestion("Why?")).toBe("Why?");
  });

  it("the offer is dropped if it strays into a blocked topic; turns are capped", () => {
    expect(cleanOffer("Would you like me to look at whether the coming months bring more recognition at work?")).toMatch(/recognition/);
    expect(cleanOffer("Would you like me to check your health this year?")).toBe("");
    expect(cleanOffer("Shall I suggest a gemstone remedy?")).toBe("");
    expect(cleanOffer(42)).toBe("42");
    const many = Array.from({ length: 9 }, (_, i) => ({ q: `q${i}`, a: `a${i}` }));
    expect(cleanTurns(many)).toHaveLength(4);
    expect(cleanTurns(many)[0].q).toBe("q5");
    expect(cleanTurns([{ q: "", a: "x" }, { q: "y" }])).toEqual([]);
    expect(cleanTurns("nope")).toEqual([]);
  });

  it("the word check catches remedies and scares", () => {
    expect(forbiddenHits("Wear a gemstone to fix your Manglik dosha")).not.toHaveLength(0);
    expect(forbiddenHits("A good week to finish one small task.")).toHaveLength(0);
  });

  it("timing answers come from a calculated 24-month timeline", () => {
    const utc = localToUtc("1985-08-15", "05:30", "Asia/Kolkata")!;
    const c = buildChart(utc, 22.5626, 88.363, true);
    const v = timelineFacts(c, "vedic", new Date("2026-12-26T00:00:00Z"));
    expect(v).toMatch(/Jupiter now in/);
    expect(v).toMatch(/moves into/);
    expect(v).toMatch(/Venus–Rahu/);
    expect(timelineFacts(c, "western", new Date("2026-12-26T00:00:00Z"))).toMatch(/Saturn now in \w+ \(house \d+\)/);
  });
});

describe("#334 show the full calculation", () => {
  it("Vedic sample: whole-sign houses from Simha lagna, rulers, planets per house", async () => {
    const { breakdownFor } = await import("@/lib/astro/breakdown");
    const c = buildChart(localToUtc("1985-08-15", "05:30", "Asia/Kolkata")!, 22.5726, 88.3639, true);
    const b = breakdownFor(c, "vedic", new Date("2026-12-26T06:00:00Z"));
    expect(b.housesFrom).toBe("lagna");
    expect(b.houses.map((h) => h.sign)[0]).toBe("Simha");
    expect(b.houses[0].lord).toBe("Sun");
    expect(b.houses[11].planets.sort()).toEqual(["Mars", "Mercury", "Moon", "Sun"]);
    const by = Object.fromEntries(b.planets.map((p) => [p.name, p]));
    expect(by.Sun.rules).toEqual([1]);
    expect(by.Venus.rules).toEqual([3, 10]);
    expect(by.Venus.house).toBe(11);
    expect(by.Rahu.rules).toEqual([]);
    for (const p of b.planets) if (p.nowSign) expect(p.nowHouse).toBeGreaterThanOrEqual(1);
    expect(b.dasha?.maha).toBeTruthy();
    expect(b.moonNowNakshatra).toBeTruthy();
    // every planet in a house row is also in that house in the planet table
    for (const h of b.houses) for (const n of h.planets) expect(by[n].house).toBe(h.house);
  });

  it("time unknown: Vedic counts houses from the Moon; Western shows signs only", async () => {
    const { breakdownFor } = await import("@/lib/astro/breakdown");
    const c = buildChart(localToUtc("1990-03-01", "12:00", "Europe/London")!, 51.5, -0.12, false);
    const v = breakdownFor(c, "vedic", new Date());
    expect(v.housesFrom).toBe("moon");
    expect(v.houses[0].sign).toBe(RASHIS[c.vedic.rashi]);
    const w = breakdownFor(c, "western", new Date());
    expect(w.housesFrom).toBeNull();
    expect(w.houses).toEqual([]);
    expect(w.planets.every((p) => p.nowHouse === null)).toBe(true);
  });

  it("Western sample: Placidus houses, rulers by cusp sign, aspects with orbs", async () => {
    const { breakdownFor } = await import("@/lib/astro/breakdown");
    const c = buildChart(localToUtc("1985-08-15", "05:30", "Asia/Kolkata")!, 22.5726, 88.3639, true);
    const w = breakdownFor(c, "western", new Date());
    expect(w.housesFrom).toBe("rising");
    expect(w.houses).toHaveLength(12);
    expect(w.houses[0].sign).toBe("Leo");
    expect(w.aspects.length).toBeGreaterThan(0);
    for (const a of w.aspects) expect(a.orb).toBeLessThanOrEqual(10);
  });

  it("the page wires the panel and the big Talk button; the reading route sends the breakdown", () => {
    const src = read("src/app/stars/StarsClient.tsx");
    expect(src).toMatch(/<CalcPanel t=\{t\} t5=\{t5\} lang=\{lang\} b=\{breakdown\}/); // #353: t5 = Western labels
    expect(src).toMatch(/<KpCalcPanel t=\{t\} t4=\{t4\} lang=\{lang\} b=\{breakdown\} kp=\{kpPanel\}/);
    expect(src).toMatch(/onClick=\{startTalking\}/);
    expect(src).toMatch(/const left = ms - \(Date\.now\(\) - lastActivityRef\.current\);[\s\S]{0,140}endVoiceRef\.current\(\);/); // quiet ⇒ voice ends (owner 26 Dec: chat's quiet-time setting)
    expect(read("src/app/api/astro/reading/route.ts")).toMatch(/breakdownFor\(chart, baseSystem\(system\), now\)/);
    for (const l of STARS_LANGS_DONE) expect(starsStrings(l).houseAreas).toHaveLength(12);
  });
});

describe("#334 richer facts for the reading (point 4)", () => {
  const sample = () => buildChart(localToUtc("1985-08-15", "05:30", "Asia/Kolkata")!, 22.5726, 88.3639, true);
  const now = new Date("2026-12-26T10:00:00Z");

  it("navamsa follows the rule (movable signs start from themselves): Karka 28° → Meena", async () => {
    const { navamsaSign } = await import("@/lib/astro/deepFacts");
    expect(navamsaSign(0)).toBe(0);            // Mesha 0° → Mesha
    expect(navamsaSign(90 + 28)).toBe(11);     // Karka 28° (9th part) → Meena
    expect(navamsaSign(120 + 1)).toBe(0);      // Simha 1° (fixed sign starts from 9th = Mesha)
    expect(navamsaSign(30 + 1)).toBe(9);       // Vrishabha 1° → Makara
  });

  it("Vedic facts: house lords and where they sit, dasha lords' rulership, transits from lagna and Moon", async () => {
    const { deepFacts } = await import("@/lib/astro/deepFacts");
    const f = deepFacts(sample(), "vedic", now, "today");
    expect(f).toContain("1 Simha (self, body, how you come across): lord Sun sits in house 12");
    expect(f).toContain("10 Vrishabha (career, reputation): lord Venus sits in house 11");
    expect(f).toMatch(/RUNNING PERIOD: Venus \(sits in house 11, rules 3\+10\) mahadasha/);
    expect(f).toMatch(/TRANSITS \(sidereal\): Sun in \w+ \(house \d+, house \d+ from Moon\)/);
    expect(f).toMatch(/MOON TODAY: \w+, house \d+ from lagna, nakshatra/);
    expect(f).not.toMatch(/undefined|NaN/);
    const wk = deepFacts(sample(), "vedic", now, "week");
    expect(wk).toMatch(/PERIOD: 2026-12-26 to 2027-01-02/);
    expect(wk).toMatch(/MOON THIS WEEK: starts in \w+ \(house \d+\)/);
    expect(deepFacts(sample(), "vedic", now, "month")).not.toMatch(/MOON (TODAY|THIS WEEK)/);
  });

  it("Western facts: rulers, transits by Placidus house, exact transit aspects with the peak day", async () => {
    const { deepFacts, transitAspects } = await import("@/lib/astro/deepFacts");
    const f = deepFacts(sample(), "western", now, "month");
    expect(f).toContain("1 Leo (self, body, how you come across): ruler Sun in house 12");
    expect(f).toMatch(/TRANSITS: Sun in Capricorn \(house \d+\)/);
    const asp = transitAspects(sample(), now, "month");
    expect(asp.length).toBeGreaterThan(0);
    for (const a of asp) expect(a).toMatch(/\(orb [01]\.\d°, closest 20\d\d-\d\d-\d\d\)$/);
    expect(f).not.toMatch(/undefined|NaN/);
  });

  it("time unknown: no houses claimed", async () => {
    const { deepFacts } = await import("@/lib/astro/deepFacts");
    const c = buildChart(localToUtc("1990-03-01", "12:00", "Europe/London")!, 51.5, -0.12, false);
    expect(deepFacts(c, "western", now, "today")).toContain("birth time unknown — do not mention houses");
    expect(deepFacts(c, "vedic", now, "today")).toContain("from the Moon sign (birth time unknown)");
  });

  it("language rules from the paid test: planet names in the language, Bengali তুমি only; long drafts rewritten once", async () => {
    const R = await import("@/lib/astro/reading");
    expect(R.languageRules("en")).toBe("");
    expect(R.languageRules("hi")).toMatch(/शुक्र, शनि, लग्न/);
    expect(R.languageRules("bn")).toMatch(/তুমি forms/);
    expect(R.languageRules("bn")).toMatch(/never আপনি forms/);
    expect(R.wordCount("one two  three\nfour")).toBe(4);
    expect(R.WORD_CAP).toBeLessThanOrEqual(120);
    const src = read("src/lib/astro/reading.ts");
    expect(src).toMatch(/wordCount\(r\.text\) <= WORD_CAP \|\| attempt === 2/);
    expect(src).toMatch(/never base it on the Moon's position/);
    expect(read("src/lib/astro/ask.ts")).toMatch(/wordCount\(r\.answer\) <= WORD_CAP \|\| attempt === 2/);
    expect(askPrompt("bn", "vedic")).toMatch(/তুমি forms/);
  });

  it("the reading and the answers are given these facts and told how to use them; old readings are replaced once", () => {
    const rr = read("src/app/api/astro/reading/route.ts");
    // round 4: both routes go through systemFacts (server.ts), which adds deepFacts for the base system
    expect(rr).toMatch(/systemFacts\(profile, chart, system, now, period, false\)/);
    expect(rr).toContain(`"facts-v2"`);
    expect(read("src/app/api/astro/ask/route.ts")).toMatch(/systemFacts\(profile, chart, system, now, "month", true\)/);
    expect(read("src/lib/astro/server.ts")).toMatch(/deepFacts\(chart, base, now, period\)/);
    expect(read("src/lib/astro/reading.ts")).toContain("HOW TO READ THE FACTS");
    expect(askPrompt("en", "vedic")).toContain("HOW TO READ THE FACTS");
    expect(askPrompt("en", "western")).toMatch(/never write a bare house number/);
  });
});

describe("#334 words on the page", () => {
  it("all 22 languages complete, no 'AI' / chatbot, disclaimer everywhere", async () => {
    const { SOCIAL_LANGUAGE_CODES } = await import("@/lib/social/languages");
    expect([...STARS_LANGS_DONE].sort()).toEqual([...SOCIAL_LANGUAGE_CODES].sort());
    for (const l of STARS_LANGS_DONE) {
      const s = starsStrings(l);
      expect(s.houseAreas).toHaveLength(12);
      expect(Object.keys(s.basicLabels).sort()).toEqual(Object.keys(starsStrings("en").basicLabels).sort());
      expect(Object.keys(s.aspectWords).sort()).toEqual(Object.keys(starsStrings("en").aspectWords).sort());
      expect(s.chatDraft("x", "y")).toContain("y");
      const every = [...Object.values(s).filter((v) => typeof v === "string"), ...s.houseAreas].join(" ");
      expect(every).not.toMatch(/\bAI\b|chatbot|\bbot\b|OpenAI|Azure|人工智能|机器人|ボット|ذكاء اصطناعي|בוט/i);
      if (l !== "en") expect(s.disclaimer).not.toBe(starsStrings("en").disclaimer);
    }
    const keys = Object.keys(starsStrings("en"));
    for (const l of STARS_LANGS_DONE) {
      const s = starsStrings(l);
      expect(Object.keys(s)).toEqual(keys);
      const all = Object.values(s).filter((v) => typeof v === "string").join(" ");
      expect(all).not.toMatch(/\bAI\b|chatbot|\bbot\b|OpenAI|Azure/);
    }
    expect(starsStrings("xx")).toBe(starsStrings("en"));
  });

  it("the page shows the disclaimer on every screen and never asks name or gender", () => {
    const src = read("src/app/stars/StarsClient.tsx");
    // the Yes chip + turns sent back + mic opens again after the answer in voice mode
    expect(src).toMatch(/t\.yesLook/);
    expect(src).toMatch(/JSON\.stringify\(\{ question: q, system, lang, turns, accepted, person: pq, tz:/);
    expect(src).toMatch(/if \(voiceModeRef\.current( \|\| tvConvRef\.current)?\) listenRef\.current\(\)/);
    expect((src.match(/\{Disclaimer\}/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(src).not.toMatch(/name="(name|gender)"|id="(name|gender)"/);
    expect(read("src/components/astro/BirthForm.tsx")).not.toMatch(/name="(name|gender)"|id="(name|gender)"/);
    // the words go to chat through this tab's storage, never the URL
    expect(src).toMatch(/saveLandingDraft/);
    expect(src).not.toMatch(/\/chat\?[^"]*text=/);
  });
});

describe("#334 switch", () => {
  const before = process.env.IMOTARA_ASTROLOGY;
  beforeEach(() => { delete process.env.IMOTARA_ASTROLOGY; });
  afterEach(() => { if (before === undefined) delete process.env.IMOTARA_ASTROLOGY; else process.env.IMOTARA_ASTROLOGY = before; });

  it("every route says 404 while the switch is off", async () => {
    const { NextRequest } = await import("next/server");
    const req = (u: string, init?: RequestInit) => new NextRequest(new URL(u, "http://localhost"), init as never);
    const places = await import("@/app/api/astro/places/route");
    const profile = await import("@/app/api/astro/profile/route");
    const reading = await import("@/app/api/astro/reading/route");
    const ask = await import("@/app/api/astro/ask/route");
    expect((await places.GET(req("/api/astro/places?q=kol"))).status).toBe(404);
    expect((await profile.GET(req("/api/astro/profile"))).status).toBe(404);
    expect((await profile.PUT(req("/api/astro/profile", { method: "PUT", body: "{}" }))).status).toBe(404);
    expect((await profile.DELETE(req("/api/astro/profile", { method: "DELETE" }))).status).toBe(404);
    expect((await reading.GET(req("/api/astro/reading?period=today&system=vedic&lang=en"))).status).toBe(404);
    expect((await ask.POST(req("/api/astro/ask", { method: "POST", body: "{}" }))).status).toBe(404);
  });

  it("the switch reads on / internal / off (anything else is off)", async () => {
    const S = await import("@/lib/astro/server");
    for (const [v, m] of [["on", "on"], ["internal", "internal"], [" internal ", "internal"], ["ON", "off"], ["yes", "off"], ["", "off"]] as const) {
      process.env.IMOTARA_ASTROLOGY = v;
      expect(S.astrologyMode()).toBe(m);
    }
    process.env.IMOTARA_ASTROLOGY = "internal";
    expect(S.astroAllowedFor(true)).toBe(true);
    expect(S.astroAllowedFor(false)).toBe(false);
    process.env.IMOTARA_ASTROLOGY = "on";
    expect(S.astroAllowedFor(false)).toBe(true);
  });

  it("internal mode: only a flagged internal account gets past any route; others see 404 as if off", async () => {
    process.env.IMOTARA_ASTROLOGY = "internal";
    const { NextRequest } = await import("next/server");
    const req = (u: string, tok?: string) =>
      new NextRequest(new URL(u, "http://localhost"), tok ? { headers: { authorization: `Bearer ${tok}` } } : undefined);
    const places = await import("@/app/api/astro/places/route");
    const ask = await import("@/app/api/astro/ask/route");
    expect((await places.GET(req("/api/astro/places?q=kol"))).status).toBe(404);
    expect((await places.GET(req("/api/astro/places?q=kol", "t-normal"))).status).toBe(404);
    const ok = await places.GET(req("/api/astro/places?q=kol", "t-internal"));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("private, no-store");
    const askReq = (tok?: string) => new NextRequest(new URL("/api/astro/ask", "http://localhost"),
      { method: "POST", body: "{}", headers: tok ? { authorization: `Bearer ${tok}` } : {} });
    expect((await ask.POST(askReq())).status).toBe(404);
    expect((await ask.POST(askReq("t-normal"))).status).toBe(404);
    expect((await ask.POST(askReq("t-internal"))).status).not.toBe(404);
  });

  it("the proxy answers /stars with a real 404 unless the switch allows this account", async () => {
    const M = await import("@/lib/astro/mode");
    expect(M.isStarsPath("/stars")).toBe(true);
    expect(M.isStarsPath("/stars/x")).toBe(true);
    expect(M.isStarsPath("/starsx")).toBe(false);
    const px = read("src/proxy.ts");
    expect(px).toMatch(/isStarsPath\(req\.nextUrl\.pathname\) && !astroAllowedFor\(isInternalAccount\(data\?\.user\)\)/);
    expect(px).toMatch(/NextResponse\.rewrite\(new URL\("\/__not-found", req\.url\), \{ status: 404 \}\)/);
  });

  it("every astro route and the page go through the internal-account gate", () => {
    for (const r of ["places", "profile", "reading", "ask"]) {
      expect(read(`src/app/api/astro/${r}/route.ts`)).toMatch(/const g = await astroGate\(req\);\s+if \(!g\.ok\) return g\.res;/);
    }
    expect((read("src/app/api/astro/profile/route.ts").match(/astroGate\(req\)/g) ?? []).length).toBe(3);
    expect(read("src/app/stars/page.tsx")).toMatch(/if \(!\(await astroPageAllowed\(\)\)\) notFound\(\)/);
  });

  it("the page and the privacy paragraph are behind the same switch", () => {
    expect(read("src/app/stars/page.tsx")).toMatch(/if \(!astrologyOn\(\)\) notFound\(\)/);
    const priv = read("src/app/privacy/page.tsx");
    expect(priv).toMatch(/process\.env\.IMOTARA_ASTROLOGY === "on" && \(/);
    expect(priv).toContain("never used for ads and never sold");
  });

  it("nothing of a question or answer is logged", () => {
    const src = read("src/app/api/astro/ask/route.ts");
    const logs = src.match(/console\.\w+\([^;]*\);/g) ?? [];
    const values = logs.flatMap((l) => l.match(/\$\{[^}]*\}/g) ?? []);
    expect(values.length).toBeGreaterThan(0);
    for (const v of values) expect(v).not.toMatch(/question|r\.answer|\br\.next\}|facts|body/);
  });
});
