// #309 app (owner 24 Dec 2026: build the app part for 1.8.1): the Family pages shown
// INSIDE the phone apps, the ring push, and Android-only money (owner 24 Dec).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isEmbedPath } from "@/components/layout/HideOnEmbed";
import { isUntrackedPath } from "@/lib/analytics/ga";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/connect/acs", () => ({}));
vi.mock("@/lib/connect/currentConsultant", () => ({
  currentConsultant: vi.fn(async () => ({ data: { display_name: "Rina" } })),
}));

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("the family pages are bare embed pages", () => {
  it("count as embed (no site pieces) and are never tracked", () => {
    expect(isEmbedPath("/embed/family")).toBe(true);
    expect(isEmbedPath("/embed/family/call/x")).toBe(true);
    expect(isUntrackedPath("/embed/family")).toBe(true);
  });
  it("use the app's token only (no cookies) and the same views as the website", () => {
    const hook = read("src/lib/connect/useAppToken.ts");
    expect(hook).toMatch(/credentials: "omit"/);
    expect(hook).toMatch(/Bearer \$\{tokenRef\.current\}/);
    expect(read("src/app/embed/family/page.tsx")).toMatch(/<FamilyTab/);
    expect(read("src/app/embed/family/call/[id]/page.tsx")).toMatch(/<FamilyCallView/);
    expect(read("src/app/connect/family/call/[id]/page.tsx")).toMatch(/<FamilyCallView id=\{id\}/);
  });
});

describe("money in the app: Android only (owner 24 Dec)", () => {
  const page = read("src/app/embed/family/page.tsx");
  const tab = read("src/components/connect/FamilyTab.tsx");
  it("?pay=0 (iPhone) hides Add money everywhere on the Family screen", () => {
    expect(page).toMatch(/get\("pay"\) !== "0"/);
    expect(page).toMatch(/canAddMoney=\{canAddMoney\}/);
    // #361 step 28 (owner pick F-A): the ONE exception — a token-mode link with the app's own store
    // (addTokensInApp, ?store=1) shows "Add tokens" on iPhone too; it buys through the App Store, never here.
    expect(tab).toMatch(/l\.state === "live" && \(canAddMoney \|\| \(!!addTokensInApp && l\.tokens !== undefined && !!data\.tokenRates\)\) && topUpFor !== l\.id/);
    // #361 step 24: two panels now (rupees / tokens) — both behind canAddMoney.
    expect(tab.match(/\{canAddMoney && topUpFor === l\.id && /g)?.length).toBe(2);
    expect(tab).not.toMatch(/\{topUpFor === l\.id && /);
    expect(tab).toMatch(/d\?\.needMoney && canAddMoney/);
  });
  it("the app pays with its own sheet; the server still verifies every payment", () => {
    expect(tab).toMatch(/if \(payInApp\) \{\s*await verify\(await payInApp\(/);
    expect(tab).toMatch(/\/api\/connect\/family\/topup\/verify/);
  });
  it("no link or words on the iPhone screen send people to pay elsewhere", () => {
    const call = read("src/components/connect/FamilyCallView.tsx");
    expect(call).toMatch(/Your family member can add money to it\./);
    expect(`${page}\n${call}`).not.toMatch(/imotara\.com|on the website/i);
  });
});

describe("the ring push", () => {
  const fetchMock = vi.fn(async () => ({ ok: true }));
  beforeEach(() => { vi.stubGlobal("fetch", fetchMock); fetchMock.mockClear(); });
  afterEach(() => vi.unstubAllGlobals());

  const db = (meta: Record<string, unknown>) => ({
    auth: { admin: { getUserById: vi.fn(async () => ({ data: { user: { user_metadata: meta } } })) } },
  });
  const call = { id: "c1", caller_id: "a", callee_id: "b", mode: "video" as const };

  it("rings the person called, with the caller's name and that call", async () => {
    const { ringFamilyCallee } = await import("@/lib/connect/familyCalls");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(await ringFamilyCallee(db({ expo_connect_push_token: "ExponentPushToken[abc]" }) as any, call)).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://exp.host/--/api/v2/push/send");
    const body = JSON.parse(String(init.body));
    expect(body.to).toEqual(["ExponentPushToken[abc]"]);
    expect(body.body).toBe("Rina wants to talk (video call).");
    expect(body.data).toEqual({ type: "family_call", call_id: "c1", mode: "video" });
    expect(body.ttl).toBeLessThanOrEqual(180);
  });
  it("does nothing without a valid push address", async () => {
    const { ringFamilyCallee } = await import("@/lib/connect/familyCalls");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(await ringFamilyCallee(db({}) as any, call)).toBe(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(await ringFamilyCallee(db({ expo_connect_push_token: "https://evil" }) as any, call)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("is sent after the reply, never delaying the start", () => {
    const route = read("src/app/api/connect/family/calls/route.ts");
    expect(route).toMatch(/after\(\(\) => ringFamilyCallee\(db, \{ id: data\.id, caller_id: user\.id, callee_id: link\.other, mode \}\)\)/);
  });
  it("never names a vendor in what the person reads", () => {
    const lib = read("src/lib/connect/familyCalls.ts");
    const ring = lib.slice(lib.indexOf("export async function ringFamilyCallee"));
    expect(ring).not.toMatch(/title: ".*(Azure|Expo|Razorpay)/);
  });
});

describe("the person who was called sees their own side (24 Dec test)", () => {
  it("'Not now' / missed calls are worded for the one who was called", () => {
    const v = read("src/components/connect/FamilyCallView.tsx");
    expect(v).toMatch(/END_TEXT_INCOMING[\s\S]*declined: "You chose not now\./);
    expect(v).toMatch(/call\.incoming && END_TEXT_INCOMING\[call\.endReason\]/);
  });
});
