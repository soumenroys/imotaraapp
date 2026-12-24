// #309 full-workflow review (24 Dec 2026): gaps found and closed before going live.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { familySecondsCovered, familyCost } from "@/lib/connect/family";
import {
  familyMinutesLeft, lowBalanceText, noMediaWarning, NO_MEDIA_NOTE, LOW_BALANCE_MINUTES,
} from "@/components/connect/FamilyCallView";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("the last part-minute is charged, never past ₹0", () => {
  it("charges the seconds the balance still covers", () => {
    expect(familySecondsCovered(150, 200, 60)).toBe(45);   // ₹1.50 left, video ₹2/min ⇒ 45 s = ₹1.50
    expect(familyCost(200, 45)).toBe(150);
    expect(familySecondsCovered(1, 150, 60)).toBe(0);      // 1 paisa covers no whole second at ₹1.50/min
    expect(familySecondsCovered(0, 50, 60)).toBe(0);
    expect(familySecondsCovered(10_000, 50, 60)).toBe(60); // plenty ⇒ all of it
  });
  it("cost never goes above the balance (any rate, any balance)", () => {
    for (const rate of [50, 150, 200, 173]) for (let bal = 0; bal < 400; bal += 7) {
      const s = familySecondsCovered(bal, rate, 120);
      expect(familyCost(rate, s)).toBeLessThanOrEqual(bal);
      if (s < 120) expect(familyCost(rate, s + 1)).toBeGreaterThan(bal);
    }
  });
  it("billFamilyCall charges that remainder when the full stretch does not fit", () => {
    const src = read("src/lib/connect/familyCalls.ts");
    expect(src).toContain("familySecondsCovered(left, call.rate_paise_min");
  });
});

describe("a call cannot outlive its family link", () => {
  it("each tick re-checks the link (removed / suspended ⇒ bill and end)", () => {
    const src = read("src/app/api/connect/family/calls/[id]/tick/route.ts");
    expect(src).toContain("if (!(await liveLinkFor(db, call.link_id, user.id)))");
    expect(src).toContain('endFamilyCall(db, call, null, "link_not_live")');
  });
  it("removing a link ends its open call", () => {
    const src = read("src/app/api/connect/family/route.ts");
    expect(src).toMatch(/case "remove"[\s\S]*connect_family_calls[\s\S]*endFamilyCall\(db, c, user\.id, "link_not_live"\)/);
  });
  it("the 10-minute cleanup closes family calls nobody ended", () => {
    const src = read("src/app/api/cron/connect-orphans/route.ts");
    expect(src).toContain('.from("connect_family_calls")');
    expect(src).toContain("expireIfUnanswered(supabase, c)");
    expect(read("vercel.json")).toContain('"/api/cron/connect-orphans"');
  });
});

describe("#326 owner 24 Dec: no microphone/camera ⇒ warn, the chosen price stays", () => {
  it("says what is missing and that the price stays", () => {
    expect(noMediaWarning("audio")).toMatch(/Audio is not available on this device/);
    expect(noMediaWarning("video")).toMatch(/Video is not available on this device/);
    const view = read("src/components/connect/FamilyCallView.tsx");
    expect(view).toContain("charged at {rupees(call.ratePaiseMin)}/min as chosen");
    expect(view).toContain('This stays {call.mode === "audio" ? "an audio" : "a video"} call');
  });
  it("the other person is told once in the chat", () => {
    expect(NO_MEDIA_NOTE).toMatch(/I will write here/);
    expect(read("src/components/connect/FamilyCallView.tsx")).toContain("noMediaSent.current = true");
  });
  it("no vendor or 'AI' words in these texts", () => {
    for (const t of [noMediaWarning("audio"), noMediaWarning("video"), NO_MEDIA_NOTE, lowBalanceText(1, true), lowBalanceText(0, false)]) {
      expect(t).not.toMatch(/\bAI\b|Azure|Razorpay|OpenAI/);
    }
  });
});

describe("balance almost out", () => {
  it("counts whole minutes left", () => {
    expect(familyMinutesLeft(450, 150)).toBe(3);
    expect(familyMinutesLeft(100, 200)).toBe(0);
    expect(LOW_BALANCE_MINUTES).toBe(3);
  });
  it("tells the right person how to add money (iPhone cannot)", () => {
    expect(lowBalanceText(2, true)).toBe("The shared balance has about 2 minutes left. The call ends when it runs out — you can add money on the Family tab.");
    expect(lowBalanceText(0, false)).toMatch(/less than a minute left[\s\S]*your family member can add money/);
  });
});

describe("the screen stays on during a conversation (Android screen-off test 24 Dec)", () => {
  it("asks the browser to keep the screen awake while active and lets go after", () => {
    expect(read("src/components/connect/FamilyCallView.tsx")).toContain("useScreenAwake(active);");
    const h = read("src/lib/connect/useScreenAwake.ts");
    expect(h).toContain('nav.wakeLock!.request("screen")');
    expect(h).toContain('document.addEventListener("visibilitychange", ask)');
    expect(h).toContain("void lock.release()");
  });
  it("Connect sessions do the same while active (#281)", () => {
    expect(read("src/app/connect/session/[id]/page.tsx")).toContain('useScreenAwake(session?.status === "active");');
  });
});

describe("money left when a link is removed (owner 24 Dec: refund on request)", () => {
  it("the remove step names the amount and how to ask for a refund", async () => {
    const { removeBalanceNote } = await import("@/components/connect/FamilyTab");
    const t = removeBalanceNote("₹42");
    expect(t).toBe("Your shared balance of ₹42 stays with Imotara after you remove them. Either of you can ask for a refund at info@imotara.com.");
    expect(read("src/components/connect/FamilyTab.tsx")).toContain("{l.balancePaise > 0 && (");
  });
  it("the Refunds page still says Connect balances are refundable on request", () => {
    expect(read("src/app/refunds/page.tsx")).toContain("your balance is refundable on request");
  });
});
