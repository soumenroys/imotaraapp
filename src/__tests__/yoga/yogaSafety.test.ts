// #358 (owner 28 Dec 2026): Yoga & mudras — the safety and wording rules are kept by these tests.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PRACTICES, PRACTICE_BY_ID, SAFETY_FLAGS, type SafetyFlag } from "@/lib/yoga/practices";
import { PROBLEMS, browse, isSuggestable, matchProblem, moreFor, suggest } from "@/lib/yoga/suggest";
import { sessionLines } from "@/lib/yoga/session";

const allText = (p: (typeof PRACTICES)[number]) =>
  [p.name, p.common, p.short, p.why, ...p.steps.map((s) => s.say), ...p.notFor, p.rounds?.inCue ?? "", p.rounds?.outCue ?? ""].join(" \n ");

describe("#358 wording (therapist review rules)", () => {
  it("never promises a cure, therapy or weight loss, never says AI", () => {
    const banned = /\b(cures?|curing|treats?|treatment for|heals?|healing|therap\w*|detox\w*|weight[- ]loss|lose weight|burns? fat|AI|chatbot|CBT|DBT|evidence[- ](based|backed)|clinically|guarantee\w*)\b/;
    for (const p of PRACTICES) {
      const t = allText(p).replace(/not a medical treatment/g, "");
      expect(t, p.id).not.toMatch(banned);
    }
  });
  it("every mudra says its effect is traditional belief and not medical treatment", () => {
    for (const p of PRACTICES.filter((x) => x.kind === "mudra")) {
      expect(p.why, p.id).toMatch(/In yoga tradition this gesture is believed to/);
      expect(p.why, p.id).toMatch(/not a medical treatment/);
      expect(p.notFor, p.id).toContain("Never use a mudra instead of medical care");
    }
  });
  it("no cleansing kriyas or breath-retention practices to follow along", () => {
    const ids = PRACTICES.map((p) => p.id).join(" ");
    expect(ids).not.toMatch(/neti|nauli|dhauti|basti|agnisar|murchha|plavini/);
    for (const p of PRACTICES.filter((x) => x.level !== "advanced")) expect(p.rounds?.hold ?? 0, p.id).toBe(0);
  });
});

describe("#358 safety rules", () => {
  it("problems only point at practices that exist", () => {
    for (const pr of PROBLEMS) for (const id of [...pr.posture, ...pr.breath, ...pr.mudra]) expect(PRACTICE_BY_ID[id], `${pr.id}→${id}`).toBeTruthy();
  });
  it("advanced practices have no steps and are never suggested", () => {
    for (const p of PRACTICES.filter((x) => x.level === "advanced")) {
      expect(p.steps, p.id).toHaveLength(0);
      expect(isSuggestable(p, {})).toBe(false);
    }
    for (const pr of PROBLEMS) {
      const s = suggest(pr.id, {});
      for (const p of [s.posture, s.breath, s.mudra, ...moreFor(pr.id, {})]) if (p) expect(p.level, `${pr.id}:${p.id}`).not.toBe("advanced");
    }
  });
  it("a ticked safety answer hides every practice that lists it — for every problem", () => {
    for (const f of SAFETY_FLAGS) {
      const answers = { [f]: true } as Partial<Record<SafetyFlag, boolean>>;
      for (const pr of PROBLEMS) {
        const s = suggest(pr.id, answers);
        for (const p of [s.posture, s.breath, s.mudra, ...moreFor(pr.id, answers)]) if (p) expect(p.avoid, `${f}:${pr.id}:${p.id}`).not.toContain(f);
      }
      for (const k of ["posture", "breath", "mudra"] as const)
        for (const p of browse(k, answers).filter((x) => x.level !== "advanced")) expect(p.avoid, `${f}:browse:${p.id}`).not.toContain(f);
    }
  });
  it("with every box ticked there is still something gentle to do", () => {
    const all = Object.fromEntries(SAFETY_FLAGS.map((f) => [f, true]));
    for (const pr of PROBLEMS) {
      const s = suggest(pr.id, all);
      expect(s.posture && s.breath && s.mudra, pr.id).toBeTruthy();
    }
  });
  it("high blood pressure: no Kapalabhati, no legs-up-the-wall, no forward fold", () => {
    for (const pr of PROBLEMS) {
      const s = suggest(pr.id, { heart: true });
      const ids = [s.posture, s.breath, s.mudra, ...moreFor(pr.id, { heart: true })].map((p) => p?.id);
      expect(ids).not.toContain("kapalabhati");
      expect(ids).not.toContain("viparita-karani");
      expect(ids).not.toContain("pada-hastasana");
    }
  });
  it("never an energising breath for sleep or anxiety", () => {
    for (const id of ["sleep", "anxious"]) {
      const ids = [suggest(id, {}).breath, ...moreFor(id, {})].map((p) => p?.id);
      expect(ids, id).not.toContain("kapalabhati");
    }
  });
  it("under 18: only practices marked for teens; Kapalabhati never", () => {
    for (const pr of PROBLEMS) {
      const s = suggest(pr.id, {}, { minor: true });
      for (const p of [s.posture, s.breath, s.mudra, ...moreFor(pr.id, {}, { minor: true })]) if (p) expect(p.teenOk, p.id).toBe(true);
    }
    expect(browse("breath", {}, { minor: true }).map((p) => p.id)).not.toContain("kapalabhati");
    expect(browse("posture", {}, { minor: true }).some((p) => p.level === "advanced")).toBe(false);
  });
  it("Tree pose says the foot never goes on the knee", () => {
    expect(PRACTICE_BY_ID.vrikshasana.steps.map((s) => s.say).join(" ")).toMatch(/Never on the knee/);
  });
});

describe("#358 own words", () => {
  it("maps everyday words to a problem", () => {
    expect(matchProblem("I can't sleep at all").problemId).toBe("sleep");
    expect(matchProblem("my shoulders are tight after work").problemId).toBe("neck");
    expect(matchProblem("so angry at my boss").problemId).toBe("angry");
    expect(matchProblem("exam tomorrow and I'm nervous").problemId).toBe("nervous");
  });
  it("health words ask for a doctor first", () => {
    expect(matchProblem("I am pregnant and stressed").health).toBe(true);
    expect(matchProblem("I had surgery last month").health).toBe(true);
    expect(matchProblem("feeling stressed").health).toBe(false);
  });
});

describe("#358 guided session", () => {
  it("speaks steps, breathing rounds and the mudra quiet time; skips advanced", () => {
    const lines = sessionLines(["viparita-karani", "bhramari", "gyan", "sirsasana"]);
    const text = lines.map((l) => l.text).join(" | ");
    expect(text).toMatch(/Legs up the wall/);
    expect(lines.filter((l) => l.phase === "out" && /Hum/.test(l.text))).toHaveLength(7);
    expect(lines.some((l) => l.hold === 5 * 60)).toBe(true);
    expect(text).not.toMatch(/Headstand/);
    expect(lines[lines.length - 1].text).toMatch(/Well done/);
  });
});

describe("#358 menu + switch", () => {
  const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
  it("☰ row exists and follows the switch", () => {
    const h = src("src/components/SiteHeader.tsx");
    expect(h).toMatch(/href: "\/yoga", key: "yoga"/); // #363: the word comes from menuStrings (22 languages)
    expect(h).toMatch(/l\.href !== "\/yoga" \|\| showYoga/);
    expect(h).toMatch(/\/api\/yoga\/on/);
  });
  it("pages 404 unless IMOTARA_YOGA=on", () => {
    expect(src("src/app/yoga/page.tsx")).toMatch(/if \(!yogaOn\(\)\) notFound\(\)/);
    expect(src("src/app/embed/yoga/page.tsx")).toMatch(/if \(!yogaOn\(\)\) notFound\(\)/);
  });
  it("safety answers stay on the device (never sent)", () => {
    const c = src("src/app/yoga/YogaClient.tsx");
    expect(c).toMatch(/localStorage\.setItem\(SAFETY_KEY/);
    expect(c).not.toMatch(/fetch\([^)]*safety/i);
  });
});

describe("#358 pictures", () => {
  it("every listed picture is a real practice with a file in public/yoga", async () => {
    const { YOGA_IMAGES } = await import("@/lib/yoga/images");
    expect(YOGA_IMAGES.size).toBeGreaterThan(0);
    for (const id of YOGA_IMAGES) {
      expect(PRACTICE_BY_ID[id], id).toBeTruthy();
      expect(readFileSync(join(process.cwd(), "public", "yoga", `${id}.webp`)).length, id).toBeGreaterThan(1000);
    }
  });
});

describe("#358 guide shows picture + written steps with the voice (owner 28 Dec, mock-up A)", () => {
  it("every step line knows its practice and step number, in order", async () => {
    const { sessionLines } = await import("@/lib/yoga/session");
    const lines = sessionLines(["vajrasana", "bhramari"]);
    const v = lines.filter((l) => l.id === "vajrasana" && l.step !== undefined);
    expect(v.map((l) => l.step)).toEqual(v.map((_, k) => k));
    expect(lines.filter((l) => l.phase).every((l) => l.id === "bhramari")).toBe(true);
    expect(lines[lines.length - 1].id).toBeUndefined();
  });
});

describe("#358 safety review 28 Dec", () => {
  it("typed health words become safety flags, and only gentle practices are suggested", async () => {
    const { matchProblem, suggest, moreFor } = await import("@/lib/yoga/suggest");
    const m = matchProblem("I'm pregnant and can't sleep");
    expect(m.problemId).toBe("sleep");
    expect(m.health).toBe(true);
    expect(m.flags).toContain("pregnancy");
    const ans = Object.fromEntries((m.flags ?? []).map((f) => [f, true]));
    const s = suggest("sleep", ans, { gentleOnly: true });
    const all = [s.posture, s.breath, s.mudra, ...moreFor("sleep", ans, { gentleOnly: true })].filter(Boolean);
    expect(all.map((p) => p!.id)).not.toContain("viparita-karani");
    expect(all.every((p) => p!.level === "gentle")).toBe(true);
    expect(matchProblem("high bp and stressed").flags).toContain("heart");
    expect(matchProblem("period cramps").flags).toContain("period");
  });
  it("Tired never suggests Kapalabhati (energiser, browse only)", async () => {
    const { suggest, moreFor, PROBLEM_BY_ID } = await import("@/lib/yoga/suggest");
    expect(PROBLEM_BY_ID.tired.breath).not.toContain("kapalabhati");
    expect(suggest("tired", {}).breath?.id).not.toBe("kapalabhati");
    expect(moreFor("tired", {}).map((p) => p.id)).not.toContain("kapalabhati");
  });
  it("contraindications the review added are enforced", async () => {
    const { PRACTICE_BY_ID } = await import("@/lib/yoga/practices");
    const need: Record<string, string[]> = {
      "ardha-chakrasana": ["pregnancy"], "ardha-ustrasana": ["pregnancy", "knee"],
      paschimottanasana: ["surgery", "eye", "heart"], "viparita-karani": ["surgery"],
      "setu-bandhasana": ["hernia"], makarasana: ["surgery"], gomukhasana: ["surgery"],
      "uttana-mandukasana": ["knee", "surgery"], marjariasana: ["surgery"], "baddha-konasana": ["knee"],
    };
    for (const [id, flags] of Object.entries(need)) for (const f of flags) expect(PRACTICE_BY_ID[id].avoid, `${id} ${f}`).toContain(f);
  });
  it("'on my period today' expires after a day", async () => {
    const { freshAnswers } = await import("@/lib/yoga/suggest");
    const now = 1_000_000_000_000;
    expect(freshAnswers({ period: true, heart: true }, now - 2 * 3600e3, now)).toEqual({ period: true, heart: true });
    expect(freshAnswers({ period: true, heart: true }, now - 30 * 3600e3, now)).toEqual({ heart: true });
    expect(freshAnswers({ period: true }, undefined, now)).toEqual({});
  });
});
