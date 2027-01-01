// #361 step 25: token words follow the one Imotara language (22 languages) on every token screen.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { TOKENS_MENU_LABEL } from "@/lib/imotara/tokenMenuLabel";
import { tokenChatLine, type TokenStatus } from "@/hooks/useTokenStatus";
import { tokenReasonLabel, tokenLineWhen, packPriceGuide } from "@/lib/imotara/tokenLabels";
import { IMOTARA_LANGS } from "@/lib/lang/imotaraLang";

const DIR = join(process.cwd(), "src/lib/lang/pageText/tokens");
const read = (l: string) => JSON.parse(readFileSync(join(DIR, `${l}.json`), "utf8")) as Record<string, string>;
const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const on: TokenStatus = {
  enabled: true, signedIn: true, guest: false, freeRepliesLeft: 4, dailyFreeReplies: 6,
  balances: { total: 1240 }, prices: { chatReply: 6, welcomeTokens: 60 },
};

describe("#361 step 25 token words", () => {
  it("has a file for every Imotara language", () => {
    const files = readdirSync(DIR).map((f) => f.replace(/\.json$/, "")).sort();
    expect(files).toEqual(IMOTARA_LANGS.map((l) => l.code).sort());
  });

  it("menu row word matches each language file", () => {
    for (const { code: l } of IMOTARA_LANGS) expect(TOKENS_MENU_LABEL[l], l).toBe(read(l).menuTokens);
  });

  it("chat line speaks the chosen language", () => {
    const bn = read("bn") as never;
    const line = tokenChatLine(on, bn)!;
    expect(line.text).toBe("আজ ফ্রি: 6টির মধ্যে 4টি বাকি · 1,240 টোকেন · তারপর একটি উত্তরে 6 লাগে");
    expect(line.actionLabel).toBe("কিনুন");
    const amber = tokenChatLine({ ...on, freeRepliesLeft: 0, balances: { total: 6 } }, read("de") as never)!;
    expect(amber.amber).toBe(true);
    expect(amber.text).toContain("etwa 1 Antwort");
  });

  it("English stays exactly as before when no language is given", () => {
    expect(tokenChatLine(on)!.text).toBe("Free today: 4 of 6 left · 1,240 tokens · after that a reply uses 6");
    expect(tokenReasonLabel("nope")).toBe("Other");
    expect(tokenReasonLabel("pack", "tokens_v2_1800")).toBe("Pack 1,800");
  });

  it("history labels, dates and the dollar guide use the language", () => {
    const hi = read("hi") as never;
    expect(tokenReasonLabel("chat_reply", null, hi)).toBe("चैट जवाब");
    expect(tokenReasonLabel("unknown_reason", null, hi)).toBe("अन्य");
    const now = new Date("2027-01-01T12:00:00");
    expect(tokenLineWhen("2026-12-31T09:00:00", now, hi, "hi")).toBe("कल");
    expect(packPriceGuide(24900, "US", read("fr") as never)).toBe("environ 2.93 US$");
    expect(packPriceGuide(24900, "IN", read("fr") as never)).toBeNull();
  });

  it("no English token words are left hard-coded on the token screens", () => {
    const files = [
      "src/app/tokens/page.tsx", "src/components/imotara/TokenChatLine.tsx", "src/app/stars/StarsClient.tsx",
      "src/app/history/page.tsx", "src/app/stories/[id]/StoryReader.tsx", "src/app/yoga/YogaClient.tsx",
    ];
    const banned = [/>\s*Not enough tokens/, /· \{?[a-zA-Z.]+\}? tokens</, /tokens added</, />\s*See (reading|insight) ·/, /Guided voice · \$\{/, /label: "Tokens"/];
    for (const f of files) for (const b of banned) expect(src(f), `${f} ${b}`).not.toMatch(b);
    const chat = src("src/app/chat/page.tsx");
    for (const w of [/^\s*Tomorrow is fine\s*$/m, />Start talking</, /Sign in to get \{tokenStatus/, /🎁 Welcome to Imotara</]) expect(chat).not.toMatch(w);
  });
});
