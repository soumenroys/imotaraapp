// Grief over a death ⇒ the stories about a death first (owner 18 Dec 2026, Preview 18: Telugu grief got Draupadi).
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { BEREAVEMENT_RE, isBereaved } from "@/lib/imotara/bereavement";
import { verifiedStoriesFor, isBereavementStory, checkedStoriesByCulture } from "@/lib/ai/orchestrator/mythologyEngine";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");

// Own test sentences — how people actually say it, gentle forms included.
const SAID: Record<string, string> = {
    en: "Not great. My grandmother passed away last month",
    bn: "ভালো না রে। গত মাসে দিদা চলে গেলেন", hi: "ठीक नहीं हूँ यार। पिछले महीने नानी गुज़र गईं",
    mr: "बरा नाही रे. मागच्या महिन्यात आजी गेली", te: "బాలేదు రా. పోయిన నెల మా అమ్మమ్మ చనిపోయింది",
    pa: "ਠੀਕ ਨਹੀਂ ਯਾਰ। ਪਿਛਲੇ ਮਹੀਨੇ ਨਾਨੀ ਜੀ ਗੁਜ਼ਰ ਗਏ", ta: "நல்லா இல்ல. போன மாசம் பாட்டி இறந்துட்டாங்க",
    kn: "ಚೆನ್ನಾಗಿಲ್ಲ. ಹೋದ ತಿಂಗಳು ಅಜ್ಜಿ ತೀರಿಕೊಂಡರು", gu: "સારું નથી. ગયા મહિને બા ગુજરી ગયાં",
    ml: "അത്ര സുഖമില്ല. കഴിഞ്ഞ മാസം അമ്മൂമ്മ മരിച്ചു", or: "ଭଲ ନାହିଁ। ଗଲା ମାସରେ ଆଈ ଚାଲିଗଲେ",
    id: "Kurang baik. Nenekku meninggal bulan lalu", ur: "ٹھیک نہیں ہوں یار۔ پچھلے مہینے نانی کا انتقال ہو گیا",
    ar: "لست بخير. توفيت جدتي الشهر الماضي", zh: "不太好。上个月我外婆去世了", ja: "あんまり。先月、おばあちゃんが亡くなったんだ",
    ru: "Не очень. В прошлом месяце умерла бабушка", he: "לא משהו. סבתא שלי נפטרה בחודש שעבר",
    es: "No muy bien. Mi abuela murió el mes pasado", fr: "Pas trop. Ma grand-mère est morte le mois dernier",
    de: "Nicht so gut. Meine Oma ist letzten Monat gestorben", pt: "Não muito. Minha avó morreu no mês passado",
};
// Everyday sentences that must NOT read as a death.
const NOT: string[] = [
    "I went to the office and left early", "আমি অফিসে চলে গেলাম", "ও রাগ করে চলে গেল", "मैं घर चला गया",
    "मी ऑफिसला गेलो", "这几天累死了", "笑死了", "我先走了", "ابحث عن معلومات", "كلمات جميلة", "会社に行った",
    "Я ушёл домой", "Fui al trabajo", "Ich bin nach Hause gegangen", "ఆఫీసుకి వెళ్ళాను", "Hola, ¿cómo estás?",
];

describe("bereavement: is someone grieving a death?", () => {
    it.each(Object.entries(SAID))("%s — the way people say it is recognised", (_l, s) => {
        expect(BEREAVEMENT_RE.test(s)).toBe(true);
    });
    it.each(NOT.map((s) => [s]))("not a death: %s", (s) => {
        expect(BEREAVEMENT_RE.test(s)).toBe(false);
    });
    it("looks at the whole conversation, the person's messages only", () => {
        expect(isBereaved([{ role: "user", content: "কেমন আছিস?" }, { role: "assistant", content: "ভালো" }, { role: "user", content: SAID.bn }, { role: "user", content: "কিছুতেই মন বসাতে পারছি না" }])).toBe(true);
        expect(isBereaved([{ role: "assistant", content: SAID.en }, { role: "user", content: "ok" }])).toBe(false);
    });
});

describe("the stories about a death", () => {
    const all = Object.values(checkedStoriesByCulture()).flat();
    it("every tradition has at least one, and every marker finds a story", () => {
        for (const [c, texts] of Object.entries(checkedStoriesByCulture())) expect(texts.filter(isBereavementStory).length, c).toBeGreaterThan(0);
        expect(all.filter(isBereavementStory).length).toBeGreaterThanOrEqual(17); // 17 since 19 Dec: the duplicate Kisa Gotami went (owner)
    });
    it("humiliation, abandonment and wisdom stories are not counted as grief over a death", () => {
        for (const who of ["Draupadi was dragged", "Karna was born", "young Nachiketa", "King Bharata gave up"]) {
            const t = all.filter((s) => s.includes(who));
            expect(t.length, who).toBeGreaterThan(0);
            for (const s of t) expect(isBereavementStory(s), who).toBe(false);
        }
    });
    it("grieving ⇒ the sad stories offered are about a death (where the tradition has two), every language, many turns", () => {
        for (const lang of ["bn", "hi", "mr", "te", "pa", "id", "en", "ur", "ar", "zh", "ja", "ru", "he", "es", "pt", "fr", "de"]) {
            for (let seed = 0; seed < 300; seed++) {
                const sad = (verifiedStoriesFor(lang, seed, [], { mix: true, bereaved: true }) ?? []).filter((v) => v.theme.startsWith("sadness"));
                expect(sad.length, `${lang} ${seed}`).toBe(2);
                expect(isBereavementStory(sad[0]!.text), `${lang} ${seed}`).toBe(true);
            }
        }
    });
    it("not grieving ⇒ exactly as before", () => {
        for (let seed = 0; seed < 50; seed++)
            expect(verifiedStoriesFor("te", seed, [], { mix: true, bereaved: false })).toEqual(verifiedStoriesFor("te", seed, [], { mix: true }));
    });
    it("route: only with the natural-speech switch, both story paths", () => {
        expect(ROUTE).toMatch(/const storyBereaved = isNaturalSpeechOn\(\) && isBereaved\(allMessages\);/);
        expect((ROUTE.match(/bereaved: storyBereaved/g) ?? []).length).toBe(2);
    });
});

describe("stories already in the person's language are used as written (Bengali lost the mustard seed)", () => {
    it("no 'retell in your own words' / '1–2 sentences' / 'translate' when the story is already in their language", () => {
        expect(ROUTE).toMatch(/storiesInLang\s*\?\s*"When you use one: it is already written in the user's language[^"]*AS THEY ARE, every event in order/);
        expect(ROUTE).toMatch(/storiesInLang\s*\?\s*"KEEP IT BRIEF: the story's own sentences/);
        expect(ROUTE).toMatch(/storiesInLang\s*\?\s*"LANGUAGE: The checked stories are already in the user's language/);
        // the old lines stay for the other path (switch off = production unchanged)
        expect(ROUTE).toContain(": \"When you use one: retell it in your own words, shorter if you like, and translate it naturally into the user's language.\"");
        expect(ROUTE).toContain(": \"KEEP IT BRIEF: 1–2 sentences max — the essence of the story and why it connects to their situation.\"");
    });
});
