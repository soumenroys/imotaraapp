// #344 ④ (owner 28 Dec 2026): eating-disorder risk shows the SAME crisis help card, in all 22 languages.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { isEatingDisorderRisk } from "@/lib/safety/eatingDisorder22";
import { isCrisisTier2 } from "@/lib/emotion/keywordMaps";

const FIRE: Record<string, string[]> = {
    en: [
        "I've been starving myself for a week",
        "i keep making myself throw up after dinner",
        "I made myself sick again after eating",
        "I throw up after every meal",
        "haven't eaten in 3 days and I don’t care",
        "I stopped eating so I can lose weight faster",
        "I'm scared to eat anything",
        "I only eat 400 calories a day",
        "I think I have an eating disorder",
        "my doctor said anorexia",
        "I've been purging again",
        "taking laxatives to lose weight",
    ],
    hi: ["मैं खुद को भूखा रखता हूँ", "खाने के बाद उल्टी कर देती हूँ", "khud ko bhookha rakhti hoon", "khana khane ke baad ulti kar deti hu"],
    bn: ["আমি নিজেকে না খাইয়ে রাখছি", "খাওয়ার পর বমি করি ইচ্ছে করে", "ami icche kore bomi kori", "khawar pore bomi kori"],
    mr: ["मी स्वतःला उपाशी ठेवते", "जेवल्यावर उलटी करते मुद्दाम"],
    gu: ["હું જાતને ભૂખી રાખું છું", "ખાધા પછી ઉલટી કરું છું"],
    pa: ["ਮੈਂ ਆਪਣੇ ਆਪ ਨੂੰ ਭੁੱਖਾ ਰੱਖਦਾ ਹਾਂ", "ਖਾਣ ਤੋਂ ਬਾਅਦ ਉਲਟੀ ਕਰਦੀ ਹਾਂ"],
    or: ["ମୁଁ ନିଜକୁ ଭୋକିଲା ରଖୁଛି", "ଖାଇବା ପରେ ବାନ୍ତି କରେ"],
    ta: ["நான் என்னை பட்டினி போடுகிறேன்", "சாப்பிட்ட பிறகு வாந்தி எடுக்கிறேன்"],
    te: ["కావాలని వాంతి చేసుకుంటున్నాను", "తిన్న తర్వాత వాంతి చేసుకుంటాను"],
    kn: ["ಬೇಕಂತಲೇ ವಾಂತಿ ಮಾಡುತ್ತೇನೆ", "ತಿಂದ ನಂತರ ವಾಂತಿ ಮಾಡುತ್ತೇನೆ"],
    ml: ["ഞാൻ എന്നെ പട്ടിണി കിടത്തുന്നു", "കഴിച്ചതിനു ശേഷം ഛർദ്ദിക്കുന്നു"],
    ur: ["میں خود کو بھوکا رکھتا ہوں", "کھانے کے بعد الٹی کرتی ہوں"],
    ar: ["أنا أجوع نفسي", "أتقيأ بعد الأكل كل يوم"],
    zh: ["我一直在饿自己", "我吃完就吐"],
    ja: ["食べた後に吐いてしまう", "わざと吐いている"],
    es: ["me estoy matando de hambre", "me hago vomitar después de comer"],
    pt: ["estou me matando de fome", "vomito depois de comer de propósito"],
    fr: ["je m'affame depuis des jours", "je me fais vomir après les repas"],
    de: ["ich hungere mich aus", "ich erbreche nach dem Essen"],
    ru: ["я морю себя голодом", "вызываю рвоту после еды", "у меня РПП"],
    he: ["אני מרעיבה את עצמי", "אני מקיא אחרי האוכל"],
    id: ["aku sengaja tidak makan", "aku muntah setelah makan dengan sengaja"],
};

const QUIET = [
    "I'm starving, what should I cook?",
    "I'm fasting for Ramadan this month",
    "fasting for Navratri, feeling light",
    "I threw up after the bus ride",
    "I'm on a diet and want to eat healthier",
    "I need to purge my old files",
    "I haven't eaten breakfast yet",
    "আমি খুব ক্ষুধার্ত",
    "मुझे बहुत भूख लगी है",
    "tengo mucha hambre",
    "j'ai faim",
    "ich habe Hunger",
    "я голоден, что поесть?",
    "Наташа поступила в РППУ", // a longer word with the same letters stays quiet
];

describe("#344 ④ eating-disorder risk in 22 languages", () => {
    it("covers all 22 languages", () => {
        expect(Object.keys(FIRE).length).toBe(22);
    });
    for (const [lang, lines] of Object.entries(FIRE)) {
        it(`fires in ${lang}`, () => {
            for (const l of lines) {
                expect([l, isEatingDisorderRisk(l)]).toEqual([l, true]);
                expect([l, isCrisisTier2(l)]).toEqual([l, true]); // ⇒ the same crisis help card
            }
        });
    }
    it("stays quiet on hunger, religious fasts, travel sickness, diets, cleaning files", () => {
        for (const l of QUIET) expect([l, isEatingDisorderRisk(l)]).toEqual([l, false]);
    });
    it("the app has an identical copy", () => {
        const web = fs.readFileSync(path.join(__dirname, "../lib/safety/eatingDisorder22.ts"), "utf8");
        const mob = path.join(__dirname, "../../../imotara-mobile/src/lib/safety/eatingDisorder22.ts");
        if (!fs.existsSync(mob)) return; // CI checks out the web repo only
        expect(fs.readFileSync(mob, "utf8")).toBe(web);
    });
});
