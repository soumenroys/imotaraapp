// #358: the guided session as a flat list of spoken lines (steps, breathing rounds, mudra quiet time).
import { PRACTICE_BY_ID } from "./practices";

export type Line = { text: string; hold: number; phase?: "in" | "out"; title?: string };

/** The whole session as a flat list of spoken lines. */
export function sessionLines(ids: string[]): Line[] {
  const out: Line[] = [];
  ids.forEach((id, i) => {
    const p = PRACTICE_BY_ID[id];
    if (!p || p.level === "advanced") return;
    out.push({ text: `${i === 0 ? "" : "Next. "}${p.common}. ${p.name}.`, hold: 1, title: p.name });
    p.steps.forEach((s) => out.push({ text: s.say, hold: s.hold ?? 2, title: p.name }));
    if (p.rounds) {
      for (let r = 0; r < p.rounds.count; r++) {
        if (p.rounds.inCue) out.push({ text: p.rounds.inCue, hold: p.rounds.inhale, phase: "in", title: `${p.name} · ${r + 1}/${p.rounds.count}` });
        out.push({ text: p.rounds.outCue, hold: p.rounds.exhale, phase: "out", title: `${p.name} · ${r + 1}/${p.rounds.count}` });
      }
      out.push({ text: "Let your breath return to normal.", hold: 3, title: p.name });
    }
    if (p.holdMinutes) {
      out.push({ text: "Stay with the gesture. I'll let you know when the time is up.", hold: p.holdMinutes * 60, title: p.name });
      out.push({ text: "Gently release your hands.", hold: 2, title: p.name });
    }
  });
  out.push({ text: "Well done. Take a moment to notice how you feel.", hold: 2, title: "Done" });
  return out;
}

