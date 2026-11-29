// #222 (owner, 29 Nov 2026: "why only English — cover all 22 languages"): the crisis / soft-distress card
// was ENGLISH for everyone who never picked a language. The page fed crisisBannerLangFor its `preferredLang`
// state, whose SSR default "en" counts as a stated choice ⇒ the script / Latin / device steps never ran.
// Measured with the 22 sentences below, no language chosen: before 1/22 right (English only), after 22/22.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { crisisBannerLangFor } from "@/app/chat/page";
import { CRISIS_BANNER_BY_LANG } from "@/lib/safety/crisisCopy";

const has = (l: string) => Boolean((CRISIS_BANNER_BY_LANG as Record<string, unknown>)[l]);
const S: Record<string,string> = {
 en:"Everything feels too heavy, I can't cope anymore", hi:"मुझे बहुत अकेलापन लग रहा है, मैं अब और नहीं सह सकता", mr:"मला खूप एकटं वाटतंय, मी आता सहन करू शकत नाही",
 bn:"আমার খুব একা লাগছে, আর পারছি না", pa:"ਮੈਨੂੰ ਬਹੁਤ ਇਕੱਲਾ ਮਹਿਸੂਸ ਹੋ ਰਿਹਾ ਹੈ, ਹੁਣ ਹੋਰ ਨਹੀਂ ਸਹਿ ਸਕਦਾ", gu:"મને ખૂબ એકલું લાગે છે, હવે સહન નથી થતું",
 or:"ମୋତେ ବହୁତ ଏକୁଟିଆ ଲାଗୁଛି, ଆଉ ସହି ପାରୁନି", ta:"எனக்கு ரொம்ப தனிமையா இருக்கு, இனி தாங்க முடியல", te:"నాకు చాలా ఒంటరిగా ఉంది, ఇక భరించలేను",
 kn:"ನನಗೆ ತುಂಬಾ ಒಂಟಿಯಾಗಿದೆ, ಇನ್ನು ಸಹಿಸಲಾಗುತ್ತಿಲ್ಲ", ml:"എനിക്ക് വളരെ ഒറ്റപ്പെടൽ തോന്നുന്നു, ഇനി സഹിക്കാൻ വയ്യ", ur:"مجھے بہت اکیلا محسوس ہو رہا ہے، اب اور برداشت نہیں ہوتا",
 ar:"أشعر بالوحدة الشديدة، لم أعد أحتمل", he:"אני מרגיש בודד מאוד, אני לא יכול יותר", ja:"とても孤独で、もう耐えられない",
 zh:"我觉得很孤独，再也受不了了", ru:"Мне очень одиноко, я больше не могу", es:"Me siento muy solo, ya no puedo más",
 fr:"Je me sens très seul, je n'en peux plus", de:"Ich fühle mich so allein, ich kann nicht mehr", pt:"Eu me sinto muito sozinho, não aguento mais",
 id:"Aku merasa sangat kesepian, aku tidak kuat lagi",
};

describe("#222 nothing chosen ⇒ the card speaks the language they wrote", () => {
  it("all 22 languages have a sentence here", () => {
    expect(Object.keys(S).sort()).toEqual(Object.keys(CRISIS_BANNER_BY_LANG).sort());
  });
  it.each(Object.entries(S))("%s", (lang, text) => {
    expect(crisisBannerLangFor(null, [text], has, "en-US")).toBe(lang); // an English browser does not override
    expect(crisisBannerLangFor(null, [text], has, null)).toBe(lang);
  });
  it("a language they DID choose still wins", () => {
    expect(crisisBannerLangFor("hi", [S.bn], has, null)).toBe("hi");
  });
});

describe("#222 wiring — the card gets the STORED choice, never the 'en'-defaulted state", () => {
  const SRC = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
  it("statedLang is null until the profile says otherwise", () => {
    expect(SRC).toContain("const [statedLang, setStatedLang] = useState<string | null>(null);");
    expect(SRC).toContain("setStatedLang(p?.user?.preferredLang ?? null);");
  });
  it("crisisBannerLangFor is called with statedLang, and the memo re-runs on it", () => {
    expect(SRC).toMatch(/const lang = crisisBannerLangFor\(\s*statedLang,/);
    expect(SRC).not.toMatch(/crisisBannerLangFor\(\s*preferredLang,/);
    expect(SRC).toContain("}, [crisisTier, statedLang, activeThread?.messages]);");
  });
});

describe("#222 the card's closing words are in the card's language too", () => {
  const SCRIPT: Record<string, RegExp> = {
    hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, bn: /[ঀ-৿]/, pa: /[਀-੿]/, gu: /[઀-૿]/, or: /[଀-୿]/,
    ta: /[஀-௿]/, te: /[ఀ-౿]/, kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/, ur: /[؀-ۿ]/, ar: /[؀-ۿ]/,
    he: /[֐-׿]/, ja: /[぀-ヿ一-鿿]/, zh: /[一-鿿]/, ru: /[Ѐ-ӿ]/,
  };
  const en = CRISIS_BANNER_BY_LANG.en;
  it.each(Object.keys(CRISIS_BANNER_BY_LANG))("%s", (l) => {
    const e = CRISIS_BANNER_BY_LANG[l];
    for (const t of [e.canHelp, e.stillHere]) expect([l, t.trim().length > 1]).toEqual([l, true]);
    expect([l, e.end.length]).toEqual([l, 1]);
    if (l !== "en") {
      expect([l, e.canHelp === en.canHelp, e.stillHere === en.stillHere]).toEqual([l, false, false]);
      if (SCRIPT[l]) expect([l, SCRIPT[l].test(e.canHelp), SCRIPT[l].test(e.stillHere)]).toEqual([l, true, true]);
    }
    // ⛔ no stub line cut short with "..." (he / ar / de / ja were, until #222)
    for (const t of [e.tier1, e.tier2]) expect([l, /\.\.\.|…$/.test(t.trim())]).toEqual([l, false]);
  });
  it("the render takes them from the entry — no English left in the card", () => {
    const SRC = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
    expect(SRC).toContain("{crisisTier === 2 ? txt.stillHere : primaryLine.url ? txt.end : txt.canHelp}");
    expect(SRC).not.toContain('". I\\u2019m still here too."');
    expect(SRC).not.toContain('" can help."');
  });
});

describe("#222 a right-to-left card keeps the helpline name + number together", () => {
  it("the phone link is bidi-isolated (dir=auto)", () => {
    const SRC = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
    const i = SRC.indexOf('href={`tel:${primaryLine.contact');
    expect(i).toBeGreaterThan(0);
    expect(SRC.slice(i, i + 400)).toContain('dir="auto"');
  });
});
