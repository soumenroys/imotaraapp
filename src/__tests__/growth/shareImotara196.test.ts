import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { SHARE_COPY, SHARE_URL, isThanks, shareCopy, shareMessage, shouldOfferShare } from "@/lib/growth/shareImotara";
import { FUNNEL_STEPS } from "@/lib/analytics/visitTally";

const LANGS = ["en", "bn", "hi", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"];

describe("#196 Share Imotara — words", () => {
  it("all 22 languages, every string filled, the link slot in the friend's message", () => {
    for (const l of LANGS) {
      const c = SHARE_COPY[l];
      expect(c, l).toBeDefined();
      for (const k of ["line", "button", "text", "copied", "menu"] as const) expect(c[k].trim().length, `${l}.${k}`).toBeGreaterThan(0);
      expect(c.text, l).toContain("{url}");
      expect(c.button + c.menu + c.text, l).toContain("Imotara");
    }
  });

  it("English is exactly what the owner approved", () => {
    expect(SHARE_COPY.en.line).toBe("Glad this helped. If someone you know could use a quiet place to talk, you can share Imotara with them.");
    expect(shareMessage("en")).toBe(`Thought this might help: Imotara — a private, quiet place to talk about how you feel, in 22 languages. Free to try: ${SHARE_URL}`);
  });

  it("never says 'AI', never says the sender uses it", () => {
    for (const l of LANGS) {
      const all = Object.values(SHARE_COPY[l]).join(" ");
      // Case-sensitive for "AI": French "j'ai" is not AI.
      expect(all, l).not.toMatch(/\bAI\b|\bA\.I\./);
      expect(all, l).not.toMatch(/artificial|chatbot/i);
    }
    expect(SHARE_COPY.en.text).not.toMatch(/\bI(?:'| a)m using|I use|I've been/i);
  });

  it("right-to-left languages are marked rtl; unknown languages fall back to English", () => {
    for (const l of ["ar", "he", "ur"]) expect(shareCopy(l).dir).toBe("rtl");
    expect(shareCopy("bn-IN").lang).toBe("bn");
    expect(shareCopy("it").lang).toBe("en");
    expect(shareCopy(null).lang).toBe("en");
  });
});

describe("#196 thank-you in 22 languages", () => {
  const yes = [
    "thank you", "Thanks so much", "thx", "that really helped", "this helped a lot", "you helped me", "I appreciate it",
    "ধন্যবাদ", "dhonnobad", "धन्यवाद", "shukriya", "शुक्रिया", "धन्यवाद!", "நன்றி", "ధన్యవాదాలు", "આભાર", "ಧನ್ಯವಾದಗಳು", "നന്ദി",
    "ਧੰਨਵਾਦ", "ଧନ୍ୟବାଦ", "شکریہ", "شكرا لك", "תודה רבה", "спасибо", "谢谢你", "ありがとう", "gracias", "merci beaucoup", "danke",
    "obrigada", "terima kasih", "makasih",
  ];
  const no = [
    "", "no thanks", "No, thank you", "nein danke", "non merci", "no gracias", "I feel empty", "ty", "ty menya slyshish?",
    "I'm thinking about it", "thankless job, everyone ignores me",
  ];
  it.each(yes)("thanks: %s", (t) => expect(isThanks(t)).toBe(true));
  it.each(no)("not thanks: %s", (t) => expect(isThanks(t)).toBe(false));
});

describe("#196 when the line may appear", () => {
  const base = { lastShownDay: null, firstDay: "2026-11-20", today: "2026-12-01", crisisInThread: false, otherCardShowing: false };
  it("a returning device, no crisis, nothing else showing ⇒ yes", () => expect(shouldOfferShare(base)).toBe(true));
  it("⛔ crisis anywhere in the conversation", () => expect(shouldOfferShare({ ...base, crisisInThread: true })).toBe(false));
  it("⛔ beside another card", () => expect(shouldOfferShare({ ...base, otherCardShowing: true })).toBe(false));
  it("⛔ first day, or first day unknown", () => {
    expect(shouldOfferShare({ ...base, firstDay: "2026-12-01" })).toBe(false);
    expect(shouldOfferShare({ ...base, firstDay: null })).toBe(false);
  });
  it("at most once every 30 days", () => {
    expect(shouldOfferShare({ ...base, lastShownDay: "2026-11-02" })).toBe(false); // 29 days
    expect(shouldOfferShare({ ...base, lastShownDay: "2026-11-01" })).toBe(true);  // 30 days
  });
});

describe("#196 wiring", () => {
  const page = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
  it("anonymous steps exist and do not reuse a number", () => {
    expect([FUNNEL_STEPS.share_shown, FUNNEL_STEPS.share_click, FUNNEL_STEPS.share_menu_click, FUNNEL_STEPS.share_arrival]).toEqual([41, 42, 43, 44]);
    expect(new Set(Object.values(FUNNEL_STEPS)).size).toBe(Object.values(FUNNEL_STEPS).length);
  });
  it("both triggers lead to the one rule-checked offer", () => {
    expect(page).toMatch(/if \(finalEmoji === "❤️"\) offerShareRef\.current\(messageId\)/);
    expect(page).toMatch(/isThanks\(prev\.content\)[\s\S]{0,200}offerShareRef\.current\(last\.id\)/);
    expect(page).toMatch(/offerShareRef\.current = \(msgId: string\) => \{[\s\S]{0,2500}shouldOfferShare\(/);
  });
  it("the line is never inside a reply and the other one-time lines step aside for it", () => {
    expect(page.match(/shareLine\?\.msgId === last\.id/g)?.length).toBe(2);
  });
  it("the reply path is untouched — nothing here is sent with a message", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    expect(route).not.toMatch(/shareImotara|share_shown|SHARE_LINE_KEY/);
  });
});
