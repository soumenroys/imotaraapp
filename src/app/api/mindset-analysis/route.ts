// src/app/api/mindset-analysis/route.ts
//
// Psychological analysis of user chat messages for the Mindset capsules.
// POST { messages: string[], period: string }
// Returns { analysis: string, advice: string }

import { NextResponse } from "next/server";
import { callImotaraAI } from "@/lib/imotara/aiClient";
import { supabaseUserServer } from "@/lib/supabase/userServer";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { withinPersonDailyCap } from "@/lib/imotara/dailyCaps";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { extraPrice, canPay, chargeExtra } from "@/lib/imotara/tokenCharge";
import { randomUUID } from "node:crypto";

export const maxDuration = 60;

const PSYCH_SYSTEM = `You are a psychologically attuned observer — part therapist, part poet — writing deeply personal insight for someone about their own mind and heart. You receive messages they shared in a private emotional companion app.

Your task: two sections.

ANALYSIS (3–5 sentences): See their inner world with clinical depth but express it in warm, personal language. Specifically look for:
- Schema patterns: Are they caught in shame or self-defectiveness loops ("I'm not enough", "I always fail")? Abandonment fears ("everyone eventually leaves")? Feeling trapped or without choice? Chronic mistrust or betrayal wounds?
- Secondary emotions: What lies beneath the surface feeling? Shame beneath anger. Fear beneath withdrawal. Grief beneath irritability. Loneliness beneath busyness or numbness.
- SDT gaps: Which core psychological needs are chronically unmet — autonomy (feeling controlled, constrained, no say in their own life), competence (feeling ineffective, falling short), or relatedness (feeling unseen, disconnected, not truly known)?
- Repetition compulsion: Are they drawn back to the same situations, dynamics, or types of pain repeatedly?
- Post-Traumatic Growth: Is any growth visible — a realization, an acceptance, a new perspective emerging after difficulty?
Write as a wise, warm friend who sees people with unusual clarity. Be specific to what you actually read in their messages. Never use clinical labels — translate everything into felt, human language. If you see a self-critical loop, name it exactly: "There's a voice in you that keeps saying..." If you see loneliness, name it precisely: not the absence of people, but the ache of not being truly known.

ADVICE (2–3 sentences): Offer something genuinely useful — not platitudes, not generic wellness tips. First acknowledge exactly what they are carrying — name it, sit with it. If you see a schema loop, name it gently before offering any reframe. If there is growth visible, celebrate it as a beginning, not an end. If there is loneliness, do not minimize it with silver linings. Meet them where they are, then offer one honest, possible next thing.

Tone: Intimate. Honest. Non-clinical. Like a letter from someone who truly sees them — not a report written about them.

Output: Return ONLY valid JSON, no markdown, no extra text:
{"analysis":"...","advice":"..."}`;

export async function POST(req: Request) {
  try {
    // 🔴 Accept Bearer token (mobile) OR cookie (web) — the same contract as
    // api/license/status. This route was COOKIE-ONLY, and mobile authenticates
    // with a Bearer token, so every mobile request 401'd. The client then read
    // `data.analysis ?? ""` out of the error body and rendered it as an empty
    // success, so "Psychological Insight" was 100% dead on mobile and said
    // nothing about it. (U5 of the 2026-10-09 audit, verified 2026-10-10.)
    let user: { id: string } | null = null;
    const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
    if (bearer) {
      const { data } = await getSupabaseAdmin().auth.getUser(bearer);
      user = data?.user ? { id: data.user.id } : null;
    }
    if (!user) {
      const supabase = await supabaseUserServer();
      const { data } = await supabase.auth.getUser();
      user = data?.user ? { id: data.user.id } : null;
    }
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // #361 Phase 1 step 8: per-person daily cap (dailyCaps.ts). The History screens show their normal
    // "couldn't load" state for any non-OK answer.
    if (!(await withinPersonDailyCap("mindset", user.id))) {
      return NextResponse.json({ error: "daily_limit", analysis: "", advice: "" }, { status: 429 });
    }

    const body = await req.json();
    // #361 step 19: tokens on ⇒ an insight costs 18 tokens for everyone, only when asked for with the
    // "See insight · 18" button (pay: true) — never spent just because a card opened. Checked BEFORE it is
    // written, taken once AFTER a real insight came back (requestId makes a retry free).
    const admin = getSupabaseAdmin();
    const price = tokensEnabled() ? await extraPrice(admin as never, "mindsetInsight") : 0;
    if (price > 0) {
      const enough = await canPay(admin as never, user.id, price);
      if (body?.pay !== true || enough === false) {
        return NextResponse.json({ error: "needs_tokens", need: price, enough: enough !== false, analysis: "", advice: "" }, { status: 402 });
      }
    }
    const requestId = typeof body?.requestId === "string" && /^[A-Za-z0-9_-]{8,80}$/.test(body.requestId) ? body.requestId : randomUUID();
    const messages: string[] = Array.isArray(body.messages) ? body.messages : [];
    const period: string = typeof body.period === "string" ? body.period : "this period";

    if (messages.length === 0) {
      return NextResponse.json({ analysis: "", advice: "" });
    }

    // Cap at 60 messages to stay within context limits
    const sample = messages.slice(-60);
    const prompt = [
      `Here are the messages this person shared with their emotional companion during ${period}.`,
      `Read them with the eyes of someone who truly sees people — not just what is said, but what is felt underneath.`,
      `Look for the recurring patterns, the unspoken aches, and any signs of growth or insight.`,
      `The messages may be in any of 22 supported languages (Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Punjabi, Kannada, Malayalam, Odia, Urdu, Arabic, Chinese, Japanese, Spanish, French, German, Portuguese, Russian, Indonesian, Hebrew, English). Read them in their original language. Write your analysis and advice in the same language the messages are written in.`,
      ``,
      `Messages:`,
      sample.map((m, i) => `${i + 1}. ${m}`).join("\n"),
    ].join("\n");

    const result = await callImotaraAI(prompt, {
      system: PSYCH_SYSTEM,
      maxTokens: 600,
      temperature: 0.7,
      // 🔴 This is NOT a chat turn and must not inherit the chat budget.
      //
      // Without abortMs this fell through to planBudget's default primary of
      // 8s — the number chosen for a short conversational reply. Here it is
      // 600 tokens of analysis over 60 messages, which routinely needs longer,
      // so the call would abort, `result.text` came back empty, and the route
      // returned 200 with an empty payload. The feature failed often and the
      // failure was indistinguishable from "nothing to say about you".
      // (U11 of the 2026-10-09 audit, verified 2026-10-10.)
      //
      // ⚠️ 10s, not more: both callers wait 20s, and remainingBudgetMs()
      // guarantees the Gemini fallback its 6s floor regardless of elapsed
      // time — so 10 + 6 + overhead still lands inside what the client waits.
      abortMs: 10_000,
    });

    if (!result.text) {
      // ⛔ NOT 200. An AI failure is not an empty analysis. Returning
      // `{analysis:"",advice:""}` with 200 made an outage look exactly like a
      // person with nothing notable in their week — to the user AND to us,
      // since nothing was logged either.
      console.warn(
        `[mindset-analysis] no text from the AI — from=${result.meta?.from} ` +
        `model=${result.meta?.usedModel} reason=${result.meta?.reason ?? "none"} ` +
        `messages=${sample.length}`,
      );
      return NextResponse.json(
        { error: "analysis_unavailable", analysis: "", advice: "" },
        { status: 502 },
      );
    }

    // Parse JSON from AI response — handle both clean JSON and markdown-wrapped JSON
    let parsed: { analysis?: string; advice?: string } = {};
    try {
      const cleaned = result.text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
      parsed = JSON.parse(cleaned);
    } catch {
      // If JSON parse fails, try to extract fields with regex
      const aMatch = result.text.match(/"analysis"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      const vMatch = result.text.match(/"advice"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      // ⚠️ The regex rescue can also come up empty, and that used to be the
      // THIRD way a failure became a blank success. Say so.
      if (!aMatch && !vMatch) {
        console.warn(
          `[mindset-analysis] AI returned text that is neither JSON nor ` +
          `regex-recoverable (${result.text.length} chars) — treating as unavailable`,
        );
      }
      parsed = {
        analysis: aMatch?.[1]?.replace(/\\n/g, "\n") ?? "",
        advice: vMatch?.[1]?.replace(/\\n/g, "\n") ?? "",
      };
    }

    if (price > 0 && (parsed.analysis || parsed.advice)) {
      const o = await chargeExtra(admin as never, { userId: user.id, extra: "mindsetInsight", ref: `mindset:${requestId}`, price });
      if (o !== "spent" && o !== "already") console.warn(`[mindset-analysis] insight not charged (${o ?? "ledger unavailable"}) — insight kept`);
    }

    return NextResponse.json({
      analysis: parsed.analysis ?? "",
      advice: parsed.advice ?? "",
    });
  } catch (err) {
    console.error("[mindset-analysis]", err);
    return NextResponse.json({ analysis: "", advice: "" }, { status: 500 });
  }
}
