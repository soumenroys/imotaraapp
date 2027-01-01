// #362 (owner 31 Dec 2026): Settings, How I feel, Daily reflection and History follow the ONE Imotara
// language. Every page's words exist in all 22 languages, with the same {placeholders}, no banned words,
// and each language is its own lazily-loaded chunk.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { IMOTARA_LANGS } from "@/lib/lang/imotaraLang";
import { PAGE_TEXT_LOADERS } from "@/lib/lang/pageText/loaders";
import { NOTICE_LOADERS } from "@/lib/imotara/changesNoticeText";
import { fmt, fmtNodes } from "@/lib/lang/pageText";

const ROOT = path.join(__dirname, "..", "lib", "lang", "pageText");
const PAGES = fs.readdirSync(ROOT).filter((d) => fs.statSync(path.join(ROOT, d)).isDirectory());
const LANGS = IMOTARA_LANGS.map((l) => l.code);
const read = (page: string, lang: string): Record<string, string> =>
  JSON.parse(fs.readFileSync(path.join(ROOT, page, `${lang}.json`), "utf8"));
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");

describe("#362 page words in all 22 languages", () => {
  it("covers the four pages", () => {
    for (const p of ["feel", "grow", "history", "settings"]) expect(PAGES).toContain(p);
  });

  for (const page of PAGES) {
    describe(page, () => {
      const en = read(page, "en");
      for (const lang of LANGS) {
        it(`${lang}: same keys and placeholders as English, nothing empty`, () => {
          const d = read(page, lang);
          expect(Object.keys(d).sort()).toEqual(Object.keys(en).sort());
          for (const k of Object.keys(en)) {
            expect(typeof d[k], `${lang}.${k}`).toBe("string");
            expect(d[k].trim().length, `${lang}.${k} empty`).toBeGreaterThan(0);
            // a "…One" form may say the number in words ("يوم واحد", "יום אחד") instead of {n}
            if (/One$/.test(k) && holes(d[k]) === "") continue;
            expect(holes(d[k]), `${lang}.${k} placeholders`).toBe(holes(en[k]));
          }
        });
      }

      it("no 'AI' / 'bot' / 'chatbot' and no therapy-technique names in any language", () => {
        for (const lang of LANGS) {
          for (const [k, v] of Object.entries(read(page, lang))) {
            // "AI" case-sensitive: French "n'ai" / "j'ai" are ordinary words
            expect(/\bAI\b|\bCBT\b|\bDBT\b/.test(v) || /chatbot|(^|[^\p{L}])bot($|[^\p{L}])|evidence-based/iu.test(v), `${page}/${lang}.${k}: ${v}`).toBe(false);
          }
        }
      });

      it("every non-English language has its own lazy chunk", () => {
        // #361 step 32: the "What's changing" words are built on the server, with their own lazy list.
        const loaders = page === "notice" ? NOTICE_LOADERS : PAGE_TEXT_LOADERS[page as keyof typeof PAGE_TEXT_LOADERS];
        expect(Object.keys(loaders).sort()).toEqual(LANGS.filter((l) => l !== "en").sort());
      });

      it("non-English files are not just English copied", () => {
        for (const lang of LANGS.filter((l) => l !== "en")) {
          const d = read(page, lang);
          const keys = Object.keys(en).filter((k) => /[a-z]{4,}/i.test(en[k]) && en[k].length > 12);
          const same = keys.filter((k) => d[k] === en[k]);
          expect(same.length / Math.max(1, keys.length), `${page}/${lang} untranslated: ${same.slice(0, 5)}`).toBeLessThan(0.15);
        }
      });
    });
  }
});

describe("#362 fmt helpers", () => {
  it("fills placeholders and keeps unknown ones", () => {
    expect(fmt("🔥 {n} days", { n: 3 })).toBe("🔥 3 days");
    expect(fmt("{a} {b}", { a: "x" })).toBe("x {b}");
  });
  it("fmtNodes keeps the language's own word order", () => {
    expect(fmtNodes("或者去{chat}或{grow}", { chat: "C", grow: "G" })).toEqual(["或者去", "C", "或", "G", ""]);
  });
});
