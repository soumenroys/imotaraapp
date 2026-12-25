import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { fixQuestionMarks } from "@/lib/imotara/replyRound2";

let prev: string | undefined;
beforeAll(() => { prev = process.env.IMOTARA_REPLY_QUALITY_LANGS; process.env.IMOTARA_REPLY_QUALITY_LANGS = "ar"; });
afterAll(() => { if (prev === undefined) delete process.env.IMOTARA_REPLY_QUALITY_LANGS; else process.env.IMOTARA_REPLY_QUALITY_LANGS = prev; });

describe("Arabic 'A or B' questions end with '؟' (25 Dec review: 4 of them ended with '.')", () => {
  it("هو … ولا … / شايفة إيه … ولا …", () => {
    expect(fixQuestionMarks("إيه أكتر حاجة وجعتك؟ هو الإهمال نفسه ولا فكرة إنك مش على بالها.", "ar")).toBe("إيه أكتر حاجة وجعتك؟ هو الإهمال نفسه ولا فكرة إنك مش على بالها؟");
    expect(fixQuestionMarks("إنتي شايفة إيه أكتر—نسيان ولا تغيّر.", "ar")).toBe("إنتي شايفة إيه أكتر—نسيان ولا تغيّر؟");
  });
  it("the 'or …' half right after a question", () => {
    expect(fixQuestionMarks("كنت هتقتنع إنه غبي؟ ولا كنت هتشوف إنه محتاج يرتاح.", "ar")).toBe("كنت هتقتنع إنه غبي؟ ولا كنت هتشوف إنه محتاج يرتاح؟");
  });
  it("ولا = 'not even' stays a statement", () => {
    const a = "ولا كلمة بتدخل براسك بعد ساعتين قدام الكتاب.";
    const b = "تفتكر ده بسيط؟ ولا كأنك قصرت في حاجة.";
    expect(fixQuestionMarks(a, "ar")).toBe(a);
    expect(fixQuestionMarks(b, "ar")).toBe(b);
  });
  it("a leading ولا not after a question stays as it is", () => {
    const t = "خدي وقتك. ولا يهمك من حد.";
    expect(fixQuestionMarks(t, "ar")).toBe(t);
  });
  it("'see which' as advice stays a statement", () => {
    const t = "وبعدها شوف إيه أبسط جزء في المنهج ممكن تبدأ فيه.";
    expect(fixQuestionMarks(t, "ar")).toBe(t);
  });
  it("embedded 'whether … or not' stays a statement", () => {
    const t = "بعدين قرري لو تحبي تكملي أو لأ.";
    expect(fixQuestionMarks(t, "ar")).toBe(t);
  });
});
