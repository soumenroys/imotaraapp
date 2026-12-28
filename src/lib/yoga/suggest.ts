// #358: "What's bothering you?" → one posture + one breathing practice + one mudra.
// Lists are in order of preference; the first practice that passes the person's safety answers wins.
import { PRACTICE_BY_ID, PRACTICES, type SafetyFlag, type YogaKind, type YogaPractice } from "./practices";

export type YogaProblem = {
  id: string;
  emoji: string;
  label: string;
  posture: string[];
  breath: string[];
  mudra: string[];
  /** Shown above the three cards (a caution that belongs to this problem) */
  note?: string;
};

export const PROBLEMS: YogaProblem[] = [
  { id: "stressed", emoji: "😣", label: "Stressed", posture: ["shashankasana", "marjariasana", "shavasana"], breath: ["bhramari", "anulom-vilom", "dirgha"], mudra: ["adi", "gyan"] },
  { id: "overthinking", emoji: "🌀", label: "Overthinking", posture: ["vrikshasana", "paschimottanasana", "shashankasana", "shavasana"], breath: ["anulom-vilom", "bhramari", "dirgha"], mudra: ["gyan", "dhyana"] },
  { id: "sleep", emoji: "🌙", label: "Can't sleep", posture: ["viparita-karani", "supta-baddha-konasana", "shavasana"], breath: ["bhramari", "chandra-bhedana", "dirgha"], mudra: ["dhyana", "adi"], note: "No energising breaths at night." },
  { id: "anxious", emoji: "😰", label: "Anxious", posture: ["shashankasana", "shavasana"], breath: ["dirgha", "sama-vritti"], mudra: ["adi", "apana-vayu"], note: "If panic is strong, try the grounding exercise in chat first." },
  { id: "angry", emoji: "😤", label: "Angry", posture: ["simhasana", "shashankasana", "shavasana"], breath: ["shitali", "bhramari"], mudra: ["vayu", "gyan"] },
  { id: "low", emoji: "🌧️", label: "Low mood", posture: ["bhujangasana", "virabhadrasana", "setu-bandhasana", "tadasana"], breath: ["dirgha", "ujjayi"], mudra: ["prana", "ganesha"] },
  { id: "tired", emoji: "🔋", label: "Tired", posture: ["utkatasana", "trikonasana", "tadasana"], breath: ["ujjayi", "dirgha"], mudra: ["surya", "prana"], note: "Energising practices are best in the morning." },
  { id: "focus", emoji: "📚", label: "Can't focus", posture: ["vrikshasana", "tadasana"], breath: ["anulom-vilom", "sama-vritti"], mudra: ["hakini", "gyan"] },
  { id: "nervous", emoji: "🎤", label: "Nervous", posture: ["virabhadrasana", "tadasana"], breath: ["sama-vritti", "dirgha"], mudra: ["kubera", "shankh"] },
  { id: "back", emoji: "💺", label: "Stiff back", posture: ["marjariasana", "pavanamuktasana", "bhujangasana", "makarasana"], breath: ["dirgha"], mudra: ["prithvi"], note: "With a slipped disc or sciatica, please ask your doctor first." },
  { id: "neck", emoji: "🤕", label: "Neck & shoulders", posture: ["gomukhasana", "uttana-mandukasana", "tadasana"], breath: ["dirgha"], mudra: ["gyan"] },
  { id: "bloated", emoji: "🍽️", label: "Bloated", posture: ["vajrasana", "pavanamuktasana", "malasana"], breath: ["dirgha"], mudra: ["apana"], note: "Vajrasana is fine after food; the others are best on an empty stomach." },
  { id: "period", emoji: "🌸", label: "Period discomfort", posture: ["baddha-konasana", "supta-baddha-konasana", "marjariasana", "shashankasana"], breath: ["dirgha", "bhramari"], mudra: ["prithvi"], note: "During your period: no upside-down poses and no strong belly work." },
  { id: "missing", emoji: "🕯️", label: "Missing someone", posture: ["supta-baddha-konasana", "shavasana", "shashankasana"], breath: ["dirgha", "udgeeth"], mudra: ["prithvi", "anjali"] },
];

export const PROBLEM_BY_ID: Record<string, YogaProblem> = Object.fromEntries(PROBLEMS.map((p) => [p.id, p]));

export type SafetyAnswers = Partial<Record<SafetyFlag, boolean>>;

/** gentleOnly: the person mentioned a health condition in their own words ⇒ only the gentlest practices (safety review 28 Dec). */
export type SuggestOpts = { minor?: boolean; gentleOnly?: boolean };

/** "On my period today" is only for today (safety review 28 Dec): a tick older than a day is dropped. */
const PERIOD_MS = 24 * 60 * 60 * 1000;
export function freshAnswers(answers: SafetyAnswers, periodAt: unknown, now = Date.now()): SafetyAnswers {
  if (!answers.period) return answers;
  const at = typeof periodAt === "number" ? periodAt : 0;
  if (now - at < PERIOD_MS) return answers;
  const rest = { ...answers };
  delete rest.period;
  return rest;
}

/** May this person be shown this practice (browse list too)? */
export function isAllowed(p: YogaPractice, safety: SafetyAnswers, opts: { minor?: boolean } = {}): boolean {
  if (opts.minor && !p.teenOk) return false;
  return !p.avoid.some((f) => safety[f]);
}

/** May it be SUGGESTED (stricter: never advanced)? */
export function isSuggestable(p: YogaPractice, safety: SafetyAnswers, opts: SuggestOpts = {}): boolean {
  if (opts.gentleOnly && p.level !== "gentle") return false;
  return p.level !== "advanced" && isAllowed(p, safety, opts);
}

export type Suggestion = Record<YogaKind, YogaPractice | null>;

const firstOk = (ids: string[], safety: SafetyAnswers, opts: SuggestOpts) =>
  ids.map((id) => PRACTICE_BY_ID[id]).find((p) => p && isSuggestable(p, safety, opts)) ?? null;

/** Fallbacks when every listed practice is ruled out: the gentlest of each kind. */
const SAFEST: Record<YogaKind, string[]> = { posture: ["shavasana", "sukhasana"], breath: ["dirgha", "sama-vritti"], mudra: ["gyan", "dhyana"] };

export function suggest(problemId: string, safety: SafetyAnswers, opts: SuggestOpts = {}): Suggestion {
  const pr = PROBLEM_BY_ID[problemId];
  const pick = (kind: YogaKind) => firstOk([...(pr?.[kind] ?? []), ...SAFEST[kind]], safety, opts);
  return { posture: pick("posture"), breath: pick("breath"), mudra: pick("mudra") };
}

/** More for the same problem (after the first three), still safe. */
export function moreFor(problemId: string, safety: SafetyAnswers, opts: SuggestOpts = {}): YogaPractice[] {
  const pr = PROBLEM_BY_ID[problemId];
  if (!pr) return [];
  const first = suggest(problemId, safety, opts);
  const shown = new Set([first.posture?.id, first.breath?.id, first.mudra?.id]);
  return [...pr.posture, ...pr.breath, ...pr.mudra]
    .map((id) => PRACTICE_BY_ID[id])
    .filter((p): p is YogaPractice => !!p && !shown.has(p.id) && isSuggestable(p, safety, opts));
}

export function browse(kind: YogaKind, safety: SafetyAnswers, opts: { minor?: boolean } = {}): YogaPractice[] {
  return PRACTICES.filter((p) => p.kind === kind && (p.level === "advanced" ? !opts.minor : isAllowed(p, safety, opts)));
}

// ── free text → nearest problem (typed or spoken, English for now; 22-language words come with translations) ──
const HEALTH_WORDS = /\b(pregnan\w*|surgery|operation|heart|blood pressure|bp|slip(ped)? disc|sciatica|hernia|epilep\w*|glaucoma|diabet\w*|asthma|fracture|cancer)\b/i;
const MAP: [RegExp, string][] = [
  [/\b(sleep|insomnia|awake at night|can'?t sleep|night)\b/i, "sleep"],
  [/\b(overthink\w*|racing|thoughts|loop\w*|mind won'?t stop)\b/i, "overthinking"],
  [/\b(anxi\w*|panic\w*|worr\w*|scared|fear)\b/i, "anxious"],
  [/\b(angry|anger|irritat\w*|furious|mad at|frustrat\w*)\b/i, "angry"],
  [/\b(sad|low|down|empty|hopeless|depress\w*)\b/i, "low"],
  [/\b(tired|exhaust\w*|no energy|sleepy|lazy|drained)\b/i, "tired"],
  [/\b(focus|concentrat\w*|study|studying|exam prep|distract\w*)\b/i, "focus"],
  [/\b(nervous|interview|exam|presentation|stage|speech)\b/i, "nervous"],
  [/\b(back|spine|lower back)\b/i, "back"],
  [/\b(neck|shoulder\w*)\b/i, "neck"],
  [/\b(bloat\w*|gas|digest\w*|stomach|ate too much)\b/i, "bloated"],
  [/\b(period\w*|cramp\w*|menstrua\w*)\b/i, "period"],
  [/\b(miss\w*|grief|griev\w*|lost (my|a)|passed away|died|lonely|alone)\b/i, "missing"],
  [/\b(stress\w*|tense|pressure|overwhelm\w*|burn(ed|t)? out)\b/i, "stressed"],
];

/** Typed health words → the safety-check flag they mean (merged into that suggestion's safety answers). */
const HEALTH_FLAGS: [RegExp, SafetyFlag][] = [
  [/\bpregnan\w*/i, "pregnancy"],
  [/\b(heart|blood pressure|bp)\b/i, "heart"],
  [/\b(slip(ped)? disc|sciatica)\b/i, "back"],
  [/\bhernia\b/i, "hernia"],
  [/\bepilep\w*/i, "epilepsy"],
  [/\bglaucoma\b/i, "eye"],
  [/\b(surgery|operation|fracture)\b/i, "surgery"],
  [/\b(period\w*|menstrua\w*)\b/i, "period"],
];

export type TextMatch = { problemId: string | null; health: boolean; flags?: SafetyFlag[] };

/** Words of one language (from the language file): the longest word found in the text wins. */
type LangWords = { problems: Record<string, string[]>; health: string[] };

export function matchProblem(text: string, words?: LangWords): TextMatch {
  const t = text.trim();
  const low = t.toLowerCase();
  const has = (w: string) => !!w && low.includes(w.toLowerCase());
  const health = HEALTH_WORDS.test(t) || !!words?.health.some(has);
  const flags = HEALTH_FLAGS.filter(([re]) => re.test(t)).map(([, f]) => f);
  let best: string | null = null;
  let bestLen = 0;
  for (const [id, ws] of Object.entries(words?.problems ?? {})) {
    for (const w of ws) if (has(w) && w.length > bestLen) { best = id; bestLen = w.length; }
  }
  if (best) return { problemId: best, health, flags: best === "period" && !flags.includes("period") ? [...flags, "period"] : flags };
  const hit = MAP.find(([re]) => re.test(t));
  const id = hit ? hit[1] : t ? "stressed" : null;
  return { problemId: id, health, flags: id === "period" && !flags.includes("period") ? [...flags, "period"] : flags };
}
