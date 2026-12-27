// #334 app (owner 26 Dec 2026, option A — "✨ Stars" tab after Trends): Your stars inside the
// Android app is the same page at /embed/stars, signed in with the app's own token.
import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isEmbedPath } from "@/components/layout/HideOnEmbed";
import { isUntrackedPath } from "@/lib/analytics/ga";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");

describe("/embed/stars", () => {
  it("is a bare embed page, never tracked, never indexed", () => {
    expect(isEmbedPath("/embed/stars")).toBe(true);
    expect(isUntrackedPath("/embed/stars")).toBe(true);
    expect(read("src/app/embed/stars/page.tsx")).toMatch(/robots:\s*\{\s*index:\s*false/);
  });
  it("a signed-out visitor sees no astrology words (neutral title, neutral waiting text)", () => {
    const page = strip(read("src/app/embed/stars/page.tsx"));
    expect(page).toMatch(/title: \{ absolute: "Imotara" \}/);
    const client = strip(read("src/app/embed/stars/EmbedStars.tsx"));
    const shell = client.slice(client.indexOf('if (state === "ok")'));
    expect(shell.replace(/<StarsClient \/>/, "")).not.toMatch(/star|✨|astro/i);
  });
  it("follows the same switch as /stars (off ⇒ 404) and asks the access check with the app's sign-in", () => {
    const page = strip(read("src/app/embed/stars/page.tsx"));
    expect(page).toMatch(/if \(!astrologyOn\(\)\) notFound\(\)/);
    const client = strip(read("src/app/embed/stars/EmbedStars.tsx"));
    expect(client).toMatch(/apiFetch\("\/api\/astro\/access"/);
    expect(client).toMatch(/state === "ok"\) return <StarsClient \/>/);
    expect(client).toMatch(/followAppToken\(\)/);
  });
});

describe("the page inside the app", () => {
  afterEach(() => { delete (globalThis as { window?: unknown }).window; });

  it("uses the app's token for every call, else the website guest", () => {
    const sc = strip(read("src/app/stars/StarsClient.tsx"));
    expect(sc).toMatch(/const app = appToken\(\);[^\n]*\n\s*if \(app\) return \{ Authorization: `Bearer \$\{app\}` \};/);
    // no astro call skips the shared headers (#352: page-open reads use peekHeaders, which also
    // sends the app's token first — it only never CREATES a website guest)
    expect(sc).toMatch(/async function peekHeaders\(\)[^\n]*\n\s*const app = appToken\(\);\s*\n\s*if \(app\) return \{ Authorization: `Bearer \$\{app\}` \};/);
    for (const m of sc.matchAll(/fetch\("(\/api\/[^"?`]+)/g)) {
      const at = sc.indexOf(m[0]);
      expect(sc.slice(at, at + 260), m[1]).toMatch(/(authHeaders|peekHeaders)\(\)/);
    }
  });
  it("map pictures carry the app's sign-in (no cookies in the app)", () => {
    const pm = strip(read("src/components/astro/PlaceMap.tsx"));
    expect(pm).toMatch(/<TileImg /);
    expect(pm).toMatch(/Authorization: `Bearer \$\{tok\}`/);
    expect(pm).toMatch(/URL\.revokeObjectURL/);
    expect(pm).not.toMatch(/openstreetmap\.org\/\d|tile\.openstreetmap/);
  });
  it("Talk / Recharge / See Plus ask the app (its chat, its plans) instead of web pages", () => {
    const sc = strip(read("src/app/stars/StarsClient.tsx"));
    expect(sc).toMatch(/if \(inApp\(\)\) \{ askApp\(\{ type: "talk"/);
    expect(sc).toMatch(/askApp\(\{ type: "upgrade", to: "credits" \}\)/);
    expect(sc).toMatch(/askApp\(\{ type: "upgrade", to: "plus" \}\)/);
  });
  it("inApp() needs both an /embed/ address and a token", async () => {
    const { inApp, appToken } = await import("@/lib/astro/inApp");
    const w = { location: { pathname: "/stars" }, __IMOTARA_APP_TOKEN: "t" } as unknown as Window;
    (globalThis as { window?: unknown }).window = w;
    expect(appToken()).toBe("t");
    expect(inApp()).toBe(false);
    (w as unknown as { location: { pathname: string } }).location.pathname = "/embed/stars";
    expect(inApp()).toBe(true);
    (w as unknown as { __IMOTARA_APP_TOKEN: string }).__IMOTARA_APP_TOKEN = "";
    expect(inApp()).toBe(false);
  });
});

describe("/privacy says the questions are saved", () => {
  it("inside the astrology section, deleted with the birth details", () => {
    const p = read("src/app/privacy/page.tsx");
    expect(p).toMatch(/Your questions on Your stars and the answers you get are saved with your account too/);
    expect(p).toMatch(/they are deleted together with your birth details/);
  });
});
