// Owner 27 Dec 2026: Your stars must never show one person's chart to another on the same phone/browser.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { tokenUserId, isDifferentPerson } from "@/lib/astro/personSwitch";

const jwt = (sub: string, extra: Record<string, unknown> = {}) => {
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${enc({ alg: "HS256" })}.${enc({ sub, ...extra })}.sig`;
};

describe("person switch on Your stars", () => {
  it("reads the account id from a token", () => {
    expect(tokenUserId(jwt("user-a"))).toBe("user-a");
    expect(tokenUserId("not a token")).toBe("");
    expect(tokenUserId(null)).toBe("");
  });

  it("a renewal for the same person is not a change", () => {
    expect(isDifferentPerson(jwt("user-a", { iat: 1 }), jwt("user-a", { iat: 2 }))).toBe(false);
    expect(isDifferentPerson(jwt("user-a"), jwt("user-a"))).toBe(false);
  });

  it("another account, or a fresh guest after sign-out, is a change", () => {
    expect(isDifferentPerson(jwt("user-a"), jwt("user-b"))).toBe(true);
    expect(isDifferentPerson(jwt("user-a"), jwt("guest-c", { is_anonymous: true }))).toBe(true);
  });

  it("an unreadable token counts as a change (safe side)", () => {
    expect(isDifferentPerson(jwt("user-a"), "garbage")).toBe(true);
  });

  const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

  it("the app's token message announces a person change", () => {
    const s = src("src/lib/astro/inApp.ts");
    expect(s).toMatch(/isDifferentPerson\(before, m\.token\)\) announcePersonChanged\(\)/);
  });

  it("the page rebuilds itself from scratch for each person (keyed), and the website watches sign-in", () => {
    const s = src("src/app/stars/StarsClient.tsx");
    expect(s).toMatch(/<StarsForOnePerson key=\{`\$\{person\}:\$\{who \?\? "me"\}`\} who=\{who\} onPick=\{setWho\} \/>/);
    expect(s).toMatch(/addEventListener\(PERSON_CHANGED/);
    expect(s).toMatch(/followWebSignIn\(\)/);
  });

  it("nothing personal is kept in the browser's storage", () => {
    const s = src("src/app/stars/StarsClient.tsx");
    expect(s).not.toMatch(/localStorage\.setItem\([^)]*(profile|chart|birth|reading)/i);
  });

  it("a real sign-in makes the browser forget its old guest (so sign-out can't bring a guest's stars back)", () => {
    const g = src("src/lib/imotara/guestChatIdentity.ts");
    expect(g).toMatch(/export async function forgetWebGuest/);
    expect(g).toMatch(/removeItem\(STORAGE_KEY\)/);
    const c = src("src/components/auth/GuestHistoryClaim.tsx");
    expect(c).toMatch(/forgetGuestIfSignedIn\(data\.user\)/);
    expect(c).toMatch(/if \(event === "SIGNED_IN"\) forgetGuestIfSignedIn\(session\?\.user\)/);
    expect(c).toMatch(/!u\.is_anonymous/);
  });
});
