// One "you" all through a conversation (owner 18 Dec 2026, Preview 21: তুমি in one reply, তুই in the next).
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { addressLevelIn, addressLevelFor, addressLevelLine } from "@/lib/imotara/addressLevel";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");

// [lang, sentence, level] — own test sentences, the person speaking to the companion.
const SAID: [string, string, string][] = [
    ["bn", "তুই কি আমার কথা শুনছিস?", "তুই"], ["bn", "তুমি কি আমার কথা শুনছ?", "তুমি"], ["bn", "আপনি কি শুনছেন?", "আপনি"],
    ["hi", "तू सुन रहा है ना?", "तू"], ["hi", "तुम मेरी बात समझ रहे हो?", "तुम"], ["hi", "क्या आप सुन रहे हैं?", "आप"],
    ["mr", "तू ऐकतोयस ना?", "तू"], ["mr", "तुम्ही ऐकताय का?", "तुम्ही"],
    ["pa", "ਤੂੰ ਸੁਣ ਰਿਹਾ ਹੈਂ?", "ਤੂੰ"], ["pa", "ਕੀ ਤੁਸੀਂ ਸੁਣ ਰਹੇ ਹੋ?", "ਤੁਸੀਂ"],
    ["gu", "તું સાંભળે છે?", "તું"], ["gu", "તમે સાંભળો છો?", "તમે"],
    ["or", "ତୁ ଶୁଣୁଛୁ କି?", "ତୁ"], ["or", "ତୁମେ ଶୁଣୁଛ କି?", "ତୁମେ"], ["or", "ଆପଣ ଶୁଣୁଛନ୍ତି କି?", "ଆପଣ"],
    ["ta", "நீ கேக்குறியா?", "நீ"], ["ta", "நீங்க கேக்குறீங்களா?", "நீங்க"],
    ["te", "నువ్వు వింటున్నావా?", "నువ్వు"], ["te", "మీరు వింటున్నారా?", "మీరు"],
    ["kn", "ನೀನು ಕೇಳ್ತಿದೀಯಾ?", "ನೀನು"], ["kn", "ನೀವು ಕೇಳ್ತಿದೀರಾ?", "ನೀವು"],
    ["ml", "നീ കേൾക്കുന്നുണ്ടോ?", "നീ"], ["ml", "നിങ്ങൾ കേൾക്കുന്നുണ്ടോ?", "നിങ്ങൾ"],
    ["ur", "تم سن رہے ہو؟", "تم"], ["ur", "کیا آپ سن رہے ہیں؟", "آپ"], ["ur", "تجھے پتا ہے؟", "تُو"],
    ["id", "Kamu dengar aku?", "kamu"], ["id", "Apakah Anda mendengar saya?", "Anda"],
    ["es", "¿Tú me entiendes?", "tú"], ["es", "¿Usted me entiende?", "usted"],
    ["fr", "Tu m'écoutes ?", "tu"], ["fr", "Vous m'écoutez ?", "vous"],
    ["de", "Hörst du mir zu?", "du"], ["de", "Kann ich Ihnen etwas sagen?", "Sie"],
    ["ru", "Ты меня слышишь?", "ты"], ["ru", "Вы меня слышите?", "вы"],
    ["zh", "你在听吗？", "你"], ["zh", "您在听吗？", "您"],
];

describe("which 'you' a message uses — 17 languages", () => {
    it.each(SAID)("%s: %s ⇒ %s", (lang, s, level) => {
        expect(addressLevelIn(lang, s)).toBe(level);
    });
    it("no 'you' in it ⇒ nothing decided", () => {
        expect(addressLevelIn("bn", "গত মাসে দিদা চলে গেলেন")).toBeNull();
        expect(addressLevelIn("hi", "मैं अपने आप को समझा नहीं पा रहा")).toBeNull(); // "by myself", not आप
        expect(addressLevelIn("ur", "میں اپنے آپ سے ناراض ہوں")).toBeNull();
        expect(addressLevelIn("ur", "پھر تو میں چلا گیا")).toBeNull(); // تو = "then"
        expect(addressLevelIn("te", "నీళ్ళు తాగాను")).toBeNull(); // నీళ్ళు (water) is not నీ
        expect(addressLevelIn("de", "Sie war meine Oma")).toBeNull(); // sie = she
        expect(addressLevelIn("en", "Are you listening?")).toBeNull();
        expect(addressLevelIn("ar", "هل تسمعني؟")).toBeNull();
    });
});

describe("the owner's case: one 'you' all through the conversation", () => {
    const conv = (...m: [string, string][]) => m.map(([role, content]) => ({ role, content }));
    it("the person used none; the first reply said তুমি ⇒ the next reply must say তুমি", () => {
        const m = conv(["user", "আজকে মনটা খুব খারাপ"], ["assistant", "কী হয়েছে, তোমার মনটা খারাপ কেন?"], ["user", "অফিসে খুব চাপ ছিল"]);
        expect(addressLevelFor("bn", m)).toEqual({ level: "তুমি", from: "companion" });
        const line = addressLevelLine("bn", m);
        expect(line).toMatch(/^ADDRESS: call the person 'তুমি'/);
        expect(line).toMatch(/Never তুই \/ আপনি\./);
    });
    it("the person's own 'you' wins over what the companion said before", () => {
        const m = conv(["user", "শোন"], ["assistant", "বলো, তোমার কী হয়েছে?"], ["user", "তুই একটু শুনবি?"]);
        expect(addressLevelFor("bn", m)).toEqual({ level: "তুই", from: "person" });
    });
    it("the person's latest 'you' counts (they switched)", () => {
        const m = conv(["user", "आप सुन रहे हैं?"], ["assistant", "हाँ"], ["user", "तुम ही बताओ"]);
        expect(addressLevelFor("hi", m)?.level).toBe("तुम");
    });
    it("first reply, nothing said yet ⇒ no line (the reply chooses, later replies keep it)", () => {
        expect(addressLevelLine("bn", conv(["user", "ভালো নেই"]))).toBe("");
        expect(addressLevelLine("en", conv(["user", "you there?"]))).toBe("");
    });
    it("route: in the final check, behind the natural-speech switch", () => {
        expect(ROUTE).toMatch(/isNaturalSpeechOn\(\) \? addressLevelLine\(resolvedLang \|\| "en", allMessages\) : ""/);
    });
});
