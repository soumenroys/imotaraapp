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

export function timeInstruction(t: { hour: number; minute: number } | null, mayMention = true): string {
    if (!t) {
        return "TIME: You do NOT know the person's local time. Never say or assume morning / afternoon / evening / night (or 'today' weather or light) unless THEY said it.\n";
    }
    const h12 = t.hour % 12 === 0 ? 12 : t.hour % 12;
    const ampm = t.hour < 12 ? "AM" : "PM";
    const hhmm = `${h12}:${String(t.minute).padStart(2, "0")} ${ampm}`;
    // Same rhythm as the name (29 Nov 2026 test: with the time known, EVERY reply said "so late at night"):
    // the part of day may be mentioned on the first reply and every 4th; in between it is known, never raised.
    return mayMention
        ? `TIME: It is about ${hhmm} where the person is — ${partOfDay(t.hour)}. If you mention the time of day it must match this; you do not have to mention it.\n`
        : `TIME: It is about ${hhmm} where the person is — ${partOfDay(t.hour)}. Do NOT mention the time of day in this reply (it was brought up recently) — but never contradict it.\n`;
}
