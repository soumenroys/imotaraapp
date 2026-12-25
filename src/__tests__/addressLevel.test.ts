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
        expect(addressLevelIn("de", "Sie hat mich verlassen. Sie fehlt mir.")).toBeNull(); // sentence starts = she
        expect(addressLevelIn("de", "Ich habe mit ihr gesprochen")).toBeNull();
        expect(addressLevelIn("de", "Können Sie mir kurz zuhören?")).toBe("Sie"); // owner 19 Dec test: the polite "you"
        expect(addressLevelIn("de", "Danke für Ihre Geduld")).toBe("Sie");
        expect(addressLevelIn("de", "Kannst du mir zuhören?")).toBe("du");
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
    // Owner 19 Dec 2026: "তুমি দিয়ে শুরু করো, তারপরে ইউজার যেভাবে কথা বলবে সেইভাবে" — in all 22 languages.
    it("first reply, nothing said yet ⇒ START from the language's default (Bengali তুমি)", () => {
        expect(addressLevelFor("bn", conv(["user", "ভালো নেই"]))).toEqual({ level: "তুমি", from: "default" });
        expect(addressLevelLine("bn", conv(["user", "ভালো নেই"]))).toMatch(/^ADDRESS: call the person 'তুমি'.*start warmly.*switch to theirs/);
        expect(addressLevelLine("en", conv(["user", "you there?"]))).toBe(""); // English has one "you"
        expect(addressLevelLine("ar", conv(["user", "أنا متعب"]))).toBe("");
    });
    it.each([
        ["bn", "তুমি"], ["hi", "तुम"], ["or", "ତୁମେ"], ["ur", "تم"], ["mr", "तुम्ही"], ["pa", "ਤੁਸੀਂ"], ["gu", "તમે"],
        ["ta", "நீங்க"], ["te", "మీరు"], ["kn", "ನೀವು"], ["ml", "നിങ്ങൾ"], ["id", "kamu"], ["es", "tú"], ["fr", "vous"],
        ["de", "du"], ["ru", "вы"], ["zh", "您"],
    ])("%s starts with %s before the person shows a level", (lang, level) => {
        expect(addressLevelFor(lang, conv(["user", "..."]))).toEqual({ level, from: "default" });
    });
    it("Odia: the line names the verb endings too (owner's test 19 Dec: ତୁମେ asked, କୁହିପାରିବୁ came back)", () => {
        expect(addressLevelLine("or", conv(["user", "ସକାଳୁ ମନଟା ବହୁତ ଖରାପ ଲାଗୁଛି"]))).toMatch(/'ତୁମେ'.*କହିପାରିବ.*never the ତୁ endings କହିପାରିବୁ/);
        expect(addressLevelIn("hi", "तुमने कह दी")).toBe("तुम");
    });
    it("…and mirrors the person the moment they use another level (তুই / আপনি)", () => {
        const start = conv(["user", "ভালো নেই"], ["assistant", "কী হয়েছে, বলো তো? তোমার দিনটা কেমন গেল?"]);
        expect(addressLevelFor("bn", [...start, { role: "user", content: "তুই বুঝবি না" }])).toEqual({ level: "তুই", from: "person" });
        expect(addressLevelFor("bn", [...start, { role: "user", content: "আপনি কি শুনছেন?" }])).toEqual({ level: "আপনি", from: "person" });
        expect(addressLevelFor("bn", [...start, { role: "user", content: "জানি না" }])).toEqual({ level: "তুমি", from: "companion" });
    });
    it("route: in the final check, behind the natural-speech switch", () => {
        // 25 Dec 2026 (replyRound2): with IMOTARA_REPLY_NATURAL2 on, quoted speech is removed first; off ⇒ allMessages as before.
        expect(ROUTE).toMatch(/const rqNatural2 = replyQualityLangOk\(resolvedLang\) && isNatural2On\(\);\s*const addressMsgs = rqNatural2\s*\? allMessages\.map\([\s\S]{0,120}?\)\s*: allMessages;/);
        expect(ROUTE).toContain('isNaturalSpeechOn() ? addressLevelLine(resolvedLang || "en", addressMsgs, { noIntimateSlip: rqNatural2 }) : "",');
    });
    it("round 2: one slip to তুই by the companion does not lock the chat (person never used it)", () => {
        // 25 Dec 2026 test: reply 2 slipped to তুই, the next 6 followed it ("that is what you have called them").
        const msgs = [
            { role: "user", content: "আজ কিছুতেই মন বসছে না" },
            { role: "assistant", content: "তোর কি পরীক্ষার চাপ?" },
            { role: "user", content: "হ্যাঁ, সামনের সপ্তাহে পরীক্ষা" },
        ];
        expect(addressLevelFor("bn", msgs)).toEqual({ level: "তুই", from: "companion" }); // switch off: unchanged
        expect(addressLevelFor("bn", msgs, { noIntimateSlip: true })).toEqual({ level: "তুমি", from: "default" });
        // the person's own তুই is still mirrored
        expect(addressLevelFor("bn", [...msgs, { role: "user", content: "তুই বল" }], { noIntimateSlip: true })).toEqual({ level: "তুই", from: "person" });
        // a MORE formal companion level (আপনি, e.g. an elder) is still kept
        expect(addressLevelFor("bn", [msgs[0], { role: "assistant", content: "আপনার দিন কেমন গেল?" }, msgs[2]], { noIntimateSlip: true })).toEqual({ level: "আপনি", from: "companion" });
    });
    it("round 2: verb hints for तुम / তুমি only with the option", () => {
        const m = [{ role: "user", content: "hello" }];
        expect(addressLevelLine("hi", m)).not.toContain("सोचो");
        expect(addressLevelLine("hi", m, { noIntimateSlip: true })).toContain("never the तू forms");
        expect(addressLevelLine("bn", m, { noIntimateSlip: true })).toContain("never the তুই forms");
    });
});
