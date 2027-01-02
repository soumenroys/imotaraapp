// #186 (owner, 30 Nov 2026): blog posts — where search and AI-assistant visitors land — had no way into the
// chat. Each post now ends with the home page's first-message box, in the language the post is read in.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { BLOG_CHAT_CTA, blogChatCta } from "@/lib/blog/blogChatCta";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const SCRIPT: Record<string, RegExp> = { bn: /[ঀ-৿]/, hi: /[ऀ-ॿ]/, ja: /[぀-ヿ一-鿿]/, zh: /[一-鿿]/, ar: /[؀-ۿ]/ };

describe("#186 the blog box speaks the post's language", () => {
  it.each(Object.keys(BLOG_CHAT_CTA))("%s: every line filled, own script, no 'AI'", (l) => {
    const c = BLOG_CHAT_CTA[l];
    for (const t of [c.heading, c.label, c.placeholder, c.send, c.footer]) {
      expect([l, t.trim().length > 1]).toEqual([l, true]);
      expect([l, t, /\bAI\b|ChatGPT|Gemini|\bIA\b|\bKI\b|人工智能|ذكاء/.test(t)]).toEqual([l, t, false]);
      if (SCRIPT[l]) expect([l, t, SCRIPT[l].test(t)]).toEqual([l, t, true]);
    }
    if (l !== "en") expect(c.heading).not.toBe(BLOG_CHAT_CTA.en.heading);
  });
  it("covers every post language inside the 22; it/ko/tr fall back to English", () => {
    // .tsx posts only — the features/ folder (02 Jan 2027) holds en/hi/bn/es/ar, all inside the 22.
    const posts = fs.readdirSync(path.join(process.cwd(), "src/content/blog")).filter((f) => f.endsWith(".tsx"))
      .map((f) => (read(`src/content/blog/${f}`).match(/languageCode: *"([a-z]+)"/) ?? [])[1]).filter(Boolean) as string[];
    const outside22 = new Set(["it", "ko", "tr"]);
    for (const l of posts) {
      if (outside22.has(l)) expect(blogChatCta(l).lang).toBe("en");
      else expect([l, blogChatCta(l).lang]).toEqual([l, l]);
    }
  });
  it("Arabic reads right to left; English with ?en=1", () => {
    expect(blogChatCta("ar").dir).toBe("rtl");
    expect(blogChatCta("hi").dir).toBe("ltr");
    expect(blogChatCta(null).lang).toBe("en");
  });
});

describe("#186 wiring", () => {
  it("every post shows the box after its text, with the reading language", () => {
    const s = read("src/app/blog/[slug]/page.tsx");
    expect(s).toContain('const cta = blogChatCta(showEnglish ? "en" : meta.languageCode);');
    expect(s).toContain("<FirstMessageBox from={`blog:${meta.slug}`} openers={false} copy={cta} lang={cta.lang} dir={cta.dir} />");
    expect(s.indexOf("<FirstMessageBox")).toBeGreaterThan(s.indexOf("{/* Post body */}"));
    expect(s.indexOf("<FirstMessageBox")).toBeLessThan(s.indexOf("{/* Tags */}"));
  });
  it("the home page keeps its English words (defaults unchanged)", () => {
    const b = read("src/components/imotara/FirstMessageBox.tsx");
    expect(b).toContain(`label: "What's on your mind?",`);
    expect(b).toContain(`placeholder: "Type it the way you'd say it…",`);
    expect(b).toContain(`footer: "Free · no sign-up · Send opens the chat and sends it; a mood just starts the sentence for you.",`);
  });
});
