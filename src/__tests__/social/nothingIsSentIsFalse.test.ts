// src/__tests__/social/nothingIsSentIsFalse.test.ts
// 🔴 30 Oct 2026: two queued Facebook posts claimed nothing leaves the phone.
// False — every message goes to an AI service for the reply. The outreach mail
// writer refused that claim; the social gate did not. ⇒ one rule, both gates.

import { describe, it, expect } from "vitest";
import { checkVoice, NOTHING_SENT } from "@/lib/social/voiceGate";
import { NOTHING_SENT as MAIL_RULE } from "@/lib/outreach/writer";

describe("🔴 the social gate refuses 'nothing leaves your phone'", () => {
  it.each([
    // the two real posts, word for word
    "You can leave a thought unfinished and pick it up days later — Imotara will still remember what you meant. Nothing is sent anywhere unless you switch it on.",
    "If you never switch on cloud sync, nothing from your conversations leaves your phone. It stays right where you said it, even if the signal drops or you forget your login.",
    "Your words never leave your device.",
    "It doesn’t send anything off your phone.",
    // #112 (9 Nov 2026): these passed the gate and went out
    "Privacy: conversations stay on the user's device by default.",
    "Your words stay with your device — no cloud, no copies elsewhere.",
    "Your chats stay on your phone.",
    "What you write stays on your device.",
    // #112 (9 Nov 2026): this one PASSED and was queued for YouTube 23 Nov
    "You can say what you need with no message sent, no cloud backup, and nothing waiting for a reply.",
    "No data is sent anywhere.",
    "Nothing gets uploaded.",
    "No messages are sent to any server.",
    "Your words are never sent.",
    "What you type is never uploaded.",
    // #113 (9 Nov 2026): queued for Instagram 12 Nov and X 15 Nov, both PASSED
    "What you say to Imotara isn’t sent anywhere unless you say so. Your conversations stay with you, not in a cloud or inbox. #privacyfirst #ondeviceonly",
    "When you speak, your voice is turned into text on a server—so only audio leaves your phone for a moment.",
    "Your messages are not sent anywhere.",
    "Your words stay with you, not on a server.",
  ])("refused: %s", (post) => {
    const r = checkVoice(post, "en");
    expect(r.ok).toBe(false);
    expect(r.findings.map((f) => f.list)).toContain("privacy");
    expect(r.listsRun).toContain("privacy");
  });

  it.each([
    // #94 (14 Nov 2026): the TRUE wording — backup is opt-in on web and app
    "Your conversations stay in your browser or on your phone; cloud backup is off unless you switch it on. To reply, messages go to our service providers.",
    "Cloud backup is opt-in.",
    "Your history stays on your device unless you choose to sync.",
    "Nothing you say is shown to anyone else, and cloud backup stays off unless you switch it on.",
    "If you turn on cloud backup, your conversations are saved securely in your Imotara account.",
    "A copy is also kept on your device so it opens quickly.",
    "Nothing to set up, no account needed to start.",
    // true: other PEOPLE never get your words
    "Nothing is shared with your contacts.",
    "No message is sent to your friends or family.",
    "Nothing to send, nothing to sign up for — just open it and talk.",
    "No ads, no data selling.",
    // #113: ordinary language that must stay allowed
    "Some words stay with you for years.",
    "A kind sentence can stay with you all day.",
    "Your voice is turned into text on our servers so Imotara can reply.",
  ])("allowed: %s", (post) => {
    expect(checkVoice(post, "en").findings.filter((f) => f.list === "privacy")).toEqual([]);
  });

  // #340 (owner 28 Dec): the website counts visits with an analytics tool ⇒ "no tracking" is false.
  it.each([
    "No ads, no tracking, no data selling.",
    "Zero tracking. Just you and your thoughts.",
    "We don't track you.",
    "Imotara never tracks what you do.",
    "No trackers, no ads.",
  ])("refused (no tracking): %s", (post) => {
    const f = checkVoice(post, "en").findings.filter((x) => x.list === "privacy");
    expect(f.map((x) => x.rule)).toContain("a claim that there is no tracking");
  });

  it.each(["The email has no tracking pixels.", "Track your mood over the week.", "Keep track of what helped."])(
    "allowed (not a tracking claim): %s",
    (post) => {
      expect(checkVoice(post, "en").findings.filter((f) => f.rule === "a claim that there is no tracking")).toEqual([]);
    },
  );

  it("the reviewer is told what to write instead", () => {
    const f = checkVoice("Nothing is sent anywhere.", "en").findings.find((x) => x.list === "privacy")!;
    expect(f.because).toMatch(/cloud backup is off unless you switch it on/);
    expect(f.because).not.toMatch(/\bAI\b|Imotara account/);
  });

  it("not English ⇒ said to be unchecked, never pretended", () => {
    const r = checkVoice("আপনার কথা ফোনেই থাকে।", "bn");
    expect(r.listsUnavailable).toContain("privacy");
    expect(r.listsRun).not.toContain("privacy");
  });

  it("posts and emails share ONE rule", () => expect(MAIL_RULE).toBe(NOTHING_SENT));
});

/**
 * 🔴 #94 (14 Nov 2026) replaced #127: backup is OPT-IN, so "history stays in your browser /
 * on your phone" is TRUE (allowed above). Still refused: "only on your device", "local-first",
 * offline sold as a feature — and, since 2 Dec, "saved in your Imotara account" as the default.
 */
describe("🔴 the social gate refuses 'only on your device', selling offline, and 'saved in your account'", () => {
  it.each([
    "If you never switch on cloud backup, your conversations are stored only on your phone. They stay right where you left them, even if the signal drops.",
    "Imotara is local-first.",
    "Type how you feel, even offline — and get a reply.",
    "Imotara works offline.",
    "Your conversations are saved securely in your Imotara account. To reply, messages go to our service providers.",
    "Everything you write is stored in your own account.",
  ])("refused: %s", (post) => {
    expect(checkVoice(post, "en").findings.filter((f) => f.list === "privacy").length).toBeGreaterThan(0);
  });
});

