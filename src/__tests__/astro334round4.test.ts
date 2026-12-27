// #334 round 4 (owner 26 Dec 2026, approved mock-up, menu A): KP beside Western and Vedic · life trends
// (career, money, relationships, education, home) from every chart layer · local-language names ·
// "Your stars" in the main menu only for accounts allowed to see it.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { buildChart } from "@/lib/astro/chart";
import { localToUtc } from "@/lib/astro/time";
import { kpChart, kpLords, kpAyanamsa, kpNow } from "@/lib/astro/kp";
import { ashtakavarga, AV_PLANETS, vargaSign } from "@/lib/astro/vargas";
import { trendsFor, AREAS } from "@/lib/astro/trends";
import { round4Strings, ROUND4_LANGS } from "@/lib/astro/strings4";
import { PLANET_LANGS, NAKSHATRA_LANGS, planetName, nakshatraName, num, term } from "@/lib/astro/names";
import { reasonText, turningText } from "@/components/astro/TrendsCard";
import { SOCIAL_LANGUAGE_CODES } from "@/lib/social/languages";
import * as A from "astronomy-engine";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const now = new Date("2026-12-26T12:00:00Z");
const known = buildChart(localToUtc("1985-08-15", "05:30", "Asia/Kolkata")!, 22.5726, 88.3639, true);
const unknown = buildChart(localToUtc("1985-08-15", "12:00", "Asia/Kolkata")!, 22.5726, 88.3639, false);

describe("Ashtakavarga + vargas", () => {
  it("BAV totals are the classical 48/49/39/54/56/52/39 and SAV 337", () => {
    const av = ashtakavarga({ Sun: 0, Moon: 3, Mars: 5, Mercury: 7, Jupiter: 2, Venus: 9, Saturn: 11, Lagna: 4 });
    const tot = AV_PLANETS.map((p) => av.bav[p].reduce((a, b) => a + b, 0));
    expect(tot).toEqual([48, 49, 39, 54, 56, 52, 39]);
    expect(av.sav.reduce((a, b) => a + b, 0)).toBe(337);
  });
  it("navamsa and hora follow Parashara", () => {
    expect(vargaSign(0.5, "D9")).toBe(0); // Aries 0°30′ → Aries navamsa
    expect(vargaSign(30.5, "D9")).toBe(9); // Taurus starts from Capricorn
    expect(vargaSign(5, "D2")).toBe(4); // odd sign, first half → Leo (Sun's hora)
    expect(vargaSign(20, "D2")).toBe(3); // odd sign, second half → Cancer (Moon's hora)
  });
});

describe("KP", () => {
  it("KP ayanamsa sits just under Lahiri", () => {
    const t = A.MakeTime(now);
    const d = kpAyanamsa(t);
    expect(d).toBeGreaterThan(23.9);
    expect(d).toBeLessThan(24.4);
  });
  it("star and sub lords follow Vimshottari", () => {
    expect(kpLords(0.1)).toEqual({ star: "Ketu", sub: "Ketu" });
    expect(kpLords(13.34).star).toBe("Venus");
    expect(kpLords(359.9).star).toBe("Mercury");
  });
  it("chart has 12 cusps, 9 bodies, significators for every house; none without a birth time", () => {
    const kp = kpChart(known, 22.5726, 88.3639)!;
    expect(kp.cusps).toHaveLength(12);
    expect(kp.planets).toHaveLength(9);
    for (let h = 1; h <= 12; h++) expect(Array.isArray(kp.significators[h])).toBe(true);
    expect(kpChart(unknown, 22.5726, 88.3639)).toBeNull();
  });
  it("KP calculation panel is built on the KP chart: Placidus cusps, cusp-to-cusp houses, transits by KP house (owner 26 Dec)", () => {
    const kp = kpChart(known, 22.5726, 88.3639)!;
    const n = kpNow(kp, now);
    expect(n).toHaveLength(9);
    for (const p of n) { expect(p.house).toBeGreaterThanOrEqual(1); expect(p.house).toBeLessThanOrEqual(12); expect(p.sub).toBeTruthy(); }
    expect(read("src/app/api/astro/reading/route.ts")).toMatch(/now: kpNow\(kp, now\)/);
    const s = read("src/app/stars/StarsClient.tsx");
    expect(s).toMatch(/system === "kp" && kpPanel\s*\? <KpCalcPanel/);
    const panel = s.slice(s.indexOf("function KpCalcPanel"), s.indexOf("function KpTables"));
    expect(panel).toMatch(/kp\.cusps\.map/);
    expect(panel).not.toMatch(/b\.houses/); // never the whole-sign Vedic houses
  });
  it("routes accept kp and refuse it without a time; the live check rule has kp", () => {
    for (const f of ["reading", "ask", "trends"]) {
      const r = read(`src/app/api/astro/${f}/route.ts`);
      expect(r).toMatch(/kpNeedsTime|409/);
      expect(r).toMatch(/astroGate/);
    }
    expect(read("docs/sql/astro_v334c.sql")).toMatch(/system in \('western', 'vedic', 'kp'\)/);
  });
});

describe("life trends", () => {
  it("25 months, 7 areas (love + health added 26 Dec), scores 15–95, reasons and a basis, for all three systems", () => {
    const kp = kpChart(known, 22.5726, 88.3639);
    for (const sys of ["vedic", "kp", "western"] as const) {
      const t = trendsFor(known, sys, now, kp)!;
      expect(t.months).toHaveLength(25);
      expect(t.todayIndex).toBe(12);
      expect(t.basis.length).toBeGreaterThan(3);
      for (const m of t.months) for (const a of AREAS) {
        expect(m.scores[a]).toBeGreaterThanOrEqual(15);
        expect(m.scores[a]).toBeLessThanOrEqual(95);
      }
      expect(t.months.some((m) => AREAS.some((a) => m.reasons[a].length > 0))).toBe(true);
    }
  });
  it("Vedic uses every layer — dasha 3 levels, D2/D4/D9/D10/D24, ashtakavarga, transits from lagna and Moon", () => {
    const b = trendsFor(known, "vedic", now, null)!.basis;
    for (const k of ["D1", "dasha3", "transitLagnaMoon", "ashtakavarga", "D2", "D4", "D9", "D10", "D24", "lahiri"]) expect(b).toContain(k);
  });
  it("unknown time: Vedic from the Moon, Western by solar houses, KP needs a time", () => {
    expect(trendsFor(unknown, "vedic", now, null)!.houseFrom).toBe("moon");
    expect(trendsFor(unknown, "western", now, null)!.basis).toContain("solarHouses");
    expect(trendsFor(unknown, "kp", now, null)).toBeNull();
  });
});

describe("22 languages", () => {
  const en = round4Strings("en");
  const keys = Object.keys(en).sort();
  it("every round-4 key, every reason line, no AI / bot / vendor words", () => {
    const kp = kpChart(known, 22.5726, 88.3639);
    const trs = (["vedic", "kp", "western"] as const).map((s) => trendsFor(known, s, now, kp)!);
    for (const code of SOCIAL_LANGUAGE_CODES) {
      expect(ROUND4_LANGS).toContain(code);
      const s = round4Strings(code);
      expect(Object.keys(s).sort()).toEqual(keys);
      for (const k of keys) {
        const ev = (en as unknown as Record<string, unknown>)[k];
        const v = (s as unknown as Record<string, unknown>)[k];
        if (ev && typeof ev === "object") expect(Object.keys(v as object).sort()).toEqual(Object.keys(ev as object).sort());
      }
      let text = JSON.stringify(s) + s.thisMonth("M") + s.talkAbout("M") + s.talkQuestion("M", "A") + s.reasonsFor("M");
      for (const t of trs) {
        for (const m of t.months) for (const a of AREAS) for (const r of m.reasons[a]) text += reasonText(r, s, code);
        for (const x of t.turning) text += turningText(x, s, code);
      }
      expect(text).not.toMatch(/undefined|NaN|\[object/);
      expect(text).not.toMatch(/\bAI\b|chatbot|\bbot\b|OpenAI|Azure|Razorpay/i);
      expect(s.from.asc).toBe("");
    }
  });
  it("planet names in 22 languages, nakshatras in the 11 Indian languages, local digits", () => {
    for (const code of SOCIAL_LANGUAGE_CODES) expect(PLANET_LANGS).toContain(code);
    for (const code of ["bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml", "ur"]) {
      expect(NAKSHATRA_LANGS).toContain(code);
      expect(new Set(Array.from({ length: 27 }, (_, i) => nakshatraName(i, code))).size).toBe(27);
    }
    expect(planetName("Jupiter", "bn")).not.toBe("Jupiter");
    expect(num(10, "bn")).toBe("১০");
    expect(term("Taurus", "en")).toBe("Taurus");
  });
});

describe("professional astrologer line (owner 26 Dec)", () => {
  it("every language has it with the address placeholder once; shown under the reading and every answer, using social@", () => {
    for (const code of SOCIAL_LANGUAGE_CODES) expect(round4Strings(code).proContact.split("{email}")).toHaveLength(2);
    const s = read("src/app/stars/StarsClient.tsx");
    expect(s.match(/<ProContact /g)?.length).toBe(2);
    expect(s).toMatch(/mailto:\$\{BUSINESS\.email\}/);
    expect(read("src/lib/imotara/businessIdentity.ts")).toMatch(/email: "social@imotara\.com"/);
  });
});

describe("menu + page", () => {
  it("'Stars' joins the header switch only when the access check says yes (#354)", () => {
    const h = read("src/components/SiteHeader.tsx");
    expect(h).toMatch(/fetch\("\/api\/astro\/access"/);
    expect(h).toMatch(/l\.href !== "\/stars" \|\| showStars/);
    const a = read("src/app/api/astro/access/route.ts");
    expect(a).toMatch(/astroGate\(req\)/);
    expect(a).toMatch(/private, no-store/);
  });
  it("the page has the KP tab and the trends card; no absolute home paths in round-4 files", () => {
    const s = read("src/app/stars/StarsClient.tsx");
    expect(s).toMatch(/<TrendsCard/);
    expect(s).toMatch(/KpTables/);
    for (const f of ["src/lib/astro/kp.ts", "src/lib/astro/trends.ts", "src/lib/astro/vargas.ts", "src/lib/astro/names.ts", "src/lib/astro/strings4.ts", "src/components/astro/TrendsCard.tsx"]) {
      expect(read(f)).not.toMatch(/\/Users\//);
    }
  });
});
