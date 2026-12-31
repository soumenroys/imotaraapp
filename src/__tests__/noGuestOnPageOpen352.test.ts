/**
 * #352 (owner 27 Dec 2026): opening a page never creates a guest identity — only a real action does
 * (first message, save birth details, ask, mic, read aloud). "Your stars", the Connect cross-cards and
 * Settings used to make an empty guest account for every visitor on page open, inflating the user count.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

describe("#352 no guest identity on page open", () => {
  it("Connect cross-cards only peek at an existing guest", () => {
    const s = read("src/components/imotara/ConnectCrossCards.tsx");
    expect(s).toMatch(/existingGuestChatToken\(\)/);
    expect(s).not.toMatch(/[^g]guestChatToken\(\)/);
  });

  it("Settings only peeks when it asks whether 'next step' is on", () => {
    const s = read("src/app/settings/page.tsx");
    expect(s).toMatch(/existingGuestChatToken\(\);\s*\n\s*const r = await fetch\("\/api\/chat-next"/);
    expect(s).not.toMatch(/[^g]guestChatToken\(\)/);
  });

  it("Your stars: the reads made on page open peek; actions may still create", () => {
    const s = read("src/app/stars/StarsClient.tsx");
    for (const re of [
      /fetch\("\/api\/astro\/profile", \{ headers: await peekHeaders\(\)/,
      /fetch\(`\/api\/astro\/reading\?\$\{qs\}`, \{ headers: await peekHeaders\(\)/,
      /method: "DELETE", headers: await peekHeaders\(\)/,
    ]) expect(s).toMatch(re);
    expect(s).toMatch(/async function peekHeaders[\s\S]*?existingGuestChatToken\(\)/);
    // Owner 31 Dec 2026: the history (chat trail) moved to StarsTrail — it reads with the headers it is
    // given, and the page gives it peekHeaders (opening the history never makes a guest).
    expect(s).toMatch(/<StarsTrail [^>]*headers=\{peekHeaders\}/);
    expect(s).toMatch(/<StarsTrailTv [^>]*headers=\{peekHeaders\}/);
    expect(read("src/components/astro/StarsTrail.tsx")).toMatch(/fetch\("\/api\/astro\/history", \{ headers: await headers\(\)/);
    // asking still makes an identity (a real action)
    expect(s).toMatch(/fetch\("\/api\/astro\/ask",[\s\S]{0,120}await authHeaders\(\)/);
  });

  it("chat-next GET answers a visitor with no identity when the feature is on for everyone", () => {
    const s = read("src/app/api/chat-next/route.ts");
    expect(s).toMatch(/if \(!nextStepAllowedFor\(Boolean\(caller\?\.isInternal\)\)\) return NextResponse\.json\(\{ error: "not found" \}, \{ status: 404 \}\);/);
  });
});
