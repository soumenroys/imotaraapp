// src/lib/imotara/replyNameAndTime.ts
// 🔑 Owner, 29 Nov 2026 (iPhone test, 1.7.7):
//  1. "it keeps saying my name in every reply" — the prompt already said "Use it naturally (not every line)"
//     and the model ignored it. A rule in a prompt is not a gate; this is decided in CODE: the name is offered
//     on the FIRST reply and then on every 4th; on the others the model is told not to use it.
//     (Counted by replies, not by searching for the name: replies often write it in the reply's own script.)
//  2. "it said 'a quiet afternoon' at 3:50 at night" — the reply route had NO time at all, so the model
//     guessed. Clients now send their local hour/minute; with none, the model is told it does not know.

export const NAME_EVERY_NTH_REPLY = 4;

/** May the person's name be used in THIS reply? priorReplies = assistant replies already in the conversation. */
export function nameAllowedThisReply(priorReplies: number): boolean {
    return priorReplies <= 0 || priorReplies % NAME_EVERY_NTH_REPLY === 0;
}

export function nameInstruction(name: string, allowed: boolean): string {
    if (!name) return "";
    return allowed
        ? `The user's preferred name is: ${name}.\nYou MAY use it once in this reply if it feels natural — it is never required.\n`
        : "NAME: Do NOT use the user's name in this reply — it was used recently, and repeating it in every reply feels mechanical. Just talk to them.\n";
}

export type PartOfDay = "early morning" | "morning" | "afternoon" | "evening" | "night";

export function partOfDay(hour: number): PartOfDay {
    if (hour >= 5 && hour < 8) return "early morning";
    if (hour >= 8 && hour < 12) return "morning";
    if (hour >= 12 && hour < 17) return "afternoon";
    if (hour >= 17 && hour < 21) return "evening";
    return "night"; // 21:00 – 04:59
}

/** Reads the client's local time from the request body; null when absent or not a real clock time. */
export function clientLocalTime(body: unknown): { hour: number; minute: number } | null {
    const b = (body ?? {}) as Record<string, unknown>;
    const h = Number(b.clientLocalHour), m = Number(b.clientLocalMinute ?? 0);
    if (!Number.isInteger(h) || h < 0 || h > 23) return null;
    if (!Number.isInteger(m) || m < 0 || m > 59) return null;
    return { hour: h, minute: m };
}

/**
 * #215 (owner, 29 Nov 2026): does the person's latest message ASK about the time / part of day?
 * Between the 1st and every 4th reply the model is told not to raise the time of day (#211) — and it
 * obeyed even when ASKED (live, 6-reply thread at 12:23: 2 of 3 replies dodged; the app said "evening").
 * Decided here in CODE, per language. Erring wide is safe: a match only PERMITS saying the real part of
 * day for this one reply; it never makes the reply mention it.
 */
const TIME_QUESTION: RegExp[] = [
    /\b(what time|what'?s the time|what is the time|time is it|time of (the )?day|part of (the )?day|is it (morning|afternoon|evening|night)|(morning|day) or (night|evening)|how late is it)\b/i, // en
    /\b(kitne baje|kya time|time kya|kya samay|samay kya|koto baje|kota baje|kokhon|ki somoy)\b/i, // romanized hi / bn
    /(कितने बजे|क्या समय|समय क्या|कितना समय हुआ|कौन सा समय|दिन का कौन सा|सुबह है या|रात है या|किती वाजले|वेळ काय|किती वाजता|दिवसाचा कोणता)/, // hi, mr
    /(কটা বাজে|ক'টা বাজে|কয়টা বাজে|সময় কত|কী সময়|দিনের কোন সময়|সকাল না রাত|রাত না দিন)/, // bn
    /(மணி என்ன|என்ன நேரம்|எத்தனை மணி|நேரம் என்ன)/, // ta
    /(టైం ఎంత|సమయం ఎంత|ఎన్ని గంటలు|ఏ సమయం)/, // te
    /(ಸಮಯ ಎಷ್ಟು|ಎಷ್ಟು ಗಂಟೆ|ಟೈಮ್ ಎಷ್ಟು|ಯಾವ ಸಮಯ)/, // kn
    /(സമയം എത്ര|എത്ര മണി|മണി എത്ര|ഏത് സമയം)/, // ml
    /(કેટલા વાગ્યા|કેટલા વાગે|સમય શું|કયો સમય)/, // gu
    /(ਕਿੰਨੇ ਵਜੇ|ਸਮਾਂ ਕੀ|ਟਾਈਮ ਕੀ|ਕਿਹੜਾ ਸਮਾਂ)/, // pa
    /(କେତେ ବାଜିଲା|କେତେଟା ବାଜିଲା|ସମୟ କେତେ|କେଉଁ ସମୟ)/, // or
    /(کتنے بجے|کیا وقت|وقت کیا|دن کا کون سا)/, // ur
    /(كم الساعة|الساعة كم|ما الوقت|وقت من اليوم|جزء من اليوم|صباح أم مساء|صباحا أم مساء)/, // ar
    /(מה השעה|איזו שעה|איזה חלק של היום|בוקר או ערב|זמן ביום)/, // he
    /(wie spät|welche uhrzeit|wie ?viel uhr|tageszeit)/i, // de
    /(何時|今の時間|時間帯|朝か夜|朝なのか夜なのか)/, // ja
    /(qu[eé] hora|momento del d[ií]a|parte del d[ií]a|es de d[ií]a|es de noche)/i, // es
    /(quelle heure|moment de la journ[ée]e|partie de la journ[ée]e|matin ou (le )?soir)/i, // fr
    /(que horas|que hora|parte do dia|momento do dia|[ée] dia ou noite)/i, // pt
    /(который час|сколько времени|время суток|утро или вечер|какое сейчас время)/i, // ru
    /(几点|什么时间|什么时候了|一天中的什么时候|早上还是晚上)/, // zh
    /(jam berapa|pukul berapa|waktu apa|pagi atau malam|bagian hari)/i, // id
];

export function asksAboutTime(text: unknown): boolean {
    const t = typeof text === "string" ? text : "";
    return t.length > 0 && TIME_QUESTION.some((re) => re.test(t));
}

export function timeInstruction(t: { hour: number; minute: number } | null, mayMention = true, asked = false): string {
    if (!t) {
        return "TIME: You do NOT know the person's local time. Never say or assume morning / afternoon / evening / night (or 'today' weather or light) unless THEY said it.\n";
    }
    const h12 = t.hour % 12 === 0 ? 12 : t.hour % 12;
    const ampm = t.hour < 12 ? "AM" : "PM";
    const hhmm = `${h12}:${String(t.minute).padStart(2, "0")} ${ampm}`;
    // Same rhythm as the name (29 Nov 2026 test: with the time known, EVERY reply said "so late at night"):
    // the part of day may be mentioned on the first reply and every 4th; in between it is known, never raised.
    // #215: they ASKED — answer from the real clock, whatever the rhythm says.
    if (asked) return `TIME: It is about ${hhmm} where the person is — ${partOfDay(t.hour)}. They are asking about the time or part of day: answer that from this, correctly, at the start of your reply — never guess it from anything else in the conversation — then carry on exactly as you normally would (same warmth, length, and anything else you would have offered).\n`;
    return mayMention
        ? `TIME: It is about ${hhmm} where the person is — ${partOfDay(t.hour)}. If you mention the time of day it must match this; you do not have to mention it.\n`
        : `TIME: It is about ${hhmm} where the person is — ${partOfDay(t.hour)}. Do NOT mention the time of day in this reply (it was brought up recently) — but never contradict it.\n`;
}
