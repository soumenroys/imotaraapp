// POST /api/license/verify-apple-purchase
// Called after a successful Apple IAP purchase on iOS.
// Auth: Bearer token.
// Body: { productId: string, transactionId: string, familyLinkId?: string }
//   familyLinkId (#361 step 28): a token pack bought for a family balance — lib/connect/familyStorePack.ts
// → { ok, tier, tokenBalance, expiresAt }
//
// Idempotent: re-running with the same transactionId returns current license state.
// Verifies the transaction with Apple App Store Server API before granting.

import { NextResponse } from "next/server";
import { createInvoice, getProductDescription } from "@/lib/imotara/invoiceUtils";
import { verifyAppleTransaction, APPLE_BUNDLE_ID, APPLE_TRANSACTION_ID } from "@/lib/apple/storeServer";
import { claimPayment, releasePayment } from "@/lib/imotara/claimPayment";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { appleAccountMatches, isInternalUser, TEST_PACK_REFUSED } from "@/lib/imotara/testPurchase";
import {
    grantLicense,
    isValidProductId,
    PRODUCT_CATALOG,
    type LicenseProductId,
} from "@/lib/imotara/grantLicense";
import { familyStoreTarget, familyStorePackPaise } from "@/lib/connect/familyStorePack";
import { familyPackInvoiceLabel, familyTokenBalance, settleFamilyPack } from "@/lib/connect/familyTokens";

/** #172: marks a free test-store (sandbox) purchase in payment_licenses.currency. */
const SANDBOX_CURRENCY = "SANDBOX";

// ── Auth ──────────────────────────────────────────────────────────────────────

async function resolveUserId(req: Request): Promise<string | null> {
    const auth = req.headers.get("authorization") ?? "";
    if (!auth.startsWith("Bearer ")) return null;
    const token = auth.slice(7).trim();
    const { data } = await getSupabaseAdmin().auth.getUser(token);
    // ⛔ A purchase never lands on a GUEST identity (25 Oct 2026) — it vanishes on
    //    reinstall, and the plan with it. Treated as signed out; the app asks them to sign in.
    if (data?.user?.is_anonymous) return null;
    return data?.user?.id ?? null;
}

// ── Route ─────────────────────────────────────────────────────────────────────

export async function POST(req: Request) {
    try {
        const userId = await resolveUserId(req);
        if (!userId) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

        const body          = await req.json().catch(() => ({}));
        const productId     = String(body?.productId     ?? "").trim();
        const transactionId = String(body?.transactionId ?? "").trim();

        // #172: no transaction id next to the person in the logs.
        console.log(`[verify-apple-purchase] productId=${productId}`);

        if (!isValidProductId(productId)) {
            return NextResponse.json({ ok: false, error: "Invalid productId" }, { status: 400 });
        }
        // 🔴 #172 (27 Nov 2026): digits only — see APPLE_TRANSACTION_ID. "2000…#1" used to be a
        // NEW one-grant key for the SAME Apple purchase ⇒ unlimited re-redemption.
        if (!APPLE_TRANSACTION_ID.test(transactionId)) {
            return NextResponse.json({ ok: false, error: "transactionId required" }, { status: 400 });
        }

        const admin = getSupabaseAdmin();

        // Idempotency — if this transactionId was already processed, return current license.
        // Also select tier so we can detect a prior failed grantLicense and recover.
        const { data: existingPayment } = await admin
            .from("payment_licenses")
            .select("payment_id, tier, user_id, product_id")
            .eq("payment_id", transactionId)
            .maybeSingle();

        // ⛔ 6 Nov 2026: a known transaction re-granted Plus to WHOEVER sent it.
        // It belongs to the account that first redeemed it — say nothing more.
        if (existingPayment && existingPayment.user_id && existingPayment.user_id !== userId) {
            return NextResponse.json({ ok: false, error: "This purchase belongs to another account." }, { status: 409 });
        }

        if (existingPayment) {
            const { data: lic } = await admin
                .from("licenses")
                .select("tier, token_balance, expires_at")
                .eq("user_id", userId)
                .maybeSingle();

            const currentTier = (lic?.tier ?? "free") as string;
            const paymentTier = (existingPayment.tier ?? "free") as string;

            // If the payment was for a subscription tier but the license row still shows
            // "free", the previous grantLicense call must have failed after the payment
            // record was written. Re-run the grant now so the user's purchase is honoured.
            if (paymentTier !== "free" && currentTier === "free") {
                // This runs BEFORE the verification below, so ask Apple for the
                // expiry here too — otherwise the recovery path reintroduces the
                // catalog-days bug (a 7-day trial granted as 31 days) for exactly
                // the users whose first grant already failed once.
                //
                // 🔑 A failure here does NOT block the grant. They have paid and
                // the payment is recorded; Apple being unreachable must not cost
                // them the purchase. Falling back to null restores the previous
                // day-counting behaviour, which is the safe direction.
                const reVerify = await verifyAppleTransaction(transactionId);
                // #172: refunded since ⇒ nothing to honour.
                if (reVerify.ok && reVerify.revoked) {
                    return NextResponse.json({ ok: false, error: "This purchase was refunded." }, { status: 400 });
                }
                // #172: the product RECORDED for this transaction, never the one the request names.
                const recordedProduct = String(existingPayment.product_id ?? "");
                if (!isValidProductId(recordedProduct)) {
                    return NextResponse.json({ ok: false, error: "Could not restore this purchase" }, { status: 400 });
                }
                const reGrant = await grantLicense(
                    userId, recordedProduct as LicenseProductId, admin, "apple",
                    reVerify.ok ? reVerify.expiresAt : null,
                );
                if (!reGrant.ok) {
                    return NextResponse.json({ ok: false, error: reGrant.error }, { status: 500 });
                }
                const res = NextResponse.json({
                    ok:           true,
                    tier:         reGrant.tier,
                    tokenBalance: reGrant.tokenBalance,
                    expiresAt:    reGrant.expiresAt,
                });
                res.headers.set("Cache-Control", "no-store");
                return res;
            }

            const res = NextResponse.json({
                ok: true,
                tier:         currentTier,
                tokenBalance: lic?.token_balance ?? 0,
                expiresAt:    lic?.expires_at    ?? null,
            });
            res.headers.set("Cache-Control", "no-store");
            return res;
        }

        // Verify with Apple App Store Server API.
        // Fail closed if credentials are missing — never silently grant an
        // unverified license (matches the Google Play verify route's behavior).
        const hasAppleCredentials =
            process.env.APPLE_IAP_ISSUER_ID &&
            process.env.APPLE_IAP_KEY_ID &&
            process.env.APPLE_IAP_PRIVATE_KEY;

        if (!hasAppleCredentials) {
            console.error("[verify-apple-purchase] CRITICAL: Apple IAP credentials not configured — refusing to grant an unverified license.");
            return NextResponse.json(
                { ok: false, error: "Apple purchase verification is temporarily unavailable. Please try again shortly or contact support." },
                { status: 503 },
            );
        }

        const verification = await verifyAppleTransaction(transactionId);
        if (!verification.ok) {
            // #172: Apple's own error text stays in our logs, not in the app.
            console.warn("[verify-apple-purchase] not verified:", verification.error);
            return NextResponse.json(
                { ok: false, error: "We couldn't confirm this purchase with Apple. Please try Restore in a minute." },
                { status: 400 },
            );
        }
        if (verification.revoked) {
            return NextResponse.json({ ok: false, error: "This purchase was refunded." }, { status: 400 });
        }
        // Confirm Apple's productId matches what the client claimed.
        // App Store Connect stores the full bundle-prefixed SKU (e.g.
        // "com.imotara.imotara.plus_monthly"), but the client sends the
        // short catalog key ("plus_monthly"). Strip the bundle prefix
        // before comparing so both forms match correctly.
        if (verification.appleProductId) {
            const normalizedAppleId = verification.appleProductId.startsWith(`${APPLE_BUNDLE_ID}.`)
                ? verification.appleProductId.slice(`${APPLE_BUNDLE_ID}.`.length)
                : verification.appleProductId;
            if (normalizedAppleId !== productId) {
                return NextResponse.json(
                    { ok: false, error: "productId mismatch with Apple transaction" },
                    { status: 400 },
                );
            }
        }

        // 🔴 #172 (27 Nov 2026): a SANDBOX purchase is free (TestFlight testers, App Review).
        // Subscriptions there expire within minutes (Apple's own expiry is used), but a credit
        // pack would be real credits for nothing ⇒ at most ONE sandbox credit pack per account
        // per day — enough for App Review to see it work, useless for farming credits.
        const isSandbox = verification.environment === "sandbox";
        const product = PRODUCT_CATALOG[productId as LicenseProductId];
        // #361 step 9: an Apple purchase made for ANOTHER account (appAccountToken) is refused.
        if (!appleAccountMatches(verification.appAccountToken, userId)) {
            return NextResponse.json({ ok: false, error: "This purchase belongs to another account." }, { status: 409 });
        }
        // #361 step 9 (31 Dec 2026): a free test-store credit pack adds credits ONLY on our own
        // internal accounts — it used to add real credits to anyone (one a day).
        if (isSandbox && product.type !== "subscription" && !(await isInternalUser(admin, userId))) {
            return NextResponse.json({ ok: false, error: TEST_PACK_REFUSED }, { status: 403 });
        }
        if (isSandbox && product.type !== "subscription") {
            const since = new Date(Date.now() - 24 * 3600_000).toISOString();
            const { count } = await admin
                .from("payment_licenses")
                .select("payment_id", { count: "exact", head: true })
                .eq("user_id", userId)
                .eq("currency", SANDBOX_CURRENCY)
                .like("product_id", "tokens_%")
                .gte("granted_at", since);
            if ((count ?? 0) >= 1) {
                return NextResponse.json({ ok: false, error: "Test purchases are limited to one credit pack a day." }, { status: 429 });
            }
        }

        // 🔴 ONE grant per transaction ⇒ lib/imotara/claimPayment.ts. This used to
        // ask "seen it?" above and record it here, so two reports of one token
        // pack (purchase listener + restore) arriving together granted twice.
        const claim = await claimPayment(admin, {
            payment_id:   transactionId,
            user_id:      userId,
            product_id:   productId,
            tier:         product.type === "subscription" ? product.tier : "free",
            // #44 (27 Nov 2026): what the buyer actually paid, from Apple's SIGNED payload (their
            // own currency). It used to be our INR catalog price labelled "INR" for everyone.
            // "XXX" (ISO: no currency) when Apple did not say — never a guess.
            amount_paise: verification.paidMinor ?? 0,
            // #172: sandbox rows are marked so they can be told apart (and rate-limited above).
            currency:     isSandbox ? SANDBOX_CURRENCY : (verification.paidCurrency ?? "XXX"),
        });
        if (claim === "error") {
            return NextResponse.json({ ok: false, error: "Could not record transaction" }, { status: 503 });
        }
        if (claim === "taken") {
            const { data: lic } = await admin.from("licenses").select("tier, token_balance, expires_at").eq("user_id", userId).maybeSingle();
            const res = NextResponse.json({ ok: true, tier: lic?.tier ?? "free", tokenBalance: lic?.token_balance ?? 0, expiresAt: lic?.expires_at ?? null });
            res.headers.set("Cache-Control", "no-store");
            return res;
        }

        // #361 step 28: a token pack for a FAMILY balance (tokens on, live link, one of its two people).
        // Anything else ⇒ null ⇒ the buyer's own balance below, exactly as before.
        const familyLink = product.type === "subscription" ? null : await familyStoreTarget(admin, userId, body?.familyLinkId, productId);
        if (familyLink) {
            const fp = await settleFamilyPack(admin, {
                linkId: familyLink, userId, productId, paise: familyStorePackPaise(productId), paymentId: transactionId, source: "apple",
            });
            if (!fp.ok) {
                console.error("[verify-apple-purchase] family pack not added:", fp.reason);
                await releasePayment(admin, transactionId);
                return NextResponse.json({ ok: false, error: "Could not add the tokens — please retry" }, { status: 500 });
            }
            if (!isSandbox && fp.granted) createInvoice(admin, {
                userId, productId, tier: "free",
                description:    familyPackInvoiceLabel(productId),
                paymentGateway: "apple",
                gatewayRef:     transactionId,
                amountPaise:    verification.paidMinor ?? 0,
                currency:       verification.paidCurrency ?? "XXX",
                periodStart:    new Date().toISOString(),
            }).catch((err: unknown) => console.error("[apple-iap] invoice creation failed:", err));
            const res = NextResponse.json({
                ok: true, family: !fp.personal, personal: fp.personal, tokensAdded: fp.tokens,
                tokens: fp.personal ? null : await familyTokenBalance(admin, familyLink),
            });
            res.headers.set("Cache-Control", "no-store");
            return res;
        }

        // 🔴 Apple's expiry wins over the catalog's day count — see
        // docs/sql/grant_license_store_expiry.sql. Null (a token pack, or a
        // payload without expiresDate) keeps the previous behaviour.
        const result = await grantLicense(
            userId, productId as LicenseProductId, admin, "apple",
            verification.expiresAt, transactionId,
        );
        if (!result.ok) {
            await releasePayment(admin, transactionId);
            return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
        }

        // Create invoice record (non-blocking — errors logged)
        // 🔴 28 Nov 2026 (owner's TestFlight test): a free TEST-STORE purchase wrote a real-looking
        // invoice (INV-001020, ₹49 INR) — it reads as revenue. Sandbox purchases are still granted
        // and recorded (payment_licenses.currency = SANDBOX); they just get no invoice.
        if (!isSandbox) createInvoice(admin, {
          userId,
          productId,
          tier:           result.tier,
          description:    getProductDescription(productId),
          paymentGateway: "apple",
          gatewayRef:     transactionId as string,
          amountPaise:    verification.paidMinor ?? 0, // #44: Apple's signed price (was 0 + a false "USD")
          currency:       verification.paidCurrency ?? "XXX",
          periodStart:    new Date().toISOString(),
          periodEnd:      result.expiresAt ?? undefined,
        }).catch((err: unknown) => console.error("[apple-iap] invoice creation failed:", err));

        const res = NextResponse.json({
            ok:           true,
            tier:         result.tier,
            tokenBalance: result.tokenBalance,
            expiresAt:    result.expiresAt,
        });
        res.headers.set("Cache-Control", "no-store");
        return res;
    } catch (err: any) {
        console.error("[verify-apple-purchase]", String(err));
        return NextResponse.json({ ok: false, error: "Server error" }, { status: 500 });
    }
}
