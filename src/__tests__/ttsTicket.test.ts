// 13 Dec 2026 — play-while-downloading tickets (ttsTicket.ts): the reply text travels SEALED, a link cannot
// be forged or edited, it expires, and the ticket is only handed out after every usual check.
import { describe, it, expect, beforeAll } from "vitest";
import fs from "fs";
import path from "path";
import { sealTicket, openTicket, TICKET_TTL_MS, MAX_TICKET_TEXT } from "@/lib/azure-tts/ttsTicket";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/tts/route.ts"), "utf8");
const T = { body: { text: "আমি তোমার কথা শুনছি।", lang: "bn", gender: "male", speed: 0.95, chunkIndex: 0 }, uid: "u1", anon: true };

beforeAll(() => { process.env.SUPABASE_SERVICE_ROLE_KEY ||= "test-secret-for-tickets"; });

describe("ticket sealing", () => {
    it("round-trips", () => {
        const now = 1_000_000;
        const t = openTicket(sealTicket(T, now), now + 1000);
        expect(t?.body).toEqual(T.body);
        expect(t?.uid).toBe("u1");
        expect(t?.anon).toBe(true);
    });
    it("the text is not readable in the link", () => {
        const tok = sealTicket(T);
        expect(tok).not.toContain("আমি");
        expect(Buffer.from(tok, "base64url").toString("utf8")).not.toContain("আমি");
        expect(tok).toMatch(/^[A-Za-z0-9_-]+$/); // URL-safe, nothing to escape
    });
    it("two tickets for the same text differ (no linking of identical replies)", () => {
        expect(sealTicket(T)).not.toBe(sealTicket(T));
    });
    it("expires", () => {
        const now = 5_000_000;
        expect(openTicket(sealTicket(T, now), now + TICKET_TTL_MS + 1)).toBeNull();
    });
    it("a tampered link is refused, never thrown", () => {
        const raw = Buffer.from(sealTicket(T), "base64url");
        raw[raw.length - 1] ^= 1;
        expect(openTicket(raw.toString("base64url"))).toBeNull();
        expect(openTicket("")).toBeNull();
        expect(openTicket("not-a-ticket")).toBeNull();
    });
    it("a link for normal reply chunks stays a sane length", () => {
        const long = { ...T, body: { ...T.body, text: "অ".repeat(240) } };
        expect(sealTicket(long).length).toBeLessThan(1400);
        expect(MAX_TICKET_TEXT).toBeLessThanOrEqual(1500);
    });
});

describe("/api/tts hands out tickets only after every usual check", () => {
    it("the ticket answer comes after the guest daily-limit check and the language check", () => {
        const quota = ROUTE.indexOf("count >= ANONYMOUS_TTS_DAILY_LIMIT");
        const lang = ROUTE.indexOf('{ error: "unsupported_language", lang: String(lang) }');
        const issue = ROUTE.indexOf('req.nextUrl.searchParams.get("ticket") === "1"');
        expect(quota).toBeGreaterThan(-1);
        expect(issue).toBeGreaterThan(quota);
        expect(issue).toBeGreaterThan(lang);
    });
    it("only a ticket skips the sign-in checks", () => {
        expect(ROUTE).toContain("let user: { id: string; is_anonymous?: boolean } | null = ticket ? { id: ticket.uid, is_anonymous: ticket.anon } : null;");
        expect(ROUTE).toContain("    if (!ticket) {\n");
    });
    it("an invalid or expired link is 410, and ticket audio is never cached", () => {
        expect(ROUTE).toContain('{ error: "ticket_invalid_or_expired" }, { status: 410');
        expect(ROUTE).toContain('"Cache-Control": ticket ? "private, no-store" : "public, max-age=86400"');
    });
    it("🔴 kill switch: TTS_TICKETS_OFF=1 makes the server answer a ticket request with audio, as before", () => {
        expect(ROUTE).toContain('req.nextUrl.searchParams.get("ticket") === "1" && process.env.TTS_TICKETS_OFF !== "1"');
    });
    it("🍎 Apple's 2-byte probe is answered without synthesizing — only after the link is validated", () => {
        const get = ROUTE.slice(ROUTE.indexOf("export async function GET"));
        const probe = get.indexOf('req.headers.get("range") === "bytes=0-1"');
        expect(probe).toBeGreaterThan(get.indexOf('{ error: "ticket_invalid_or_expired" }'));   // a forged link is still 410
        expect(probe).toBeLessThan(get.indexOf("return handleTts(inner, ticket)"));             // no Azure call for it
        expect(get).toContain('"Content-Range": "bytes 0-1/*"');
    });
    it("too-long text gets no ticket (the app then uses the plain POST)", () => {
        expect(ROUTE).toContain("if (text.length > MAX_TICKET_TEXT) {");
    });
    it("the guest's count is still recorded where the audio is made, not when the ticket is issued", () => {
        const issue = ROUTE.indexOf('req.nextUrl.searchParams.get("ticket") === "1"');
        const count = ROUTE.indexOf('event_type: "tts"');
        expect(count).toBeGreaterThan(issue);
    });
});
