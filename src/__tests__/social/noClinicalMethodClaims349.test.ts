// src/__tests__/social/noClinicalMethodClaims349.test.ts
// #349 (therapist review 27 Dec 2026, owner OK 28 Dec): promotion must not name
// clinical methods (CBT, DBT) or claim an evidence base until a clinical review
// (#350). Say "70 reflection and grounding exercises".

import { describe, it, expect } from "vitest";
import { checkVoice } from "@/lib/social/voiceGate";

describe("#349 the post checker refuses clinical method claims", () => {
  it.each([
    "Grounded in 70 counselling techniques from CBT, DBT, ACT and mindfulness.",
    "Built on CBT and mindfulness, minus the jargon.",
    "Imotara uses DBT skills to calm you down.",
    "Evidence-based support whenever you need it.",
    "Our evidence backed approach helps you sleep.",
    "Evidence-informed tools for students.",
  ])("refused: %s", (post) => {
    const r = checkVoice(post, "en");
    expect(r.ok).toBe(false);
    expect(r.findings.map((f) => f.list)).toContain("clinical");
  });

  it.each([
    "Imotara offers 70 simple reflection and grounding exercises, in everyday words.",
    "Two-minute breathing before a hard meeting.",
  ])("allowed: %s", (post) => {
    const r = checkVoice(post, "en");
    expect(r.findings.map((f) => f.list)).not.toContain("clinical");
  });
});
