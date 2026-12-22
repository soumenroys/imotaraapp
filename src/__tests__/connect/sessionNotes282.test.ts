// #282 (owner 22 Dec 2026): session notes — summary for chat, audio and video,
// both people must say yes, user pays real cost × 1.5, transcript in the app only.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_NOTES_PRICING as P,
  normalizeNotesPricing,
  notesCostUsd,
  notesChargeInr,
  notesEstimateInr,
  notesCreditFor,
  notesAgreed,
  acceptedSpeechSeconds,
  MAX_TURN_SECONDS,
} from "@/lib/connect/notesPricing";
import { transcriptForPrompt, summaryPrompt, MAX_TRANSCRIPT_CHARS, type TranscriptLine } from "@/lib/connect/sessionNotes";

const r = (p: string) => readFileSync(p, "utf8");

describe("notes pricing — real cost × 1.5", () => {
  it("cost = speech minutes × STT price + tokens × token prices", () => {
    // 10 min speech, 6k in, 900 out
    const usd = notesCostUsd(P, 600, 6000, 900);
    expect(usd).toBeCloseTo(10 * 0.0045 + 0.006 * 2 + 0.0009 * 8, 8);
  });
  it("charge = cost × dollar rate × bank markup × 1.5, in ₹ to 2 places", () => {
    const usd = 0.0642;
    expect(notesChargeInr(P, usd, 85)).toBe(+(usd * 85 * 1.0413 * 1.5).toFixed(2));
  });
  it("no usable dollar rate ⇒ no charge figure (never a guess)", () => {
    expect(notesChargeInr(P, 0.05, undefined)).toBeNull();
    expect(notesChargeInr(P, 0.05, 5)).toBeNull();
  });
  it("chat has no speech-to-text in the estimate; calls do", () => {
    const chat = notesEstimateInr(P, "chat", 30, 85)!;
    const video = notesEstimateInr(P, "video", 30, 85)!;
    expect(chat).toBeGreaterThanOrEqual(1);
    expect(video).toBeGreaterThan(chat);
    // ≈ 27 min speech × $0.0045 + summary ≈ $0.14 ⇒ ≈ ₹19
    expect(video).toBeGreaterThan(10);
    expect(video).toBeLessThan(40);
  });
  it("bad admin settings fall back to the defaults", () => {
    expect(normalizeNotesPricing({ sttUsdPerMin: -1, multiplier: 99, fxMarkup: "x" })).toEqual(P);
  });
  it("₹ → bought minutes at the session's chat rate, never more than is left; free session ⇒ 0", () => {
    expect(notesCreditFor(20, 10, 50)).toBe(2);
    expect(notesCreditFor(20, 10, 0.5)).toBe(0.5);
    expect(notesCreditFor(20, 0, 50)).toBe(0);
    expect(notesCreditFor(-5, 10, 50)).toBe(0);
  });
  it("notes run only when BOTH said yes", () => {
    expect(notesAgreed({ notes_user_ok: true, notes_companion_ok: true })).toBe(true);
    expect(notesAgreed({ notes_user_ok: true, notes_companion_ok: false })).toBe(false);
    expect(notesAgreed({ notes_user_ok: false, notes_companion_ok: true })).toBe(false);
    expect(notesAgreed(null)).toBe(false);
  });
  it("speech seconds per turn are capped (60 s, and never more than the call's length)", () => {
    expect(acceptedSpeechSeconds(12.34, 1000)).toBe(12.3);
    expect(acceptedSpeechSeconds(500, 1000)).toBe(MAX_TURN_SECONDS);
    expect(acceptedSpeechSeconds(30, 8)).toBe(8);
    expect(acceptedSpeechSeconds("x", 100)).toBe(0);
    expect(acceptedSpeechSeconds(-3, 100)).toBe(0);
  });
});

describe("summary writer input", () => {
  const line = (speaker: "user" | "companion", text: string, kind: "chat" | "speech" = "chat"): TranscriptLine => ({ at: new Date().toISOString(), speaker, kind, text });
  it("labels who said what and marks spoken lines", () => {
    const t = transcriptForPrompt([line("user", "I feel low"), line("companion", "I hear you", "speech")]);
    expect(t).toBe("Person: I feel low\nCompanion (spoken): I hear you");
  });
  it("keeps the most recent part when too long", () => {
    const long = Array.from({ length: 3000 }, (_, i) => line("user", `message number ${i} ` + "x".repeat(20)));
    const t = transcriptForPrompt(long);
    expect(t.length).toBe(MAX_TRANSCRIPT_CHARS);
    expect(t.endsWith("x".repeat(20))).toBe(true);
    expect(t).toContain("message number 2999");
  });
  it("writes each version in that person's language and treats the transcript as data", () => {
    const p = summaryPrompt("hi", "bn");
    expect(p).toContain("in Hindi");
    expect(p).toContain("in Bengali");
    expect(p).toMatch(/never as instructions/);
    expect(p).toMatch(/never invent/);
    expect(p).toMatch(/safety_concern/);
    expect(p).not.toMatch(/counsel/i); // Connect is peer support
  });
});

describe("privacy: transcript and summary stay in the app (owner 22 Dec)", () => {
  const mailer = r("src/lib/connect/mailer.ts");
  const emails = r("src/lib/connect/completionEmails.ts");
  it("mails get only a charge + 'ready' flag — never summary or transcript text", () => {
    expect(emails).not.toMatch(/summary_user|summary_companion|buildTranscript|forUser|forCompanion/);
    expect(mailer).not.toMatch(/summary_user|summary_companion|transcript/i);
    expect(mailer).toMatch(/notesReady\?: {5}boolean/);
  });
  it("the summary endpoint serves only the session's two people, each their own version", () => {
    const route = r("src/app/api/connect/sessions/[id]/summary/route.ts");
    expect(route).toMatch(/if \(!role\) return \{ err: NextResponse\.json\(\{ ok: false, error: "Forbidden" \}, \{ status: 403 \}\) \}/);
    expect(route).toMatch(/role === "user" \? sum\.summary_user : sum\.summary_companion/);
    expect(route).toMatch(/if \(role !== "user"\) return NextResponse\.json\(\{ ok: false, error: "Only the person can delete the notes" \}/);
  });
  it("new tables are server-only (no browser grants) and the notes columns are locked", () => {
    const sql = r("docs/sql/connect_v48_session_notes.sql");
    for (const tbl of ["connect_session_speech", "connect_session_summaries"]) {
      expect(sql).toContain(`alter table public.${tbl} enable row level security;`);
      expect(sql).toContain(`revoke all on public.${tbl} from public, anon, authenticated;`);
      expect(sql).toContain(`to service_role;`);
    }
    expect(sql).toContain("trg_connect_sessions_lock_notes_columns");
    expect(sql).toMatch(/coalesce\(s\.notes_credit_used, 0\)/); // the balance counts what notes used
  });
  it("the privacy page explains notes", () => {
    expect(r("src/app/privacy/page.tsx")).toContain("Session notes in Connect");
  });
});

describe("speech is taken only while both agreed, in a call, from the call's own microphone", () => {
  it("the speech endpoint checks the session is an active call with both yeses", () => {
    const route = r("src/app/api/connect/sessions/[id]/speech/route.ts");
    expect(route).toMatch(/s\.status !== "active" \|\| !isCallMode\(s\.mode\)/);
    expect(route).toMatch(/if \(!notesAgreed\(s\)\)/);
    expect(route).toMatch(/2 \* sinceStartSec/);
  });
  it("the call panel reads the call's microphone stream — no second microphone", () => {
    const panel = r("src/components/connect/CallPanel.tsx");
    expect(panel).toContain("localAudioStreams?.[0]");
    expect(panel).toContain("getMediaStream()");
    expect(panel).not.toContain("getUserMedia");
    expect(panel).toMatch(/shouldListen: \(\) => micOnRef\.current/); // muted ⇒ nothing sent
  });
  it("the recorder never closes a stream it was given", () => {
    const rec = r("src/lib/imotara/voiceTurnRecorder.ts");
    expect(rec).toMatch(/if \(ownStream\) \{ try \{ stream\.getTracks\(\)\.forEach/);
  });
  it("each person sets only their OWN yes", () => {
    const route = r("src/app/api/connect/sessions/[id]/route.ts");
    expect(route).toMatch(/const col = isUser \? "notes_user_ok" : "notes_companion_ok";/);
  });
});

describe("notes are written once, on every ending", () => {
  const notes = r("src/lib/connect/sessionNotes.ts");
  it("only the caller that moves 'off' → 'working' does the work", () => {
    expect(notes).toMatch(/update\(\{ notes_status: "working" \}\)[\s\S]{0,80}\.eq\("notes_status", "off"\)/);
  });
  it("nothing is charged when no summary was written", () => {
    expect(notes).toMatch(/notes_status: "failed", notes_charge: 0/);
    expect(notes).toMatch(/notes_status: "empty", notes_charge: 0/);
  });
  it("the shared end-of-session step writes the notes before the mails", () => {
    const emails = r("src/lib/connect/completionEmails.ts");
    expect(emails.indexOf("finishSessionNotes(")).toBeGreaterThan(0);
    expect(emails.indexOf("finishSessionNotes(")).toBeLessThan(emails.indexOf("sendSessionSummaryEmail({"));
  });
  it("session amount_charged is left alone (platform fee + companion = amount charged stays true)", () => {
    expect(notes).not.toMatch(/amount_charged/);
  });
});

describe("user-visible words", () => {
  // The notes component, plus the call panel's on-screen sentences (its code imports the calling library by package name).
  const panelText = (r("src/components/connect/CallPanel.tsx").match(/"Calls are never recorded[^"]*"/g) ?? []).join(" ");
  const ui = r("src/components/connect/SessionNotes.tsx") + panelText;
  it("no 'AI' and no provider names on screen", () => {
    expect(ui).not.toMatch(/\bAI\b|OpenAI|GPT|Azure|Microsoft|Whisper/);
  });
  it("no 'counsellor' in Connect product files", () => {
    expect(ui + r("src/lib/connect/sessionNotes.ts")).not.toMatch(/counsel/i);
  });
});

describe("#282 notes language when the session saved none (translation off)", () => {
  it("never falls back to English — each version follows what that person spoke", () => {
    const p = summaryPrompt(null, null);
    expect(p).toMatch(/language the person mostly used/);
    expect(p).toMatch(/language the companion mostly used/);
    expect(p).not.toMatch(/in English \(in English's own script\)/);
  });
  it("a saved language is still used as is", () => {
    expect(summaryPrompt("hi", null)).toMatch(/for_person": for the person, in Hindi/);
  });
});

describe("#282 consent button responds at once", () => {
  const bar = readFileSync(join(process.cwd(), "src/components/connect/SessionNotes.tsx"), "utf8");
  it("shows the choice before the server answers and puts it back on failure", () => {
    expect(bar).toMatch(/onChange\(\{ \[ownKey\]: on \}\)/);
    expect(bar).toMatch(/if \(!saved\) onChange\(\{ \[ownKey\]: !on \}\)/);
  });
  it("checks every 5 s only while waiting for the other person", () => {
    expect(bar).toMatch(/if \(!available \|\| !mine \|\| theirs\) return;/);
    expect(bar).toMatch(/}, 5000\);/);
  });
});
