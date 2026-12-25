// 25 Dec night (owner chose "Arabic dialect mixing"): in 32 saved Arabic test replies the person wrote EGYPTIAN every
// time, yet 19 replies carried Levantine / Gulf words (شو، تحكي، إيش، لإلك، عنجد، قديش، هاد، حدا، كيفك، هالكلام …).
// The only dialect rule was mid-prompt (naturalSpeech) — drowned, as #266 showed. This gives one short line for the
// final check: the dialect the PERSON writes, read from their own words only; no line when unclear (or plain MSA).
// letters + marks only: ، ؛ ؟ (U+060C / 061B / 061F) must count as a word edge
const A = "\\u0621-\\u063A\\u0640-\\u065F\\u0670-\\u06D3";
const w = (words: readonly string[]) => new RegExp(`(?<![${A}])(?:${words.join("|")})(?![${A}])`, "gu");

const EGY = w(["إيه", "ايه", "عايز", "عايزة", "عاوز", "عاوزة", "دلوقتي", "دلوقت", "أوي", "اوي", "إزاي", "ازاي", "كده", "كدا", "ده", "بتاع", "بتاعي", "بتاعتي", "خالص", "امبارح", "إمبارح", "النهارده", "النهاردة", "برضه", "برضو", "ليا", "مفيش", "ماليش", "اتخانقت", "هكلمها", "هعمل", "هجرب", "حاجة", "تاني", "شوية", "بجد", "عشان", "علشان", "ليه"]);
const LEV = w(["شو", "بدي", "بدك", "بدها", "هيك", "هلق", "هلأ", "منيح", "منيحة", "عنجد", "هاد", "هادا", "هيدا", "هيدي", "حدا", "كيفك", "لسا", "مبلا", "إلي", "إلك", "تعا", "كتير"]);
const GULF = w(["شلون", "شلونك", "وش", "الحين", "أبي", "ابي", "أبغى", "ابغى", "وايد", "حيل", "زين", "مب", "ترا"]);

export type ArDialect = "egy" | "lev" | "gulf";

const count = (re: RegExp, s: string) => (s.match(re) ?? []).length;

/** The person's dialect from their own messages (quotes are the caller's business): the clear winner, or null. */
export function arabicDialect(userTexts: readonly string[]): ArDialect | null {
  let e = 0, l = 0, g = 0;
  for (const u of userTexts) { e += count(EGY, u); l += count(LEV, u); g += count(GULF, u); }
  const top = Math.max(e, l, g);
  if (top === 0) return null;
  // one clear word is enough when nothing points elsewhere (turn 1: "اتخانقت", "ليا", "شو") — the lists hold no MSA words
  if (top === 1) return e === 1 && l + g === 0 ? "egy" : l === 1 && e + g === 0 ? "lev" : g === 1 && e + l === 0 ? "gulf" : null;
  if (e === top && e >= 2 * Math.max(l, g, 0.5)) return "egy";
  if (l === top && l >= 2 * Math.max(e, g, 0.5)) return "lev";
  if (g === top && g >= 2 * Math.max(e, l, 0.5)) return "gulf";
  return null;
}

export const AR_DIALECT_LINE: Readonly<Record<ArDialect, string>> = {
  egy: "THE PERSON WRITES EGYPTIAN ARABIC — write the whole reply in Egyptian, the way they do (إيه / عايز / دلوقتي / أوي / حاجة / إزاي / كده / حصل / شوية). Not one Levantine or Gulf word: never شو، بدك، عنجد، هيك، قديش، هاد، حدا، كيفك، إلك / لإلك، هالـ (say الـ … ده / دي)، تحكي / احكيلي (say تقول / قوليلي)، صار (say حصل)، إيش / وش (say إيه)، شوي (say شوية).",
  lev: "THE PERSON WRITES LEVANTINE ARABIC — write the whole reply in Levantine, the way they do (شو / بدك / هلق / كتير / منيح / هيك / شي / صار / احكيلي). Not one Egyptian or Gulf word: never إيه، عايز، دلوقتي، أوي، ده / دي، كده، إزاي، حاجة (say شي)، حصل (say صار)، إيش / وش (say شو)، الحين.",
  gulf: "THE PERSON WRITES GULF ARABIC — write the whole reply in Gulf Arabic, the way they do (شلون / وش / إيش / زين / أبي / الحين / وايد). Not one Egyptian or Levantine word: never إيه، عايز، دلوقتي، أوي، كده، إزاي، شو، بدك، هلق، هيك، منيح.",
};
