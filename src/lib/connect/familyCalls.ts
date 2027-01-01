// src/lib/connect/familyCalls.ts — #309 family chat / audio / video, charged per minute
// from the pair's shared balance at the pair's rate (default or the admin's per-link rate,
// locked when the call starts). Separate from Connect sessions on purpose: nobody in a
// family earns, so none of the companion money code is involved.
//
// Billing: server clock only. Either person's screen says "still here" about once a
// minute (tick); the server bills the seconds since the last bill, never more than
// FAMILY_MAX_TICK_SECONDS at once, and only ONE of two simultaneous ticks bills
// (the last_billed_at claim). Money moves only inside connect_family_charge (SQL v49).

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { acsEnv, createIdentity, createRoom, deleteRoom, addToRoom, removeFromRoom, revokeTokens, type AcsEnv } from "@/lib/connect/acs";
import { currentConsultant } from "@/lib/connect/currentConsultant";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { chargeFamilyTokens, familyTokenBalance, familyMinutesLeftAll, familyMinutesView } from "@/lib/connect/familyTokens";
import { pushTokensOf } from "@/lib/connect/pushTokens";
import {
  linkState, familyBillableSeconds, familySecondsCovered, FAMILY_RING_SECONDS, FAMILY_MAX_TICK_SECONDS,
  getFamilyPrices, effectiveFamilyPrices, type FamilyMode,
} from "@/lib/connect/family";

export interface FamilyCall {
  id: string;
  link_id: string;
  caller_id: string;
  callee_id: string;
  mode: FamilyMode;
  rate_paise_min: number;
  status: "ringing" | "active" | "ended" | "missed" | "declined" | "failed";
  started_at: string | null;
  ended_at: string | null;
  last_billed_at: string | null;
  billed_seconds: number;
  charged_paise: number;
  created_at: string;
  call_room_id: string | null;
  call_identity_caller: string | null;
  call_identity_callee: string | null;
  end_reason: string | null;
  // #361 step 21: set only on a call started in token mode (null/absent = rupee-only call).
  rate_tokens_min?: number | null;
  token_seconds?: number;
  charged_tokens?: number;
}

export const CALL_COLS =
  "id, link_id, caller_id, callee_id, mode, rate_paise_min, status, started_at, ended_at, last_billed_at, " +
  "billed_seconds, charged_paise, created_at, call_room_id, call_identity_caller, call_identity_callee, end_reason";

/** The call columns to read: the token columns only while the tokens switch is on (docs/sql/tokens_p3_family.sql). */
export function callCols(): string {
  return tokensEnabled() ? CALL_COLS + ", rate_tokens_min, token_seconds, charged_tokens" : CALL_COLS;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The link, if this user is on it AND it works now (accepted + both admin-approved). */
export async function liveLinkFor(db: SupabaseClient, linkId: string, userId: string) {
  const { data: link } = await db.from("connect_family_links")
    .select("id, elder_id, relative_id, status, family_prices").eq("id", linkId).maybeSingle();
  if (!link || (link.elder_id !== userId && link.relative_id !== userId)) return null;
  const [{ data: rel }, { data: elder }] = await Promise.all([
    currentConsultant<{ status: string }>(db, link.relative_id as string, "status"),
    db.from("connect_family_elders").select("status").eq("user_id", link.elder_id).maybeSingle(),
  ]);
  const state = linkState({ status: link.status as "accepted" }, rel?.status ?? null, (elder?.status as string) ?? null);
  if (state !== "live") return null;
  return {
    id: link.id as string,
    elderId: link.elder_id as string,
    relativeId: link.relative_id as string,
    other: (link.elder_id === userId ? link.relative_id : link.elder_id) as string,
    prices: effectiveFamilyPrices(await getFamilyPrices(db), link.family_prices),
  };
}

export async function balanceOf(db: SupabaseClient, linkId: string): Promise<number> {
  const { data } = await db.from("connect_family_wallet").select("balance_paise").eq("link_id", linkId).maybeSingle();
  return Number(data?.balance_paise ?? 0) || 0;
}

/** A call this user is part of (caller or callee), with a ringing call past its time marked missed. */
export async function loadCall(db: SupabaseClient, callId: string, userId: string): Promise<FamilyCall | null> {
  if (!UUID_RE.test(callId)) return null;
  const { data } = await db.from("connect_family_calls").select(callCols()).eq("id", callId).maybeSingle();
  const call = data as unknown as FamilyCall | null;
  if (!call || (call.caller_id !== userId && call.callee_id !== userId)) return null;
  return expireIfUnanswered(db, call);
}

export async function expireIfUnanswered(db: SupabaseClient, call: FamilyCall): Promise<FamilyCall> {
  if (call.status === "active") {
    // Both screens gone (no tick for a long while) ⇒ end it, charging nothing for the gap.
    const last = Date.parse(call.last_billed_at ?? call.started_at ?? "");
    if (Number.isFinite(last) && Date.now() - last > 3 * FAMILY_MAX_TICK_SECONDS * 1000) {
      await endFamilyCall(db, call, null, "left", { skipBill: true });
      return { ...call, status: "ended", end_reason: "left" };
    }
    return call;
  }
  if (call.status !== "ringing") return call;
  if (Date.now() - Date.parse(call.created_at) < FAMILY_RING_SECONDS * 1000) return call;
  await db.from("connect_family_calls")
    .update({ status: "missed", ended_at: new Date().toISOString(), end_reason: "no_answer" })
    .eq("id", call.id).eq("status", "ringing");
  return { ...call, status: "missed", end_reason: "no_answer" };
}

/**
 * Bill the seconds since the last bill. Returns what happened; ends the call when the
 * balance ran out or nobody has been there for a while. `final` = the call is ending now:
 * bill whatever is left (even under the minimum tick gap).
 */
export async function billFamilyCall(
  db: SupabaseClient, call: FamilyCall, opts: { final?: boolean } = {},
): Promise<{ billed: number; balanceOut: boolean; stale: boolean; balance: number | null; tokensLeft?: number | null }> {
  if (call.status !== "active") return { billed: 0, balanceOut: false, stale: false, balance: null };
  const now = Date.now();
  const bill = familyBillableSeconds(call.last_billed_at, call.started_at, now);
  const stale = bill.stale;
  let { seconds, tooSoon } = bill;
  if (tooSoon && opts.final) {
    const from = Date.parse(call.last_billed_at ?? call.started_at ?? "");
    seconds = Number.isFinite(from) ? Math.max(0, Math.floor((now - from) / 1000)) : 0;
    tooSoon = false;
  }
  if (tooSoon || seconds <= 0) return { billed: 0, balanceOut: false, stale: false, balance: null };

  // Claim this stretch of time: only one of two simultaneous ticks wins.
  const claim = db.from("connect_family_calls").update({ last_billed_at: new Date(now).toISOString() }).eq("id", call.id).eq("status", "active");
  const { data: won } = await (call.last_billed_at ? claim.eq("last_billed_at", call.last_billed_at) : claim.is("last_billed_at", null)).select("id");
  if (!won?.length) return { billed: 0, balanceOut: false, stale: false, balance: null };

  const claimedAt = new Date(now).toISOString();
  if (call.rate_tokens_min) {
    // #361 step 21: token-mode call — old rupees first, then the link's tokens, in ONE database step
    // that bills only what the balance still covers (so no second "fit" charge is needed).
    const t = await chargeFamilyTokens(db, call.id, Math.min(seconds, 600));
    if (!t) {
      console.error("[familyCalls] token charge failed, call:", call.id);
      await db.from("connect_family_calls").update({ last_billed_at: call.last_billed_at ?? null })
        .eq("id", call.id).eq("last_billed_at", claimedAt);
      return { billed: 0, balanceOut: false, stale, balance: null };
    }
    return { billed: t.chargedPaise, balanceOut: !t.ok, stale, balance: t.balancePaise, tokensLeft: t.tokensLeft };
  }
  const { data, error } = await db.rpc("connect_family_charge", { p_call_id: call.id, p_seconds: Math.min(seconds, 600) });
  if (error) {
    console.error("[familyCalls] charge failed:", error.message, "call:", call.id);
    // Give the claimed time back, so a failed charge never turns minutes free (Preview test 24 Dec).
    const undo = db.from("connect_family_calls").update({ last_billed_at: call.last_billed_at ?? null })
      .eq("id", call.id).eq("last_billed_at", claimedAt);
    await undo;
    return { billed: 0, balanceOut: false, stale, balance: null };
  }
  const row = (Array.isArray(data) ? data[0] : data) as { ok?: boolean; balance_paise?: number; charged_paise?: number } | null;
  if (!row?.ok) {
    // Balance smaller than this stretch: charge the seconds it still covers (never past ₹0),
    // so the last part-minute is not free (review 24 Dec), then the call ends.
    const left = await balanceOf(db, call.link_id);
    const fit = familySecondsCovered(left, call.rate_paise_min, Math.min(seconds, 600));
    let billed = 0;
    if (fit > 0) {
      const { data: d2 } = await db.rpc("connect_family_charge", { p_call_id: call.id, p_seconds: fit });
      const r2 = (Array.isArray(d2) ? d2[0] : d2) as { ok?: boolean; charged_paise?: number } | null;
      if (r2?.ok) billed = Number(r2.charged_paise ?? 0);
    }
    return { billed, balanceOut: true, stale, balance: await balanceOf(db, call.link_id) };
  }
  return { billed: Number(row.charged_paise ?? 0), balanceOut: false, stale, balance: Number(row.balance_paise ?? 0) };
}

/** End a call (bills what is left first when it was active). Safe to call twice. */
export async function endFamilyCall(
  db: SupabaseClient, call: FamilyCall, endedBy: string | null, reason: string,
  opts: { skipBill?: boolean } = {},
): Promise<void> {
  if (call.status === "active" && !opts.skipBill) {
    // Re-read: a tick may have billed since this copy was loaded.
    const { data } = await db.from("connect_family_calls").select(callCols()).eq("id", call.id).maybeSingle();
    const fresh = (data as unknown as FamilyCall | null) ?? call;
    await billFamilyCall(db, fresh, { final: true });
  }
  if (call.status === "active" || call.status === "ringing") {
    const status = call.status === "active" ? "ended" : reason === "declined" ? "declined" : "missed";
    await db.from("connect_family_calls")
      .update({ status, ended_at: new Date().toISOString(), ended_by: endedBy, end_reason: reason })
      .eq("id", call.id).in("status", ["ringing", "active"]);
  }
  await closeFamilyRoom({ ...call, ...(await reread(db, call.id)) } as FamilyCall);
}

// ── Call room (same calling service as Connect sessions) ──────────────────────

type Side = "caller" | "callee";
const ID_COL: Record<Side, "call_identity_caller" | "call_identity_callee"> = {
  caller: "call_identity_caller", callee: "call_identity_callee",
};

async function reread(db: SupabaseClient, id: string) {
  const { data } = await db.from("connect_family_calls")
    .select("call_room_id, call_identity_caller, call_identity_callee").eq("id", id).maybeSingle();
  return (data ?? {}) as { call_room_id?: string | null; call_identity_caller?: string | null; call_identity_callee?: string | null };
}

/** Room + this side's identity + membership. Two racing requests end up in the same room. */
export async function prepareFamilyCall(
  db: SupabaseClient, env: AcsEnv, callId: string, side: Side,
): Promise<{ roomId: string; userId: string } | null> {
  let cur = await reread(db, callId);
  let roomId = cur.call_room_id ?? null;
  if (!roomId) {
    const made = await createRoom(env);
    if (!made) return null;
    await db.from("connect_family_calls").update({ call_room_id: made }).eq("id", callId).is("call_room_id", null);
    cur = await reread(db, callId);
    roomId = cur.call_room_id ?? made;
    if (roomId !== made) await deleteRoom(env, made);
  }
  let userId = cur[ID_COL[side]] ?? null;
  if (!userId) {
    const made = await createIdentity(env);
    if (!made) return null;
    await db.from("connect_family_calls").update({ [ID_COL[side]]: made }).eq("id", callId).is(ID_COL[side], null);
    userId = (await reread(db, callId))[ID_COL[side]] ?? made;
  }
  if (!(await addToRoom(env, roomId, userId))) return null;
  return { roomId, userId };
}

export async function closeFamilyRoom(call: Pick<FamilyCall, "id" | "call_room_id" | "call_identity_caller" | "call_identity_callee">): Promise<void> {
  try {
    const env = acsEnv();
    if (!env || !call.call_room_id) return;
    const people = [call.call_identity_caller, call.call_identity_callee].filter((x): x is string => !!x);
    await removeFromRoom(env, call.call_room_id, people);
    await deleteRoom(env, call.call_room_id);
    for (const p of people) await revokeTokens(env, p);
  } catch (e) {
    console.error("[familyCalls] room close failed:", e instanceof Error ? e.message : e);
  }
}

/** The name the other person sees: their Connect name, else their account name. */
export async function familyPersonName(db: SupabaseClient, userId: string): Promise<string> {
  const { data: c } = await currentConsultant<{ display_name: string }>(db, userId, "display_name");
  if (c?.display_name) return c.display_name;
  const { data: au } = await db.auth.admin.getUserById(userId);
  const meta = (au?.user?.user_metadata ?? {}) as Record<string, unknown>;
  return String(meta.full_name ?? meta.name ?? "").trim().slice(0, 80) || "Your family member";
}

const RING_WHAT = { chat: "chat", audio: "audio call", video: "video call" } as const;

/** The push that rings the person called (#309 app): the phone shows it even when
 *  the app is closed; a tap opens that call. Best effort — the Family tab still
 *  shows the call while open. Only for a phone that gave the app its push address. */
export async function ringFamilyCallee(
  db: SupabaseClient,
  call: { id: string; caller_id: string; callee_id: string; mode: "chat" | "audio" | "video" },
): Promise<boolean> {
  try {
    const { data: au } = await db.auth.admin.getUserById(call.callee_id);
    // Every device the person uses Family on (phone, tablet, TV) — owner 24 Dec.
    const tokens = pushTokensOf(au?.user?.user_metadata as Record<string, unknown> | undefined);
    if (tokens.length === 0) return false;
    const who = await familyPersonName(db, call.caller_id);
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        to: tokens,
        sound: "default",
        priority: "high",
        ttl: 120, // a ring older than ~2 minutes is no use (unanswered calls end)
        title: "Family",
        body: `${who} wants to talk (${RING_WHAT[call.mode]}).`,
        data: { type: "family_call", call_id: call.id, mode: call.mode },
      }),
    });
    return res.ok;
  } catch (e) {
    console.error("[family/calls] ring push failed:", e instanceof Error ? e.message : e);
    return false;
  }
}

/** #332 F4: a new family request — push to every device of the person asked,
 *  and an email. Best effort, never throws. */
export async function notifyFamilyRequest(
  db: SupabaseClient,
  args: { elderId: string; relativeId: string },
): Promise<void> {
  try {
    const [{ data: au }, who] = await Promise.all([
      db.auth.admin.getUserById(args.elderId),
      familyPersonName(db, args.relativeId),
    ]);
    const tokens = pushTokensOf(au?.user?.user_metadata as Record<string, unknown> | undefined);
    if (tokens.length > 0) {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          to: tokens, sound: "default", title: "Family",
          body: `${who} wants to add you as family. Open Family to answer.`,
          data: { type: "family_request" },
        }),
      }).catch(() => {});
    }
    const email = au?.user?.email;
    if (email) {
      const { sendFamilyRequestEmail } = await import("@/lib/connect/mailer");
      await sendFamilyRequestEmail({ to: email, who });
    }
  } catch (e) {
    console.error("[family/request] notify failed:", e instanceof Error ? e.message : e);
  }
}

/**
 * #361 step 21: "≈ N minutes" for a call and whether to warn (2 minutes or fewer). Rupees first,
 * then the link's tokens. Pass balances already read to save a lookup. null = tokens off or the
 * call has no token rate (a rupee-only call keeps today's screen).
 */
export async function callMinutesLeft(
  db: SupabaseClient, call: FamilyCall, known: { balancePaise?: number | null; tokens?: number | null } = {},
): Promise<{ minutesLeft: number; warn: boolean; tokens: number; rateTokensMin: number } | null> {
  if (!tokensEnabled() || !call.rate_tokens_min) return null;
  const [paise, tokens] = await Promise.all([
    known.balancePaise != null ? known.balancePaise : balanceOf(db, call.link_id),
    known.tokens != null ? known.tokens : familyTokenBalance(db, call.link_id),
  ]);
  if (tokens == null) return null;
  const view = familyMinutesView(familyMinutesLeftAll(paise, call.rate_paise_min, tokens, call.rate_tokens_min));
  return { ...view, tokens, rateTokensMin: call.rate_tokens_min };
}
