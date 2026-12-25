// src/lib/connect/refunds.ts
// #332 P11 + F8: refunds for Connect purchases. The refund policy (/refunds,
// /connect/wallet-terms) says an unused Connect balance is refundable on
// request; there was no tool, only the payment provider's dashboard.
//
//  • refundRecharge  — a companion-minutes purchase, in full, only while ALL of
//    its minutes are still unused (the balance with that companion covers it).
//    The row is claimed (completed → refunded) BEFORE the provider is asked,
//    so two clicks can't refund twice; only a clear refusal puts it back (a
//    timeout may still have refunded it). Never while a session is running.
//  • refundFamilyBalance — money in a family shared balance, back to the
//    payments it came from (newest first, each at most what it paid). Each
//    part is taken off the balance first (connect_family_wallet_move, v56) and
//    put back only if the provider clearly refuses (a timeout may still have
//    refunded it — then it stays off and is logged for checking). Used by the admin tool and, for the
//    whole balance, automatically when a family link is removed (F8).
import type { getSupabaseAdmin } from "@/lib/supabaseServer";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

const PAYMENT_ID = /^pay_[A-Za-z0-9]+$/;

export type ProviderRefundResult =
  | { ok: true; refundId: string; paise: number }
  /** refused: true ⇒ the provider clearly said no (nothing was refunded, safe
   *  to give the money back to the balance). false ⇒ we do not know — a
   *  timeout or server error may still have refunded it, so it must be
   *  checked on the payment dashboard, never given back automatically. */
  | { ok: false; error: string; refused: boolean };

const UNSURE = "The payment service did not answer clearly. Check this payment on the payment dashboard before trying again.";

/** Ask the payment provider to refund a payment: `paise`, or null = all that is
 *  left of it (the provider's own amount, so it is never a paisa too much).
 *  Never throws. */
export async function providerRefund(
  paymentId: string,
  paise: number | null,
  notes: Record<string, string>,
): Promise<ProviderRefundResult> {
  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
  if (!keyId || !secret) return { ok: false, error: "Payments are not set up on this server.", refused: true };
  if (!PAYMENT_ID.test(paymentId) || (paise != null && (!Number.isInteger(paise) || paise < 100))) {
    return { ok: false, error: "Nothing to refund on this payment.", refused: true };
  }
  let res: Response;
  try {
    res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(paise == null ? { speed: "normal", notes } : { amount: paise, speed: "normal", notes }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, error: UNSURE, refused: false };
  }
  const body = await res.json().catch(() => null);
  if (res.ok && typeof body?.id === "string") {
    return { ok: true, refundId: body.id, paise: Number(body.amount ?? paise ?? 0) };
  }
  // Only a 4xx with the provider's own error is a clear "no".
  if (res.status >= 400 && res.status < 500 && body?.error) {
    return { ok: false, error: String(body.error.description ?? `refund refused (${res.status})`), refused: true };
  }
  return { ok: false, error: UNSURE, refused: false };
}

export type RefundResult =
  | { ok: true; refundedPaise: number; refundIds: string[] }
  | { ok: false; error: string; refundedPaise?: number; refundIds?: string[] };

/** Companion-minutes purchase: full refund while every minute is unused. */
export async function refundRecharge(db: SupabaseAdmin, rechargeId: string): Promise<RefundResult> {
  const { data: r } = await db
    .from("connect_recharges")
    .select("id, user_id, consultant_id, status, razorpay_payment_id, amount, amount_inr, minutes_credited")
    .eq("id", rechargeId)
    .maybeSingle();
  if (!r) return { ok: false, error: "Purchase not found." };
  if (r.status !== "completed") return { ok: false, error: `This purchase is ${r.status}, not refundable.` };
  if (!r.razorpay_payment_id) return { ok: false, error: "No payment reference on this purchase." };

  const { data: bal, error: balErr } = await db.rpc("get_session_balance", { p_user_id: r.user_id, p_consultant_id: r.consultant_id });
  if (balErr) return { ok: false, error: "Could not read the balance. Please try again." };
  const left = Number(bal ?? 0), bought = Number(r.minutes_credited ?? 0);
  if (left + 1e-6 < bought) {
    return { ok: false, error: `Some of these minutes were already used (${left.toFixed(1)} of ${bought.toFixed(1)} left) — refund it in part from the payment dashboard.` };
  }
  // Not while a session with this companion is waiting or running — those
  // minutes could be used while the refund is on its way.
  const { data: live } = await db
    .from("connect_sessions")
    .select("id")
    .eq("user_id", r.user_id)
    .eq("consultant_id", r.consultant_id)
    .in("status", ["pending", "active"])
    .limit(1);
  if (live && live.length > 0) return { ok: false, error: "A session with this companion is waiting or running — refund after it ends." };

  // Claim first: completed → refunded. A second click matches 0 rows.
  const { data: claimed } = await db
    .from("connect_recharges")
    .update({ status: "refunded" })
    .eq("id", r.id)
    .eq("status", "completed")
    .select("id");
  if (!claimed || claimed.length === 0) return { ok: false, error: "Already refunded." };

  // Amount null ⇒ the whole payment, as the provider holds it.
  const res = await providerRefund(r.razorpay_payment_id, null, { kind: "connect_minutes", recharge_id: r.id });
  if (!res.ok) {
    if (res.refused) {
      await db.from("connect_recharges").update({ status: "completed" }).eq("id", r.id).eq("status", "refunded");
    } else {
      // Unknown outcome: keep it "refunded" (minutes stay blocked) until checked.
      console.error("[refunds] CRITICAL: recharge refund outcome unknown — check the payment dashboard. recharge:", r.id, "payment:", r.razorpay_payment_id);
    }
    return { ok: false, error: res.error };
  }
  return { ok: true, refundedPaise: res.paise, refundIds: [res.refundId] };
}

/** What each top-up payment of a link can still give back, newest first. */
export async function refundablePayments(db: SupabaseAdmin, linkId: string): Promise<{ paymentId: string; paise: number; userId: string | null }[]> {
  const { data: rows } = await db
    .from("connect_family_ledger")
    .select("user_id, delta_paise, reason, ref_id, created_at")
    .eq("link_id", linkId)
    .in("reason", ["top_up", "refund", "adjustment"])
    .order("created_at", { ascending: false })
    .limit(1000);
  const back = new Map<string, number>(); // net refunded per payment
  for (const x of rows ?? []) {
    if (x.reason !== "top_up" && x.ref_id) back.set(x.ref_id, (back.get(x.ref_id) ?? 0) - Number(x.delta_paise));
  }
  const out: { paymentId: string; paise: number; userId: string | null }[] = [];
  for (const x of rows ?? []) {
    if (x.reason !== "top_up" || !x.ref_id) continue;
    const left = Number(x.delta_paise) - (back.get(x.ref_id) ?? 0);
    if (left > 0) out.push({ paymentId: x.ref_id, paise: left, userId: x.user_id ?? null });
  }
  return out;
}

/**
 * Family shared balance back to the payments it came from. `paise` null ⇒ the
 * whole balance. Stops at the first refusal and reports what was done.
 */
export async function refundFamilyBalance(
  db: SupabaseAdmin,
  linkId: string,
  paise: number | null,
  why: string,
): Promise<RefundResult> {
  const { data: w } = await db.from("connect_family_wallet").select("balance_paise").eq("link_id", linkId).maybeSingle();
  const balance = Number(w?.balance_paise ?? 0);
  let want = paise == null ? balance : Math.min(Math.floor(paise), balance);
  if (want < 100) return { ok: false, error: "Nothing to refund (balance under ₹1)." };

  const sources = await refundablePayments(db, linkId);
  let done = 0;
  const ids: string[] = [];
  for (const src of sources) {
    if (want < 100) break;
    const part = Math.min(src.paise, want);
    if (part < 100) continue;
    const { data: after, error: moveErr } = await db.rpc("connect_family_wallet_move", {
      p_link_id: linkId, p_delta_paise: -part, p_reason: "refund", p_ref: src.paymentId, p_user_id: src.userId,
    });
    if (moveErr || after == null) {
      return done > 0
        ? { ok: false, error: "The balance changed meanwhile — part refunded.", refundedPaise: done, refundIds: ids }
        : { ok: false, error: moveErr ? "Refunds need the v56 database update." : "The balance is lower than that now." };
    }
    const res = await providerRefund(src.paymentId, part, { kind: "connect_family", link_id: linkId, why });
    if (!res.ok) {
      if (res.refused) {
        await db.rpc("connect_family_wallet_move", {
          p_link_id: linkId, p_delta_paise: part, p_reason: "adjustment", p_ref: src.paymentId, p_user_id: src.userId,
        });
      } else {
        // Unknown outcome: the part stays off the balance (it may have been
        // refunded) until someone checks the payment dashboard.
        console.error("[refunds] CRITICAL: family refund outcome unknown — check the payment dashboard. link:", linkId, "payment:", src.paymentId, "paise:", part);
      }
      return { ok: false, error: res.error, refundedPaise: done, refundIds: ids };
    }
    done += part; want -= part; ids.push(res.refundId);
  }
  if (done === 0) return { ok: false, error: "No payment found to refund this balance to." };
  return { ok: true, refundedPaise: done, refundIds: ids };
}
