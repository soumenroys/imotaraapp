// src/app/api/payments/razorpay/webhook/route.ts
export const maxDuration = 30;

import { NextResponse, after } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { logDonation } from "@/lib/donations/logDonation";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { grantLicense, isValidProductId, PRODUCT_CATALOG } from "@/lib/imotara/grantLicense";
import { createInvoice, getProductDescription } from "@/lib/imotara/invoiceUtils";
import { finishRechargeReceipt, finishFamilyTopUpReceipt } from "@/lib/connect/topUpReceipts";
import { recordRefund } from "@/lib/imotara/paymentRefund";
import { claimPayment, releasePayment } from "@/lib/imotara/claimPayment";
import { fetchRzpOrder, orderNotes, paymentMatchesOrder, type RzpOrder } from "@/lib/imotara/razorpayOrder";
import { creditFamilyTopUp, FAMILY_TOPUP_PURPOSE } from "@/lib/connect/family";
import { FAMILY_TOKENS_PURPOSE, familyPackInvoiceLabel, settleFamilyPack } from "@/lib/connect/familyTokens";
import { isLicenseTier } from "@/types/license";
import { releasePriorOrgMembership, orgTermExpiresAt, resolveOrgTier, grantOrgTierWithFloor } from "@/lib/imotara/org";

const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "";

/**
 * Razorpay sends a signature in header: x-razorpay-signature
 * We verify HMAC SHA256 of the raw request body using WEBHOOK_SECRET.
 */
function verifySignature(rawBody: string, signature: string): boolean {
    if (!WEBHOOK_SECRET) return false;

    const expected = crypto
        .createHmac("sha256", WEBHOOK_SECRET)
        .update(rawBody)
        .digest("hex");

    // timing-safe compare
    const a = Buffer.from(expected);
    const b = Buffer.from(signature || "");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

export async function POST(req: Request) {
    try {
        const signature = req.headers.get("x-razorpay-signature") || "";

        // IMPORTANT: verify against RAW body (not parsed JSON)
        const rawBody = await req.text();

        if (!signature) {
            return NextResponse.json({ ok: false, error: "Missing signature" }, { status: 400 });
        }

        if (!verifySignature(rawBody, signature)) {
            console.error("[razorpay/webhook] signature mismatch — possible spoofing attempt");
            return NextResponse.json({ ok: false, error: "Invalid signature" }, { status: 400 });
        }

        // Safe to parse after signature verification
        const event = JSON.parse(rawBody) as any;

        const eventType = event?.event;

        if (eventType === "payment.captured" || eventType === "order.paid") {
            const paymentEntity: any = event?.payload?.payment?.entity;
            const orderEntity: any   = event?.payload?.order?.entity;

            // 🔴 #172 (27 Nov 2026): notes come from the ORDER only — our server wrote them.
            // The payment's notes are set by Checkout, i.e. by the PAYER, and ours carry no
            // userId — reading them first meant (a) a donation could claim to be a corporate
            // order or a Plus licence, and (b) a licence was never granted here at all.
            // order.paid carries the order; payment.captured does not ⇒ fetch it.
            const paymentOrderId: string | undefined = paymentEntity?.order_id ?? undefined;
            let order: RzpOrder | null = orderEntity?.id ? (orderEntity as RzpOrder) : null;
            if (!order && paymentOrderId) {
                order = await fetchRzpOrder(paymentOrderId);
                // Could not read the order ⇒ let Razorpay retry rather than guess.
                if (!order) return NextResponse.json({ ok: false, error: "order lookup failed" }, { status: 503 });
            }
            const notes = orderNotes(order);
            // The money must match the order it claims to pay (server-set amount).
            const paidInFull = paymentMatchesOrder(paymentEntity, order);

            const purpose   = String(notes?.purpose  ?? "");
            const productId = String(notes?.productId ?? "").trim();
            const userId    = String(notes?.userId    ?? "").trim();

            console.log("[razorpay/webhook] event:", eventType, "purpose:", purpose, "productId:", productId, "userId:", userId ? "present" : "missing");

            if (purpose === "imotara_corporate" && userId && !paidInFull) {
                console.warn("[razorpay/webhook] corporate payment does not match its order — not activated", paymentEntity?.id);
            } else if (purpose === "imotara_corporate" && userId) {
                // ---- Corporate seat purchase — create org in pending state ----
                const orgType  = String(notes?.orgType  ?? "commercial");
                const seats    = parseInt(String(notes?.seats ?? "10"), 10) || 10;
                const tier     = String(notes?.tier ?? "plus");
                const userEmail = String(notes?.userEmail ?? "");

                // 🔴 WAS: a blanket map granting ENTERPRISE to commercial, ngo and govt
                // alike, ignoring seat count — while the order was priced by
                // tierForSeats (edu→edu, >=100→enterprise, else plus). A 10-seat
                // org sold as Plus was granted Enterprise. Harmless while nothing
                // activated automatically; a giveaway the moment it did.
                const grantedTier = isLicenseTier(tier) ? tier : resolveOrgTier(orgType, seats);

                const { data: existingOrg } = await getSupabaseAdmin()
                    .from("organizations")
                    .select("id, name")
                    .eq("owner_user_id", userId)
                    .single();

                if (!existingOrg) {
                    const slug = `rzp-${userId.slice(0,8)}-${Date.now()}`;
                    const orgLabel = { commercial:"Company", ngo:"NGO / NPO", edu:"Educational", govt:"Government" }[orgType] ?? orgType;
                    const { data: org } = await getSupabaseAdmin().from("organizations").insert({
                        name: `${orgLabel} — ${userEmail || userId} (via Razorpay)`,
                        slug,
                        billing_type: orgType,
                        tier: grantedTier,
                        // ⚖️ Owner decision 2026-10-07: a paid org activates on payment.
                        // "pending" meant check_org_seat_available returned false, so the
                        // buyer had ZERO seats and could not invite anyone.
                        status: "active",
                        // 🔴 The purchase is ANNUAL (/pricing/corporate: "₹1,999/seat/yr").
                        // Activating without this sells a perpetual org for one year's money.
                        expires_at: orgTermExpiresAt(),
                        seats_purchased: seats,
                        owner_user_id: userId,
                        notes: `Razorpay payment: ${paymentEntity?.id ?? "?"} · ${seats} seats · auto-activated on payment`,
                    }).select("id").single();

                    if (org) {
                        // Release any different active org membership first — a user can
                        // only occupy one paid org seat at a time. Reachable purely by an
                        // authenticated user paying for their own corporate plan, with no
                        // admin gatekeeping, so this is the highest-severity instance of
                        // this fix (see releasePriorOrgMembership).
                        await releasePriorOrgMembership(userId, org.id);
                        await getSupabaseAdmin().from("org_members").insert({ org_id: org.id, user_id: userId, role: "owner", status: "active" });
                        // 🔴 WAS tier:"free" — they paid for an org plan and were left on
                        // the free tier until a human noticed. Grants the purchased tier,
                        // but never below what they already hold (2d9cdaa's floor).
                        await grantOrgTierWithFloor({
                            userId, orgId: org.id, tier: grantedTier, expiresAt: orgTermExpiresAt(),
                        });
                    }
                    // 🔴 TELL A HUMAN. Activation is MANUAL by owner decision
                    // (2026-10-06), and the org is created with
                    // status:"pending" — so until somebody activates it from
                    // /admin the customer has PAID and cannot add a single
                    // member. Nothing was notifying anyone: the webhook only
                    // wrote "Activate from /admin" into the org's own notes,
                    // which nobody reads unless they are already looking.
                    //
                    // The self-serve org/new path has always alerted; this
                    // path, where money actually changed hands, did not.
                    //
                    // ⛔ This does NOT auto-activate. It makes the manual step
                    // reachable, which is what makes "manual" a process rather
                    // than a silence.
                    after(async () => { try { await sendActivationAlert({
                        orgName:  `${orgLabel} — ${userEmail || userId}`,
                        orgId:    org?.id ?? "(unknown)",
                        orgType,
                        seats,
                        userEmail: userEmail || userId,
                        paymentId: paymentEntity?.id ?? orderEntity?.id ?? "(none)",
                    }); } catch (e) { console.error("[email after response]", e); } });

                    console.log("[razorpay/webhook] corporate org created:", slug, seats, "seats");
                } else {
                    console.log("[razorpay/webhook] corporate org already exists:", existingOrg.name);
                }
            } else if (purpose === "imotara_license" && isValidProductId(productId) && userId && !paidInFull) {
                console.warn("[razorpay/webhook] licence payment does not match its order — not granted", paymentEntity?.id);
            } else if (purpose === "imotara_license" && isValidProductId(productId) && userId) {
                // ---- LIC-5: license payment — grant tier / top up tokens ----
                // Idempotency: verify-payment may have already processed this paymentId.
                // Skip if already in payment_licenses to prevent double-grant on token packs.
                // 🔴 ONE grant per payment ⇒ lib/imotara/claimPayment.ts. This used to ASK
                // first and RECORD after granting, so payment.captured, order.paid and
                // the browser's verify-payment all passed the question ⇒ 3 grants.
                // ⚠️ Keyed on the PAYMENT id, the same key verify-payment uses.
                const paymentRef = paymentEntity?.id ?? orderEntity?.id;
                if (!paymentRef) {
                    console.error("[razorpay/webhook] license payment with no payment/order id — not granted");
                    return NextResponse.json({ ok: true, skipped: "no_payment_ref" });
                }
                const product2 = PRODUCT_CATALOG[productId];
                const claim = await claimPayment(getSupabaseAdmin(), {
                    payment_id:   paymentRef,
                    user_id:      userId,
                    product_id:   productId,
                    tier:         product2.type === "subscription" ? product2.tier : "free",
                    amount_paise: paymentEntity?.amount ?? ("paise" in product2 ? (product2 as { paise: number }).paise : 0),
                    currency:     paymentEntity?.currency ?? "INR",
                });
                if (claim === "taken") {
                    console.log("[razorpay/webhook] already processed:", paymentRef, "— skipping");
                    return NextResponse.json({ ok: true, skipped: "already_processed" });
                }
                if (claim === "error") {
                    // 5xx ⇒ Razorpay redelivers; the retry claims cleanly.
                    return NextResponse.json({ ok: false, error: "could not record payment" }, { status: 503 });
                }

                try {
                    const result = await grantLicense(userId, productId, getSupabaseAdmin(), "razorpay", null, paymentRef);
                    if (!result.ok) {
                        await releasePayment(getSupabaseAdmin(), paymentRef);
                        return NextResponse.json({ ok: false, error: "grant failed" }, { status: 503 });
                    }
                    console.log("[razorpay/webhook] grantLicense OK:", productId, "user:", userId);

                    // Create invoice record (await + log errors — non-blocking to payment flow)
                    const product = PRODUCT_CATALOG[productId];
                    const amountPaise = paymentEntity?.amount ?? (product && "paise" in product ? (product as { paise: number }).paise : 0);
                    createInvoice(getSupabaseAdmin(), {
                      userId,
                      productId,
                      tier:            result.tier,
                      description:     getProductDescription(productId),
                      paymentGateway:  "razorpay",
                      gatewayRef:      paymentEntity?.id ?? orderEntity?.id ?? "unknown",
                      amountPaise:     typeof amountPaise === "number" ? amountPaise : 0,
                      currency:        paymentEntity?.currency ?? "INR",
                      periodStart:     new Date().toISOString(),
                      periodEnd:       result.expiresAt ?? undefined,
                    }).catch((err: unknown) => console.error("[razorpay/webhook] invoice creation failed:", err));
                } catch (e) {
                    console.error("[razorpay/webhook] grantLicense failed:", e);
                    await releasePayment(getSupabaseAdmin(), paymentRef);
                    return NextResponse.json({ ok: false, error: "grant failed" }, { status: 503 });
                }
            } else if (purpose === FAMILY_TOPUP_PURPOSE) {
                // ---- #309 family balance top-up — the safety net when the page closed before verify.
                // Order notes are server-set; the payment must pay that order in full. Adds once (SQL v50).
                const paymentId = paymentEntity?.id;
                const linkId = String(notes?.link_id ?? "");
                if (!paidInFull || !paymentId || !linkId || !userId || !order) {
                    console.warn("[razorpay/webhook] family top-up does not match its order — not added", paymentId);
                } else {
                    const r = await creditFamilyTopUp(getSupabaseAdmin(), { linkId, userId, paise: order.amount, paymentId });
                    if (!r.ok) return NextResponse.json({ ok: false, error: "family credit failed" }, { status: 503 });
                    if (r.credited) {
                        console.log("[razorpay/webhook] family top-up added via webhook");
                        // Invoice + receipt mail (#332 P10).
                        const db = getSupabaseAdmin(), paise = order.amount;
                        after(() => finishFamilyTopUpReceipt(db, { userId, paise, paymentId, logTag: "[razorpay/webhook]" }));
                    }
                }
            } else if (purpose === FAMILY_TOKENS_PURPOSE) {
                // ---- #361 step 24: a token pack bought into a family balance — safety net for a closed page.
                const paymentId = paymentEntity?.id;
                const linkId = String(notes?.link_id ?? "");
                const productId = String(notes?.productId ?? "");
                if (!paidInFull || !paymentId || !linkId || !userId || !order) {
                    console.warn("[razorpay/webhook] family pack does not match its order — not added", paymentId);
                } else {
                    const p = await settleFamilyPack(getSupabaseAdmin(), { linkId, userId, productId, paise: order.amount, paymentId });
                    if (!p.ok) {
                        if (p.reason === "failed") return NextResponse.json({ ok: false, error: "family pack failed" }, { status: 503 });
                        console.warn("[razorpay/webhook] family pack refused:", p.reason, paymentId);
                    } else if (p.granted) {
                        console.log("[razorpay/webhook] family pack added via webhook");
                        const db = getSupabaseAdmin(), paise = order.amount;
                        after(() => finishFamilyTopUpReceipt(db, { userId, paise, paymentId, logTag: "[razorpay/webhook]", productId, description: familyPackInvoiceLabel(productId) }));
                    }
                }
            } else {
                // ---- Check if this is a Connect recharge (no purpose note set at order creation) ----
                // Covers the case where the user's browser crashes after payment but before /recharge/verify.
                // Without this handler, the recharge row stays "pending" forever and the user loses their money.
                const orderId = paymentEntity?.order_id ?? orderEntity?.id;
                const paymentId = paymentEntity?.id;
                if (orderId && paymentId) {
                    const supabase = getSupabaseAdmin();
                    const { data: recharge } = await supabase
                        .from("connect_recharges")
                        .select("id, status")
                        .eq("razorpay_order_id", orderId)
                        .maybeSingle();

                    if (recharge) {
                        // 🔴 A Connect order is NEVER a donation. Complete it if it is pending,
                        // or "failed" (a retry on the same order, or a slow payment the 30-min
                        // expiry marked failed) — the gateway says it was captured. Already
                        // completed (the browser confirmed first) or refunded ⇒ nothing to do.
                        if (recharge.status === "pending" || recharge.status === "failed") {
                            const { data: markedRows } = await supabase
                                .from("connect_recharges")
                                .update({ razorpay_payment_id: paymentId, status: "completed", completed_at: new Date().toISOString() })
                                .eq("id", recharge.id)
                                .in("status", ["pending", "failed"])
                                .select("id");
                            if (markedRows && markedRows.length > 0) {
                                console.log("[razorpay/webhook] Connect recharge auto-completed via webhook:", recharge.id);
                                // #332 P10: the receipt mail the page would have sent.
                                const rid = recharge.id as string;
                                after(() => finishRechargeReceipt(supabase, { rechargeId: rid, paymentId, logTag: "[razorpay/webhook]" }));
                            }
                        }
                    } else {
                        // Not a Connect recharge — log as donation. (The Imotara Wallet
                        // top-up credit branch that used to live here was removed
                        // 2026-08-08: top-ups are retired, no new imotara_wallet_orders
                        // rows can be created, and stale pending ones are cancelled —
                        // see web_wallet_leak_and_kb_drift_2026_08_08 in memory.)
                        const donationPayment = paymentEntity;
                        if (donationPayment?.id && donationPayment?.amount) {
                            await logDonation({
                                paymentId: donationPayment.id,
                                orderId: donationPayment.order_id,
                                amount: donationPayment.amount,
                                currency: donationPayment.currency || "INR",
                                status: eventType === "payment.captured" ? "captured" : "paid",
                                createdAt: (donationPayment.created_at || event.created_at) * 1000,
                                source: "razorpay",
                                rawEvent: event,
                            });
                        }
                    }
                } else {
                    // No order ID available — fall through to donation log
                    const donationPayment = paymentEntity;
                    if (donationPayment?.id && donationPayment?.amount) {
                        await logDonation({
                            paymentId: donationPayment.id,
                            orderId: donationPayment.order_id,
                            amount: donationPayment.amount,
                            currency: donationPayment.currency || "INR",
                            status: eventType === "payment.captured" ? "captured" : "paid",
                            createdAt: (donationPayment.created_at || event.created_at) * 1000,
                            source: "razorpay",
                            rawEvent: event,
                        });
                    }
                }
            }
        }

        // ── Connect: payment failed ────────────────────────────────────────────
        if (eventType === "payment.failed") {
            const paymentEntity: any = event?.payload?.payment?.entity;
            const orderId = paymentEntity?.order_id ?? paymentEntity?.notes?.order_id;
            if (orderId) {
                const supabase = getSupabaseAdmin();
                const { data: recharge } = await supabase
                    .from("connect_recharges")
                    .select("id, status")
                    .eq("razorpay_order_id", orderId)
                    .maybeSingle();
                if (recharge && recharge.status === "pending") {
                    await supabase
                        .from("connect_recharges")
                        .update({ status: "failed" })
                        .eq("id", recharge.id);
                    console.log("[razorpay/webhook] Connect recharge marked failed:", recharge.id);
                }
            }
        }

        // ── Connect: refund processed ──────────────────────────────────────────
        if (eventType === "refund.processed") {
            const refundEntity: any = event?.payload?.refund?.entity;
            const paymentId = refundEntity?.payment_id;
            // #361 step 16: a refunded licence/pack payment ⇒ its bought tokens are taken back (ledger) and
            // the refund is recorded (lib/imotara/paymentRefund.ts). Payments we never granted are recorded
            // as unknown and change nothing. A failure here never stops the Connect handling below.
            if (paymentId) {
                try {
                    const created = Number(refundEntity?.created_at);
                    await recordRefund(getSupabaseAdmin(), {
                        paymentId: String(paymentId),
                        source: "razorpay",
                        refundedAt: Number.isFinite(created) && created > 0 ? new Date(created * 1000).toISOString() : null,
                        amountMinor: Number.isInteger(refundEntity?.amount) ? refundEntity.amount : null,
                        currency: typeof refundEntity?.currency === "string" ? refundEntity.currency : null,
                    });
                } catch (e) {
                    console.error("[razorpay/webhook] refund record failed:", e);
                }
            }
            if (paymentId) {
                const supabase = getSupabaseAdmin();
                const { data: recharge } = await supabase
                    .from("connect_recharges")
                    .select("id, status")
                    .eq("razorpay_payment_id", paymentId)
                    .maybeSingle();
                if (recharge && recharge.status === "completed") {
                    await supabase
                        .from("connect_recharges")
                        .update({ status: "refunded" })
                        .eq("id", recharge.id);
                    console.log("[razorpay/webhook] Connect recharge marked refunded:", recharge.id);
                }
            }
        }

        const PROD = process.env.NODE_ENV === "production";
        const SHOULD_LOG = !PROD && process.env.NODE_ENV !== "test";

        // Dev-only: minimal verification log (no raw payload)
        if (SHOULD_LOG) {
            console.warn("✅ Razorpay webhook verified:", {
                event: event?.event,
                created_at: event?.created_at,
                payloadKeys: event?.payload ? Object.keys(event.payload) : [],
            });
        }

        return NextResponse.json({ ok: true });
    } catch (err: any) {
        const PROD = process.env.NODE_ENV === "production";
        const SHOULD_LOG = !PROD && process.env.NODE_ENV !== "test";

        if (SHOULD_LOG) {
            console.warn("razorpay webhook error:", String(err));
        }

        return NextResponse.json(
            { ok: false, error: "Webhook handler error" },
            { status: 500 }
        );
    }
}

/**
 * Alert a human that a paid organisation is waiting to be activated.
 *
 * Activation is manual by owner decision (2026-10-06). Manual only works if
 * somebody is told — otherwise a customer who has paid sits unable to add a
 * single member until an admin happens to look at /admin.
 *
 * Never throws and never blocks the webhook: Razorpay retries on a non-200, and
 * failing a payment webhook because SMTP was down would be far worse than a
 * missed email.
 */
async function sendActivationAlert(data: {
    orgName: string; orgId: string; orgType: string;
    seats: number; userEmail: string; paymentId: string;
}) {
    const user = process.env.ALERT_GMAIL_USER?.trim();
    const pass = process.env.ALERT_GMAIL_APP_PASSWORD?.trim();
    if (!user || !pass) return;
    try {
        const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST ?? "smtp.hostinger.com", port: 465, secure: true,
            auth: { user, pass },
        });
        await transporter.sendMail({
            from:    `"Imotara Alerts" <${user}>`,
            to:      "info@imotara.com",
            subject: `[Corporate Purchase] ${data.orgName} — activated automatically`,
            text:
                `A corporate/NGO plan was paid for. The organisation was ACTIVATED automatically\n` +
                `and the buyer can use it now — this is a record, not a task.\n\n` +
                `  Organisation : ${data.orgName}\n` +
                `  Org ID       : ${data.orgId}\n` +
                `  Type         : ${data.orgType}\n` +
                `  Seats        : ${data.seats}\n` +
                `  Buyer        : ${data.userEmail}\n` +
                `  Payment ref  : ${data.paymentId}\n\n` +
                `Review at /admin → Organizations if anything looks wrong.`,
        });
    } catch (err) {
        console.error("[razorpay/webhook] activation alert failed:", err);
    }
}
