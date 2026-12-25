// Stage 2 of reply quality (25 Dec 2026): mr pa gu or ur ta te kn ml. Every part is OFF until the language is in
// IMOTARA_REPLY_QUALITY_LANGS — then: "?" only where a sentence is plainly a question, our own intimate "you" fixed,
// the person's gender named, everyday mood words, and Urdu starting with آپ.
import { afterEach, describe, expect, it, vi } from "vitest";
import { fixFinalReply, fixQuestionMarks, intimateSlipLine, natural2Line, round2FinalLines, usedCrutches, userGenderLine, freshShapeLine, fixTeluguSpelling } from "@/lib/imotara/replyRound2";
import { moodPhrase, noStoryMoment } from "@/lib/imotara/replyKnow";
import { addressLevelLine } from "@/lib/imotara/addressLevel";

const S2 = ["mr", "pa", "gu", "or", "ur", "ta", "te", "kn", "ml"] as const;
const ON = { IMOTARA_REPLY_NATURAL2: "on", IMOTARA_REPLY_QUALITY_LANGS: "en,bn,hi," + S2.join(",") };
const LIVE = { IMOTARA_REPLY_NATURAL2: "on" }; // the list unset ⇒ en,bn,hi
afterEach(() => vi.unstubAllEnvs());
const stub = (env: Record<string, string>) => { for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v); };

// [lang, plainly a question (gets ? / ؟), NOT a question (unchanged)]
const Q: readonly [string, string[], string[]][] = [
  ["mr", ["आज रात्री काय करायचं ठरवलंय."], ["किती थकवणारं आहे हे.", "मला माहीत नाही काय करावं.", "तुम्ही खूप प्रयत्न केलात."]],
  ["pa", ["ਹੁਣ ਕਿਵੇਂ ਲੱਗ ਰਿਹਾ.", "ਕੀ ਤੁਸੀਂ ਥੋੜ੍ਹਾ ਸੌਂ ਸਕੇ."], ["ਪਤਾ ਨਹੀਂ ਕੀ ਕਰਾਂ.", "ਕਿੰਨਾ ਔਖਾ ਸਮਾਂ ਹੈ."]],
  ["gu", ["હવે કેમ લાગે છે.", "શું તમે થોડું સૂઈ શક્યા."], ["કેટલું અઘરું છે આ.", "કહો ને, શું થયું એ મને ગમશે."]],
  ["or", ["ଏବେ କେମିତି ଲାଗୁଛି."], ["ତୁମେ ବହୁତ ଚେଷ୍ଟା କରିଛ.", "ବହୁତ କଷ୍ଟ ଲାଗିଥିବ ନା."]],
  ["ta", ["இப்போ எப்படி இருக்கு.", "சாப்டீங்களா."], ["என்ன பண்றதுன்னு தெரியல.", "நீங்க ரொம்ப முயற்சி பண்ணீங்க."]],
  ["te", ["ఇప్పుడు ఎలా ఉంది.", "కొంచెం నిద్రపోయారా."], ["ఏం చేయాలో తెలియట్లేదు.", "మీరు చాలా కష్టపడ్డారు."]],
  ["kn", ["ಊಟ ಆಯ್ತಾ.", "ಏನಾಯ್ತು."], ["ನೀವು ತುಂಬಾ ಪ್ರಯತ್ನ ಪಟ್ಟಿದೀರಿ.", "ಏನ್ ಮಾಡ್ಬೇಕೋ ಗೊತ್ತಿಲ್ಲ."]],
  ["ml", ["ഇപ്പോ എങ്ങനെ തോന്നുന്നു.", "സംസാരിക്കാൻ പറ്റുമോ."], ["എന്ത് ചെയ്യണം എന്ന് അറിയില്ല.", "വിഷമിക്കണ്ട ട്ടോ.", "ചായയോ കാപ്പിയോ."]],
];

describe("stage 2 is OFF until the language is listed", () => {
  it.each(S2)("%s: nothing changes with the live list (en,bn,hi)", (l) => {
    stub(LIVE);
    const t = "किती छान. ਤੈਨੂੰ ਕੀ ਲੱਗਦਾ. اب کیسا لگ رہا ہے۔ இப்போ எப்படி இருக்கு.";
    expect(fixFinalReply(t, l, [], false)).toBe(t);
    expect(userGenderLine(l, ["मी खूप थकले आहे", "میں تھک گئی ہوں", "நான் முக்கியமானவ இல்ல"])).toBe("");
    expect(moodPhrase("ਨੀਂਦ ਨਹੀਂ ਆਉਂਦੀ ടെൻഷൻ ಟೆನ್ಷನ್ ٹینشن", l)).toBe(false);
    expect(round2FinalLines({ lang: l, isCrisisAdjacent: false, isClosureIntent: false, noStoryOffered: true, isLightChat: false, isLightCasual: false, lastHasEmotion: true, depth: "moderate", userTurnCount: 3 })).toBe("");
  });
  it("Urdu keeps today's تم start until Urdu is listed; آپ after", () => {
    stub(LIVE);
    expect(addressLevelLine("ur", [])).toContain("'تم'");
    vi.unstubAllEnvs(); stub(ON);
    expect(addressLevelLine("ur", [], { noIntimateSlip: true })).toContain("'آپ'");
    expect(addressLevelLine("ur", [], { noIntimateSlip: true })).toContain("بتائیں");
    // the person's own level still wins
    expect(addressLevelLine("ur", [{ role: "user", content: "تم بتاؤ نا" }], { noIntimateSlip: true })).toContain("'تم'");
  });
});

describe("question marks (precision first)", () => {
  it.each(Q)("%s", (l, yes, no) => {
    stub(ON);
    for (const s of yes) expect(fixFinalReply(s, l, [], false)).toBe(s.slice(0, -1) + "?");
    for (const s of no) expect(fixFinalReply(s, l, [], false)).toBe(s);
  });
  it("Urdu: '۔' ⇒ '؟', exclamations and 'I don't know what to do' untouched", () => {
    stub(ON);
    expect(fixQuestionMarks("اب کیسا لگ رہا ہے۔", "ur")).toBe("اب کیسا لگ رہا ہے؟");
    expect(fixQuestionMarks("کیا آپ تھوڑا سو پائے۔ میں یہیں ہوں۔", "ur")).toBe("کیا آپ تھوڑا سو پائے؟ میں یہیں ہوں۔");
    for (const s of ["کتنا مشکل وقت ہے۔", "پتا نہیں کیا کروں۔", "اس نے wish تک نہیں کیا۔"]) expect(fixQuestionMarks(s, "ur")).toBe(s);
  });
  it("never on a crisis turn", () => {
    stub(ON);
    expect(fixFinalReply("இப்போ எப்படி இருக்கு.", "ta", [], true)).toBe("இப்போ எப்படி இருக்கு.");
  });
});

describe("our own intimate 'you' — fixed in this reply, named for the next", () => {
  it("object / possessive forms only, never when the person uses them, quotes untouched", () => {
    stub(ON);
    expect(fixFinalReply("तुला काय वाटतं ते सांगा", "mr", [], false)).toBe("तुम्हाला काय वाटतं ते सांगा");
    expect(fixFinalReply("तुझ्यासाठी हे जड आहे", "mr", [], false)).toBe("तुमच्यासाठी हे जड आहे");
    expect(fixFinalReply("ਤੈਨੂੰ ਕਿਵੇਂ ਲੱਗਾ", "pa", [], false)).toBe("ਤੁਹਾਨੂੰ ਕਿਵੇਂ ਲੱਗਾ");
    expect(fixFinalReply("ನಿನ್ನ ಮನಸ್ಸು", "kn", [], false)).toBe("ನಿಮ್ಮ ಮನಸ್ಸು");
    expect(fixFinalReply("ತುಂಬಾ ಕಷ್ಟ", "kn", [], false)).toBe("ತುಂಬಾ ಕಷ್ಟ");
    expect(fixFinalReply("ਤੈਨੂੰ ਕਿਵੇਂ ਲੱਗਾ", "pa", ["ਤੂੰ ਦੱਸ ਤੈਨੂੰ ਕੀ ਲੱਗਦਾ"], false)).toBe("ਤੈਨੂੰ ਕਿਵੇਂ ਲੱਗਾ");
    expect(fixFinalReply("ਉਹਨੇ ਕਿਹਾ “ਤੈਨੂੰ ਕੀ”", "pa", [], false)).toBe("ਉਹਨੇ ਕਿਹਾ “ਤੈਨੂੰ ਕੀ”");
  });
  it("Urdu slip line: تجھے / تیرا, never a bare تو ('so')", () => {
    stub(ON);
    expect(intimateSlipLine("ur", ["تیرا دل دکھا ہو گا"], ["میری دوست نے wish نہیں کیا"])).toContain("آپ");
    expect(intimateSlipLine("ur", ["میں تو یہیں ہوں"], ["ٹھیک ہے"])).toBe("");
  });
});

describe("the person's gender, from their own words", () => {
  const cases: [string, string[], string[]][] = [
    ["mr", ["कदाचित मी तेवढा हुशारच नाहीये"], ["खरं सांगू, मी खूप चिडलेय"]],
    ["pa", ["ਮੈਂ ਥੱਕ ਗਿਆ ਹਾਂ"], ["ਮੈਂ ਬਹੁਤ ਗੁੱਸੇ 'ਚ ਬੈਠੀ ਹਾਂ"]],
    ["gu", ["હું થાકી ગયો છું"], ["હું બહુ ગુસ્સે થઈ ગઈ છું"]],
    ["ur", ["کل رات پڑھتا رہا ہوں"], ["میں تھک گئی ہوں"]],
    ["ta", ["ஒருவேளை நான் அவ்வளவு கெட்டிக்காரன் இல்லையோ"], ["ஒருவேளை நான் யாருக்குமே அவ்வளவு முக்கியமானவ இல்லையோ"]],
    ["te", ["నేను అంత తెలివైనవాడిని కాదేమో"], ["నేను ఎవరికీ అంత ముఖ్యమైనదాన్ని కాదేమో"]],
    ["kn", ["ನಾನು ಒಬ್ಬನೇ ಇದೀನಿ"], ["ಬಹುಶಃ ನಾನು ಯಾರಿಗೂ ಅಷ್ಟು ಬೇಕಾದವಳಲ್ಲ ಅನ್ಸುತ್ತೆ"]],
    ["ml", ["ചിലപ്പോ ഞാൻ അത്ര മിടുക്കനല്ലായിരിക്കും"], ["ചിലപ്പോ ഞാൻ ആർക്കും അത്ര വേണ്ടപ്പെട്ടവളല്ലായിരിക്കും"]],
  ];
  it.each(cases)("%s", (l, male, female) => {
    stub(ON);
    expect(userGenderLine(l, male)).toMatch(/HIMSELF IN THE MASCULINE/);
    expect(userGenderLine(l, female)).toMatch(/HERSELF IN THE FEMININE/);
    expect(userGenderLine(l, ["ok thanks"])).toBe("");
  });
  it("Dravidian 'she' about a friend is not the person's own gender (needs 'I' in the sentence)", () => {
    stub(ON);
    expect(userGenderLine("kn", ["ಅದೇ ದಿನ ಅವಳು ಬೇರೆಯವರ ಜೊತೆ stories ಹಾಕಿದ್ಳು"])).toBe("");
    expect(userGenderLine("ta", ["அவ முக்கியமானவ"])).toBe("");
  });
  it("Odia shows no gender — no line", () => {
    stub(ON);
    expect(userGenderLine("or", ["ମୁଁ ବହୁତ ଥକି ଯାଇଛି"])).toBe("");
  });
});

describe("mood words — that language only", () => {
  it("each language catches an everyday line with no feeling word, and not a plain one", () => {
    stub(ON);
    const hit: Record<string, string> = { mr: "झोपच लागत नाहीये", pa: "ਰਾਤ ਨੂੰ ਨੀਂਦ ਨਹੀਂ ਆਉਂਦੀ", gu: "ઊંઘ જ નથી આવતી", or: "ରାତିରେ ନିଦ ହେଉନି", ur: "رات کو نیند نہیں آتی", ta: "தூக்கமே வரல", te: "నిద్ర పట్టట్లేదు", kn: "ನಿದ್ದೆನೇ ಬರ್ತಿಲ್ಲ", ml: "ഉറക്കം വരുന്നില്ല" };
    const plain: Record<string, string> = { mr: "आज मी मित्रांसोबत चित्रपट पाहिला", pa: "ਅੱਜ ਮੈਂ ਦੋਸਤਾਂ ਨਾਲ ਫ਼ਿਲਮ ਵੇਖੀ", gu: "આજે હું મિત્રો સાથે ફિલ્મ જોવા ગયો", or: "ଆଜି ମୁଁ ସାଙ୍ଗମାନଙ୍କ ସହ ସିନେମା ଦେଖିଲି", ur: "آج میں نے دوستوں کے ساتھ فلم دیکھی", ta: "இன்னைக்கு friends கூட படம் பார்த்தேன்", te: "ఈరోజు friends తో సినిమా చూశా", kn: "ಇವತ್ತು friends ಜೊತೆ ಸಿನಿಮಾ ನೋಡಿದೆ", ml: "ഇന്ന് friends-ന്റെ കൂടെ സിനിമ കണ്ടു" };
    for (const l of S2) {
      expect(moodPhrase(hit[l]!, l)).toBe(true);
      expect(moodPhrase(plain[l]!, l)).toBe(false);
      expect(noStoryMoment(hit[l]!, undefined, l)).toBe(true);
    }
  });
  it("a Marathi phrase never changes Hindi (same script)", () => {
    stub(ON);
    expect(moodPhrase("झोपच लागत नाहीये", "hi")).toBe(false);
    expect(moodPhrase("झोपच लागत नाहीये")).toBe(false);
  });
});

describe("prompt lines", () => {
  it.each(S2)("%s: own wrong-phrase list, general-truth examples, no English fallback", (l) => {
    stub(ON);
    expect(natural2Line(l)).toMatch(/NATIVE SPEAKER/);
    expect(freshShapeLine(l)).not.toContain("'Sometimes …'");
  });
  it("filler already used in this chat is named", () => {
    stub(ON);
    expect(usedCrutches(["கவலைப்படாதீங்க, இது சகஜம் தான்."], "ta")).toContain("… சகஜம் / சாதாரணம்");
    expect(usedCrutches(["سچ کہوں تو یہ بہت بھاری ہے۔"], "ur")).toContain("سچ کہوں تو");
  });
  it("no 'say' example uses the intimate 'you' (the default is the polite one)", () => {
    const intimate: Record<string, RegExp> = {
      mr: /(?<![\u0900-\u097F])(?:तू|तुला|तुझा|तुझी|तुझं|तुझ्या)(?![\u0900-\u097F])|घेऊ नकोस|सांग ना|बघ(?![\u0900-\u097F])/u,
      pa: /(?<![\u0A00-\u0A7F])(?:ਤੂੰ|ਤੈਨੂੰ|ਤੇਰਾ|ਤੇਰੀ)(?![\u0A00-\u0A7F])/u,
      gu: /(?<![\u0A80-\u0AFF])(?:તું|તને|તારો|તારી|તારું)(?![\u0A80-\u0AFF])/u,
      ta: /(?<![\u0B80-\u0BFF])(?:நீ|உனக்கு|உன்)(?![\u0B80-\u0BFF])/u,
      te: /(?<![\u0C00-\u0C7F])(?:నువ్వు|నీకు|నిన్ను)(?![\u0C00-\u0C7F])/u,
      kn: /(?<![\u0C80-\u0CFF])(?:ನೀನು|ನಿನಗೆ|ನಿನ್ನ)(?![\u0C80-\u0CFF])/u,
      ur: /(?<![\u0600-\u06FF])(?:تجھے|تیرا|تیری)(?![\u0600-\u06FF])/u,
    };
    stub(ON);
    for (const [l, re] of Object.entries(intimate)) {
      const says = [...natural2Line(l).matchAll(/say: ([^)]*)\)/gu)].map((m) => m[1]).join(" | ");
      expect(says, l).not.toMatch(re);
    }
  });
});

describe("te spelling (25 Dec review of 39 Telugu test replies)", () => {
  const on = () => { vi.stubEnv("IMOTARA_REPLY_NATURAL2", "on"); vi.stubEnv("IMOTARA_REPLY_QUALITY_LANGS", "te"); };
  it.each([
    ["ఎం జరుగుతోంది మీకు?", "ఏం జరుగుతోంది మీకు?"],
    ["మీరు దైర్యంగా ముందుకొచ్చారు.", "మీరు ధైర్యంగా ముందుకొచ్చారు."],
    ["మాట్లడుకోవాలంటే చెప్పండి.", "మాట్లాడుకోవాలంటే చెప్పండి."],
    ["మళ్లీ అదే జరుగితే అలసటగా ఉంటుంది.", "మళ్లీ అదే జరిగితే అలసటగా ఉంటుంది."],
    ["ఎంతగా అలోచించి చెప్పినా.", "ఎంతగా ఆలోచించి చెప్పినా."],
    ["ఇప్పు మీకు ఏం కావాలో చెప్పండి.", "ఇప్పుడు మీకు ఏం కావాలో చెప్పండి."],
    ["ఏదైనా చెప్పాలనిపిస్తే చెప్పండి, నేను వినిపిస్తా.", "ఏదైనా చెప్పాలనిపిస్తే చెప్పండి, నేను వింటా."],
    ["మిమ్మల్ని నువ్వు బలవంతంగా తిప్పుకోకండి.", "మిమ్మల్ని మీరు బలవంతంగా తిప్పుకోకండి."],
  ])("%s", (a, b) => { on(); expect(fixTeluguSpelling(a, "te", ["అమ్మతో మళ్ళీ గొడవ అయింది"])).toBe(b); });
  it("the reflexive pair follows the person's own level (నీతో ⇒ నువ్వు)", () => {
    on();
    expect(fixTeluguSpelling("మీకు నువ్వు గుర్తు చేయ్.", "te", ["నీతో మాట్లాడాక బెటర్ అనిపించింది"])).toBe("నీకు నువ్వు గుర్తు చేయ్.");
  });
  it("correct words and quotes stay; other languages untouched; off before Telugu is listed", () => {
    on();
    for (const t of ["ఏం జరిగింది?", "ఇప్పుడు చెప్పండి.", "నేను వింటాను.", "ఎంత బాగుంది"]) expect(fixTeluguSpelling(t, "te", [])).toBe(t);
    expect(fixTeluguSpelling("'ఎం చేయాలి' అని అడిగారు.", "te", [])).toBe("'ఎం చేయాలి' అని అడిగారు.");
    expect(fixTeluguSpelling("ఎం", "kn", [])).toBe("ఎం");
    vi.stubEnv("IMOTARA_REPLY_QUALITY_LANGS", "en,bn,hi");
    expect(fixTeluguSpelling("ఎం జరిగింది?", "te", [])).toBe("ఎం జరిగింది?");
  });
});
