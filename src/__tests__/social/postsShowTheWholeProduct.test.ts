/**
 * #357 (owner 28 Dec 2026): "the posts are all built on the OLD app — Stars, Connect, the stories, the letters are
 * never shown." The writer is told the whole product (FACTS), there is one angle per real feature area, every
 * angle stays inside what FACTS says, and the checker refuses a feature that does not exist (pen friend).
 */
import { describe, it, expect } from "vitest";
import { FACTS } from "@/lib/social/writer";
import { TOPIC_POOLS } from "@/lib/social/topicPools";
import { checkVoice } from "@/lib/social/voiceGate";

const NEW_POOLS = ["stars", "stories", "letters", "mood-timeline", "grounding", "remembers", "your-way", "family-calls", "on-tv", "why-different", "honest-by-design", "yoga", "for-workplaces", "for-care-homes", "for-elders", "many-needs"];

describe("#358 yoga is promoted inside its limits", () => {
  it("FACTS describes yoga with its limits", () => {
    expect(FACTS).toContain("Yoga, breathing & mudras");
    expect(FACTS).toContain("imotara.com/yoga");
    expect(FACTS).toMatch(/NOT treatment/);
    expect(FACTS).toMatch(/traditional\s+belief/);
    expect(FACTS).toMatch(/trained yoga teacher/);
  });
  it("the checker refuses a cure claim in a yoga post", () => {
    expect(checkVoice("This mudra will cure your anxiety.", "en").findings.length).toBeGreaterThan(0);
  });
});

describe("the writer knows the whole product", () => {
  it.each([
    "Your stars", "Vedic, Western and KP", "Jataka", "Panchatantra", "unsent letter", "future self",
    "mood timeline", "70 reflection and grounding exercises", "Family calls", "Show Connect",
    "Android / Google TV", "software, not a person", "imotara.com/crisis-protocol", "general Q&A apps",
    "তুই / তুমি / আপনি", "Banglish",
  ])("FACTS mentions %s", (needle) => {
    expect(FACTS).toContain(needle);
  });

  it("keeps the limits next to the features", () => {
    expect(FACTS).toMatch(/NO pen friend/);
    expect(FACTS).toMatch(/Never promise that something WILL happen/);
    expect(FACTS).toMatch(/NOT therapists or counsellors/);
    expect(FACTS).toMatch(/never name another product or company/);
  });
});

describe("one angle per feature area", () => {
  it.each(NEW_POOLS)("pool %s exists with an eyebrow and a ⛔ limit", (id) => {
    const p = TOPIC_POOLS.find((t) => t.id === id);
    expect(p, id).toBeTruthy();
    expect(p!.eyebrow.length).toBeLessThanOrEqual(22);
    expect(p!.angle).toContain("⛔");
  });

  it("the privacy angle no longer says history is saved in the account", () => {
    const privacy = TOPIC_POOLS.find((t) => t.id === "privacy")!;
    expect(privacy.angle).not.toMatch(/saved in the person's own account/);
    expect(privacy.angle).toMatch(/cloud backup is off unless the person switches it on/);
  });
});

describe("the checker refuses a feature that does not exist", () => {
  it.each(["Imotara is your pen friend for hard nights.", "A pen-pal who always writes back.", "pen pals in 22 languages"])(
    "refuses: %s",
    (s) => {
      expect(checkVoice(s, "en").findings.map((f) => f.rule).join(" ")).toMatch(/pen friend/);
    },
  );
  it("leaves the real letters alone", () => {
    expect(checkVoice("The unsent letter is for words you can no longer send.", "en").findings).toHaveLength(0);
  });
});

describe("#358 audiences + range stay inside the limits (owner 29 Dec)", () => {
  it("FACTS keeps groups private, no teens, and no false roles", () => {
    expect(FACTS).toMatch(/never a\s+person, never anyone's words/);
    expect(FACTS).toMatch(/no teen posts/);
    expect(FACTS).toMatch(/not a therapist, a doctor, a yoga teacher or an\s+astrologer/);
  });
  it("no pool is about teens", () => {
    expect(TOPIC_POOLS.map((t) => t.id).join(" ")).not.toMatch(/teen/);
  });
});
