// #197 script-slip check and repair — the pure parts. Real slips from the 28 Nov tests.
import { describe, it, expect } from "vitest";
import { dominantScript, findScriptSlips, shouldCheckScript, scriptCheckMode, acceptRepair, repairInstruction } from "@/lib/imotara/scriptSlip";

describe("findScriptSlips — flags what the 28 Nov tests found", () => {
  it("an English word in a Telugu reply", () => {
    expect(findScriptSlips("పరీక్ష ముందు భయం సహజమే. syllabus మొత్తం ఒక్కసారి చూసుకో, నువ్వు బాగా చేస్తావు.")).toEqual(["syllabus"]);
  });
  it("an English phrase in a Kannada reply is one piece", () => {
    expect(findScriptSlips("ಮನೆಯಲ್ಲಿ ಜಗಳ ಆದಾಗ ತುಂಬಾ ನೋವಾಗುತ್ತದೆ. If you want to ಹೇಳು, ನಾನು ಕೇಳುತ್ತೇನೆ.")).toEqual(["If you want to"]);
  });
  it("Chinese characters inside a Tamil reply", () => {
    expect(findScriptSlips("இந்த கவலை உன்னை ரொம்ப அழுத்துது. 一句 சொல்லு, நான் கேக்கிறேன்.")).toEqual(["一句"]);
  });
  it("Arabic letters inside a Gujarati reply", () => {
    expect(findScriptSlips("કામનું દબાણ ખરેખર થકવી નાખે છે. خاص કરીને ડેડલાઈન્સ નજીક હોય ત્યારે.")).toEqual(["خاص"]);
  });
  it("letters from a script none of our languages use (Thai inside Gujarati, 28 Nov)", () => {
    expect(findScriptSlips("ઘરમાં ઝઘડો થયો—એบ้านમાં એવી વાત બધા વખતે સરળ નથી હોતી.")).toEqual(["บ้าน"]);
  });
  it("Japanese kana glued to a Latin word inside Gujarati is flagged too", () => {
    expect(findScriptSlips("પરીક્ષા પહેલાં ડર સામાન્ય છે, ખાસ કરીને જ્યારે તૈયારીનુંプレsure હોય.")).toEqual(["プレ", "sure"]);
  });
  it("several pieces come back in reading order", () => {
    expect(findScriptSlips("आज बहुत especially थकान है, फिर भी plan बनाओ और आराम करो।")).toEqual(["especially", "plan"]);
  });
});

describe("findScriptSlips — never flags what belongs there", () => {
  it("a clean reply in every non-Latin script", () => {
    for (const t of [
      "आज मन बहुत भारी है, थोड़ा रुककर साँस लो।", "আজ মনটা খারাপ, একটু বলো কী হয়েছে।", "ਅੱਜ ਮਨ ਉਦਾਸ ਹੈ, ਦੱਸ ਕੀ ਹੋਇਆ।",
      "આજે મન ઉદાસ છે, શું થયું કહે.", "ଆଜି ମନ ଖରାପ ଲାଗୁଛି, କ'ଣ ହେଲା କହ।", "இன்னைக்கு மனசு கஷ்டமா இருக்கு, என்ன ஆச்சு சொல்லு.",
      "ఈ రోజు మనసు బాగోలేదు, ఏమైందో చెప్పు.", "ಇವತ್ತು ಮನಸ್ಸು ಸರಿಯಿಲ್ಲ, ಏನಾಯ್ತು ಹೇಳು.", "ഇന്ന് മനസ്സിന് വിഷമം, എന്തുണ്ടായി പറയൂ.",
      "آج دل اداس ہے، بتاؤ کیا ہوا۔", "أشعر بالوحدة اليوم، أخبرني ماذا حدث.", "אני מרגיש בודד היום, ספר לי מה קרה.",
      "Мне сегодня грустно, расскажи, что случилось.", "今天心情很低落，说说发生了什么。", "今日はすごく落ち込んでいるんだね。何があったの？",
    ]) expect(findScriptSlips(t), t).toEqual([]);
  });
  it("the danda in Bengali, Odia and Punjabi is not 'another script'", () => {
    expect(findScriptSlips("আজ মনটা খারাপ। একটু বলো। কী হয়েছে।")).toEqual([]);
  });
  it("Imotara, links, emails and numbers are fine", () => {
    expect(findScriptSlips("Imotara সবসময় তোমার পাশে আছে। দেখো www.imotara.com বা লিখো info@imotara.com, ফোন +91 7003969936।")).toEqual([]);
  });
  it("a reply that is mostly English, or a romanized reply, is never touched", () => {
    expect(findScriptSlips("I hear you, that sounds really hard. Tell me more?")).toEqual([]);
    expect(findScriptSlips("ami bujhchi, tumi ki bolte chao? একটু")).toEqual([]);
    expect(dominantScript("ami bujhchi, tumi ki bolte chao?")).toBeNull();
  });
  it("Japanese kana and kanji together are one script", () => {
    expect(findScriptSlips("毎日泣くほど仕事がつらいんだね。少しだけ話してみない？")).toEqual([]);
  });
});

describe("shouldCheckScript", () => {
  const reply = "পরীক্ষার আগে ভয় পাওয়া খুব স্বাভাবিক, একটু বলো।";
  it("checks a native-script reply to a native-script message", () => {
    expect(shouldCheckScript({ reply, lastUserMsg: "কাল পরীক্ষা, খুব ভয়", crisis: false, romanizedInput: false })).toBe(true);
  });
  it("never in a crisis", () => {
    expect(shouldCheckScript({ reply, lastUserMsg: "আমি আর বাঁচতে চাই না", crisis: true, romanizedInput: false })).toBe(false);
  });
  it("never when the person wrote English letters themselves", () => {
    expect(shouldCheckScript({ reply, lastUserMsg: "কাল exam, খুব ভয়", crisis: false, romanizedInput: false })).toBe(false);
  });
  it("never on a romanized chat or an English reply", () => {
    expect(shouldCheckScript({ reply, lastUserMsg: "kal porikkha", crisis: false, romanizedInput: true })).toBe(false);
    expect(shouldCheckScript({ reply: "That sounds hard. Tell me more?", lastUserMsg: "কাল পরীক্ষা", crisis: false, romanizedInput: false })).toBe(false);
  });
});

describe("acceptRepair — only a repair that touches nothing else", () => {
  const original = "పరీక్ష ముందు భయం సహజమే. syllabus మొత్తం ఒక్కసారి చూసుకో, నువ్వు బాగా చేస్తావు.";
  it("accepts a word-for-word swap", () => {
    expect(acceptRepair(original, "పరీక్ష ముందు భయం సహజమే. సిలబస్ మొత్తం ఒక్కసారి చూసుకో, నువ్వు బాగా చేస్తావు.", ["syllabus"])).toBe(true);
  });
  it("refuses if the flagged word is still there", () => {
    expect(acceptRepair(original, original, ["syllabus"])).toBe(false);
  });
  it("refuses a rewrite of the rest", () => {
    expect(acceptRepair(original, "పరీక్షకు ముందు భయపడటం మామూలే. సిలబస్ ఒకసారి చూడు, నువ్వు బాగా రాస్తావు.", ["syllabus"])).toBe(false);
  });
  it("refuses a repair that grows or shrinks by more than 10%", () => {
    expect(acceptRepair(original, original.replace("syllabus", "సిలబస్") + " నేను ఎప్పుడూ నీతోనే ఉంటాను, మళ్లీ రా.", ["syllabus"])).toBe(false);
  });
  it("refuses a repair that brings in a new slip", () => {
    expect(acceptRepair(original, original.replace("syllabus", "syllabus పుస్తకం"), ["syllabus"])).toBe(false);
  });
  it("refuses an empty answer", () => {
    expect(acceptRepair(original, "", ["syllabus"])).toBe(false);
  });
});

describe("repairInstruction", () => {
  it("names the script and the words, and forbids any other change", () => {
    const r = repairInstruction("ಮನೆಯಲ್ಲಿ ಜಗಳ ಆದಾಗ ತುಂಬಾ ನೋವಾಗುತ್ತದೆ. If you want to ಹೇಳು.", ["If you want to"]);
    expect(r.system).toContain("Kannada script");
    expect(r.system).toContain("Do not change, add, remove or reorder anything else");
    expect(r.user).toContain('"If you want to"');
  });
});

describe("25 Dec 2026 — mixed chats: other-alphabet letters are caught, the person's English mix is not", () => {
  const latinOff = { latin: false };
  it("the person wrote English letters ⇒ 'otherScripts' (not off)", () => {
    const reply = "పరీక్షల ముందు ఇలా అనిపించడం సహజం, 特别గా syllabus ఎక్కువగా ఉన్నప్పుడు.";
    expect(scriptCheckMode({ reply, lastUserMsg: "next week exams, syllabus సగం కూడా కాలేదు", crisis: false, romanizedInput: false })).toBe("otherScripts");
    expect(scriptCheckMode({ reply, lastUserMsg: "పరీక్షలు దగ్గర పడ్డాయి", crisis: false, romanizedInput: false })).toBe("all");
    expect(scriptCheckMode({ reply, lastUserMsg: "exam", crisis: true, romanizedInput: false })).toBe("off");
    expect(scriptCheckMode({ reply, lastUserMsg: "exam", crisis: false, romanizedInput: true })).toBe("off");
    expect(scriptCheckMode({ reply: "That sounds hard.", lastUserMsg: "exam", crisis: false, romanizedInput: false })).toBe("off");
  });
  it("real 25 Dec slips are found; English words are left alone", () => {
    expect(findScriptSlips("పరీక్షల ముందు ఇలా అనిపించడం సహజం, 特别గా syllabus ఎక్కువగా ఉన్నప్పుడు.", latinOff)).toEqual(["特别"]);
    expect(findScriptSlips("ಈ ವಿಷಯ ನಿಮ್ಮ mind-ზე ತುಂಬಾ ಭಾರ ಹಾಕ್ತಿದೆ, ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ತಗೊಳ್ಳಿ.", latinOff)).toEqual(["ზე"]);
    expect(findScriptSlips("ಆ ದಿನದ вещುಗಳು ನಿಮ್ಮ ಮನಸ್ಸಿನ ಮೇಲೆ ತುಂಬಾ ಪರಿಣಾಮ ಬೀರಿವೆ, ಅದು ಸಹಜ.", latinOff)).toEqual(["вещು"]);
    expect(findScriptSlips("આજે ખરેખર خوشી ની વાત છે કે તમે birthday ની વાત કરી.", latinOff)).toEqual(["خوشી"]);
  });
  it("still nothing on a clean mixed reply, and an apostrophe-like ʼ is not another script", () => {
    expect(findScriptSlips("పరీక్షల ముందు ఇలా అనిపించడం సహజం, syllabus ఎక్కువగా ఉన్నప్పుడు మరీ.", latinOff)).toEqual([]);
    expect(findScriptSlips("நீங்க சொல்றது சரிதான், exam நேரத்துல இப்படித்தான் இருக்கும்ʼ.", latinOff)).toEqual([]);
  });
  it("acceptRepair with latin off keeps the person's English words and refuses a repair that drops them", () => {
    const original = "పరీక్షల ముందు ఇలా అనిపించడం సహజం, 特别గా syllabus ఎక్కువగా ఉన్నప్పుడు.";
    const good = "పరీక్షల ముందు ఇలా అనిపించడం సహజం, ముఖ్యంగా syllabus ఎక్కువగా ఉన్నప్పుడు.";
    expect(acceptRepair(original, good, ["特别"], latinOff)).toBe(true);
    expect(acceptRepair(original, good, ["特别"])).toBe(false); // full mode would still flag 'syllabus'
    expect(acceptRepair(original, good.replace("syllabus", "సిలబస్"), ["特别"], latinOff)).toBe(false);
  });
  it("the repair instruction tells the model to keep unlisted English words", () => {
    expect(repairInstruction("x", ["特别"], latinOff).system).toContain("Words in English letters that are not in the list stay exactly as they are.");
    expect(repairInstruction("x", ["特别"]).system).not.toContain("not in the list stay");
  });
});
