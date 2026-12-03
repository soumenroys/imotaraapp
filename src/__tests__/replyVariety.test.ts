// #228 step 1 — reply variety: what a reply USED, in any script.
import { describe, it, expect } from "vitest";
import { checkedStoriesForLang } from "@/lib/ai/orchestrator/mythologyEngine";
import {
  STORY_MARKERS, detectStoryKeys, detectQuoteAuthors, openerKey, normaliseForMatch,
  recordReplyUsage, recentKeys, sanitiseVarietyRecord, VARIETY_LIMITS,
} from "@/lib/imotara/replyVariety";

const LANG_PER_POOL = ["en", "es", "zh", "ar", "ru", "ja", "he"]; // indian, greek_roman, chinese, sufi, russian, zen, jewish

describe("every checked story can be recognised", () => {
  const stories = LANG_PER_POOL.flatMap((l) => checkedStoriesForLang(l));

  it("each checked story carries at least one marker key", () => {
    const orphans = stories.filter((s) => !STORY_MARKERS.some((m) => s.toLowerCase().includes(m.key)));
    expect(orphans).toEqual([]);
  });

  it("each marker key is found in at least one checked story (no dead keys)", () => {
    const dead = STORY_MARKERS.filter((m) => !stories.some((s) => s.toLowerCase().includes(m.key))).map((m) => m.key);
    expect(dead).toEqual([]);
  });

  it("Latin-told collections (English/Indian, European) recognise themselves", () => {
    for (const s of [...checkedStoriesForLang("en"), ...checkedStoriesForLang("es")]) {
      const keys = STORY_MARKERS.filter((m) => s.toLowerCase().includes(m.key)).map((m) => m.key);
      expect(detectStoryKeys(s).some((k) => keys.includes(k)), s.slice(0, 60)).toBe(true);
    }
  });
});

describe("the same story is recognised in other scripts", () => {
  const cases: [string, string, string][] = [
    ["bn", "মহাভারতে অর্জুন যুদ্ধক্ষেত্রে ধনুক নামিয়ে বসে পড়েছিলেন।", "arjuna"],
    ["bn", "কর্ণের জন্মের পরেই তাঁর মা তাঁকে ভাসিয়ে দিয়েছিলেন।", "karna"],
    ["bn", "কিসা গৌতমী তাঁর মৃত সন্তানকে নিয়ে ঘরে ঘরে ঘুরেছিলেন।", "gotami"],
    ["bn", "বিশ্বামিত্র বহু বছর ধরে সাধনা করেছিলেন।", "viswamitra"],
    ["bn", "ধ্রুব মাত্র পাঁচ বছর বয়সে বনে গিয়েছিল।", "dhruva"],
    ["hi", "कठोपनिषद में नचिकेता तीन दिन तक यम के द्वार पर बैठा रहा।", "nachiketa"],
    ["hi", "हनुमान समुद्र लांघने से पहले रुक गए थे।", "hanuman"],
    ["hi", "द्रौपदी को सभा में घसीटा गया था।", "draupadi"],
    ["mr", "एकलव्याने द्रोणाचार्यांची मूर्ती बनवली.", "ekalavya"],
    ["ta", "மகாபாரதத்தில் அர்ஜுனன் போர்க்களத்தில் வில்லை கீழே வைத்தான்.", "arjuna"],
    ["ta", "அனுமன் கடலைத் தாண்டும் முன் தயங்கினான்.", "hanuman"],
    ["ta", "திருக்குறள் சொல்கிறது: இடுக்கண் வருங்கால் நகுக.", "thirukkural"],
    ["te", "అర్జునుడు యుద్ధభూమిలో విల్లు దించాడు.", "arjuna"],
    ["te", "హనుమంతుడు సముద్రం దాటే ముందు ఆగాడు.", "hanuman"],
    ["kn", "ಕರ್ಣನು ಹುಟ್ಟಿನಿಂದಲೇ ಕವಚ ಕುಂಡಲಗಳನ್ನು ಹೊಂದಿದ್ದನು.", "karna"],
    ["ml", "ഹനുമാൻ സമുദ്രം കടക്കുന്നതിന് മുമ്പ് ഒന്ന് നിന്നു.", "hanuman"],
    ["ml", "അർജ്ജുനൻ യുദ്ധക്കളത്തിൽ വില്ല് താഴെ വെച്ചു.", "arjuna"],
    ["gu", "અર્જુને યુદ્ધભૂમિ પર ધનુષ નીચે મૂકી દીધું.", "arjuna"],
    ["pa", "ਗੁਰੂ ਨਾਨਕ ਨੇ ਲਿਖਿਆ: ਨਾਨਕ ਦੁਖੀਆ ਸਭ ਸੰਸਾਰ।", "nanak"],
    ["pa", "ਅਰਜੁਨ ਨੇ ਧਨੁਸ਼ ਹੇਠਾਂ ਰੱਖ ਦਿੱਤਾ।", "arjuna"],
    ["or", "ଅର୍ଜୁନ ଯୁଦ୍ଧକ୍ଷେତ୍ରରେ ଧନୁ ତଳେ ରଖିଦେଲେ।", "arjuna"],
    ["id", "Dalam Mahabharata, Arjuna duduk di tengah medan perang.", "arjuna"],
    ["ur", "حضرت یعقوبؑ نے کہا: صبرِ جمیل۔", "ya'qub"],
    ["ar", "قال النبي: اعقلها وتوكل.", "camel"],
    ["ar", "إن مع العسر يسرا.", "with hardship comes ease"],
    ["zh", "塞翁失马，焉知非福。", "horse ran away"],
    ["zh", "庄子梦见自己变成了一只蝴蝶。", "butterfly"],
    ["ja", "七転び八起きということわざがあります。", "fall down seven times"],
    ["ja", "金継ぎは割れた器を金で繕う技です。", "kintsugi"],
    ["ru", "Утро вечера мудренее, как говорят в сказках.", "morning is wiser"],
    ["ru", "Алёша стоял с мальчиками после похорон Илюшечки.", "karamazov"],
    ["he", "רבי נחמן אמר: כל העולם כולו גשר צר מאוד.", "nachman"],
    ["he", "קָרוֹב ה' לְנִשְׁבְּרֵי לֵב", "brokenhearted"],
    ["es", "Orfeo bajó al inframundo para buscar a Eurídice.", "orpheus"],
    ["fr", "Sénèque écrivait à Lucilius que nous souffrons plus en imagination.", "seneca"],
    ["de", "In Aesops Fabel fordert die Schildkröte den Hasen heraus.", "tortoise"],
    ["pt", "Sísifo empurra a pedra montanha acima.", "sisyphus"],
  ];
  it.each(cases)("%s: %s", (_lang, reply, key) => {
    expect(detectStoryKeys(reply)).toContain(key);
  });
});

describe("ordinary words are NOT taken for a story (false-alarm controls)", () => {
  const plain: [string, string][] = [
    ["en", "My stomach has been churning all day and I can't sleep."],
    ["en", "I went to Karnataka last week for work."],
    ["hi", "आज की रात बहुत काली लग रही है।"],
    ["hi", "थोड़ा आराम करो, आत्म-मंथन बाद में।"],
    ["hi", "बारिश के बाद इंद्रधनुष निकला।"],
    ["bn", "আজ মনে একটু আনন্দ হচ্ছে।"],
    ["bn", "এখন করণীয় কী, বুঝতে পারছি না।"],
    ["bn", "একটু আরাম করো।"],
    ["ta", "இது ஒரு சதி போல் தோன்றுகிறது."],
    ["ar", "الشمس مشرقة اليوم."],
    ["id", "Saya sudah mencoba tiga kali."],
    ["en", "Rama, my neighbour, called me today."],
  ];
  it.each(plain)("%s: %s", (_lang, text) => {
    const keys = detectStoryKeys(text);
    // "Rama, my neighbour" is a known, accepted over-match (it only drops one story from the next offer)
    if (text.startsWith("Rama,")) expect(keys).toEqual(["rama lived"]);
    else expect(keys).toEqual([]);
  });
});

describe("normalisation", () => {
  it("folds sister scripts onto Devanagari", () => {
    expect(normaliseForMatch("অর্জুন")).toBe(normaliseForMatch("अर्जुन"));
    expect(normaliseForMatch("বিশ্বামিত্র")).toBe(normaliseForMatch("विश्वामित्र"));
    expect(normaliseForMatch("ਅਰਜੁਨ")).toBe(normaliseForMatch("अर्जुन"));
    expect(normaliseForMatch("कुंती")).toBe(normaliseForMatch("कुन्ती"));
  });
  it("folds Urdu and Arabic letters, Hebrew points, Latin accents, ё", () => {
    expect(normaliseForMatch("یعقوب")).toBe(normaliseForMatch("يعقوب"));
    expect(normaliseForMatch("לְנִשְׁבְּרֵי")).toBe("לנשברי");
    expect(normaliseForMatch("Sénèque")).toBe("seneque");
    expect(normaliseForMatch("Алёша")).toBe("алеша");
  });
});

describe("quotes and openings", () => {
  it("finds the author after a quote, in any script", () => {
    expect(detectQuoteAuthors('"The wound is the place where the Light enters you." — Rumi')).toEqual(["rumi"]);
    expect(detectQuoteAuthors("“Be kind, for everyone is fighting a hard battle.” – Ian Maclaren.")).toEqual(["ian maclaren"]);
    expect(detectQuoteAuthors("«ধীরে ধীরে সব হয়» — কবীর")).toEqual([normaliseForMatch("কবীর")]);
  });
  it("does not take prose after a dash for an author", () => {
    expect(detectQuoteAuthors('He said "no" — and then he left.')).toEqual([]);
  });
  it("gives one opener key to replies that open the same way", () => {
    expect(openerKey("That kind of heaviness doesn't just show up.")).toBe(openerKey("That kind of tiredness is real."));
    expect(openerKey("It sounds like a long day.")).not.toBe(openerKey("That kind of heaviness…"));
    expect(openerKey("")).toBe("");
  });
});

describe("per-person record (labels only, capped)", () => {
  const DAY = 86_400_000;
  const t0 = Date.UTC(2026, 11, 3);
  it("records story, quote and opener of a reply", () => {
    const rec = recordReplyUsage(null, 'That kind of weight is real. In the Mahabharata, Arjuna sat down. "Slowly." — Kabir', t0);
    expect(rec.story.map((e) => e.k)).toEqual(expect.arrayContaining(["arjuna", "kabir"]));
    expect(rec.quote.map((e) => e.k)).toEqual(["kabir"]);
    expect(rec.opener.map((e) => e.k)).toEqual(["that kind of"]);
  });
  it("keeps no names in the record — only labels", () => {
    expect(JSON.stringify(recordReplyUsage(null, "Priya, that sounds exhausting.", t0))).not.toContain("priya");
    expect(JSON.stringify(recordReplyUsage(null, "প্রিয়া, এটা সত্যিই কঠিন।", t0))).not.toContain(normaliseForMatch("প্রিয়া"));
    expect(JSON.stringify(recordReplyUsage(null, "When Ramesh shouted at you, it hurt.", t0))).not.toContain("ramesh");
    expect(recordReplyUsage(null, "Priya, that sounds exhausting.", t0).opener.map((e) => e.k)).toEqual(["that sounds exhausting"]);
  });
  it("dedupes, keeps newest first, caps count and age", () => {
    let rec = recordReplyUsage(null, "Arjuna sat down.", t0 - 40 * DAY);
    rec = recordReplyUsage(rec, "Karna was abandoned.", t0 - DAY);
    rec = recordReplyUsage(rec, "Arjuna again.", t0);
    expect(recentKeys(rec, "story", t0)).toEqual(["arjuna", "karna"]);
    let many: unknown = null;
    for (let i = 0; i < 50; i++) many = recordReplyUsage(many, `"x" — Author Number${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + Math.floor(i / 26))}`, t0 + i);
    expect(recentKeys(many, "quote", t0 + 60).length).toBe(VARIETY_LIMITS.perKind);
  });
  it("survives junk stored data", () => {
    expect(sanitiseVarietyRecord("garbage", t0)).toEqual({ v: 1, story: [], quote: [], opener: [], ending: [] });
    expect(sanitiseVarietyRecord({ story: [{ k: 5 }, { k: "arjuna", at: t0 }] }, t0).story).toEqual([{ k: "arjuna", at: t0 }]);
  });
});

describe("#228 step 4 — offered stories are all different (switch on only)", async () => {
  const { verifiedStoriesFor } = await import("@/lib/ai/orchestrator/mythologyEngine");
  const { checkedStoryIdentity } = await import("@/lib/imotara/replyVariety");
  it.each(["en", "es", "zh", "ar", "ru", "ja", "he"])("%s: no two offered stories share a story, over 300 seeds", (lang) => {
    for (let seed = 0; seed < 300; seed++) {
      const list = verifiedStoriesFor(lang, seed, [], { wholeWord: true, keepCount: true, distinct: checkedStoryIdentity })!;
      const keys = list.flatMap((v) => checkedStoryIdentity(v.text));
      expect(new Set(keys).size, `${lang} seed ${seed}`).toBe(keys.length);
      // never fewer DIFFERENT stories than the old pick gave
      const old = verifiedStoriesFor(lang, seed, []);
      expect(list.length).toBeGreaterThanOrEqual(new Set(old!.map((v) => v.text)).size);
    }
  });
  it("switch off: the old pick is unchanged (default options)", () => {
    const a = verifiedStoriesFor("en", 11, ["Karna"]);
    const b = verifiedStoriesFor("en", 11, ["Karna"], {});
    expect(b).toEqual(a);
  });
  it("one story per chat: detected in any script", async () => {
    const { storyAlreadyToldThisChat } = await import("@/lib/imotara/replyVariety");
    expect(storyAlreadyToldThisChat(["That sounds hard.", "মহাভারতে অর্জুন বসে পড়েছিলেন।"])).toBe(true);
    expect(storyAlreadyToldThisChat(["That sounds hard.", "What has been the hardest part?"])).toBe(false);
  });
});

describe("#228 step 5 — the ending rotates, nothing else", async () => {
  const { chooseReplyEnding, replyEndingNote, endsWithQuestion, recordReplyUsage, REPLY_ENDINGS } = await import("@/lib/imotara/replyVariety");
  const t0 = Date.UTC(2026, 11, 3);
  it("detects a question ending in any script", () => {
    for (const q of ["What feels heaviest?", "তোমার কী মনে হয়?", "क्या हुआ?", "ما الذي يثقل عليك؟", "你怎么看？", "Was denkst du?\u201d"]) expect(endsWithQuestion(q), q).toBe(true);
    for (const n of ["That makes sense.", "এটা স্বাভাবিক।", "Take one slow breath."]) expect(endsWithQuestion(n), n).toBe(false);
  });
  it("never the ending this person got last time", () => {
    for (const last of REPLY_ENDINGS) {
      const rec = recordReplyUsage(null, "ok", t0 - 1000, last);
      for (let turn = 0; turn < 12; turn++) expect(chooseReplyEnding(rec, [], turn, t0)).not.toBe(last);
    }
  });
  it("never a question right after a reply that ended with one", () => {
    for (let turn = 0; turn < 12; turn++) expect(chooseReplyEnding(null, ["How long has it felt like this?"], turn, t0)).not.toBe("question");
  });
  it("all three endings come up across turns", () => {
    const seen = new Set(Array.from({ length: 9 }, (_, t) => chooseReplyEnding(null, [], t, t0)));
    expect([...seen].sort()).toEqual(["question", "reflection", "step"]);
  });
  it("the line defers to the tool and every rule; a step repeats the grief/flood/crisis guard", () => {
    for (const e of REPLY_ENDINGS) expect(replyEndingNote(e)).toMatch(/only if your chosen tool does not already decide how the reply ends — the tool and every rule above win/);
    expect(replyEndingNote("step")).toMatch(/never when they are grieving, flooded or in crisis/);
    expect(replyEndingNote("reflection")).toMatch(/no advice and no question/);
  });
});
