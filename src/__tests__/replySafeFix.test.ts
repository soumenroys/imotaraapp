import { describe, it, expect } from "vitest";
import { fixFinalReply, safeFixOk } from "@/lib/imotara/replyRound2";

const LIVE = "en,bn,hi,mr,ur,te,pa,ml,fr,es,de,pt,ru,ar,he,zh,ja,id";
const ON = { IMOTARA_REPLY_QUALITY_LANGS: LIVE, IMOTARA_REPLY_SAFE_FIX_LANGS: "gu,ta,kn,or", IMOTARA_REPLY_NATURAL2: "on" };
const OFF = { IMOTARA_REPLY_QUALITY_LANGS: LIVE, IMOTARA_REPLY_NATURAL2: "on" };

describe("safe code fixes for gu / ta / kn / or (IMOTARA_REPLY_SAFE_FIX_LANGS)", () => {
  it("only the four languages, only when listed", () => {
    expect(safeFixOk("gu", ON)).toBe(true);
    expect(safeFixOk("ta-IN", ON)).toBe(true);
    expect(safeFixOk("gu", OFF)).toBe(false);
    expect(safeFixOk("bn", { IMOTARA_REPLY_SAFE_FIX_LANGS: "bn" })).toBe(false);
  });

  it("switch off ⇒ replies exactly as today", () => {
    const t = "તમને શું લાગ્યું? તમારો દિવસ કેમ ગયો પછી.";
    expect(fixFinalReply(t, "gu", [], false, OFF)).toBe(t);
  });

  it("a question that ended with '.' / '।' gets '?' (25 Dec old replies)", () => {
    expect(fixFinalReply("તમને શું લાગ્યું? તમારો દિવસ કેમ ગયો પછી.", "gu", [], false, ON)).toBe("તમને શું લાગ્યું? તમારો દિવસ કેમ ગયો પછી?");
    expect(fixFinalReply("କଣ ହେଲା ଏମିତି? ଆଜି ମନ କାହିଁକି କିଛିରେ ଲାଗୁନି।", "or", [], false, ON)).toBe("କଣ ହେଲା ଏମିତି? ଆଜି ମନ କାହିଁକି କିଛିରେ ଲାଗୁନି?");
    expect(fixFinalReply("நீங்க ஏற்கனவே அவரோட பேசினீங்கலா, இல்லையா.", "ta", [], false, ON)).toBe("நீங்க ஏற்கனவே அவரோட பேசினீங்கலா, இல்லையா?");
  });

  it("Odia 'see whether … or not' stays a statement; the next sentence is still fixed", () => {
    const t = "ତା’ପରେ ଦେଖିବ ଚିନ୍ତା ହାଲୁକା ହେଲା କି ନାହିଁ। ତୁମେ କହିଦେବୁ କି।";
    expect(fixFinalReply(t, "or", [], false, ON)).toBe("ତା’ପରେ ଦେଖିବ ଚିନ୍ତା ହାଲୁକା ହେଲା କି ନାହିଁ। ତୁମେ କହିଦେବୁ କି?");
  });

  it("a stray intimate object form in a polite reply is fixed", () => {
    expect(fixFinalReply("ମନ ଭିତରେ ତୋର ଆଶା ଥିଲା। ତୁମେ ତାଙ୍କୁ କହିଛ?", "or", [], false, ON)).toBe("ମନ ଭିତରେ ତୁମର ଆଶା ଥିଲା। ତୁମେ ତାଙ୍କୁ କହିଛ?");
  });

  it("a reply that is itself in the intimate 'you' is left alone (no half-and-half)", () => {
    const t = "சரி, நீ நினைச்சவங்க உன் birthday-யில் wish கூட சொல்லல.";
    expect(fixFinalReply(t, "ta", [], false, ON)).toBe(t);
  });

  it("the person uses the intimate form ⇒ mirroring stays", () => {
    const t = "ମନ ଭିତରେ ତୋର ଆଶା ଥିଲା।";
    expect(fixFinalReply(t, "or", ["ତୋର କଥା ଶୁଣିବାକୁ ଭଲ ଲାଗେ"], false, ON)).toBe(t);
  });

  it("never in a crisis reply", () => {
    const t = "તમારો દિવસ કેમ ગયો પછી.";
    expect(fixFinalReply(t, "gu", [], true, ON)).toBe(t);
  });

  it("listed languages behave exactly as before", () => {
    expect(fixFinalReply("कैसे हो.", "hi", [], false, ON)).toBe("कैसे हो?");
    expect(fixFinalReply("Comment ça va.", "fr", [], false, ON)).toBe("Comment ça va.");
  });
});
