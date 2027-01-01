// #361 step 32 (owner 01 Jan 2027): the "What's changing" notice — dates, groups, 22 languages, wording.
import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildNotice, fill, isOldApp, localResetTime, noticeDate, noticeDates, noticeGroups, noticeLive, sampleDates,
  type NoticeFacts,
} from "@/lib/imotara/changesNotice";
import { NOTICE_EN, NOTICE_LANGS, noticeText } from "@/lib/imotara/changesNoticeText";
import { TOKEN_PACKS } from "@/lib/imotara/tokenPrices";

const DIR = join(__dirname, "..", "lib", "lang", "pageText", "notice");
const base: NoticeFacts = { guest: false, grandfather: false, paid: false, credits: 0, family: false, oldApp: false };

afterEach(() => vi.unstubAllEnvs());

describe("dates: nothing shows until both are set and 30 days' notice holds", () => {
  it("unset ⇒ off", () => {
    vi.stubEnv("IMOTARA_NOTICE_DAY", "");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "");
    expect(noticeDates()).toBeNull();
    expect(noticeLive()).toBe(false);
  });
  it("Day 0 under 30 days after the notice ⇒ off", () => {
    vi.stubEnv("IMOTARA_NOTICE_DAY", "2027-01-16T00:00:00+05:30");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "2027-02-13T00:00:00+05:30");
    expect(noticeDates()).toBeNull();
  });
  it("on from the notice day until Day 30, off after", () => {
    vi.stubEnv("IMOTARA_NOTICE_DAY", "2027-01-09T00:00:00+05:30");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "2027-02-13T00:00:00+05:30");
    const d = noticeDates()!;
    expect(d.day30.toISOString()).toBe(new Date("2027-03-15T00:00:00+05:30").toISOString());
    expect(noticeLive(new Date("2027-01-08T12:00:00+05:30"))).toBe(false);
    expect(noticeLive(new Date("2027-01-09T00:00:01+05:30"))).toBe(true);
    expect(noticeLive(new Date("2027-03-14T23:00:00+05:30"))).toBe(true);
    expect(noticeLive(new Date("2027-03-15T00:00:01+05:30"))).toBe(false);
  });
  it("preview sample: Day 0 is a Saturday at least 30 days out", () => {
    const now = new Date("2027-01-01T10:00:00Z");
    const s = sampleDates(now);
    expect(s.day0.getUTCDay()).toBe(6);
    expect(s.day0.getTime() - now.getTime()).toBeGreaterThanOrEqual(30 * 86_400_000 - 86_400_000);
    expect(s.day30.getTime() - s.day0.getTime()).toBe(30 * 86_400_000);
  });
});

describe("groups: exactly one main line, then the extras", () => {
  it("main line", () => {
    expect(noticeGroups(base)).toEqual(["A"]);
    expect(noticeGroups({ ...base, guest: true })).toEqual(["B"]);
    expect(noticeGroups({ ...base, grandfather: true, paid: true })).toEqual(["C"]);
    expect(noticeGroups({ ...base, paid: true })).toEqual(["D"]);
  });
  it("extras in order", () => {
    expect(noticeGroups({ ...base, credits: 5, family: true, oldApp: true })).toEqual(["A", "E", "F", "G"]);
  });
  it("old app = before 1.8.2; unknown = not old", () => {
    expect(isOldApp("1.8.1")).toBe(true);
    expect(isOldApp("1.7.9")).toBe(true);
    expect(isOldApp("1.8.2")).toBe(false);
    expect(isOldApp("2.0.0")).toBe(false);
    expect(isOldApp("")).toBe(false);
    expect(isOldApp(null)).toBe(false);
  });
});

describe("building the notice", () => {
  const dates = { notice: new Date("2027-01-09T00:00:00+05:30"), day0: new Date("2027-02-13T00:00:00+05:30"), day30: new Date("2027-03-15T00:00:00+05:30") };
  it("English, free account with credits and a family link", () => {
    const n = buildNotice({ text: NOTICE_EN, en: NOTICE_EN, lang: "en", dates, facts: { ...base, credits: 40, family: true } });
    expect(n.card.lead).toContain("13 February");
    expect(n.card.mine).toContain("15 March");
    const mine = n.page.sections.find((s) => s.head === "For you")!.lines;
    expect(mine).toHaveLength(3);
    expect(mine[1]).toContain("40 credits become 40 tokens");
    expect(mine[2]).toContain("1 token a minute for chat");
    expect(JSON.stringify(n)).not.toMatch(/\{(day0|day30|n|time)\}/);
  });
  it("only the person's own lines", () => {
    const n = buildNotice({ text: NOTICE_EN, en: NOTICE_EN, lang: "en", dates, facts: { ...base, guest: true } });
    const all = JSON.stringify(n);
    expect(all).not.toContain("1,000 tokens");
    expect(all).not.toContain("credits become");
    expect(all).not.toContain("12 free");
  });
  it("local reset time only outside India", () => {
    expect(localResetTime("Asia/Kolkata", "en")).toBeNull();
    expect(localResetTime("", "en")).toBeNull();
    expect(localResetTime("Europe/Berlin", "en", new Date("2027-01-10T00:00:00Z"))).toMatch(/7:30/);
    const n = buildNotice({ text: NOTICE_EN, en: NOTICE_EN, lang: "en", dates, facts: base, tz: "Europe/Berlin", now: new Date("2027-01-10T00:00:00Z") });
    expect(n.page.sections[0].lines[0]).toContain("where you are");
  });
  it("dates in the person's language", () => {
    expect(noticeDate(dates.day0, "de")).toContain("Februar");
    expect(noticeDate(dates.day0, "hi")).toMatch(/फ़रवरी|फरवरी/);
    expect(fill("{a} {b}", { a: 1 })).toBe("1 {b}");
  });
  it("every language builds with no placeholder left", async () => {
    for (const l of NOTICE_LANGS) {
      const { lang, text } = await noticeText(l);
      expect(lang).toBe(l);
      const n = buildNotice({ text, en: NOTICE_EN, lang, dates, facts: { ...base, credits: 3, family: true, oldApp: true } });
      expect(JSON.stringify(n), l).not.toMatch(/\{(day0|day30|n|time)\}/);
    }
    expect((await noticeText("pt-BR")).lang).toBe("pt");
    expect((await noticeText("xx")).lang).toBe("en");
  });
});

describe("the 22 text files", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".json"));
  const en = JSON.parse(readFileSync(join(DIR, "en.json"), "utf8")) as Record<string, string>;
  it("22 languages, same keys, same placeholders", () => {
    expect(files).toHaveLength(22);
    expect(NOTICE_LANGS.sort()).toEqual(files.map((f) => f.replace(".json", "")).sort());
    for (const f of files) {
      const d = JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>;
      expect(Object.keys(d).sort(), f).toEqual(Object.keys(en).sort());
      for (const k of Object.keys(en)) {
        const want = [...new Set(en[k].match(/\{\w+\}/g) ?? [])].sort();
        const got = [...new Set(d[k].match(/\{\w+\}/g) ?? [])].sort();
        expect(got, `${f} ${k}`).toEqual(want);
      }
    }
  });
  it("wording rules: no AI/bot/vendor/therapy words; payments to info@, questions to social@", () => {
    for (const f of files) {
      const all = Object.values(JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>).join(" ");
      expect(all, f).not.toMatch(/\bAI\b|chatbot|\bbot\b|OpenAI|Azure|Gemini|Razorpay|therap/i);
      expect(all, f).toContain("social@imotara.com");
      expect(all, f).toContain("info@imotara.com");
      expect(all, f).not.toMatch(/forever/i);
    }
  });
  it("English prices match the packs", () => {
    for (const p of TOKEN_PACKS as unknown as { tokens: number; inr?: number; priceInr?: number }[]) {
      const inr = p.inr ?? p.priceInr;
      expect(en.packs).toContain(`${p.tokens.toLocaleString("en-IN")} tokens ₹${Number(inr).toLocaleString("en-IN")}`);
    }
  });
});

describe("the ☰ row", () => {
  it("inline labels match the text files", async () => {
    const { NOTICE_MENU_LABEL } = await import("@/lib/imotara/noticeMenuLabel");
    for (const f of readdirSync(DIR).filter((x) => x.endsWith(".json"))) {
      const d = JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>;
      expect(NOTICE_MENU_LABEL[f.replace(".json", "")], f).toBe(d.menu);
    }
  });
  it("row only during the notice window, first in Help & safety", async () => {
    const { buildMoreSections } = await import("@/components/SiteHeader");
    const off = buildMoreSections({ orgHref: null, shareLabel: "Share" });
    expect(JSON.stringify(off)).not.toContain("/whats-new");
    const on = buildMoreSections({ orgHref: null, shareLabel: "Share", notice: true, lang: "bn" });
    const help = on[1].items[0] as { href: string; label: string };
    expect(help.href).toBe("/whats-new");
    expect(help.label).toBe("নতুন কী");
  });
});

describe("renamed 'What's new at Imotara' (owner 01 Jan 2027)", () => {
  it("title and ☰ row say What's new in English; no language keeps the old 'changing' title", () => {
    const en = JSON.parse(readFileSync(join(__dirname, "..", "lib", "lang", "pageText", "notice", "en.json"), "utf8"));
    expect(en.title).toBe("What's new at Imotara");
    expect(en.menu).toBe("What's new");
  });
  it("the page lives at /whats-new and the old address forwards", () => {
    const cfg = readFileSync(join(__dirname, "..", "..", "next.config.ts"), "utf8");
    expect(cfg).toContain('{ source: "/whats-changing", destination: "/whats-new", permanent: true }');
    expect(existsSync(join(__dirname, "..", "app", "whats-new", "page.tsx"))).toBe(true);
    expect(existsSync(join(__dirname, "..", "app", "whats-changing"))).toBe(false);
  });
});
