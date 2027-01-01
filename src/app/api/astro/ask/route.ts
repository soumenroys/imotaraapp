// #334 "Ask your stars": answer one question from the person's chart + next questions to tap.
// Round 3 (owner 26 Dec 2026, approved mock-up):
//  • every question + answer is SAVED to the person's own private history (astro_asks — server only,
//    deleted with "Delete my birth details" or the account; staff never read it), so a repeated question
//    is compared with what was said before ("On 14 Dec, 9:40 pm I said … — still holds / changed");
//  • questions spend Imotara's shared free 20 a day (then recharge credits) — lib/astro/quota.ts.
// Logs carry counts only, never the words.
import { NextRequest, NextResponse } from "next/server";
import { astrologyOn, astroGate, chartFor, kpFor, systemFacts, type AstroProfileRow } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { personIdOf, loadSubject } from "@/lib/astro/people";

import { type System } from "@/lib/astro/reading";
import { answerQuestion, blockedTopic, cleanTurns, MAX_QUESTION_CHARS, similarPast, pastBlock, type PastAsk } from "@/lib/astro/ask";
import { starsQuota, spendCredit, STARS_ANSWER_COST } from "@/lib/astro/quota";
import { isSupportedLanguage } from "@/lib/social/languages";
import { isValidTimeZone } from "@/lib/astro/time";
import { isCrisisTier2 } from "@/lib/emotion/keywordMaps";
import { isSoftDistress22 } from "@/lib/safety/softDistress22";
import { crisisHelplineLine } from "@/lib/ai/orchestrator/runImotara";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { extraPrice, canPay, chargeExtra } from "@/lib/imotara/tokenCharge";
import { randomUUID } from "node:crypto";

/** How many earlier questions are looked at, and how many go to the writer with their answers. */
const PAST_LOOKED_AT = 60;
const PAST_WITH_ANSWERS = 6;

export async function POST(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const caller = g.caller;
  if (!caller) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const uid = caller.id;

  let body: { person?: unknown; question?: unknown; system?: unknown; lang?: unknown; turns?: unknown; tz?: unknown; accepted?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad request" }, { status: 400 }); }
  const question = String(body.question ?? "").replace(/\s+/g, " ").trim();
  const system = body.system as System;
  const lang = String(body.lang ?? "en");
  const tzRaw = String(body.tz ?? "");
  // "✓ Yes, look at that" ⇒ the history keeps the offer that was accepted, not the word "yes".
  const accepted = String(body.accepted ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_QUESTION_CHARS);
  if (!question || question.length > MAX_QUESTION_CHARS || !["western", "vedic", "kp"].includes(system) || !isSupportedLanguage(lang)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  // Someone in distress gets the help line and Imotara — never a reading (checked before anything is paid).
  if (isCrisisTier2(question) || isSoftDistress22(question)) {
    return NextResponse.json({ kind: "care", helpline: crisisHelplineLine(lang, req.headers.get("x-vercel-ip-country")) });
  }
  if (blockedTopic(question)) return NextResponse.json({ kind: "not_here" });

  const quota = await starsQuota(uid);
  const usage = quota.capped ? { used: quota.used, limit: quota.limit, credits: quota.credits } : null;
  if (!quota.allowed) return NextResponse.json({ kind: "limit", limit: quota.limit, usage });

  const db = getSupabaseAdmin();
  // #361 step 19: tokens on ⇒ an answer costs 18 tokens for everyone — checked BEFORE the answer is written,
  // taken once AFTER it arrived (a failed answer is never charged). Short ⇒ the same "limit" card as today.
  const price = tokensEnabled() ? await extraPrice(db as never, "starsQuestion") : 0;
  if (price > 0 && (await canPay(db as never, uid, price)) === false) {
    return NextResponse.json({ kind: "limit", limit: null, usage: null, code: "needs_tokens", need: price });
  }
  // Saved people (31 Dec 2026): the chart and the earlier answers are this person's only; none = "Me".
  const person = personIdOf(body.person);
  const mine = db.from("astro_asks").select("id, created_at, system, topic, question, answer").eq("user_id", uid);
  const [p, { data: pastRows }] = await Promise.all([
    loadSubject(db, uid, person),
    (person ? mine.eq("person_id", person) : mine.is("person_id", null)).order("created_at", { ascending: false }).limit(PAST_LOOKED_AT),
  ]);
  if (!p) return NextResponse.json({ error: "no birth details yet" }, { status: 404 });
  const profile = p as AstroProfileRow;
  const chart = chartFor(profile);
  if (!chart) return NextResponse.json({ error: "Could not make the chart." }, { status: 500 });
  if (system === "kp" && !kpFor(profile, chart)) return NextResponse.json({ error: "kp needs time", kind: "kpNeedsTime" }, { status: 409 });
  const tz = isValidTimeZone(tzRaw) ? tzRaw : profile.tz;

  const past: PastAsk[] = (pastRows ?? []).map((r) => ({ id: r.id, at: r.created_at, system: r.system, topic: r.topic, question: r.question, answer: r.answer }));
  const asked = accepted || question;
  const similar = similarPast(past, asked, PAST_WITH_ANSWERS);
  const close = [...similar, ...past.slice(0, 3).filter((x) => !similar.includes(x))].slice(0, PAST_WITH_ANSWERS);
  const pastText = pastBlock(close, past.slice(0, 12), tz);

  const now = new Date();
  // Round 4: one shared fact set per system (KP = Vedic base + KP facts) + the calculated life trends,
  // so an answer about "when" matches the charts on the page.
  const facts = systemFacts(profile, chart, system, now, "month", true);
  const r = await answerQuestion(facts, accepted ? `${question} (${accepted})` : question, cleanTurns(body.turns), lang, system, pastText, close.length);
  if (!r) return NextResponse.json({ error: "Couldn't answer right now — please try again later." }, { status: 503 });

  const refRow = r.ref ? close[r.ref.index - 1] : null;
  await Promise.all([
    Promise.resolve(db.from("usage_events").insert({ user_id: uid, event_type: "astro_ask" })).catch(() => {}),
    Promise.resolve(db.from("astro_asks").insert({ user_id: uid, person_id: person, system, lang, topic: r.topic, question: asked, answer: `${r.answer} ${r.offer}`.trim() })).catch(() => {}),
    quota.spendsCredit ? spendCredit(uid, quota.credits).catch(() => {}) : Promise.resolve(),
    price > 0
      ? chargeExtra(db as never, { userId: uid, extra: "starsQuestion", ref: `ask:${randomUUID()}`, price }).then((o) => {
          if (o !== "spent") console.warn(`[astro] stars answer not charged (${o ?? "ledger unavailable"}) — answer kept`);
        })
      : Promise.resolve(),
  ]);
  console.log(`[astro] ask answered person=${person ? 1 : 0} system=${system} lang=${lang} in=${r.inputTokens} out=${r.outputTokens} offer=${r.offer ? 1 : 0} next=${r.next.length} attempts=${r.attempts} past=${past.length} close=${close.length} ref=${r.ref ? r.ref.status : "none"} credit=${quota.spendsCredit ? 1 : 0}`);
  return NextResponse.json({
    kind: "answer", answer: r.answer, offer: r.offer, next: r.next, topic: r.topic,
    ref: refRow && r.ref ? { at: refRow.at, question: refRow.question, said: refRow.answer, status: r.ref.status } : null,
    // Owner 27 Dec 2026: a stars answer uses 3 free messages — or, past them, 3 credits (the free count stays).
    usage: usage ? (quota.spendsCredit
      ? { used: usage.used, limit: usage.limit, credits: Math.max(0, usage.credits - STARS_ANSWER_COST) }
      : { used: usage.used + STARS_ANSWER_COST, limit: usage.limit, credits: usage.credits }) : null,
  });
}
