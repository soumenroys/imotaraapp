// 02 Jan 2027 (owner): the feature posts (src/content/blog/features/) — 17 topics × en/hi/bn/es/ar.
// They live in a folder, so the top-level blog scans (noAiWordInUserText, markupNeverOffersItselfAsTherapy)
// do not see them. This test holds them to the same standing wording rules.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { FEATURE_TOPICS, FEATURE_POST_MODULES } from "@/content/blog/features";
import { FEATURE_COMMON } from "@/content/blog/features/common";
import { FEATURE_LANGS } from "@/content/blog/features/types";

const allText = (): { where: string; s: string }[] => {
  const out: { where: string; s: string }[] = [];
  for (const t of FEATURE_TOPICS) {
    for (const l of FEATURE_LANGS) {
      const x = t.text[l];
      const push = (s: string, w: string) => out.push({ where: `${t.key}/${l}/${w}`, s });
      push(x.title, "title");
      push(x.description, "description");
      push(x.shotCaption, "shotCaption");
      push(x.note, "note");
      x.tags.forEach((s) => push(s, "tag"));
      x.body.forEach((b, i) => {
        if (b.h) push(b.h, `h${i}`);
        (b.p ?? []).forEach((s) => push(s, `p${i}`));
        (b.list ?? []).forEach((s) => push(s, `li${i}`));
      });
    }
  }
  for (const l of FEATURE_LANGS) {
    const c = FEATURE_COMMON[l];
    [c.alsoHeading, c.alsoLead, c.tryLabel, c.notTherapy, c.reachUs, ...c.alsoList].forEach((s) =>
      out.push({ where: `common/${l}`, s }),
    );
  }
  return out;
};

const banned: [string, RegExp][] = [
  ["the AI word", /\bAI\b|chatbot|(^|[^\p{L}])bots?([^\p{L}]|$)/iu],
  ["pen friend (no such feature)", /pen[ -]?(friend|pal)/i],
  ["therapy methods / claims", /\bCBT\b|\bDBT\b|evidence[- ]based|clinically|therapist|counsell?(ing|or)/i],
  ["a cure promise", /\b(cures|heals|treats|healing)\b/i],
  ["back-end vendor names", /openai|\bgpt|azure|supabase|gemini|vercel|razorpay|anthropic|claude|elevenlabs|deepgram|100ms/i],
  ["prices", /₹|\$\s?\d|€\s?\d|\bRs\.?\s?\d|\bINR\b|\bUSD\b/],
  ["false privacy claims", /no tracking|works offline|\boffline\b|never leaves your (device|phone)/i],
  ["free-forever promises", /free forever|always free/i],
];

describe("feature blog posts (02 Jan 2027)", () => {
  const text = allText();

  for (const [what, re] of banned) {
    it(`never: ${what}`, () => {
      expect(text.filter((x) => re.test(x.s)).map((x) => `${x.where}: ${x.s.slice(0, 80)}`)).toEqual([]);
    });
  }

  it('says exactly "70 reflection and grounding exercises" in English', () => {
    const en = text.filter((x) => x.where.includes("/en/") || x.where === "common/en").map((x) => x.s);
    for (const s of en) if (/\b70\b/.test(s) && /exercise/i.test(s)) expect(s).toMatch(/70 reflection and grounding exercises/i);
  });

  it("every topic has all five languages, one picture each, and its own titles", () => {
    for (const t of FEATURE_TOPICS) {
      for (const l of FEATURE_LANGS) {
        const x = t.text[l];
        expect(x, `${t.key}/${l}`).toBeTruthy();
        expect(x.body.filter((b) => b.shot).length, `${t.key}/${l} shots`).toBe(1);
        if (l !== "en") expect(x.title, `${t.key}/${l} title`).not.toBe(t.text.en.title);
      }
    }
  });

  it("85 posts (17 topics × 5) with unique, URL-safe slugs", () => {
    const slugs = FEATURE_POST_MODULES.map((m) => m.meta.slug);
    expect(slugs.length).toBe(FEATURE_TOPICS.length * 5);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
  });

  it("every cover and screen picture exists in public/", () => {
    const missing: string[] = [];
    for (const m of FEATURE_POST_MODULES) {
      const cover = m.meta.coverImage!;
      const screen = cover.replace(/\.jpg$/, "-screen.jpg");
      for (const p of [cover, screen]) if (!fs.existsSync(path.join(process.cwd(), "public", p))) missing.push(p);
    }
    expect(missing).toEqual([]);
  });

  it("the public email is social@, and info@ only where payments are meant", () => {
    const withInfo = FEATURE_TOPICS.filter((t) => FEATURE_LANGS.some((l) => t.text[l].note.includes("info@")));
    expect(withInfo.map((t) => t.key)).toEqual(["family-calls"]);
  });
  it("the five languages of a topic share one translationGroup with one English post (one card on the list)", () => {
    const groups = new Map<string, string[]>();
    for (const m of FEATURE_POST_MODULES) {
      const g = m.meta.translationGroup;
      expect(g).toBeTruthy();
      groups.set(g!, [...(groups.get(g!) ?? []), m.meta.languageCode ?? "en"]);
    }
    expect(groups.size).toBe(FEATURE_TOPICS.length);
    for (const langs of groups.values()) {
      expect([...langs].sort()).toEqual([...FEATURE_LANGS].sort());
    }
  });
});
