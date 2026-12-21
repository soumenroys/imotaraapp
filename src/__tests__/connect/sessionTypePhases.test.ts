import { describe, it, expect, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import { callsEnabled, bookableSessionTypes } from "@/lib/connect/callsEnabled";

// Audio and video sessions (#281). Several places have to agree, and for a
// while they did not: both registration UIs disabled the options and labelled
// them "Coming soon", the booking screen refused them — and the API accepted
// them anyway. Server validation laxer than the client is how a companion
// ends up advertising a modality nobody can book (1 of 8 in production).
//
// #281 (21 Dec 2026): they now unlock TOGETHER, from ONE switch
// (NEXT_PUBLIC_CONNECT_CALLS=on, src/lib/connect/callsEnabled.ts). Switch off
// (the default) ⇒ exactly the old behaviour everywhere.

const p = (...s: string[]) => path.join(__dirname, "..", "..", ...s);
const read = (...s: string[]) => fs.readFileSync(p(...s), "utf8");
const api      = read("app", "api", "connect", "consultant", "register", "route.ts");
const register = read("app", "connect", "register", "page.tsx");
const booking  = read("app", "connect", "session", "new", "page.tsx");
const sessions = read("app", "api", "connect", "sessions", "route.ts");
const recharge = read("app", "api", "connect", "wallet", "recharge", "create", "route.ts");
const token    = read("app", "api", "connect", "sessions", "[id]", "call-token", "route.ts");
const profile  = read("app", "api", "connect", "consultant", "profile", "route.ts");

const ORIGINAL = process.env.NEXT_PUBLIC_CONNECT_CALLS;
afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.NEXT_PUBLIC_CONNECT_CALLS;
  else process.env.NEXT_PUBLIC_CONNECT_CALLS = ORIGINAL;
});

describe("the calls switch", () => {
  it("is OFF unless exactly 'on' — then only chat is bookable", () => {
    delete process.env.NEXT_PUBLIC_CONNECT_CALLS;
    expect(callsEnabled()).toBe(false);
    expect(bookableSessionTypes()).toEqual(["chat"]);
    process.env.NEXT_PUBLIC_CONNECT_CALLS = "true";
    expect(callsEnabled()).toBe(false);
  });
  it("ON unlocks audio and video together", () => {
    process.env.NEXT_PUBLIC_CONNECT_CALLS = "on";
    expect(bookableSessionTypes()).toEqual(["chat", "audio", "video"]);
  });
});

describe("every place follows the same switch", () => {
  it("the register API takes its list from the switch and rejects (never drops) the rest", () => {
    expect(api).toMatch(/const VALID_SESSION_TYPES = bookableSessionTypes\(\);/);
    expect(api).toMatch(/not available yet/);
    const block = api.slice(api.indexOf("const notYet ="), api.indexOf("const normalizedSessionTypes"));
    expect(block).toMatch(/return NextResponse\.json\(/);
  });

  it("the registration UI keeps them locked unless the switch is on", () => {
    expect(register).toMatch(/const callsOn = callsEnabled\(\);/);
    expect(register).toMatch(/const locked = \(opt as any\)\.phase > 1 && !\(callsOn && \(opt\.key === "audio" \|\| opt\.key === "video"\)\);/);
    expect(register).toMatch(/disabled=\{locked\}/);
    expect(register).toMatch(/\{locked \? " · Coming soon" : ""\}/);
  });

  it("the booking screen offers a call only with the switch AND a price", () => {
    const modes = booking.slice(booking.indexOf("const SESSION_MODES"), booking.indexOf("] as const"));
    expect(modes).toMatch(/key: "audio",[\s\S]*?available: false/);
    expect(modes).toMatch(/key: "video",[\s\S]*?available: false/);
    expect(booking).toMatch(/key === "chat" \|\| \(callsEnabled\(\) && !!callPrices\?\.\[key as "audio" \| "video"\]\)/);
    expect(booking).toMatch(/const available = modeAvailable\(key\)/);
  });

  it("the server refuses booking, buying and joining calls while the switch is off", () => {
    expect(sessions).toMatch(/mode !== "chat" && !callsEnabled\(\)/);
    expect(recharge).toMatch(/buyMode !== "chat" && !callsEnabled\(\)/);
    expect(token).toMatch(/!env \|\| !callsEnabled\(\)/);
    expect(profile).toMatch(/callsEnabled\(\) \? \["rate_per_min_audio", "rate_per_min_video"\] : \[\]/);
  });
});
