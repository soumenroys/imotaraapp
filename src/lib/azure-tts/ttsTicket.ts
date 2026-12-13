// 🎟️ Play-while-downloading tickets for /api/tts (owner, 13 Dec 2026).
//
// WHY: the HD voices (voices.ts) start sending audio after ~0.5 s but take 2–4 s to finish a sentence.
// The apps used to download the whole clip before playing it, so the HD voices would have made Imotara
// start speaking LATER. A phone's or browser's own audio player can play a link while it downloads —
// but a player can only GET a link: no sign-in header, no request body.
//
// HOW: the app POSTs exactly what it posts today plus `?ticket=1`. /api/tts runs every usual check
// (rate limit, sign-in, guest daily limit, text and language checks) and answers with a short-lived
// link. The link carries the request SEALED (AES-256-GCM) — the reply text is never readable in a URL or
// a log, and a link cannot be forged or edited. The GET then synthesizes and streams exactly as the POST
// would.
//
// ⛔ Never put the text in a URL unsealed (owner rule: reply text must never reach logs).
import crypto from "node:crypto";

export const TICKET_TTL_MS = 120_000;
/** Longer text stays on the old POST path (keeps the link a sane length). */
export const MAX_TICKET_TEXT = 1_500;

export type TtsTicketBody = {
    text: string; lang?: string; gender?: string; emotion?: string; chunkIndex?: number; speed?: number;
};
export type TtsTicket = { body: TtsTicketBody; uid: string; anon: boolean; exp: number };

function ticketKey(): Buffer {
    // Derived from a server-only secret that already exists — no new environment variable to manage.
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!secret) throw new Error("ticket key unavailable");
    return Buffer.from(crypto.hkdfSync("sha256", secret, "imotara", "imotara-tts-ticket-v1", 32));
}

export function sealTicket(t: Omit<TtsTicket, "exp">, now = Date.now()): string {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv("aes-256-gcm", ticketKey(), iv);
    const plain = Buffer.from(JSON.stringify({ ...t, exp: now + TICKET_TTL_MS }), "utf8");
    const enc = Buffer.concat([c.update(plain), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64url");
}

/** The ticket, or null when it is malformed, tampered with, or expired. Never throws. */
export function openTicket(token: string, now = Date.now()): TtsTicket | null {
    try {
        const raw = Buffer.from(token, "base64url");
        if (raw.length < 29) return null;
        const d = crypto.createDecipheriv("aes-256-gcm", ticketKey(), raw.subarray(0, 12));
        d.setAuthTag(raw.subarray(12, 28));
        const t = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8")) as TtsTicket;
        if (typeof t?.exp !== "number" || t.exp < now) return null;
        if (typeof t.uid !== "string" || typeof t.body?.text !== "string") return null;
        return t;
    } catch {
        return null;
    }
}
