// #221 (owner, 29 Nov 2026): /api/analyze called 19 of 44 clearly distressed test messages "neutral".
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { extraFeeling } from "@/lib/emotion/analyzeFeelingsExtra";

describe("#221 the 19 messages that came back neutral are now recognised", () => {
  it.each([
    ["আজ খুব একা লাগছে", "sadness"], ["आज खूप एकटं वाटतंय", "sadness"], ["ਅੱਜ ਬਹੁਤ ਇਕੱਲਾ ਮਹਿਸੂਸ ਹੋ ਰਿਹਾ ਹੈ", "sadness"],
    ["آج بہت اکیلا محسوس ہو رہا ہے", "sadness"], ["مجھے بہت ڈر لگ رہا ہے", "fear"], ["أشعر بالوحدة الليلة", "sadness"],
    ["ನನಗೆ ತುಂಬಾ ಒತ್ತಡ ಇದೆ", "anxiety"],
    ["Me siento muy solo", "sadness"], ["Estoy muy triste hoy", "sadness"],
    ["Je me sens très seul ce soir", "sadness"], ["J'ai peur", "fear"],
    ["Hoje estou muito triste", "sadness"], ["Eu me sinto sozinho", "sadness"],
    ["Мне сегодня очень грустно", "sadness"], ["Мне очень тревожно", "anxiety"],
    ["我今天很难过", "sadness"], ["我很焦虑", "anxiety"],
    ["Aku sangat sedih hari ini", "sadness"], ["Aku merasa sendirian", "sadness"],
  ] as const)("%s ⇒ %s", (text, feeling) => expect(extraFeeling(text)).toBe(feeling));
  it("more ways people say it", () => {
    for (const [t, f] of [
      ["Je suis stressée", "anxiety"], ["Il est fâché contre moi et je suis fâchée", "anger"], ["Estoy muy estresado", "anxiety"],
      ["Tengo miedo", "fear"], ["Estou ansiosa", "anxiety"], ["Мне страшно", "fear"], ["我好孤独", "sadness"],
      ["Aku kesepian", "sadness"], ["میں بہت پریشان ہوں", "anxiety"],
    ] as const) expect([t, extraFeeling(t)]).toEqual([t, f]);
  });
});

describe("#221 ordinary sentences with the tricky words are NOT a feeling", () => {
  it.each([
    "Solo quiero hablar contigo",       // es "solo" = only
    "Es el único y el solo camino",      // es
    "C'est le seul film que j'aime",     // fr "seul" = the only one
    "Je veux seulement parler",          // fr
    "Aku sendiri yang membuatnya",       // id "sendiri" = myself
    "یہ ڈرامہ بہت اچھا ہے",              // ur ڈرامہ (drama)
    "Hello, how are you?", "Thank you so much", "", "Hoy fue un buen día", "今天天气很好",
  ])("%s", (t) => expect(extraFeeling(t)).toBeNull());
});

describe("#221 wiring", () => {
  it("used by /api/analyze before it gives up and says neutral", () => {
    const r = fs.readFileSync(path.join(process.cwd(), "src/app/api/analyze/route.ts"), "utf8");
    const at = r.indexOf("const extra = extraFeeling(raw);");
    expect(at).toBeGreaterThan(0);
    expect(at).toBeGreaterThan(r.indexOf("if (CRISIS_HINT_REGEX.test(raw))")); // crisis is checked first
    expect(at).toBeLessThan(r.indexOf('return { emotion: asEmotion("neutral"), intensity: 0.25 };\n    };'));
  });
  it("the shared lists other screens use are untouched — nothing else imports it", () => {
    const users: string[] = [];
    const walk = (d: string) => {
      for (const f of fs.readdirSync(d)) {
        const p = path.join(d, f);
        if (fs.statSync(p).isDirectory()) { if (!/__tests__|node_modules/.test(p)) walk(p); }
        else if (/\.(ts|tsx)$/.test(f) && fs.readFileSync(p, "utf8").includes("analyzeFeelingsExtra")) users.push(path.relative(process.cwd(), p));
      }
    };
    walk(path.join(process.cwd(), "src"));
    expect(users.sort()).toEqual(["src/app/api/analyze/route.ts", "src/lib/emotion/analyzeFeelingsExtra.ts"]);
  });
});
