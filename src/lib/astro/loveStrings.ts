// #334 (owner 26 Dec 2026, approved mock-up Reports/334_Love_Marriage_Mockup_26Dec2026): the words for the new
// "Love & romance" line in 22 languages. (The marriage card was dropped by the owner the same evening.)
// Pieces in {…} (planet name, period level) arrive already in the person's language.
export interface LoveStrings {
  love: string;
  rKaraka: (planet: string, level: string) => string;
}

const en: LoveStrings = {
  love: "Love & romance",
  rKaraka: (p, l) => `${p} ${l} — ${p} is the planet of love`,
};

const bn: LoveStrings = {
  love: "প্রেম ভালোবাসা",
  rKaraka: (p, l) => `${p}-র ${l} — ${p} প্রেমের কারক`,
};

const hi: LoveStrings = {
  love: "प्रेम",
  rKaraka: (p, l) => `${p} की ${l} — ${p} प्रेम का कारक है`,
};

const mr: LoveStrings = {
  love: "प्रेम",
  rKaraka: (p, l) => `${p}ची ${l} — ${p} प्रेमाचा कारक`,
};

const gu: LoveStrings = {
  love: "પ્રેમ",
  rKaraka: (p, l) => `${p}ની ${l} — ${p} પ્રેમનો કારક`,
};

const pa: LoveStrings = {
  love: "ਪਿਆਰ",
  rKaraka: (p, l) => `${p} ਦੀ ${l} — ${p} ਪਿਆਰ ਦਾ ਕਾਰਕ`,
};

const or: LoveStrings = {
  love: "ପ୍ରେମ",
  rKaraka: (p, l) => `${p}ଙ୍କ ${l} — ${p} ପ୍ରେମର କାରକ`,
};

const ta: LoveStrings = {
  love: "காதல்",
  rKaraka: (p, l) => `${p} ${l} — ${p} காதலின் காரகர்`,
};

const te: LoveStrings = {
  love: "ప్రేమ",
  rKaraka: (p, l) => `${p} ${l} — ${p} ప్రేమకు కారకుడు`,
};

const kn: LoveStrings = {
  love: "ಪ್ರೀತಿ",
  rKaraka: (p, l) => `${p} ${l} — ${p} ಪ್ರೀತಿಯ ಕಾರಕ`,
};

const ml: LoveStrings = {
  love: "പ്രണയം",
  rKaraka: (p, l) => `${p} ${l} — ${p} പ്രണയത്തിന്റെ കാരകൻ`,
};

const ur: LoveStrings = {
  love: "محبت",
  rKaraka: (p, l) => `${p} کی ${l} — ${p} محبت کا ستارہ`,
};

const ar: LoveStrings = {
  love: "الحب والرومانسية",
  rKaraka: (p, l) => `${l} ${p} — ${p} كوكب الحب`,
};

const he: LoveStrings = {
  love: "אהבה ורומנטיקה",
  rKaraka: (p, l) => `${l} של ${p} — ${p} הוא כוכב האהבה`,
};

const es: LoveStrings = {
  love: "Amor y romance",
  rKaraka: (p, l) => `${l} de ${p} — ${p} es el planeta del amor`,
};

const fr: LoveStrings = {
  love: "Amour et romance",
  rKaraka: (p, l) => `${l} de ${p} — ${p} est la planète de l'amour`,
};

const pt: LoveStrings = {
  love: "Amor e romance",
  rKaraka: (p, l) => `${l} de ${p} — ${p} é o planeta do amor`,
};

const de: LoveStrings = {
  love: "Liebe & Romantik",
  rKaraka: (p, l) => `${l} von ${p} — ${p} ist der Planet der Liebe`,
};

const ru: LoveStrings = {
  love: "Любовь и романтика",
  rKaraka: (p, l) => `${l} ${p} — ${p} планета любви`,
};

const id: LoveStrings = {
  love: "Cinta & romansa",
  rKaraka: (p, l) => `${l} ${p} — ${p} adalah planet cinta`,
};

const zh: LoveStrings = {
  love: "爱情与浪漫",
  rKaraka: (p, l) => `${p}${l} —— ${p}是爱情之星`,
};

const ja: LoveStrings = {
  love: "恋愛",
  rKaraka: (p, l) => `${p}の${l} —— ${p}は愛の星`,
};

const ALL: Record<string, LoveStrings> = { en, bn, hi, mr, gu, pa, or, ta, te, kn, ml, ur, ar, he, es, fr, pt, de, ru, id, zh, ja };
export function loveStrings(lang: string): LoveStrings {
  return ALL[lang] ?? en;
}
export const LOVE_LANGS = Object.keys(ALL);
