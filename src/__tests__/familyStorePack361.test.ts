// #361 step 28: a token pack bought in the APP (Google Play / App Store) for a family balance.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));
const rel = { status: "approved" as string | null };
vi.mock("@/lib/connect/currentConsultant", () => ({
  currentConsultant: async () => ({ data: rel.status ? { status: rel.status } : null }),
}));
import { familyStoreTarget, isFamilyStorePack, familyStorePackPaise } from "@/lib/connect/familyStorePack";
import { settleFamilyPack } from "@/lib/connect/familyTokens";

const LINK = "11111111-1111-1111-1111-111111111111";
function db(link: Record<string, unknown> | null, elderStatus: string | null = "approved") {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () =>
            table === "connect_family_links" ? { data: link } : { data: elderStatus ? { status: elderStatus } : null },
        }),
      }),
    }),
  } as never;
}
const LIVE = { id: LINK, elder_id: "elder", relative_id: "rel", status: "accepted" };

describe("familyStoreTarget", () => {
  const old = process.env.IMOTARA_TOKENS;
  beforeEach(() => { process.env.IMOTARA_TOKENS = "on"; rel.status = "approved"; });
  afterEach(() => { process.env.IMOTARA_TOKENS = old; });

  it("either person on a live link ⇒ that link", async () => {
    expect(await familyStoreTarget(db(LIVE), "elder", LINK, "tokens_v2_250")).toBe(LINK);
    expect(await familyStoreTarget(db(LIVE), "rel", LINK, "tokens_v2_1800")).toBe(LINK);
  });
  it("no familyLinkId ⇒ own balance (today's behaviour)", async () => {
    expect(await familyStoreTarget(db(LIVE), "elder", undefined, "tokens_v2_250")).toBeNull();
    expect(await familyStoreTarget(db(LIVE), "elder", "", "tokens_v2_250")).toBeNull();
  });
  it("switch off ⇒ own balance", async () => {
    process.env.IMOTARA_TOKENS = "off";
    expect(await familyStoreTarget(db(LIVE), "elder", LINK, "tokens_v2_250")).toBeNull();
  });
  it("only Day-0 packs — never Plus or old packs", async () => {
    expect(await familyStoreTarget(db(LIVE), "elder", LINK, "plus_monthly")).toBeNull();
    expect(await familyStoreTarget(db(LIVE), "elder", LINK, "tokens_100")).toBeNull();
    expect(isFamilyStorePack("tokens_v2_600")).toBe(true);
    expect(familyStorePackPaise("tokens_v2_600")).toBe(59_900);
  });
  it("someone outside the link, a bad id, or a link that does not work now ⇒ own balance", async () => {
    expect(await familyStoreTarget(db(LIVE), "stranger", LINK, "tokens_v2_250")).toBeNull();
    expect(await familyStoreTarget(db(LIVE), "elder", "not-a-uuid", "tokens_v2_250")).toBeNull();
    expect(await familyStoreTarget(db(null), "elder", LINK, "tokens_v2_250")).toBeNull();
    expect(await familyStoreTarget(db({ ...LIVE, status: "pending" }), "elder", LINK, "tokens_v2_250")).toBeNull();
    expect(await familyStoreTarget(db({ ...LIVE, status: "removed" }), "elder", LINK, "tokens_v2_250")).toBeNull();
    expect(await familyStoreTarget(db(LIVE, "suspended"), "elder", LINK, "tokens_v2_250")).toBeNull();
    rel.status = "pending";
    expect(await familyStoreTarget(db(LIVE), "elder", LINK, "tokens_v2_250")).toBeNull();
  });
});

describe("settleFamilyPack records where it was paid", () => {
  it("source google_play / apple in the ledger note; razorpay by default", async () => {
    const seen: Record<string, unknown>[] = [];
    const d = { rpc: async (_fn: string, args: Record<string, unknown>) => { seen.push(args); return { data: "granted", error: null }; } } as never;
    const base = { linkId: LINK, userId: "u1", productId: "tokens_v2_250", paise: 24_900, paymentId: "gp_token_1" };
    await settleFamilyPack(d, { ...base, source: "google_play" });
    await settleFamilyPack(d, { ...base, source: "apple" });
    await settleFamilyPack(d, base);
    expect(seen.map((a) => (a.p_meta as { source: string }).source)).toEqual(["google_play", "apple", "razorpay"]);
  });
});

describe("store routes wiring", () => {
  const play = readFileSync("src/app/api/payments/google-play/verify/route.ts", "utf8");
  const apple = readFileSync("src/app/api/license/verify-apple-purchase/route.ts", "utf8");
  it("both check the family target only for packs, AFTER the payment claim, and grant with their own source", () => {
    for (const [code, src] of [[play, "google_play"], [apple, "apple"]] as const) {
      expect(code).toMatch(/familyStoreTarget\(admin, userId, body\??\.familyLinkId, productId\)/);
      expect(code.indexOf("familyStoreTarget(")).toBeGreaterThan(code.indexOf("claimPayment(admin"));
      expect(code).toContain(`source: "${src}"`);
      expect(code).toContain("paise: familyStorePackPaise(productId)");
      // a failed family grant frees the claim so a retry can finish it
      expect(code.slice(code.indexOf("familyStoreTarget("), code.indexOf("familyStoreTarget(") + 900)).toContain("releasePayment(admin");
    }
    expect(play).toMatch(/isSubscription \? null : await familyStoreTarget/);
    expect(apple).toMatch(/product\.type === "subscription" \? null : await familyStoreTarget/);
  });
  it("test-store purchases write no invoice for family packs either", () => {
    expect(play).toMatch(/!verification\.isTest && fp\.granted\) createInvoice/);
    expect(apple).toMatch(/!isSandbox && fp\.granted\) createInvoice/);
  });
});
