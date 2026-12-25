// src/lib/imotara/genderSlip.ts
// Owner 25 Dec 2026 (#307 gender): in pt / es / fr the first replies — before the person has said anything that
// shows their gender — talk to them in the masculine ("você ficou chateado", "deve te deixar bem dividido",
// "tu n'es pas obligé"). A prompt line (IMOTARA_REPLY_GENDER_NEUTRAL) did not change it (pt test 25 Dec), so the
// FINISHED reply is checked and, only when such a word is found, just those sentences are rewritten in neutral
// words — and the rewrite is used only if nothing else in the reply changed. Same shape as scriptSlip.ts (#197).
//
// ⛔ Only pt es fr · only while the person's gender is unknown (no app setting, no feminine/masculine words of
//    their own) · never on a crisis reply · switch IMOTARA_REPLY_GENDER_REPAIR=on, and the tested-language list.
// ⛔ The reply's other sentences are never rewritten: acceptGenderRepair() refuses anything else.
import { replyQualityLangOk, userGenderLine } from "@/lib/imotara/replyRound2";

type Env = Record<string, string | undefined>;
const code = (lang: string | null | undefined) => String(lang ?? "").trim().toLowerCase().split("-")[0] || "en";
const R = (s: string) => new RegExp(s, "giu");
const B = String.raw`(?<![\p{L}\p{M}])`;
const E = String.raw`(?![\p{L}\p{M}])`;

export const isGenderRepairOn = (env: Env = process.env) => (env.IMOTARA_REPLY_GENDER_REPAIR ?? "").trim().toLowerCase() === "on";

// Masculine words that describe how a person feels / is (each has a different feminine form).
const PT_ADJ = "cansado|exausto|sozinho|preocupado|estressado|chateado|irritado|nervoso|perdido|esgotado|frustrado|decepcionado|desiludido|magoado|ansioso|aliviado|tranquilo|confuso|arrasado|assustado|mexido|dividido|abalado|sobrecarregado|travado|isolado|culpado|pressionado|desanimado|desvalorizado|ignorado|esquecido|rejeitado|incompreendido|cobrado|sufocado|envergonhado|obrigado|acostumado|animado|orgulhoso";
const PT_MOD = String.raw`(?:(?:não|muito|tão|super|bem|meio|todo|um\s+pouco|bastante|ainda|já|mais|meio\s+que|tipo|até|totalmente|completamente|ainda\s+mais)\s+){0,3}`;
const PT_YOU = String.raw`(?:(?:você|vc|tu)\s+(?:não\s+)?(?:está|esteja|estava|estiver|estivesse|tá|ficou|fica|ficar|ficaria|ficando|anda|parece|pareça|se\s+sente|se\s+sentiu|se\s+sentir|se\s+sentindo|é|seja|foi)|te\s+(?:deixa|deixar|deixando|deixou|deixaria|deixam|deixaram|deixe|deixem|sentir|sentindo)|(?:te\s+)?sentir\s+(?:que\s+)?|se\s+sentir|deixar\s+você|deixando\s+você|deixou\s+você|(?:^|[,;:—–]\s*|você\s+)(?:deve|pode|deva)\s+(?:estar|ficar|ter\s+ficado|se\s+sentir|te\s+deixar))`;

const ES_ADJ = "cansado|agotado|harto|preocupado|nervioso|enfadado|enojado|estresado|frustrado|rayado|decepcionado|perdido|agobiado|asustado|cabreado|quemado|bloqueado|tranquilo|contento|aliviado|dolido|herido|ansioso|confundido|desanimado|deprimido|aburrido|molesto|celoso|rendido|reventado|solo|tocado|abrumado|dividido|atrapado|presionado|obligado|acostumado|orgulloso|olvidado|ignorado|rechazado|incomprendido|saturado|angustiado|bajoneado";
const ES_MOD = String.raw`(?:(?:no|muy|tan|re|súper|super|bien|bastante|un\s+poco|algo|demasiado|medio|ya|todavía|aún|más)\s+){0,3}`;
const ES_YOU = String.raw`(?:estás|estés|estabas|estuviste|estuvieras|te\s+sientes|te\s+sientas|te\s+sentías|te\s+sentiste|sentirte|sintiéndote|te\s+quedaste|te\s+quedas|quedarte|te\s+deja|te\s+dejó|te\s+deje|te\s+ha\s+dejado|te\s+han\s+dejado|haberte\s+(?:dejado|quedado)|dejarte|dejándote|te\s+tiene|te\s+tienen|te\s+ves|andas|pareces|eres|seas|(?:^|[,;:—–]\s*)(?:debes|puedes)\s+(?:estar|sentirte|quedarte))`;

const FR_ADJ = "fatigué|crevé|épuisé|vidé|stressé|perdu|paumé|seul|déçu|énervé|blessé|dégoûté|saoulé|largué|bloqué|débordé|angoissé|inquiet|heureux|jaloux|désolé|fâché|découragé|déprimé|obligé|touché|secoué|tiraillé|partagé|vexé|frustré|contrarié|agacé|dépassé|submergé|soulagé|rassuré|coincé|isolé|oublié|ignoré|rejeté|incompris|mis\s+de\s+côté|habitué|fier|prêt|sûr|content";
const FR_MOD = String.raw`(?:(?:pas|plus|juste|trop|tellement|super|hyper|vraiment|si|tout|assez|complètement|un\s+peu|encore|carrément|très|un\s+brin|aussi)\s+){0,3}`;
const FR_YOU = String.raw`(?:tu\s+(?:ne\s+|n['’])?(?:es|étais|sois|serais|seras|te\s+sens|te\s+sentais|te\s+sentes|t['’]es\s+senti|as\s+l['’]air|restes|deviens|parais)|t['’]es|te\s+sentir|tu\s+dois\s+être|(?:t['’]a|te|t['’]avoir)\s+(?:laissé|rendu|laisse|rend|laisser|rendre)|tu\s+(?:dois|peux|devais|pourrais)\s+${FR_MOD}(?:te\s+sentir|être))`;

type Spec = { you: string; mod: string; adj: string };
const SPEC: Readonly<Record<string, Spec>> = {
  pt: { you: PT_YOU, mod: PT_MOD, adj: PT_ADJ },
  es: { you: ES_YOU, mod: ES_MOD, adj: ES_ADJ },
  fr: { you: FR_YOU, mod: FR_MOD, adj: FR_ADJ },
};
export const GENDER_REPAIR_LANGS = Object.keys(SPEC);

// A slash / bracket / dot form is never right in a reply (cansado/a, fatigué(e), solo(a), déçu·e).
const SLASH = R(String.raw`${B}\p{L}+(?:\/(?:a|as|e|es|o|os)|\((?:a|as|e|es|o|os)\)|·(?:e|es))${E}`);

function youAdj(lang: string): RegExp | null {
  const s = SPEC[code(lang)];
  if (!s) return null;
  // "you …(up to 6 words)… ADJ" in the same sentence (25 Dec recheck: "te deixando meio pra baixo ou talvez até frustrado").
  // A wider net is safe: a sentence flagged by mistake (the word is about someone else) is never changed —
  // acceptGenderRepair() refuses any rewrite that still holds the word, so the reply stays as it was.
  return R(`${B}${s.you}(?:\\s+[^\\s.!?]+){0,6}?\\s+${s.mod}(?:${s.adj})${E}|${B}${s.you}${s.mod}(?:${s.adj})${E}`);
}

/** The sentences of a reply (kept exactly as written, so they can be found again). */
export function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?…])\s+|\n+/u).map((s) => s.trim()).filter(Boolean);
}

/** Sentences that address the person in the masculine (or with a slash form). Empty ⇒ nothing to do. */
export function findGenderSlips(reply: string, lang: string | null | undefined): string[] {
  const re = youAdj(code(lang));
  if (!re) return [];
  const out: string[] = [];
  for (const s of sentencesOf(reply)) {
    re.lastIndex = 0; SLASH.lastIndex = 0;
    if (re.test(s) || SLASH.test(s)) out.push(s);
  }
  return out;
}

/** When the check runs at all: tested language, pt/es/fr, switch on, no crisis, and the person's gender unknown. */
export function genderRepairApplies(ctx: { lang: string | null | undefined; crisis: boolean; userGender?: unknown; userTexts: readonly string[] }, env: Env = process.env): boolean {
  if (!isGenderRepairOn(env) || ctx.crisis) return false;
  const l = code(ctx.lang);
  if (!SPEC[l] || !replyQualityLangOk(l, env)) return false;
  if (ctx.userGender === "female" || ctx.userGender === "male") return false; // the app setting already decides
  return userGenderLine(l, ctx.userTexts) === ""; // their own words already show it ⇒ the reply follows them
}

// Examples are deliberately NOT the sentences from the 25 Dec tests (a test must not grade a copied example).
const EXAMPLES: Readonly<Record<string, string>> = {
  pt: "'você deve estar exausto' → 'isso deve estar te esgotando'; 'você ficou preocupado com ele?' → 'isso com ele te preocupou?'; 'você não está sozinho' → 'você não está só nessa'; 'fico feliz que você esteja mais aliviado' → 'que bom que isso te trouxe um alívio'",
  es: "'debes estar agotado' → 'eso tiene que estar agotándote'; '¿te quedaste preocupado?' → '¿eso te dejó con preocupación?'; 'no estás solo' → 'aquí estoy contigo'; 'me alegra que estés más tranquilo' → 'me alegra que eso te haya dado algo de calma'",
  fr: "'tu dois être épuisé' → 'ça doit t'épuiser'; 'tu n'es pas obligé de' → 'tu n'as pas à'; 'tu as été déçu ?' → 'ça t'a déçu·e' is WRONG — say 'ça t'a fait de la peine ?'; 'tu n'es pas seul' → 'je suis là avec toi'",
};

export function genderRepairInstruction(reply: string, sentences: string[], lang: string | null | undefined): { system: string; user: string } {
  const l = code(lang);
  return {
    system:
      `You fix one problem in a short, warm chat message (language: ${l}). We do not know whether the person it speaks to is a man or a woman, ` +
      `but the listed sentences describe the person with masculine words. Rewrite ONLY the listed sentences so that nothing said about the person shows a gender. ` +
      `Say it the way a native speaker would naturally say it to a friend in a chat: you may reword the whole sentence — use a verb ("isso te chateou"), ` +
      `or speak about the situation or the feeling itself instead of describing the person. Examples of the idea (do not copy them): ${EXAMPLES[l] ?? ""}. ` +
      `The new sentence must be fully grammatical, sound natural and everyday (never stiff or bookish), keep the same meaning, the same question or statement, the same warmth and the same tu/você/vous form, and be about the same length. ` +
      `Keep it personal — still spoken TO the person (te / t' / toi / você / contigo / ti), e.g. 'ça doit t'épuiser', never a sentence that no longer addresses them ('ça doit épuiser'). ` +
      `Never a slash, bracket or dot form (cansado/a, fatigué(e), déçu·e) and never the feminine either. ` +
      `Words about OTHER people (a mother, a friend) stay exactly as they are. ` +
      `Do not change, add, remove or reorder anything else: every other sentence, punctuation mark, emoji and line break stays exactly as it is. ` +
      `Return only the full corrected message, nothing else.`,
    user: `Sentences to rewrite:\n${sentences.map((s) => `- ${s}`).join("\n")}\n\nMessage:\n${reply}`,
  };
}

/**
 * Use the rewrite only if it is safe: no masculine "you" word or slash form left, no new feminine form for
 * the person, the length within −15% / +20%, and every sentence that was not listed still there word for word, in order.
 */
export function acceptGenderRepair(original: string, repaired: string, sentences: string[], lang: string | null | undefined): boolean {
  const r = repaired.trim();
  if (!r || sentences.length === 0) return false;
  if (findGenderSlips(r, lang).length > 0) return false;
  const ratio = r.length / original.trim().length;
  if (ratio < 0.85 || ratio > 1.2) return false;
  if (feminineYou(r, lang) > feminineYou(original, lang)) return false;
  // 25 Dec recheck: every masculine word of the listed sentences must be gone (a rewrite once kept "frustrado").
  const inListed = sentences.reduce((n, x) => n + adjCount(x, lang), 0);
  if (adjCount(r, lang) > adjCount(original, lang) - inListed) return false;
  const flagged = new Set(sentences);
  let from = 0;
  for (const s of sentencesOf(original)) {
    if (flagged.has(s)) continue;
    const at = r.indexOf(s, from);
    if (at < 0) return false;
    from = at + s.length;
  }
  return true;
}

// The feminine twin of each masculine word (…o → …a, …é → …ée, seul → seule, inquiet → inquiète, heureux → heureuse).
function feminineYou(text: string, lang: string | null | undefined): number {
  const s = SPEC[code(lang)];
  if (!s) return 0;
  const fem = s.adj.split("|").map((w) =>
    w.endsWith("eux") ? w.slice(0, -1) + "se" : w === "inquiet" ? "inquiète" : w.endsWith("o") ? w.slice(0, -1) + "a" : w.endsWith("e") && code(lang) === "es" ? w : w + "e",
  ).join("|");
  const re = R(`${B}${s.you}\\s*${s.mod}(?:${fem})${E}`);
  return (text.match(re) ?? []).length;
}

function adjCount(text: string, lang: string | null | undefined): number {
  const s = SPEC[code(lang)];
  return s ? (text.match(R(`${B}(?:${s.adj})${E}`)) ?? []).length : 0;
}
