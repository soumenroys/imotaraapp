// Stage 3 of reply quality (25 Dec 2026): the ten foreign languages fr es de pt ru ar he zh ja id. Every part is OFF
// until the language is in IMOTARA_REPLY_QUALITY_LANGS — then: "?" / "؟" / "？" only where a sentence is plainly a
// question (Spanish gets its "¿"), our own slip to the FORMAL "you" named (Chinese 您 fixed), the person's gender
// named, everyday mood words, and French tu / Russian ты / Chinese 你 as the start.
import { afterEach, describe, expect, it, vi } from "vitest";
import { fixFinalReply, fixQuestionMarks, intimateSlipLine, natural2Line, round2FinalLines, usedCrutches, userGenderLine, freshShapeLine } from "@/lib/imotara/replyRound2";
import { knowFinalLines, moodPhrase, noStoryMoment } from "@/lib/imotara/replyKnow";
import { addressLevelLine } from "@/lib/imotara/addressLevel";

const S3 = ["fr", "es", "de", "pt", "ru", "ar", "he", "zh", "ja", "id"] as const;
const ON = { IMOTARA_REPLY_NATURAL2: "on", IMOTARA_REPLY_QUALITY_LANGS: "en,bn,hi,mr,ur,te,pa,ml," + S3.join(",") };
// what production has today (stage 2 partly listed, no foreign language)
const LIVE = { IMOTARA_REPLY_NATURAL2: "on", IMOTARA_REPLY_QUALITY_LANGS: "en,bn,hi,mr,ur,te,pa,ml" };
afterEach(() => vi.unstubAllEnvs());
const stub = (env: Record<string, string>) => { for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v); };

// [lang, [sentence, expected], NOT a question (unchanged)]
const Q: readonly [string, [string, string][], string[]][] = [
  ["fr", [["Comment tu te sens ce soir.", "Comment tu te sens ce soir?"], ["Est-ce que tu as pu dormir un peu.", "Est-ce que tu as pu dormir un peu?"], ["Veux-tu qu'on en parle.", "Veux-tu qu'on en parle?"]],
    ["Quand je suis fatigué, je dors.", "Quelle galère.", "Je sais pas pourquoi elle a fait ça.", "Tu as fait de ton mieux.", "Tu veux bien faire, je sais."]],
  ["es", [["Qué tal el examen.", "¿Qué tal el examen?"], ["Cómo te sientes ahora.", "¿Cómo te sientes ahora?"], ["Y tú, ¿qué piensas.", "Y tú, ¿qué piensas?"], ["Te entiendo. ¿Cómo estás.", "Te entiendo. ¿Cómo estás?"]],
    ["Qué duro lo que estás pasando.", "¡Qué pena.", "No sé qué hacer.", "Cómo te entiendo.", "Cuando estés lista, me cuentas.", "Has hecho todo lo que podías."]],
  ["de", [["Wie geht es dir damit.", "Wie geht es dir damit?"], ["Hast du heute etwas geschlafen.", "Hast du heute etwas geschlafen?"]],
    ["Was für ein Tag.", "Was du beschreibst, klingt echt hart.", "Wie gesagt, du bist nicht allein.", "Kann ich gut verstehen.", "Klingt echt anstrengend."]],
  ["pt", [["Como você está se sentindo agora.", "Como você está se sentindo agora?"], ["Que tal tentar dormir um pouco.", "Que tal tentar dormir um pouco?"]],
    ["Que pena que ela fez isso.", "Como você disse, foi um dia pesado.", "O que você sente é normal.", "É difícil, né.", "Quer dizer, faz sentido."]],
  ["ru", [["Как ты сейчас.", "Как ты сейчас?"], ["Что тебе больше всего мешает.", "Что тебе больше всего мешает?"], ["Помогло ли тебе это.", "Помогло ли тебе это?"]],
    ["Не знаю, что сказать.", "Что-то мне подсказывает, что ты устал.", "Вряд ли это твоя вина.", "Что ты чувствуешь — это нормально.", "Ты сделал всё, что мог."]],
  ["ar", [["كيف حالك اليوم.", "كيف حالك اليوم؟"], ["هل نمت شوي.", "هل نمت شوي؟"], ["عامل إيه.", "عامل إيه؟"], ["كيف حالك?", "كيف حالك؟"]],
    ["ما في شي يدعو للخجل.", "إن شاء الله بكرة أحسن.", "شو حلو هالخبر.", "أنا معك."]],
  ["he", [["מה שלומך היום.", "מה שלומך היום?"], ["איך עבר עליך היום.", "איך עבר עליך היום?"], ["דיברת איתה מאז, נכון.", "דיברת איתה מאז, נכון?"]],
    ["איזה כיף.", "מה שקרה זה לא באשמתך.", "מה פתאום, זה לא נכון.", "אני פה."]],
  ["zh", [["你还好吗。", "你还好吗？"], ["要不要先休息一下。", "要不要先休息一下？"], ["你现在在想什么呢。", "你现在在想什么呢？"], ["嗯，我懂。你还好吗。", "嗯，我懂。你还好吗？"], ["你还好吗?", "你还好吗？"]],
    ["我在呢。", "什么都别想了，先睡吧。", "不知道为什么，就是很难受。", "试试吧。", "我也是呢。", "谁也不想这样。"]],
  ["ja", [["どうしたの。", "どうしたの？"], ["今日はどうする。", "今日はどうする？"], ["なんで。", "なんで？"]],
    ["大丈夫ですか。", "いつも頑張ってるよね。", "何も悪くないよ。", "ちょっと休もうかな。", "あいつ。"]],
  ["id", [["Gimana perasaan kamu sekarang.", "Gimana perasaan kamu sekarang?"], ["Mau cerita.", "Mau cerita?"], ["Kamu udah berusaha keras, kan.", "Kamu udah berusaha keras, kan?"]],
    ["Apa pun yang terjadi, aku di sini.", "Kapan-kapan kita ngobrol lagi ya.", "Makasih ya.", "Mau gimana lagi.", "Kamu nggak kenapa-kenapa."]],
];

describe("stage 3 is OFF until the language is listed", () => {
  it.each(S3)("%s: nothing changes with the live list", (l) => {
    stub(LIVE);
    const t = "Comment tu te sens. Qué tal. 您好，你还好吗。 كيف حالك. どうしたの。 Gimana kamu. Как ты.";
    expect(fixFinalReply(t, l, [], false)).toBe(t);
    expect(userGenderLine(l, ["Je suis épuisée", "Estoy cansada", "Я так устала", "أنا تعبانة", "אני עייפה", "obrigada"])).toBe("");
    expect(moodPhrase("j'en peux plus no puedo más не могу сосредоточиться ما نمت 集中できない 集中不了 nggak bisa fokus", l)).toBe(false);
    expect(intimateSlipLine(l, ["N'hésitez pas. 您好. Anda."], ["hey"])).toBe(""); // only reached through round2FinalLines (gated) anyway
    expect(round2FinalLines({ lang: l, isCrisisAdjacent: false, isClosureIntent: false, noStoryOffered: true, isLightChat: false, isLightCasual: false, lastHasEmotion: true, depth: "moderate", userTurnCount: 3 })).toBe("");
    expect(knowFinalLines({ lang: l, lastUserMsg: "x", isCrisisAdjacent: false, isClosureIntent: false, isLightCasual: false, userTurnCount: 3, assistantTexts: [], lastHasEmotion: true }, { ...LIVE, IMOTARA_REPLY_MOVE: "on" })).toBe("");
  });
  it("fr / ru / zh keep today's vous / вы / 您 start until listed; tu / ты / 你 after", () => {
    stub(LIVE);
    expect(addressLevelLine("fr", [])).toContain("'vous'");
    expect(addressLevelLine("ru", [])).toContain("'вы'");
    expect(addressLevelLine("zh", [])).toContain("'您'");
    vi.unstubAllEnvs(); stub(ON);
    expect(addressLevelLine("fr", [], { noIntimateSlip: true })).toContain("'tu'");
    expect(addressLevelLine("fr", [], { noIntimateSlip: true })).toContain("dis-moi");
    expect(addressLevelLine("ru", [], { noIntimateSlip: true })).toContain("'ты'");
    expect(addressLevelLine("ru", [], { noIntimateSlip: true })).toContain("расскажи");
    expect(addressLevelLine("zh", [], { noIntimateSlip: true })).toContain("'你'");
    expect(addressLevelLine("es", [], { noIntimateSlip: true })).toContain("cuéntame");
    // the person's own level still wins
    expect(addressLevelLine("fr", [{ role: "user", content: "Pouvez-vous m'aider ? Votre avis compte." }], { noIntimateSlip: true })).toContain("'vous'");
    expect(addressLevelLine("ru", [{ role: "user", content: "Вы можете мне помочь?" }], { noIntimateSlip: true })).toContain("'вы'");
  });
  it("our own reply in vous / Sie is not followed when the person never used it (round 2 only)", () => {
    stub(ON);
    const msgs = [{ role: "user", content: "salut" }, { role: "assistant", content: "Bonjour, comment allez-vous ? Votre journée ?" }];
    expect(addressLevelLine("fr", msgs, { noIntimateSlip: true })).toContain("'tu'");
    const de = [{ role: "user", content: "hey" }, { role: "assistant", content: "Hallo, wie geht es Ihnen heute?" }];
    expect(addressLevelLine("de", de, { noIntimateSlip: true })).toContain("'du'");
    expect(addressLevelLine("de", de)).toContain("'Sie'"); // without round 2: as today
  });
});

describe("question marks (precision first)", () => {
  it.each(Q)("%s", (l, yes, no) => {
    stub(ON);
    for (const [s, want] of yes) expect(fixFinalReply(s, l, [], false), s).toBe(want);
    for (const s of no) expect(fixFinalReply(s, l, [], false), s).toBe(s);
  });
  it("Spanish never doubles '¿' and keeps '¡…!'", () => {
    stub(ON);
    expect(fixQuestionMarks("¿Cómo estás?", "es")).toBe("¿Cómo estás?");
    expect(fixQuestionMarks("¡Qué bien! ¿Y tú.", "es")).toBe("¡Qué bien! ¿Y tú?");
  });
  it("the '¿' / '؟' / '？' rules never reach another language", () => {
    stub(ON);
    expect(fixQuestionMarks("How are you doing today.", "en")).toBe("How are you doing today?");
    expect(fixQuestionMarks("كيف حالك?", "ur")).toBe("كيف حالك?");
    expect(fixQuestionMarks("你还好吗?", "en")).toBe("你还好吗?");
  });
  it("never on a crisis turn", () => {
    stub(ON);
    for (const [l, s] of [["fr", "Comment tu te sens."], ["zh", "您还好吗。"], ["ar", "كيف حالك."]] as const) expect(fixFinalReply(s, l, [], true)).toBe(s);
    expect(round2FinalLines({ lang: "fr", isCrisisAdjacent: true, isClosureIntent: false, noStoryOffered: true, isLightChat: false, isLightCasual: false, lastHasEmotion: true, depth: "deep", userTurnCount: 3, assistantTexts: ["N'hésitez pas."], userTexts: ["Je suis épuisée"] })).toBe("");
  });
});

describe("our own slip to the formal 'you'", () => {
  it("named for the next reply — not for a plural 'vous' / 'вы с ней', not when the person uses it", () => {
    stub(ON);
    expect(intimateSlipLine("fr", ["N'hésitez pas à revenir."], ["salut ça va"])).toContain("tu only");
    expect(intimateSlipLine("fr", ["Vous vous êtes disputées ?"], ["ma meilleure amie m'a oubliée"])).toBe("");
    expect(intimateSlipLine("fr", ["Dites-moi tout."], ["Bonjour, vous pouvez m'aider ?"])).toBe("");
    expect(intimateSlipLine("ru", ["Расскажите, что случилось."], ["привет"])).toContain("ты only");
    expect(intimateSlipLine("ru", ["Вы с ней давно дружите?"], ["привет"])).toBe("");
    expect(intimateSlipLine("es", ["No se preocupe, todo pasa."], ["hola"])).toContain("tú");
    expect(intimateSlipLine("de", ["Erzählen Sie mir mehr."], ["hey"])).toContain("du only");
    expect(intimateSlipLine("de", ["Sie hat dich vergessen."], ["hey"])).toBe(""); // "she"
    expect(intimateSlipLine("id", ["Anda tidak sendirian."], ["aku capek"])).toContain("aku + kamu");
    expect(intimateSlipLine("zh", ["您今天怎么样？"], ["我好累"])).toContain("你 only");
  });
  it("Chinese 您 ⇒ 你 in this reply — never when the person uses 您, quotes untouched", () => {
    stub(ON);
    expect(fixFinalReply("您好，您今天怎么样？", "zh", [], false)).toBe("你好，你今天怎么样？");
    expect(fixFinalReply("您好，您今天怎么样？", "zh", ["您好，我想聊聊"], false)).toBe("您好，您今天怎么样？");
    expect(fixFinalReply("她说「您好」。你呢？", "zh", [], false)).toBe("她说「您好」。你呢？");
    // the other languages are only named, never changed in the text
    expect(fixFinalReply("N'hésitez pas à revenir.", "fr", [], false)).toBe("N'hésitez pas à revenir.");
  });
});

describe("the person's gender, from their own words", () => {
  const cases: [string, string[], string[], string[]][] = [
    ["fr", ["Je suis tellement épuisé ce soir"], ["Je suis trop crevée"], ["Elle est fatiguée", "Ma sœur est épuisée"]],
    ["es", ["Estoy muy cansado"], ["Me siento tan sola"], ["Ella estaba cansada", "Solo quiero dormir"]],
    ["pt", ["Tô muito cansado"], ["Obrigada, tô mais tranquila"], ["Ela ficou chateada"]],
    ["ru", ["Я так устал сегодня"], ["Я вчера сидела до двух"], ["Она устала", "я люблю футбол"]],
    ["ar", ["أنا تعبان كتير"], ["أنا تعبانة جدًا"], ["صاحبتي زعلانة مني"]],
    ["he", ["אני ממש עייף"], ["לא יודעת מה לעשות"], ["היא כועסת עליי", "צריך לנסות לישון", "יודעת מה, עזבי"]],
    ["de", ["Ich bin halt der Einzige, der das nicht kann"], ["Ich bin die Einzige in meiner Klasse"], ["Ich bin so müde", "Meine beste Freundin ist sauer"]],
  ];
  it.each(cases)("%s (and 'my friend is …' never counts)", (l, male, female, neither) => {
    stub(ON);
    expect(userGenderLine(l, male)).toMatch(/MASCULINE|A MAN/);
    expect(userGenderLine(l, female)).toMatch(/FEMININE|A WOMAN/);
    for (const n of neither) expect(userGenderLine(l, [n]), n).toBe("");
    expect(userGenderLine(l, ["ok thanks"])).toBe("");
  });
  it("Chinese / Japanese / Indonesian show no gender — no line", () => {
    stub(ON);
    expect(userGenderLine("zh", ["我一个女生好累"])).toBe("");
    expect(userGenderLine("ja", ["あたし疲れた"])).toBe("");
    expect(userGenderLine("id", ["aku cewek, capek banget"])).toBe("");
  });
});

describe("mood words — that language only", () => {
  const hit: Record<string, string> = { fr: "J'arrive pas à me concentrer", es: "No me acuerdo de nada", de: "Ich kann mich nicht konzentrieren", pt: "Não aguento mais", ru: "Голова не варит", ar: "ما نمت طول الليل", he: "אין לי כוח לכלום", zh: "我完全集中不了", ja: "全然集中できない", id: "Aku nggak bisa fokus" };
  const plain: Record<string, string> = { fr: "Aujourd'hui j'ai vu un film avec des amis", es: "Hoy vi una película con amigos", de: "Heute war ich mit Freunden im Kino", pt: "Hoje vi um filme com amigos", ru: "Сегодня смотрел фильм с друзьями", ar: "اليوم شفت فيلم مع أصحابي", he: "היום ראיתי סרט עם חברים", zh: "今天和朋友看了电影", ja: "今日は友達と映画を見た", id: "Hari ini aku nonton film sama teman" };
  it.each(S3)("%s", (l) => {
    stub(ON);
    expect(moodPhrase(hit[l]!, l)).toBe(true);
    expect(moodPhrase(plain[l]!, l)).toBe(false);
    expect(noStoryMoment(hit[l]!, undefined, l)).toBe(true);
  });
  it("a foreign phrase never changes en / hi / another language", () => {
    stub(ON);
    expect(moodPhrase("J'arrive pas à me concentrer", "en")).toBe(false);
    expect(moodPhrase("我完全集中不了", "hi")).toBe(false);
    expect(moodPhrase("Голова не варит", "fr")).toBe(false);
  });
});

describe("prompt lines", () => {
  it.each(S3)("%s: own wrong-phrase list, general-truth examples, the moment named by the model", (l) => {
    stub(ON);
    expect(natural2Line(l)).toMatch(/NATIVE SPEAKER/);
    expect(freshShapeLine(l)).not.toContain("'Sometimes …'");
    expect(knowFinalLines({ lang: l, lastUserMsg: "x", isCrisisAdjacent: false, isClosureIntent: false, isLightCasual: false, userTurnCount: 3, assistantTexts: [], lastHasEmotion: true }, { ...ON, IMOTARA_REPLY_MOVE: "on" })).toContain("first see which ONE of these fits");
  });
  it("question-mark lines for ar / zh / ja / es (only once listed)", () => {
    stub(LIVE);
    expect(freshShapeLine("ar")).not.toContain("'؟'");
    vi.unstubAllEnvs(); stub(ON);
    expect(freshShapeLine("ar")).toContain("'؟'");
    expect(freshShapeLine("zh")).toContain("'？'");
    expect(freshShapeLine("ja")).toContain("'？'");
    // 25 Dec review: casual yes/no questions with no question word ended with '。' (…タイミングあった。 / …進めた。) —
    // examples are deliberately not those test sentences.
    expect(freshShapeLine("ja")).toMatch(/yes\/no question often has no question word/);
    expect(freshShapeLine("ja")).not.toMatch(/タイミングあった|進めた/);
    expect(freshShapeLine("es")).toContain("'¿'");
    expect(freshShapeLine("fr")).not.toContain("'¿'");
  });
  it("filler / echo / stock cheering already used in this chat is named (加油 / 頑張って / Semangat)", () => {
    stub(LIVE);
    expect(usedCrutches(["加油！你可以的。"], "zh")).toEqual([]);
    vi.unstubAllEnvs(); stub(ON);
    expect(usedCrutches(["加油！你可以的。"], "zh").join(" ")).toContain("加油");
    expect(usedCrutches(["頑張ってね！"], "ja").join(" ")).toContain("頑張って");
    expect(usedCrutches(["ずっと頑張ってたんだね。"], "ja")).toEqual([]);
    expect(usedCrutches(["Semangat ya!"], "id").join(" ")).toContain("Semangat");
    expect(usedCrutches(["Franchement, c'est dur."], "fr")).toContain("Franchement / Honnêtement / En vrai");
    expect(usedCrutches(["Если честно, это тяжело."], "ru")).toContain("Честно говоря / Реально / Действительно");
    expect(usedCrutches(["بصراحة، هذا صعب."], "ar")).toContain("بصراحة / في الحقيقة / فعلًا");
    expect(usedCrutches(["A veces pasa."], "es")).toContain("A veces");
  });
  it("no 'say' example uses the wrong 'you' (fr tu · es tú · de du · ru ты · zh 你 · id kamu · pt você · ja no あなた · ar / he gender-neutral)", () => {
    const wrong: Record<string, RegExp> = {
      fr: /(?<!\p{L})(?:vous|votre|vos)(?!\p{L})/iu,
      es: /(?<!\p{L})(?:usted|cuénteme|dígame|se preocupe|cuídese|le entiendo)(?!\p{L})/iu,
      de: /(?<!\p{L})(?:Sie|Ihnen|Ihr|Ihre|Du|Dich|Dein)(?!\p{L})/u,
      ru: /(?<!\p{L})(?:вы|вас|вам|ваш\p{L}*|\p{L}+(?:ите|йте))(?!\p{L})/iu,
      zh: /您|亲/u,
      id: /(?<!\p{L})(?:Anda|saya)(?!\p{L})/iu,
      pt: /(?<!\p{L})(?:o senhor|a senhora|estás|tens)(?!\p{L})/iu,
      ja: /あなた|貴方|君(?=[はがをにの])|お前|させていただ|でございま/u,
      ar: /(?<![\p{L}\p{M}])(?:إنتي|انتي|إنت|انت|حاولي|حاول|تشعرين|موجود|موجودة|مبسوط|مبسوطة|تعبان|تعبانة)(?![\p{L}\p{M}])/u,
      he: /(?<![\p{L}])(?:אתה|תנסה|תנסי|מבין|מבינה|ספר|ספרי|אל תדאג|אל תדאגי)(?![\p{L}])/u,
    };
    stub(ON);
    for (const [l, re] of Object.entries(wrong)) {
      const says = [...natural2Line(l).matchAll(/say: ([^)]*)\)/gu)].map((m) => m[1]).join(" | ");
      expect(says.length, l).toBeGreaterThan(40);
      expect(says, l).not.toMatch(re);
    }
  });
});

describe("25 Dec paid test — statements that must NOT get a question mark", () => {
  const env = { IMOTARA_REPLY_NATURAL2: "on", IMOTARA_REPLY_QUALITY_LANGS: "all" } as const;
  it.each([
    ["zh", "你心里是不是有点凉，明明是最好的朋友，却连句生日快乐都没说，这种落差感真的挺难受的。"],
    ["zh", "现在可以先不用逼自己做决定，等心里不那么堵了，再看要不要理她。"],
    ["zh", "其实，有时候人陷在这种“是不是我本来就不那么重要”里，会越来越自我怀疑。"],
    ["ru", "Она уехала в чужую страну, не зная, увидит ли их снова, хотя ей было страшно."],
    ["ru", "Наверное, сейчас кажется — а важны ли вы вообще кому-то, особенно после 8 лет дружбы."],
    ["he", "מה שעשו לו היה אמיתי; מה שבחר לעשות אחר כך היה שלו."],
    ["he", "איזה באסה זה לראות שהיא חוגגת עם אחרים בדיוק ביום שלך."],
    ["he", "איזו אכזבה, אחרי שמונה שנים ביחד, זה באמת לא מובן מאליו להרגיש ככה."],
    ["he", "איזה כיף לשמוע שזה עזר אפילו קצת."],
  ])("%s: %s", (lang, line) => {
    const prev = { ...process.env };
    Object.assign(process.env, env);
    try { expect(fixFinalReply(line, lang, ["..."], false, env as any)).toBe(line); } finally { process.env = prev; }
  });
  it("real questions still get one", () => {
    const prev = { ...process.env };
    Object.assign(process.env, env);
    try {
      expect(fixFinalReply("要不要先休息一下。", "zh", ["..."], false, env as any)).toBe("要不要先休息一下？");
      expect(fixFinalReply("Хочешь ли ты об этом поговорить.", "ru", ["..."], false, env as any)).toBe("Хочешь ли ты об этом поговорить?");
      expect(fixFinalReply("מה שלומך היום.", "he", ["..."], false, env as any)).toBe("מה שלומך היום?");
      expect(fixFinalReply("איזה מקצוע הכי קשה לך עכשיו.", "he", ["..."], false, env as any)).toBe("איזה מקצוע הכי קשה לך עכשיו?");
    } finally { process.env = prev; }
  });
});

describe("ja: 'それとも…。' is the second half of a question (25 Dec paid test, every run)", () => {
  it.each([
    ["なんか頭がぼーっとしてた感じ？それとも気が散ることが多かった。", "なんか頭がぼーっとしてた感じ？それとも気が散ることが多かった？"],
    ["今、何か言いたい気持ちある？それとも、ただこの気持ちのままでいたい。", "今、何か言いたい気持ちある？それとも、ただこの気持ちのままでいたい？"],
    ["疲れてる？それとも何もやる気が出なくて空っぽな感じ。", "疲れてる？それとも何もやる気が出なくて空っぽな感じ？"],
    ["ぶっちゃけ今、どうしたい気分。", "ぶっちゃけ今、どうしたい気分？"],
  ])("%s", (inp, out) => {
    stub(ON);
    expect(fixQuestionMarks(inp, "ja")).toBe(out);
  });
  it("statements stay statements", () => {
    stub(ON);
    for (const s of ["今は無理して関わらなくていいと思うよ。", "ちょっと楽になったって聞けてホッとしたよ。", "それはそうなるよね。"]) expect(fixQuestionMarks(s, "ja")).toBe(s);
  });
  it("not before Japanese is on the tested list", () => {
    stub(LIVE);
    expect(fixQuestionMarks("疲れてる？それとも眠い感じ。", "ja")).toBe("疲れてる？それとも眠い感じ。");
  });
});
