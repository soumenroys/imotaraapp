// #358: the guided session as a flat list of spoken lines (steps, breathing rounds, mudra quiet time),
// in the person's language (yogaLang; English by default).
import { PRACTICE_BY_ID } from "./practices";
import { EN_YOGA, num, type YogaLang } from "./i18n";

/** id = the practice the line belongs to (for its picture); step = which written step is being spoken (#358 owner: picture + text + voice together). */
export type Line = { text: string; hold: number; phase?: "in" | "out"; title?: string; id?: string; step?: number };

/** The whole session as a flat list of spoken lines. */
export function sessionLines(ids: string[], L: YogaLang = EN_YOGA): Line[] {
  const u = L.ui;
  const out: Line[] = [];
  ids.forEach((id, i) => {
    const p = PRACTICE_BY_ID[id];
    if (!p || p.level === "advanced") return;
    const t = L.practices[id] ?? EN_YOGA.practices[id];
    out.push({ text: `${i === 0 ? "" : `${u.sayNext} `}${t.common}. ${p.name}.`, hold: 1, title: p.name, id });
    t.steps.forEach((say, k) => out.push({ text: say, hold: p.steps[k]?.hold ?? 2, title: p.name, id, step: k }));
    if (p.rounds) {
      for (let r = 0; r < p.rounds.count; r++) {
        const title = `${p.name} · ${num(r + 1, L)}/${num(p.rounds.count, L)}`;
        if (t.inCue) out.push({ text: t.inCue, hold: p.rounds.inhale, phase: "in", title, id });
        out.push({ text: t.outCue ?? p.rounds.outCue, hold: p.rounds.exhale, phase: "out", title, id });
      }
      out.push({ text: u.sayBreathNormal, hold: 3, title: p.name, id });
    }
    if (p.holdMinutes) {
      out.push({ text: u.sayMudraStay, hold: p.holdMinutes * 60, title: p.name, id });
      out.push({ text: u.sayRelease, hold: 2, title: p.name, id });
    }
  });
  out.push({ text: u.sayFinal, hold: 2, title: u.done });
  return out;
}
