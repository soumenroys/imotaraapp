// src/__tests__/payments/testPurchasesOnlyInternal361.test.ts
//
// #361 Phase 1 step 9 (31 Dec 2026): a free TEST-STORE credit pack (Apple sandbox / TestFlight,
// Play licence tester) adds credits ONLY on internal accounts (app_metadata.imotara_internal),
// and an Apple purchase made for another account (appAccountToken) is refused.
// Runs the REAL routes; the stores, grant and database are fakes.

import { describe, it, expect, vi, beforeEach } from "vitest";

const state = {
  internal: false,
  userLookupFails: false,
  apple: { environment: "sandbox", appleProductId: "tokens_100", appAccountToken: null as string | null },
  playIsTest: true,
  grants: [] as string[],
  claims: [] as string[],
};
const USER = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-8888-4777-8666-555555555555";

vi.mock("@/lib/supabaseServer", () => {
  const q: Record<string, unknown> = {};
  Object.assign(q, {
    select: () => q, eq: () => q, like: () => q, gte: () => q, update: () => q,
    maybeSingle: async () => ({ data: null, error: null }),
    then: (r: (v: unknown) => unknown) => Promise.resolve({ data: [], count: 0, error: null }).then(r),
  });
  const admin = {
    from: () => q,
    auth: {
      getUser: async () => ({ data: { user: { id: USER, is_anonymous: false } } }),
      admin: {
        getUserById: async () => state.userLookupFails
          ? { data: null, error: { message: "down" } }
          : { data: { user: { id: USER, app_metadata: state.internal ? { imotara_internal: true } : {} } }, error: null },
      },
    },
  };
  return { getSupabaseAdmin: () => admin };
});
vi.mock("@/lib/apple/storeServer", () => ({
  APPLE_BUNDLE_ID: "com.imotara.imotara",
  APPLE_TRANSACTION_ID: /^\d{1,25}$/,
  verifyAppleTransaction: async (id: string) => ({ ok: true, transactionId: id, revoked: false, expiresAt: null, paidMinor: 0, paidCurrency: "INR", ...state.apple }),
}));
vi.mock("@/lib/googlePlay", () => ({
  PLAY_PURCHASE_TOKEN: /^[A-Za-z0-9._-]{20,4096}$/,
  verifyGooglePlayProduct: async () => ({ valid: true, isTest: state.playIsTest, orderId: "GPA.1" }),
  verifyGooglePlaySubscription: async () => ({ valid: true, isTest: state.playIsTest }),
  acknowledgeGooglePlayPurchase: async () => undefined,
}));
vi.mock("@/lib/imotara/claimPayment", () => ({
  claimPayment: async (_a: unknown, row: { payment_id: string }) => (state.claims.push(row.payment_id), "claimed"),
  releasePayment: async () => undefined,
}));
vi.mock("@/lib/imotara/grantLicense", () => ({
  PRODUCT_CATALOG: { tokens_100: { type: "tokens", tokens: 100 }, plus_monthly: { type: "subscription", tier: "plus" } },
  isValidProductId: (p: string) => p === "tokens_100" || p === "plus_monthly",
  grantLicense: async (_u: string, p: string) => (state.grants.push(p), { ok: true, tier: "free", tokenBalance: 100, expiresAt: null }),
}));
vi.mock("@/lib/imotara/invoiceUtils", () => ({ createInvoice: async () => undefined, getProductDescription: () => "" }));
vi.mock("@/lib/imotara/playRenewal", () => ({ renewPlaySubscription: async () => new Response("{}") }));
vi.mock("@/lib/imotara/playPackSettle", () => ({ settleRepeatedPack: async () => new Response("{}"), markGranted: async () => undefined, reportedPlayPrice: () => ({ minor: 0, currency: "XXX" }) }));

import { POST as applePOST } from "@/app/api/license/verify-apple-purchase/route";
import { POST as playPOST } from "@/app/api/payments/google-play/verify/route";
import { appleAccountMatches, TEST_PACK_REFUSED } from "@/lib/imotara/testPurchase";

const req = (url: string, body: unknown) =>
  new Request(url, { method: "POST", headers: { authorization: "Bearer x", "content-type": "application/json" }, body: JSON.stringify(body) });
const apple = (productId = "tokens_100") => applePOST(req("http://x/api/license/verify-apple-purchase", { productId, transactionId: "2000000123456789" }));
const play = (productId = "tokens_100") => playPOST(req("http://x/api/payments/google-play/verify", { productId, purchaseToken: "p".repeat(60) }) as never);

beforeEach(() => {
  // presence only — the store itself is a fake above
  vi.stubEnv("APPLE_IAP_ISSUER_ID", "test"); vi.stubEnv("APPLE_IAP_KEY_ID", "test"); vi.stubEnv("APPLE_IAP_PRIVATE_KEY", "test");
  Object.assign(state, { internal: false, userLookupFails: false, playIsTest: true, grants: [], claims: [] });
  state.apple = { environment: "sandbox", appleProductId: "tokens_100", appAccountToken: null };
});

describe("#361 step 9 — test-store credit packs only on internal accounts", () => {
  it("Apple sandbox pack, ordinary account ⇒ 403, nothing recorded or granted", async () => {
    const r = await apple();
    expect(r.status).toBe(403);
    expect((await r.json()).error).toBe(TEST_PACK_REFUSED);
    expect(state.claims).toEqual([]);
    expect(state.grants).toEqual([]);
  });
  it("Apple sandbox pack, internal account ⇒ granted", async () => {
    state.internal = true;
    const r = await apple();
    expect(r.status).toBe(200);
    expect(state.grants).toEqual(["tokens_100"]);
  });
  it("⛔ account lookup fails ⇒ treated as not internal (fails closed)", async () => {
    state.internal = true; state.userLookupFails = true;
    expect((await apple()).status).toBe(403);
    expect(state.grants).toEqual([]);
  });
  it("Apple REAL (production) pack, ordinary account ⇒ granted as before", async () => {
    state.apple.environment = "production";
    expect((await apple()).status).toBe(200);
    expect(state.grants).toEqual(["tokens_100"]);
  });
  it("Apple sandbox SUBSCRIPTION is unchanged (Apple's own short expiry)", async () => {
    state.apple.appleProductId = "plus_monthly";
    expect((await apple("plus_monthly")).status).toBe(200);
    expect(state.grants).toEqual(["plus_monthly"]);
  });
  it("Play licence-tester pack, ordinary account ⇒ 403, nothing recorded", async () => {
    const r = await play();
    expect(r.status).toBe(403);
    expect(state.claims).toEqual([]);
    expect(state.grants).toEqual([]);
  });
  it("Play licence-tester pack, internal account ⇒ granted", async () => {
    state.internal = true;
    expect((await play()).status).toBe(200);
    expect(state.grants).toEqual(["tokens_100"]);
  });
  it("Play REAL pack, ordinary account ⇒ granted as before", async () => {
    state.playIsTest = false;
    expect((await play()).status).toBe(200);
    expect(state.grants).toEqual(["tokens_100"]);
  });
});

describe("#361 step 9 — an Apple purchase belongs to the account that made it", () => {
  it("appAccountToken of ANOTHER account ⇒ 409, nothing granted", async () => {
    state.apple.environment = "production";
    state.apple.appAccountToken = OTHER;
    expect((await apple()).status).toBe(409);
    expect(state.grants).toEqual([]);
  });
  it("own appAccountToken (any letter case) ⇒ granted", async () => {
    state.apple.environment = "production";
    state.apple.appAccountToken = USER.toUpperCase();
    expect((await apple()).status).toBe(200);
  });
  it("no token (old apps 1.7.9 / 1.8.0) ⇒ unchanged", () => {
    expect(appleAccountMatches(null, USER)).toBe(true);
    expect(appleAccountMatches("", USER)).toBe(true);
    expect(appleAccountMatches("not-a-uuid", USER)).toBe(true);
    expect(appleAccountMatches(OTHER, USER)).toBe(false);
  });
});
