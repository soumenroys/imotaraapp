import { describe, it, expect } from "vitest";
import { arabicDialect, AR_DIALECT_LINE } from "@/lib/imotara/arDialect";
import { round2FinalLines } from "@/lib/imotara/replyRound2";

const EGY_CHATS: Record<string, string[]> = {"B_exam_stress": ["مش قادر أركز في أي حاجة النهارده", "الامتحانات هتبدأ الأسبوع الجاي ولسه ما خلصتش نص المنهج", "حاسس إن كل اللي في الفصل سابقيني بمراحل", "أهلي كل شوية يسألوني عن الدرجات", "ذاكرت امبارح لحد الساعة 2 ومش فاكر أي حاجة برضه", "يمكن أنا بس مش ذكي كفاية", "طيب هجرب ده. أعمل إيه النهارده بالليل؟", "شكرًا، ده فعلًا ساعدني شوية"], "D_hurt_anger": ["أعز صاحبة ليا ما قالتليش حتى كل سنة وانتي طيبة في عيد ميلادي", "إحنا صحاب بقالنا 8 سنين. بجد أنا متغاظة منها أوي", "وفي نفس اليوم نزّلت ستوريز مع ناس تانيين", "يمكن أنا مش مهمة أوي لحد أصلًا", "مش حاسة إني عايزة أكلمها خالص دلوقتي", "مش عارفة، أعمل إيه؟", "طيب. الكلام معاك ريّحني شوية، شكرًا"], "N_mother_job": ["اتخانقت مع ماما تاني", "كل شوية تقولي سيبي الشغل وارجعي البيت", "أنا بحب شغلي هنا، بس هي مش بتسمع خالص. تعبت من الشرح", "يمكن أنا بنت وحشة", "طيب... هكلمها يوم الحد. الكلام ريحني شوية"]};

describe("Arabic dialect of the person (25 Dec: Egyptian chats got Levantine / Gulf words)", () => {
  it("Egyptian lines from the test chats read as Egyptian by turn 2", () => {
    expect(arabicDialect(["مش قادر أركز في أي حاجة النهارده", "الامتحانات هتبدأ الأسبوع الجاي"])).toBe("egy");
    expect(arabicDialect(["أعز صاحبة ليا ما قالتليش", "بجد أنا متغاظة منها أوي"])).toBe("egy");
  });
  it("Levantine and Gulf", () => {
    expect(arabicDialect(["شو بدي أعمل؟ هيك ما بقدر كمل"])).toBe("lev");
    expect(arabicDialect(["شلونك؟ الحين تعبان وايد"])).toBe("gulf");
  });
  it("plain MSA or one word ⇒ no line", () => {
    expect(arabicDialect(["أشعر بالتعب الشديد اليوم ولا أستطيع النوم"])).toBe(null);
    expect(arabicDialect([""])).toBe(null);
  });
  it("turn 1: one clear word is enough when nothing points elsewhere", () => {
    expect(arabicDialect(["تعبان أوي"])).toBe("egy");
    expect(arabicDialect(["أعز صاحبة ليا ما قالتليش حتى كل سنة وانتي طيبة في عيد ميلادي"])).toBe("egy");
    expect(arabicDialect(["اتخانقت مع ماما تاني"])).toBe("egy");
    expect(arabicDialect(["شو هالنهار"])).toBe("lev");
    expect(arabicDialect(["شو؟ أوي"])).toBe(null);
  });
  it("a mixed person ⇒ no line (no clear winner)", () => {
    expect(arabicDialect(["شو بدك؟", "عايز إيه دلوقتي"])).toBe(null);
  });
  it("the final line names the person's dialect, only with the switch on, never in crisis", () => {
    const ctx = { lang: "ar", isCrisisAdjacent: false, isClosureIntent: false, isLightCasual: false, isLightChat: false, userTurnCount: 2, depth: "medium", assistantTexts: [], userTexts: ["مش قادر أركز في أي حاجة النهارده", "عايز أنام بس"] } as never;
    const on = { IMOTARA_REPLY_QUALITY_LANGS: "ar", IMOTARA_REPLY_NATURAL2: "on", IMOTARA_REPLY_AR_DIALECT: "on" };
    expect(round2FinalLines(ctx, on)).toContain(AR_DIALECT_LINE.egy);
    expect(round2FinalLines(ctx, { ...on, IMOTARA_REPLY_AR_DIALECT: "" })).not.toContain("EGYPTIAN");
    expect(round2FinalLines({ ...(ctx as object), isCrisisAdjacent: true } as never, on)).toBe("");
    expect(round2FinalLines({ ...(ctx as object), lang: "he" } as never, on)).not.toContain("EGYPTIAN");
  });
  it("all Egyptian test chats are read as Egyptian (or not yet sure) at every turn — never Levantine/Gulf", () => {
    for (const turns of Object.values(EGY_CHATS)) {
      const seen = turns.map((_, i) => arabicDialect(turns.slice(0, i + 1)));
      expect(seen.every((x) => x === null || x === "egy")).toBe(true);
      expect(seen.every((x) => x === "egy")).toBe(true);
    }
  });
});
