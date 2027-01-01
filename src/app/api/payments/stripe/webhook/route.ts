// src/app/api/payments/stripe/webhook/route.ts
// POST /api/payments/stripe/webhook
// Handles Stripe webhook events — grants license and creates invoice on payment.

import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import nodemailer from "nodemailer";
import { getStripe } from "@/lib/stripeClient";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { grantLicense, isValidProductId } from "@/lib/imotara/grantLicense";
import type { LicenseProductId } from "@/lib/imotara/grantLicense";
import { createInvoice, getProductDescription } from "@/lib/imotara/invoiceUtils";
import { claimPayment, releasePayment } from "@/lib/imotara/claimPayment";
import { isLicenseTier } from "@/types/license";
import { releasePriorOrgMembership, orgTermExpiresAt, resolveOrgTier, grantOrgTierWithFloor } from "@/lib/imotara/org";

export async function POST(req: NextRequest) {
  const body      = await req.text();
  const signature = req.headers.get("stripe-signature") ?? "";
  const secret    = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!secret) {
    // Return 500 so Stripe retries AND the error is surfaced in monitoring/alerting.
    // Returning 200 would hide the misconfiguration silently.
    console.error("[stripe/webhook] CRITICAL: STRIPE_WEBHOOK_SECRET is not set — add it in Vercel → Settings → Environment Variables.");
    return NextResponse.json({ error: "webhook_misconfigured" }, { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    console.error("[stripe/webhook] signature verification failed:", err);
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();

  // Helper to extract metadata from various event types
  function getMeta(obj: { metadata?: Record<string, string> | null } | null): { userId?: string; productId?: string } {
    return {
      userId:    obj?.metadata?.imotara_user_id,
      productId: obj?.metadata?.imotara_product_id,
    };
  }

  try {
    switch (event.type) {
      // One-time payment (token packs or corporate)
      case "payment_intent.succeeded": {
        const pi   = event.data.object as Stripe.PaymentIntent;
        const { userId, productId } = getMeta(pi);
        if (!userId) break;

        // Corporate purchase — notify admin and auto-create org
        if (pi.metadata?.purchase_type === "corporate" && userId) {
          const orgType   = pi.metadata.org_type  ?? "commercial";
          const seats     = parseInt(pi.metadata.seats ?? "10", 10);
          // 🔴 WAS a blanket map granting ENTERPRISE to commercial, ngo and govt
          // alike regardless of seat count. Priced by SEATS now, matching
          // tierForSeats on the order route.
          const tier      = resolveOrgTier(orgType, seats);
          const authUser  = await admin.auth.admin.getUserById(userId);
          const userEmail = authUser.data?.user?.email ?? "unknown";

          // Check if user already has a pending org from a previous payment
          const { data: existingOrg } = await admin
            .from("organizations")
            .select("id, name")
            .eq("owner_user_id", userId)
            .single();

          if (existingOrg) {
            console.log("[stripe/webhook] org already exists for user:", userId, existingOrg.name);
            break; // Idempotent — don't create duplicate org
          }

          // Auto-create org in pending state (admin activates with seats)
          // Include user email in name so admin can easily find and contact them
          const slug = `stripe-${userId.slice(0,8)}-${Date.now()}`;
          const { data: org } = await admin.from("organizations").insert({
            name: `${orgType.charAt(0).toUpperCase() + orgType.slice(1)} Org — ${userEmail} (via Stripe)`,
            slug,
            billing_type: orgType,
            // 🔴 Priced by SEATS, matching tierForSeats on the order route — the
            // webhooks used to grant enterprise to every org type regardless.
            tier: isLicenseTier(tier) ? tier : resolveOrgTier(orgType, seats),
            // ⚖️ Owner decision 2026-10-07: a paid org activates on payment.
            // "pending" left check_org_seat_available false, so the buyer had
            // ZERO seats and could not invite anyone.
            status: "active",
            // 🔴 The corporate plan is ANNUAL; activating with no expiry would
            // sell a perpetual org for one year's money.
            expires_at: orgTermExpiresAt(),
            seats_purchased: seats,
            owner_user_id: userId,
            notes: `Stripe payment: ${pi.id} · ${seats} seats · auto-activated on payment`,
          }).select("id, name").single();

          if (org) {
            // Release any different active org membership first — see
            // releasePriorOrgMembership; same fix as the Razorpay webhook.
            await releasePriorOrgMembership(userId, org.id);
            await admin.from("org_members").insert({ org_id: org.id, user_id: userId, role: "owner", status: "active" });
            // 🔴 WAS tier:"free" — paid for an org plan, left on the free tier.
            // Grants what was bought, never below what they already hold.
            await grantOrgTierWithFloor({
              userId, orgId: org.id,
              tier: isLicenseTier(tier) ? tier : resolveOrgTier(orgType, seats),
              expiresAt: orgTermExpiresAt(),
            });
          }

          // Alert admin to activate
          const smtpUser = process.env.ALERT_GMAIL_USER?.trim();
          const smtpPass = process.env.ALERT_GMAIL_APP_PASSWORD?.trim();
          if (smtpUser && smtpPass) {
            nodemailer.createTransport({ host: process.env.SMTP_HOST ?? "smtp.hostinger.com", port: 465, secure: true, auth: { user: smtpUser, pass: smtpPass } })
              .sendMail({
                from: `"Imotara" <${smtpUser}>`,
                to:   "info@imotara.com",
                subject: `[Corporate Purchase] ${orgType} org, ${seats} seats — activated automatically`,
                text: `Stripe payment received.\n\nUser: ${userEmail}\nOrg type: ${orgType}\nSeats: ${seats}\nPayment: ${pi.id}\nAmount: ${(pi.amount_received/100).toFixed(2)} ${pi.currency?.toUpperCase()}\n\nActivated automatically — review at /admin → Organizations → "${slug}" only if something looks wrong.`,
              }).catch(() => {});
          }

          // Create invoice for corporate purchase
          if (userId && pi.amount_received) {
            void createInvoice(admin, {
              userId,
              productId: `corporate_${orgType}_${seats}`,
              description: `Imotara ${tier.charAt(0).toUpperCase()+tier.slice(1)} · ${seats} seats (${orgType})`,
              paymentGateway: "stripe",
              gatewayRef: pi.id,
              // Stripe amount is already in smallest currency unit (cents/pence/etc.)
              // Do NOT convert to INR — store native currency for accurate invoice display
              amountPaise: pi.amount_received ?? 0,
              currency: pi.currency?.toUpperCase() ?? "USD",
            });
          }
          break;
        }

        if (!productId || !isValidProductId(productId)) break;
        // 🔴 #172 (27 Nov 2026): ONE grant per payment. Stripe delivers an event more than once;
        // every repeat used to stack another 31/366 days. ⇒ lib/imotara/claimPayment.ts
        const piClaim = await claimPayment(admin, {
          payment_id: pi.id, user_id: userId, product_id: productId, tier: "pending",
          amount_paise: pi.amount_received ?? 0, currency: (pi.currency ?? "usd").toUpperCase(),
        });
        if (piClaim === "taken") break;
        if (piClaim === "error") return NextResponse.json({ received: false }, { status: 503 });
        const result = await grantLicense(userId, productId as LicenseProductId, admin, "stripe", null, pi.id);
        if (!result.ok) { await releasePayment(admin, pi.id); return NextResponse.json({ received: false }, { status: 503 }); }
        if (result.ok) {
          void createInvoice(admin, {
            userId, productId,
            tier: result.tier,
            description: getProductDescription(productId),
            paymentGateway: "stripe",
            gatewayRef: pi.id,
            // Stripe amount is in smallest currency unit (cents/pence) — store as-is
            amountPaise: pi.amount_received ?? 0,
            currency: pi.currency?.toUpperCase() ?? "USD",
          });
        }
        break;
      }

      // Subscription payment
      case "invoice.payment_succeeded": {
        const inv        = event.data.object as Stripe.Invoice & { subscription?: string | null };
        const sub        = inv.subscription;
        if (!sub || typeof sub !== "string") break;
        const subscription = await getStripe().subscriptions.retrieve(sub);
        const { userId, productId } = getMeta(subscription);
        if (!userId || !productId || !isValidProductId(productId)) break;

        // 🔴 #172: one grant per INVOICE (each renewal is a new invoice; a repeat delivery is not).
        if (!inv.id) break;
        const invClaim = await claimPayment(admin, {
          payment_id: inv.id, user_id: userId, product_id: productId, tier: "pending",
          amount_paise: inv.amount_paid ?? 0, currency: (inv.currency ?? "usd").toUpperCase(),
        });
        if (invClaim === "taken") break;
        if (invClaim === "error") return NextResponse.json({ received: false }, { status: 503 });
        const result = await grantLicense(userId, productId as LicenseProductId, admin, "stripe");
        if (!result.ok) { await releasePayment(admin, inv.id); return NextResponse.json({ received: false }, { status: 503 }); }
        if (result.ok) {
          // Store subscription ID in external_ref so cancel route can call Stripe API
          void admin.from("licenses")
            .update({ external_ref: subscription.id, updated_at: new Date().toISOString() })
            .eq("user_id", userId);

          void createInvoice(admin, {
            userId, productId,
            tier: result.tier,
            description: getProductDescription(productId),
            paymentGateway: "stripe",
            gatewayRef: inv.id,
            // Stripe amount is in smallest currency unit — store as-is (don't convert to INR)
            amountPaise: inv.amount_paid ?? 0,
            currency: (inv.currency ?? "USD").toUpperCase(),
            periodStart: inv.period_start ? new Date(inv.period_start * 1000).toISOString() : undefined,
            periodEnd:   inv.period_end   ? new Date(inv.period_end   * 1000).toISOString() : undefined,
          });
        }
        break;
      }

      // Subscription cancelled / lapsed
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const { userId } = getMeta(sub);
        if (!userId) break;
        // Revert to free tier — clear stripe subscription
        await admin.from("licenses")
          .update({
            tier:       "free",
            status:     "valid",
            expires_at: null,
            source:     "manual",
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId)
          .eq("source", "stripe");
        console.log("[stripe/webhook] subscription cancelled, reverted to free:", userId);
        break;
      }
    }
  } catch (err) {
    console.error("[stripe/webhook] processing error:", event.type, err);
  }

  return NextResponse.json({ received: true });
}
