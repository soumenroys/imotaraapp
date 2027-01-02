// #358 Yoga & mudras — every word on the page in 22 languages (owner rule: every screen in 22 languages).
// English comes straight from practices.ts / suggest.ts (the single source). The other 21 languages live in
// ./i18n/<code>.ts (translated 28 Dec 2026, not yet read by native speakers). Anything a language file lacks
// falls back to English, so a missing line never breaks the page.
// 🔒 Same wording rules in every language: no "AI", no cure / treat / heal / therapy, mudras = traditional belief.
import { PRACTICES, SAFETY_FLAGS, type SafetyFlag, type YogaPractice } from "./practices";
import { PROBLEMS } from "./suggest";

export interface YogaUi {
  title: string; intro: string; whatsBothering: string; orSay: string; placeholder: string; show: string;
  browseAll: string; postures: string; breathing: string; mudras: string;
  kindPosture: string; kindBreath: string; kindMudra: string;
  changeSafety: string; stopLine: string;
  /** owner 28 Dec: serious problem → trained teacher; "{email}" = social@ (becomes a mail link) */
  teacherLine: string; back: string; under13: string; healthNote: string;
  /** owner 02 Jan 2027: someone who said 13–17 sees only the gentle set */
  teenNote: string;
  /** "{n}" = how many */
  startAll: string; showMore: string; hiddenNote: string;
  safetyTitle: string; safetyIntro: string; continue: string; noneOfThese: string;
  safety: Record<SafetyFlag, string>;
  crisis1: string; crisis2: string; talk: string;
  tabSteps: string; tabHow: string; tabWhy: string; tabBelief: string; tabNot: string; tabCare: string;
  gentle: string; beginner: string; advanced: string;
  /** "{n}" = minutes / rounds */
  minutes: string; rounds: string;
  advancedNote: string; suitableMost: string; startVoice: string;
  wellDone: string; notice: string; done: string; talkFeel: string;
  breatheIn: string; breatheOut: string; voiceOn: string; voiceOff: string; pause: string; resume: string; next: string; stop: string;
  // spoken by the guide between practices
  sayNext: string; sayBreathNormal: string; sayMudraStay: string; sayRelease: string; sayFinal: string;
}

export type PracticeText = { common: string; short: string; why: string; steps: string[]; notFor: string[]; inCue?: string; outCue?: string };
export type ProblemText = { label: string; note?: string };
export type YogaWords = { problems: Record<string, string[]>; health: string[] };

export interface YogaLang {
  ui: YogaUi;
  practices: Record<string, PracticeText>;
  problems: Record<string, ProblemText>;
  /** Words people type or say in this language, for "Or say it your way" (lower case; matched as parts of the text) */
  words: YogaWords;
  /** Optional native digits 0–9 (e.g. Bengali "০১২৩৪৫৬৭৮৯"); numbers stay 0–9 when absent */
  digits?: string;
}

const enUi: YogaUi = {
  title: "Yoga & mudras",
  intro: "Gentle postures, breathing and hand gestures from Indian yoga — with a voice to guide you. Free.",
  whatsBothering: "What's bothering you?", orSay: "Or say it your way",
  placeholder: "e.g. \"my shoulders are tight after work\"", show: "Show",
  browseAll: "Browse everything", postures: "Postures", breathing: "Breathing", mudras: "Mudras",
  kindPosture: "Posture", kindBreath: "Breath", kindMudra: "Mudra",
  changeSafety: "Change my safety answers",
  stopLine: "Stop if you feel pain, dizziness or breathless. With a health condition, ask your doctor first. This is not medical treatment.",
  teacherLine: "For a serious health problem, it is always better to practise with a trained yoga teacher. To reach one, write to {email}",
  back: "Back",
  under13: "Yoga practices here are for ages 13 and up. Please practise with a grown-up and a teacher.",
  teenNote: "Only gentle practices are shown here for under-18s.",
  healthNote: "For a health condition, please ask your doctor or a certified yoga teacher which practices are right for you. Here are only gentle ones.",
  startAll: "Start all {n} · voice guided", showMore: "Show more",
  hiddenNote: "Practices that don't suit your safety answers are hidden.",
  safetyTitle: "Is any of this true for you?",
  safetyIntro: "We'll hide practices that aren't safe for you. Your answers stay on this device. You can change them anytime.",
  continue: "Continue", noneOfThese: "None of these",
  safety: {
    pregnancy: "Pregnant",
    surgery: "Surgery or injury in the last 6 months",
    heart: "High blood pressure or heart condition",
    back: "Slipped disc, sciatica, bad back or neck pain",
    knee: "Knee or hip problem",
    eye: "Glaucoma or eye condition",
    hernia: "Hernia or stomach ulcer",
    epilepsy: "Epilepsy",
    vertigo: "Vertigo or often dizzy",
    period: "On my period today",
  },
  crisis1: "It sounds like you are going through something very painful. You don't have to face this alone.",
  crisis2: "Please reach out to someone who can help right now:",
  talk: "Talk with Imotara",
  tabSteps: "Steps", tabHow: "How", tabWhy: "Why people do it", tabBelief: "Traditional belief", tabNot: "Not for you if", tabCare: "Take care",
  gentle: "Gentle", beginner: "Beginner", advanced: "Advanced",
  minutes: "{n} min", rounds: "{n} rounds",
  advancedNote: "This is an advanced practice. Please learn it in person from a certified yoga teacher.",
  suitableMost: "Suitable for most people — go gently.",
  startVoice: "Start with voice",
  wellDone: "Well done", notice: "Take a moment to notice how you feel.", done: "Done", talkFeel: "Talk about how you feel",
  breatheIn: "In…", breatheOut: "Out…", voiceOn: "Voice on", voiceOff: "Voice off", pause: "Pause", resume: "Resume", next: "Next", stop: "Stop",
  sayNext: "Next.", sayBreathNormal: "Let your breath return to normal.",
  sayMudraStay: "Stay with the gesture. I'll let you know when the time is up.",
  sayRelease: "Gently release your hands.", sayFinal: "Well done. Take a moment to notice how you feel.",
};

const textOf = (p: YogaPractice): PracticeText => ({
  common: p.common, short: p.short, why: p.why, steps: p.steps.map((s) => s.say), notFor: [...p.notFor],
  ...(p.rounds ? { inCue: p.rounds.inCue, outCue: p.rounds.outCue } : {}),
});

export const EN_YOGA: YogaLang = {
  ui: enUi,
  practices: Object.fromEntries(PRACTICES.map((p) => [p.id, textOf(p)])),
  problems: Object.fromEntries(PROBLEMS.map((p) => [p.id, p.note ? { label: p.label, note: p.note } : { label: p.label }])),
  words: { problems: {}, health: [] }, // English words are the regexes in suggest.ts
};

import { bn } from "./i18n/bn";
import { hi } from "./i18n/hi";
import { es } from "./i18n/es";
import { fr } from "./i18n/fr";
import { pt } from "./i18n/pt";
import { de } from "./i18n/de";
import { ru } from "./i18n/ru";
import { id } from "./i18n/id";
import { zh } from "./i18n/zh";
import { ja } from "./i18n/ja";
import { ar } from "./i18n/ar";
import { he } from "./i18n/he";
import { mr } from "./i18n/mr";
import { ta } from "./i18n/ta";
import { te } from "./i18n/te";
import { gu } from "./i18n/gu";
import { pa } from "./i18n/pa";
import { kn } from "./i18n/kn";
import { ml } from "./i18n/ml";
import { or } from "./i18n/or";
import { ur } from "./i18n/ur";

export const YOGA_LANGS: Record<string, YogaLang> = {
  en: EN_YOGA, bn, hi, es, fr, pt, de, ru, id, zh, ja, ar, he, mr, ta, te, gu, pa, kn, ml, or, ur,
};

/** The page's words in this language; any missing line falls back to English. */
export function yogaLang(lang: string | null | undefined): YogaLang {
  const L = YOGA_LANGS[String(lang ?? "en").toLowerCase()];
  if (!L || L === EN_YOGA) return EN_YOGA;
  const ui = { ...enUi, ...L.ui, safety: { ...enUi.safety, ...L.ui.safety } } as YogaUi;
  for (const f of SAFETY_FLAGS) if (!ui.safety[f]) ui.safety[f] = enUi.safety[f];
  const practices: Record<string, PracticeText> = {};
  for (const [pid, en] of Object.entries(EN_YOGA.practices)) {
    const t = L.practices[pid];
    // a translation with a different number of steps would mis-time the guide → use English for that practice
    practices[pid] = t && t.steps.length === en.steps.length && (!en.inCue === !t.inCue) ? t : en;
  }
  const problems: Record<string, ProblemText> = {};
  for (const [pid, en] of Object.entries(EN_YOGA.problems)) problems[pid] = L.problems[pid]?.label ? L.problems[pid] : en;
  return { ui, practices, problems, words: L.words ?? { problems: {}, health: [] }, digits: L.digits };
}

/** A number in this language's digits (owner 28 Dec: Bengali digits in Bengali). */
export const num = (n: number, L?: Pick<YogaLang, "digits">) =>
  L?.digits && L.digits.length === 10 ? String(n).replace(/[0-9]/g, (d) => L.digits![Number(d)]) : String(n);

/** "{n}" templates */
export const fill = (s: string, n: number, L?: Pick<YogaLang, "digits">) => s.replace("{n}", num(n, L));

/** Language tag for the browser's own voice (used only when the natural voice can't be had). */
export const YOGA_SPEECH_TAG: Record<string, string> = {
  en: "en-IN", bn: "bn-IN", hi: "hi-IN", es: "es-ES", fr: "fr-FR", pt: "pt-BR", de: "de-DE", ru: "ru-RU", id: "id-ID",
  zh: "zh-CN", ja: "ja-JP", ar: "ar-SA", he: "he-IL", mr: "mr-IN", ta: "ta-IN", te: "te-IN", gu: "gu-IN", pa: "pa-IN",
  kn: "kn-IN", ml: "ml-IN", or: "or-IN", ur: "ur-PK",
};
