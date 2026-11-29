// src/lib/emotion/analyzeFeelingsExtra.ts
//
// #221 (owner, 29 Nov 2026): /api/analyze called 19 of 44 clearly sad / lonely / worried test messages
// "neutral". It had NO feeling words for Spanish, French, Portuguese, Russian, Chinese, Indonesian or Urdu,
// and the lists it had lacked "lonely" in Marathi, Bengali, Punjabi and Arabic and "pressure" in Kannada.
//
// 🔑 Used ONLY by /api/analyze (the feeling stored in the person's emotion history) — the shared lists in
// keywordMaps.ts are untouched, so the chat page, crisis checks and reply route behave exactly as before.
// (The stored history does reach later replies as a guarded "emotional history" note — measured in #221.)
//
// ⚠️ Words that also mean something ordinary are only matched in a feeling phrase:
//   es "solo" = also "only" ("solo quiero hablar") ⇒ "me siento solo", "estoy solo", "muy solo", "soledad";
//   fr "seul" = also "the only one" ⇒ "me sens seul", "suis seul", "très seul", "solitude";
//   id "sendiri" = also "myself" ⇒ "sendirian", "kesepian", "merasa sendiri";
//   ur "ڈر" starts other words (ڈرامہ) ⇒ "ڈر لگ…", "ڈرتا/ڈرتی", "خوف".
// ⚠️ JS \b does not treat é/è/â as letters — after an accented ending use (?![a-zà-ÿ]) instead.
// Crisis wording is NOT here — crisis has its own checks (CRISIS_HINT_REGEX runs first in the route).

export type ExtraFeeling = "sadness" | "anxiety" | "fear" | "anger";

const L = String.raw;

const SAD: RegExp[] = [
  // es
  new RegExp(L`\b(triste|tristeza|deprimid[oa]|me siento sol[oa]|estoy sol[oa]|muy sol[oa]|soledad|llorando|ganas de llorar|vac[ií]o por dentro)\b`, "i"),
  // fr
  new RegExp(L`(\btriste\b|\btristesse\b|d[ée]prim[ée]e?|me sens (tr[eè]s |si )?seule?\b|suis (tout |toute )?seule?\b|tr[eè]s seule?\b|\bsolitude\b|je pleure|envie de pleurer)`, "i"),
  // pt
  new RegExp(L`\b(triste|tristeza|deprimid[oa]|sozinh[oa]|solid[aã]o|chorando|vontade de chorar)\b`, "i"),
  // ru (Cyrillic: no \b in JS without /u — stems)
  /(грустн|грусть|печал|одинок|одиночеств|тоскл|тоска|плачу|подавлен)/i,
  // zh
  /(难过|伤心|悲伤|孤独|寂寞|想哭|失落|沮丧|心情很差|心情不好)/,
  // id
  /\b(sedih|kesepian|sendirian|merasa sendiri|menangis|nangis|hampa|galau)\b/i,
  // ur
  /(اداس|اکیلا|اکیلی|اکیلاپن|تنہا|تنہائی|غمگین|دکھی|رونا آ|رو رہا|رو رہی)/,
  // lonely words missing from the existing lists
  /(एकटं|एकटा|एकटी|एकाकी)/, // mr
  /(একা|একাকী|নিঃসঙ্গ)/, // bn
  /(ਇਕੱਲਾ|ਇਕੱਲੀ|ਇਕੱਲਾਪਣ)/, // pa
  /(وحيد|وحيدة|الوحدة|بالوحدة|حزين|حزينة)/, // ar
];

const ANXIETY: RegExp[] = [
  new RegExp(L`\b(estr[eé]s|estresad[oa]|ansios[oa]|ansiedad|agobiad[oa]|preocupad[oa]|nervios[oa])\b`, "i"), // es
  new RegExp(L`(stress[ée]e?(?![a-zà-ÿ])|\bstress\b|angoiss[ée]e?|\bangoisse\b|anxieu(x|se)|inqui[eè]te?\b|d[ée]bord[ée]e?)`, "i"), // fr
  new RegExp(L`\b(estressad[oa]|estresse|ansios[oa]|ansiedade|preocupad[oa]|nervos[oa])\b`, "i"), // pt
  /(тревож|тревог|стресс|беспокою|волнуюсь|нервнича)/i, // ru
  /(焦虑|压力|紧张|担心|烦躁|不安)/, // zh
  /\b(stres|cemas|khawatir|gelisah|tertekan)\b/i, // id
  /(پریشان|ٹینشن|فکر ہو|گھبراہٹ|بےچین|بے چین|تناؤ)/, // ur
  /(ಒತ್ತಡ)/, // kn — "pressure/stress", missing from KN_STRESS
];

const FEAR: RegExp[] = [
  new RegExp(L`\b(miedo|asustad[oa]|aterrad[oa]|p[aá]nico)\b`, "i"), // es
  new RegExp(L`(\bpeur\b|effray[ée]e?|terrifi[ée]e?|\bpanique\b)`, "i"), // fr
  new RegExp(L`\b(medo|assustad[oa]|apavorad[oa]|p[aâ]nico)\b`, "i"), // pt
  /(страшно|страх|боюсь|испуган)/i, // ru
  /(害怕|恐惧|好怕)/, // zh
  /\b(takut|ketakutan|panik)\b/i, // id
  /(ڈر لگ|ڈرتا|ڈرتی|خوف)/, // ur
];

const ANGER: RegExp[] = [
  new RegExp(L`\b(enojad[oa]|enfadad[oa]|furios[oa]|rabia)\b`, "i"), // es
  new RegExp(L`(en col[eè]re|\bf[aâ]ch[ée]e?(?![a-zà-ÿ])|furieu(x|se)|[ée]nerv[ée]e?)`, "i"), // fr
  new RegExp(L`\b(irritad[oa]|raiva|furios[oa])\b`, "i"), // pt
  /(злюсь|бесит|раздраж|ярост)/i, // ru
  /(生气|愤怒|气死|恼火)/, // zh
  /\b(marah|kesal)\b/i, // id
  /(غصہ|غصے|ناراض)/, // ur
];

/** The feeling these extra words point to, or null. Order: sadness, anxiety, fear, anger. */
export function extraFeeling(text: string): ExtraFeeling | null {
  const t = String(text ?? "");
  if (!t.trim()) return null;
  if (SAD.some((re) => re.test(t))) return "sadness";
  if (ANXIETY.some((re) => re.test(t))) return "anxiety";
  if (FEAR.some((re) => re.test(t))) return "fear";
  if (ANGER.some((re) => re.test(t))) return "anger";
  return null;
}
