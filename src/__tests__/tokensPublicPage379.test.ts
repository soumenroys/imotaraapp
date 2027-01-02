// #379 (owner 02 Jan 2027, pick "Open /tokens to all"): once tokens are on, /tokens is the website's
// public price page — what each pack gets you, every token cost, what stays free — in all 22 languages.
import { describe, it, expect, afterEach, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const page = readFileSync(join(root, "src/app/tokens/page.tsx"), "utf8");
const dir = join(root, "src/lib/lang/pageText/tokens");
const NEW_KEYS = ["packGets", "packReplies", "packStars", "packVideo", "packMix", "payNotes", "payTranslate",
  "connectRupees", "freeTitle", "free1", "free2", "free3", "free4", "free5", "free6"];

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("#379 public tokens page", () => {
  it("shows every token cost the price list has (none left out)", async () => {
    const { DEFAULT_TOKEN_PRICES } = await import("@/lib/imotara/tokenPrices");
    const shown = ["chatReply", "starsQuestion", "starsOtherReading", "mindsetInsight", "storyVoice", "yogaVoice",
      "familyChatPerMinute", "familyAudioPerMinute", "familyVideoPerMinute", "connectNotesPer30Min", "translationPerMinute",
      "freeRepliesPerDay", "welcomeTokens"];
    for (const k of shown) expect(page, k).toContain(k);
    // Everything else in the price list is not a price a person pays from the web page.
    const notPersonal = ["paidFreeRepliesPerDay", "connectFreeCompanionPer2Min", "orgTokensPerSeatMonth"];
    for (const k of Object.keys(DEFAULT_TOKEN_PRICES)) expect([...shown, ...notPersonal], k).toContain(k);
  });

  it("works out what a pack gets you from the live prices, never divides by zero", () => {
    expect(page).toMatch(/Math\.max\(1, status\?\.prices\?\.chatReply/);
    expect(page).toMatch(/Math\.floor\(p\.tokens \/ chatReply\)/);
    expect(page).toMatch(/Math\.floor\(p\.tokens \/ starsQuestion\)/);
    expect(page).toMatch(/Math\.floor\(p\.tokens \/ videoMinute\)/);
  });

  it("has the new words in all 22 languages, with the same {placeholders} as English", () => {
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files).toHaveLength(22);
    const en = JSON.parse(readFileSync(join(dir, "en.json"), "utf8"));
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const f of files) {
      const d = JSON.parse(readFileSync(join(dir, f), "utf8"));
      for (const k of NEW_KEYS) {
        expect(typeof d[k], `${f} ${k}`).toBe("string");
        expect(ph(d[k]), `${f} ${k}`).toBe(ph(en[k]));
        expect(d[k], `${f} ${k}`).not.toMatch(/\bAI\b|chatbot|\bbot\b|therap/i);
      }
    }
  });

  it("is hidden from search while tokens are off, listed once they are on", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "");
    let m = (await import("@/app/tokens/layout")).generateMetadata();
    expect(m.robots).toEqual({ index: false, follow: false });
    vi.resetModules();
    vi.stubEnv("IMOTARA_TOKENS", "on");
    m = (await import("@/app/tokens/layout")).generateMetadata();
    expect(m.robots).toEqual({ index: true, follow: true });
    expect(String(m.description)).toMatch(/never expire/);
  });

  it("sitemap lists /tokens instead of /upgrade only with tokens on", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    const urls = (await import("@/app/sitemap")).default().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/tokens");
    expect(urls).not.toContain("/upgrade");
    vi.resetModules();
    vi.stubEnv("IMOTARA_TOKENS", "");
    const off = (await import("@/app/sitemap")).default().map((e) => new URL(e.url).pathname);
    expect(off).toContain("/upgrade");
    expect(off).not.toContain("/tokens");
  });
});
