// src/lib/googlePlay.ts
// Google Play Developer API — purchase verification using service account JWT.
// No extra packages needed — uses Node.js built-in crypto + fetch.
// Env var required: GOOGLE_PLAY_SERVICE_ACCOUNT_JSON (full service account JSON string)

import "server-only";
import { createSign } from "crypto";

/** Parse service account JSON from env var. */
function getServiceAccount(): { client_email: string; private_key: string } | null {
  const raw = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    console.error("[googlePlay] Failed to parse GOOGLE_PLAY_SERVICE_ACCOUNT_JSON");
    return null;
  }
}

/** Create a signed JWT for Google OAuth2. */
function createJwt(clientEmail: string, privateKey: string): string {
  const now   = Math.floor(Date.now() / 1000);
  const expiry = now + 3600;

  const header  = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    iss:   clientEmail,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud:   "https://oauth2.googleapis.com/token",
    iat:   now,
    exp:   expiry,
  })).toString("base64url");

  const unsigned  = `${header}.${payload}`;
  const sign      = createSign("RSA-SHA256");
  sign.update(unsigned);
  const signature = sign.sign(privateKey, "base64url");

  return `${unsigned}.${signature}`;
}

/** Fetch a short-lived access token from Google OAuth2. */
async function getAccessToken(clientEmail: string, privateKey: string): Promise<string | null> {
  const jwt = createJwt(clientEmail, privateKey);
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body:    new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion:  jwt,
      }),
    });
    const data = await res.json();
    return data.access_token ?? null;
  } catch (err) {
    console.error("[googlePlay] getAccessToken failed:", err);
    return null;
  }
}

/**
 * #172 (27 Nov 2026): Play purchase tokens are URL-safe text. Anything else ("#", "/", "?", "%")
 * is refused BEFORE it goes into Google's URL — a token with a suffix fetched the SAME purchase
 * while being a NEW one-grant key, so one purchase could be redeemed again and again.
 */
export const PLAY_PURCHASE_TOKEN = /^[A-Za-z0-9._-]{20,4096}$/;

export interface GooglePlayPurchaseResult {
  valid:       boolean;
  /** #172: Google says the payment is still PENDING (UPI / cash etc. not completed yet). */
  pending?:    boolean;
  /**
   * 28 Nov 2026: a licence-tester (free test) purchase — products: purchaseType 0;
   * subscriptions v2: a `testPurchase` object. Granted as usual, but no invoice.
   */
  isTest?:     boolean;
  expiresAt?:  string | null;
  /** Google's own subscriptionState, e.g. SUBSCRIPTION_STATE_IN_GRACE_PERIOD (subscriptions only). */
  state?:      string;
  orderId?:    string;
  error?:      string;
}

/**
 * Verify a Google Play subscription purchase.
 * @param packageName  — e.g. "com.imotara.imotara"
 * @param productId    — subscription SKU e.g. "plus_monthly"
 * @param purchaseToken — from expo-iap purchase.purchaseToken
 */
export async function verifyGooglePlaySubscription(
  packageName:   string,
  productId:     string,
  purchaseToken: string,
): Promise<GooglePlayPurchaseResult> {
  if (!PLAY_PURCHASE_TOKEN.test(purchaseToken)) return { valid: false, error: "Invalid purchase token" };
  const sa = getServiceAccount();
  if (!sa) return { valid: false, error: "Google Play service account not configured." };

  const accessToken = await getAccessToken(sa.client_email, sa.private_key);
  if (!accessToken) return { valid: false, error: "Could not obtain Google Play access token." };

  try {
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/subscriptionsv2/tokens/${purchaseToken}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    const data = await res.json();

    if (!res.ok) {
      return { valid: false, error: data.error?.message ?? "Google Play verification failed." };
    }

    // subscriptionState: ACTIVE | CANCELED | ON_HOLD | IN_GRACE_PERIOD | PAUSED | EXPIRED
    const state      = data.subscriptionState as string;
    const isActive   = ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD"].includes(state);
    const expiresAt  = data.lineItems?.[0]?.expiryTime ?? null;
    // #172: the subscriptionsv2 URL carries no product ⇒ the token must really be FOR this product.
    const items: Array<{ productId?: string }> = Array.isArray(data.lineItems) ? data.lineItems : [];
    if (!items.some((li) => li?.productId === productId)) {
      return { valid: false, state, error: "Purchase is for a different product." };
    }

    return {
      valid:      isActive,
      pending:    state === "SUBSCRIPTION_STATE_PENDING",
      isTest:     data.testPurchase != null,
      state,
      expiresAt:  expiresAt ? new Date(expiresAt).toISOString() : null,
      orderId:    data.latestOrderId ?? undefined,
    };
  } catch (err) {
    console.error("[googlePlay] verifySubscription error:", err);
    return { valid: false, error: String(err) };
  }
}

/**
 * Verify a Google Play one-time product purchase (token packs).
 */
export async function verifyGooglePlayProduct(
  packageName:   string,
  productId:     string,
  purchaseToken: string,
): Promise<GooglePlayPurchaseResult> {
  if (!PLAY_PURCHASE_TOKEN.test(purchaseToken)) return { valid: false, error: "Invalid purchase token" };
  const sa = getServiceAccount();
  if (!sa) return { valid: false, error: "Google Play service account not configured." };

  const accessToken = await getAccessToken(sa.client_email, sa.private_key);
  if (!accessToken) return { valid: false, error: "Could not obtain Google Play access token." };

  try {
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/products/${productId}/tokens/${purchaseToken}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    const data = await res.json();

    if (!res.ok) {
      return { valid: false, error: data.error?.message ?? "Google Play verification failed." };
    }

    // purchaseState: 0=purchased, 1=canceled, 2=pending
    const isValid = data.purchaseState === 0;
    return { valid: isValid, pending: data.purchaseState === 2, orderId: data.orderId, isTest: data.purchaseType === 0 };
  } catch (err) {
    console.error("[googlePlay] verifyProduct error:", err);
    return { valid: false, error: String(err) };
  }
}

/** Acknowledge a Google Play purchase (required within 3 days or it's refunded). */
export async function acknowledgeGooglePlayPurchase(
  packageName:   string,
  productId:     string,
  purchaseToken: string,
  isSubscription: boolean,
): Promise<void> {
  const sa = getServiceAccount();
  if (!sa) return;

  const accessToken = await getAccessToken(sa.client_email, sa.private_key);
  if (!accessToken) return;

  const type = isSubscription ? "subscriptions" : "products";
  const url  = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/${type}/${productId}/tokens/${purchaseToken}:acknowledge`;

  await fetch(url, {
    method:  "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body:    "{}",
  }).catch((err) => console.error("[googlePlay] acknowledge failed:", err));
}

// ── #361 step 16: refunded / cancelled purchases (Voided Purchases API) ───────────────────────────
// Real-time notifications are off in Play Console (needs Pub/Sub), so the daily store-renewals job
// asks Google for every purchase voided in the last `days` days (refunds, chargebacks, cancels).
// type=1 ⇒ one-time products AND subscriptions. Paged by Google's token. null ⇒ could not ask.
export type VoidedPurchase = { purchaseToken: string; orderId: string | null; voidedTimeMillis: number | null; voidedReason: number | null };

export async function listVoidedPurchases(packageName: string, days = 30, now = Date.now()): Promise<VoidedPurchase[] | null> {
  const sa = getServiceAccount();
  if (!sa) return null;
  const accessToken = await getAccessToken(sa.client_email, sa.private_key);
  if (!accessToken) return null;
  const out: VoidedPurchase[] = [];
  let pageToken: string | null = null;
  try {
    for (let page = 0; page < 20; page++) {
      const q = new URLSearchParams({ startTime: String(now - days * 86_400_000), type: "1", maxResults: "1000" });
      if (pageToken) q.set("token", pageToken);
      const res = await fetch(
        `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/voidedpurchases?${q}`,
        { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(15_000) },
      );
      if (!res.ok) {
        console.error("[googlePlay] voidedpurchases", res.status);
        return null;
      }
      const data = (await res.json()) as {
        voidedPurchases?: { purchaseToken?: string; orderId?: string; voidedTimeMillis?: string; voidedReason?: number }[];
        tokenPagination?: { nextPageToken?: string };
      };
      for (const v of data.voidedPurchases ?? []) {
        if (!v?.purchaseToken || !PLAY_PURCHASE_TOKEN.test(v.purchaseToken)) continue;
        const t = Number(v.voidedTimeMillis);
        out.push({
          purchaseToken: v.purchaseToken,
          orderId: v.orderId ?? null,
          voidedTimeMillis: Number.isFinite(t) ? t : null,
          voidedReason: typeof v.voidedReason === "number" ? v.voidedReason : null,
        });
      }
      pageToken = data.tokenPagination?.nextPageToken ?? null;
      if (!pageToken) break;
    }
    return out;
  } catch (err) {
    console.error("[googlePlay] voidedpurchases error:", err);
    return null;
  }
}
