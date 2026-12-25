// 22 Dec 2026 E2E (test-mode purchase): the tax invoice said "8.08 min" (the
// internal balance unit) for 5 video-call minutes, and named the payment
// provider (owner 21 Dec: no provider names where users read).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const r = (p: string) => readFileSync(p, "utf8");

describe("purchase receipt + tax invoice", () => {
  const create = r("src/app/api/connect/wallet/recharge/create/route.ts");
  // #332 P10: the receipt step moved to a shared helper (verify + webhook).
  const verify = r("src/lib/connect/topUpReceipts.ts");
  it("the order keeps what was bought (mode + minutes)", () => {
    expect(create).toMatch(/bought_mode: buyMode, bought_minutes: minutesNum/);
  });
  it("a missing column never blocks a purchase — PGRST204 is what the API returns", () => {
    expect(create).toMatch(/insertError\.code === "PGRST204"/);
  });
  it("the invoice describes what was bought, not the balance unit", () => {
    expect(verify).toMatch(/Session with \$\{consultantName\} · \$\{bought \?\? `\$\{minutes\} min`\}/);
    expect(verify).toMatch(/r\.bought_mode === "video" \? "video call"/);
  });
  it("no payment provider name on the invoice", () => {
    expect(r("src/lib/imotara/invoiceUtils.ts")).toMatch(/razorpay: {4}"Online payment \(UPI \/ card\)"/);
  });
  it("the receipt mail shows minutes bought", () => {
    expect(r("src/lib/connect/mailer.ts")).toMatch(/Minutes bought: {3}\$\{boughtStr\}/);
  });
});

describe("two people joining at once (22 Dec E2E: 'room has been modified')", () => {
  it("the room update is retried when the service refuses a concurrent edit", async () => {
    const { isConcurrentRoomEdit, ADD_TO_ROOM_TRIES } = await import("@/lib/connect/acs");
    expect(isConcurrentRoomEdit(Object.assign(new Error("The room has been modified since the last request."), { statusCode: 412 }))).toBe(true);
    expect(isConcurrentRoomEdit(Object.assign(new Error("x"), { statusCode: 409 }))).toBe(true);
    expect(isConcurrentRoomEdit(Object.assign(new Error("Forbidden"), { statusCode: 403 }))).toBe(false);
    expect(ADD_TO_ROOM_TRIES).toBeGreaterThanOrEqual(3);
  });
  it("the call screen keeps trying after a passing server error instead of giving up", () => {
    const panel = r("src/components/connect/CallPanel.tsx");
    expect(panel).toMatch(/status >= 500 && serverErrorsRef\.current < MAX_QUIET_SERVER_RETRIES/);
  });
});

describe("#281 billing tick — a failed tick is retried soon, never faster than the server allows", () => {
  const page = readFileSync(join(process.cwd(), "src/app/connect/session/[id]/page.tsx"), "utf8");
  const tick = readFileSync(join(process.cwd(), "src/app/api/connect/sessions/[id]/tick/route.ts"), "utf8");
  it("retries after 10 s on failure and waits 60 s after a success", () => {
    expect(page).toMatch(/const TICK_EVERY_MS = 60_000;/);
    expect(page).toMatch(/const TICK_RETRY_MS = 10_000;/);
    expect(page).toMatch(/let nextMs = TICK_RETRY_MS;/);
    expect(page).toMatch(/nextMs = TICK_EVERY_MS;/);
  });
  it("the server still refuses ticks under 55 s apart (so a retry can't bill extra)", () => {
    expect(tick).toMatch(/msSince < 55_000/);
    expect(tick).toMatch(/tick_too_soon/);
  });
});
