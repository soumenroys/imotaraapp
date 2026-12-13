/**
 * #230 (10 Dec 2026) — a WEBSITE GUEST was refused the natural voice on every reply.
 *
 * Live logs, 10 Dec 09:19–09:37 IST: 10 /api/tts requests ended "user=false" ⇒ 401 ⇒ the
 * browser's own voice (silence, or a wrong voice, where the browser has none for the
 * language). Since 25 Oct the website gives a signed-out visitor an anonymous identity,
 * but in its OWN header (x-imotara-guest-token) — wired into chat replies, never into
 * read-aloud. A phone guest always got the natural voice (15 replies/day).
 *
 * The fix accepts that header on /api/tts ONLY when nobody is signed in and ONLY when the
 * identity really is anonymous, so the guest lands in the existing anonymous branch:
 * per-IP anon limit + 15/day + the "sign in" nudge — exactly a phone guest.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";

const getUserByToken = vi.fn();
const cookieGetUser = vi.fn();
let todayCount = 0;

vi.mock("@supabase/supabase-js", async (orig) => ({
  ...(await orig<typeof import("@supabase/supabase-js")>()),
  createClient: () => ({ auth: { getUser: (t: string) => getUserByToken(t) } }),
}));
vi.mock("@/lib/supabase/userServer", () => ({
  supabaseUserServer: async () => ({ auth: { getUser: () => cookieGetUser() } }),
}));
vi.mock("@/lib/supabaseServer", () => {
  const chain: Record<string, unknown> = {};
  for (const m of ["from", "select", "eq", "gte", "insert"]) chain[m] = () => chain;
  chain.then = (res: (v: unknown) => unknown) => res({ count: todayCount, error: null });
  return { getSupabaseAdmin: () => chain };
});
vi.mock("@/lib/imotara/ipRateLimit", () => ({
  getClientIp: () => "1.2.3.4",
  checkPersistentIpRateLimit: async () => true,
}));

const GUEST = { id: "guest-1", is_anonymous: true };
const PERSON = { id: "person-1", is_anonymous: false };

async function call(headers: Record<string, string>) {
  const { POST } = await import("@/app/api/tts/route");
  const { NextRequest } = await import("next/server");
  const req = new NextRequest("https://www.imotara.com/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ text: "Hello there.", lang: "en", chunkIndex: 0 }),
  });
  return POST(req);
}

beforeEach(() => {
  // ⛔ No real network, no audio: any outbound call (Azure) answers 500 ⇒ the route's own 502.
  vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
  getUserByToken.mockReset();
  cookieGetUser.mockReset().mockResolvedValue({ data: { user: null } });
  todayCount = 0;
});

describe("#230 a website guest reaches the natural voice like a phone guest", () => {
  it("🔑 a real anonymous guest token is accepted and treated as ANONYMOUS (daily cap applies)", async () => {
    getUserByToken.mockImplementation(async (t: string) => ({ data: { user: t === "guest-tok" ? GUEST : null } }));
    todayCount = 15; // at the cap ⇒ the anonymous branch must answer 429 with the sign-in nudge
    const res = await call({ "x-imotara-guest-token": "guest-tok" });
    expect(res.status).toBe(429);
    expect((await res.json()).code).toBe("quota_exceeded");
  });

  it("⛔ a NON-anonymous token in the guest header is refused (it can never stand in for a person)", async () => {
    getUserByToken.mockResolvedValue({ data: { user: PERSON } });
    const res = await call({ "x-imotara-guest-token": "someone-elses-token" });
    expect(res.status).toBe(401);
  });

  it("⛔ an invalid guest token is refused", async () => {
    getUserByToken.mockResolvedValue({ data: { user: null } });
    const res = await call({ "x-imotara-guest-token": "forged" });
    expect(res.status).toBe(401);
  });

  it("unchanged: no identity at all is still 401", async () => {
    const res = await call({});
    expect(res.status).toBe(401);
    expect(getUserByToken).not.toHaveBeenCalled();
  });

  it("unchanged: a signed-in cookie wins — the guest header is never even looked up", async () => {
    cookieGetUser.mockResolvedValue({ data: { user: PERSON } });
    getUserByToken.mockResolvedValue({ data: { user: GUEST } });
    todayCount = 999; // a signed-in person has no daily cap — must NOT get 429
    const res = await call({ "x-imotara-guest-token": "guest-tok" });
    expect(res.status).not.toBe(401);
    expect(res.status).not.toBe(429);
    expect(getUserByToken).not.toHaveBeenCalled();
  });
});

describe("#230 the website sends the guest identity — and never creates one for a speak tap", () => {
  const page = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
  const ident = fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/guestChatIdentity.ts"), "utf8");

  it("read-aloud chunks carry x-imotara-guest-token from the EXISTING identity", () => {
    // 13 Dec 2026 (play while downloading): both read-aloud paths now call the shared fetchTtsClip,
    // which sends the SAME headers on every request it makes (sealed-link request and plain download).
    const calls = page.split("await fetchTtsClip(").slice(1);
    expect(calls.length).toBe(2);
    for (const c of calls) expect(c.slice(0, 400)).toMatch(/"x-imotara-guest-token": guestToken/);
    const CLIP = fs.readFileSync(path.join(process.cwd(), "src/lib/voice/ttsClip.ts"), "utf8");
    const fn = CLIP.slice(CLIP.indexOf("export async function fetchTtsClip("), CLIP.indexOf("export function playTtsClip("));
    const fetches = fn.match(/fetch\("\/api\/tts(\?ticket=1)?", \{[^}]*\}/g) ?? [];
    expect(fetches.length).toBe(2);
    for (const f of fetches) expect(f).toMatch(/headers,/);
    expect(page).toMatch(/const guestToken = await existingGuestChatToken\(\);/);
  });

  it("⛔ existingGuestChatToken never signs anyone in", () => {
    const start = ident.indexOf("export async function existingGuestChatToken");
    const end = ident.indexOf("export async function guestChatToken");
    expect(start).toBeGreaterThan(-1);
    const body = ident.slice(start, end);
    expect(body).not.toMatch(/signInAnonymously/);
    expect(body).toMatch(/signedInCookiePresent\(document\.cookie\)\) return null/);
  });

  it("⛔ transliteration is NOT given the guest identity (it would add model spend)", () => {
    const i = page.indexOf('fetch("/api/tts/transliterate", {');
    expect(i).toBeGreaterThan(-1);
    expect(page.slice(i, i + 250)).not.toMatch(/x-imotara-guest-token/);
  });
});
