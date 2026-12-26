// #334 "Ask your stars": answer one question from the person's chart + three next questions to tap.
// Nothing of the question or answer is stored or logged (counts only — owner rule).
import { NextRequest, NextResponse } from "next/server";
import * as A from "astronomy-engine";
import { astrologyOn, astroGate, chartFor, type AstroProfileRow } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { factsFor, type System } from "@/lib/astro/reading";
import { deepFacts } from "@/lib/astro/deepFacts";
import { answerQuestion, blockedTopic, cleanTurns, timelineFacts, MAX_QUESTION_CHARS, ASK_DAILY_LIMIT, ASK_DAILY_LIMIT_GUEST } from "@/lib/astro/ask";
import { lahiri } from "@/lib/astro/chart";
import { isSupportedLanguage } from "@/lib/social/languages";
import { isCrisisTier2 } from "@/lib/emotion/keywordMaps";
import { isSoftDistress22 } from "@/lib/safety/softDistress22";
import { crisisHelplineLine } from "@/lib/ai/orchestrator/runImotara";

async function asksToday(uid: string): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const { count } = await getSupabaseAdmin().from("usage_events").select("id", { count: "exact", head: true })
    .eq("user_id", uid).eq("event_type", "astro_ask").gte("created_at", start.toISOString());
  return count ?? 0;
}

export async function POST(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const caller = g.caller;
  if (!caller) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const uid = caller.id;

  let body: { question?: unknown; system?: unknown; lang?: unknown; turns?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad request" }, { status: 400 }); }
  const question = String(body.question ?? "").replace(/\s+/g, " ").trim();
  const system = body.system as System;
  const lang = String(body.lang ?? "en");
  if (!question || question.length > MAX_QUESTION_CHARS || !["western", "vedic"].includes(system) || !isSupportedLanguage(lang)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  // Someone in distress gets the help line and Imotara — never a reading (checked before anything is paid).
  if (isCrisisTier2(question) || isSoftDistress22(question)) {
    return NextResponse.json({ kind: "care", helpline: crisisHelplineLine(lang, req.headers.get("x-vercel-ip-country")) });
  }
  if (blockedTopic(question)) return NextResponse.json({ kind: "not_here" });

  const limit = caller.isGuest ? ASK_DAILY_LIMIT_GUEST : ASK_DAILY_LIMIT;
  if ((await asksToday(uid)) >= limit) return NextResponse.json({ kind: "limit", limit });

  const db = getSupabaseAdmin();
  const { data: p } = await db.from("astro_profiles").select("*").eq("user_id", uid).maybeSingle();
  if (!p) return NextResponse.json({ error: "no birth details yet" }, { status: 404 });
  const chart = chartFor(p as AstroProfileRow);
  if (!chart) return NextResponse.json({ error: "Could not make the chart." }, { status: 500 });

  const now = new Date();
  const facts = `${factsFor(chart, system, now, lahiri(A.MakeTime(now)))}\n${deepFacts(chart, system, now, "month")}\n${timelineFacts(chart, system, now)}`;
  const r = await answerQuestion(facts, question, cleanTurns(body.turns), lang, system);
  if (!r) return NextResponse.json({ error: "Couldn't answer right now — please try again later." }, { status: 503 });

  void Promise.resolve(db.from("usage_events").insert({ user_id: uid, event_type: "astro_ask" })).catch(() => {});
  console.log(`[astro] ask answered system=${system} lang=${lang} in=${r.inputTokens} out=${r.outputTokens} offer=${r.offer ? 1 : 0} next=${r.next.length} attempts=${r.attempts}`);
  return NextResponse.json({ kind: "answer", answer: r.answer, offer: r.offer, next: r.next });
}
