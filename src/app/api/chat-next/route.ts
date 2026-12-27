// #335 (owner 26 Dec 2026, approved mock-ups): the next step under the newest Imotara reply — one offer,
// 2 next questions, and (rarely) a link to Your stars or Connect. A separate small step AFTER the reply;
// the reply is never changed. Off unless IMOTARA_NEXT_STEP is set; nothing is stored.
import { NextRequest, NextResponse } from "next/server";
import { astroCallerUser } from "@/lib/astro/server";
import { astroAllowedFor, astrologyMode } from "@/lib/astro/mode";
import { isSupportedLanguage } from "@/lib/social/languages";
import { isCrisisTier2 } from "@/lib/emotion/keywordMaps";
import { isSoftDistress22 } from "@/lib/safety/softDistress22";
import { checkPersistentIpRateLimit, getClientIp } from "@/lib/imotara/ipRateLimit";
import { EMPTY_STEP, MAX_TURN_CHARS, nextStepAllowedFor, nextStepMode, writeNextStep } from "@/lib/imotara/nextStep";

const nothing = () => NextResponse.json(EMPTY_STEP, { headers: { "Cache-Control": "no-store" } });

/** Settings asks whether to show its switch: 200 only when the next step is on for this person. */
export async function GET(req: NextRequest) {
  if (nextStepMode() === "off") return NextResponse.json({ error: "not found" }, { status: 404 });
  // #352: a visitor with no identity yet may still SEE the setting (on for everyone) — the page no longer
  // makes a guest account just to ask. Internal-only mode still needs a flagged account.
  const caller = await astroCallerUser(req);
  if (!nextStepAllowedFor(Boolean(caller?.isInternal))) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ on: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  if (nextStepMode() === "off") return NextResponse.json({ error: "not found" }, { status: 404 });
  const caller = await astroCallerUser(req);
  if (!caller) return NextResponse.json({ error: "sign in" }, { status: 401 });
  if (!nextStepAllowedFor(caller.isInternal)) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!(await checkPersistentIpRateLimit("chat-next", getClientIp(req), 30, 60))) return nothing();

  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const lang = String(body.lang ?? "en");
  const userText = String(body.userText ?? "").trim().slice(0, MAX_TURN_CHARS);
  const reply = String(body.reply ?? "").trim().slice(0, MAX_TURN_CHARS);
  const prior = Array.isArray(body.prior) ? body.prior.map((x: unknown) => String(x ?? "").slice(0, 200)).slice(-6) : [];
  if (!userText || !reply || !isSupportedLanguage(lang)) return NextResponse.json({ error: "bad request" }, { status: 400 });

  // Owner's limit: nothing extra with a crisis or strong-distress turn (checked before anything is paid).
  if (isCrisisTier2(userText) || isSoftDistress22(userText) || body.crisis === true) return nothing();

  // Cross-links only for people who can already see that part, and only once per conversation (the page says).
  const linkLeft = body.linkUsed !== true;
  const links = {
    stars: linkLeft && astrologyMode() !== "off" && astroAllowedFor(caller.isInternal),
    connect: linkLeft && body.connectShown === true,
  };
  const step = await writeNextStep({ lang, userText, reply, prior, links });
  return NextResponse.json(step, { headers: { "Cache-Control": "no-store" } });
}
