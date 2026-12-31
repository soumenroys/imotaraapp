import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dropBackToBackRepeats, endsWithUnansweredGreeting, REENTRY_ID_PREFIX } from "@/lib/imotara/repeatedGreeting";

const PAGE = fs.readFileSync(path.join(__dirname, "..", "app", "chat", "page.tsx"), "utf8");
const G = "গতবার তোমার মনে কিছু দুশ্চিন্তা ছিল। এখন সেটা কেমন?";

describe("#370 the welcome-back greeting is added once", () => {
  it("no second copy while the first is unanswered", () => {
    expect(endsWithUnansweredGreeting([{ role: "user", content: "hi" }, { id: `${REENTRY_ID_PREFIX}x`, role: "assistant", content: "Good evening." }], G)).toBe(true);
    expect(endsWithUnansweredGreeting([{ role: "user", content: "hi" }, { id: "a", role: "assistant", content: G }], G)).toBe(true);
    expect(endsWithUnansweredGreeting([{ role: "user", content: "hi" }, { id: "a", role: "assistant", content: "Tell me more." }], G)).toBe(false);
    expect(endsWithUnansweredGreeting([{ id: `${REENTRY_ID_PREFIX}x`, role: "user", content: G }], G)).toBe(false);
  });

  it("older chats with stacked copies show only the last one", () => {
    const msgs = [
      { id: "1", role: "user", content: "চাপ" },
      { id: "2", role: "assistant", content: "শুনছি।" },
      { id: "3", role: "assistant", content: G },
      { id: "4", role: "assistant", content: G },
      { id: "5", role: "assistant", content: G },
    ];
    expect(dropBackToBackRepeats(msgs).map((m) => m.id)).toEqual(["1", "2", "5"]);
    // the same words from the person are never hidden
    expect(dropBackToBackRepeats([{ id: "a", role: "user", content: "ok" }, { id: "b", role: "user", content: "ok" }]).length).toBe(2);
  });

  it("the chat page uses both", () => {
    expect(PAGE).toContain("if (endsWithUnansweredGreeting(msgs, reentryText)) return;");
    expect(PAGE).toContain("id: `${REENTRY_ID_PREFIX}${uid()}`,");
    expect(PAGE).toContain("{dropBackToBackRepeats(activeThread.messages)");
  });
});
