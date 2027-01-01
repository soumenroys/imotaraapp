// #361 Phase 3 step 18 (voice part): listening to a story costs 8 tokens, a guided yoga session 5 —
// everyone pays (owner 1 Jan); reading stays free; charged once per listen; switch off ⇒ nothing changes.
import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { canPayForVoice, chargeVoice, voicePrice, voicePurpose, voiceSessionRef, _resetVoicePriceMemo, PERSONAL_KINDS } from "@/lib/imotara/voiceCharge";
import { newListenId } from "@/lib/imotara/listenId";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const rpcDb = (data: unknown, error: unknown = null) => {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  return { calls, db: { rpc: async (fn: string, args: Record<string, unknown>) => { calls.push({ fn, args }); return { data, error }; } } };
};

describe("helpers", () => {
  it("only story and yoga are paid purposes; anything else is a reply read aloud", () => {
    expect(voicePurpose("story")).toBe("story");
    expect(voicePurpose("yoga")).toBe("yoga");
    for (const v of [undefined, null, "", "reply", "STORY", "stars", 1]) expect(voicePurpose(v)).toBeNull();
  });
  it("one listen = one ledger ref; malformed session ids refused", () => {
    expect(voiceSessionRef("story", "3f0c7d1e-aaaa-4bbb-8ccc-123456789abc")).toBe("story:3f0c7d1e-aaaa-4bbb-8ccc-123456789abc");
    for (const s of [undefined, "", "short", "has space in it", "x".repeat(81), "a;drop table", 12345678]) expect(voiceSessionRef("yoga", s)).toBeNull();
  });
  it("listen ids are valid session ids and differ each time", () => {
    const a = newListenId(), b = newListenId();
    expect(voiceSessionRef("story", a)).not.toBeNull();
    expect(a).not.toBe(b);
  });
  it("personal tokens only — never family or organisation money", () => {
    expect([...PERSONAL_KINDS]).toEqual(["free", "gift", "converted", "bought"]);
  });
  it("balance check counts personal kinds only; unreadable ⇒ null (voice still served)", async () => {
    expect(await canPayForVoice(rpcDb([{ kind: "gift", balance: 5 }, { kind: "family", balance: 100 }]).db as never, "u1", 8)).toBe(false);
    expect(await canPayForVoice(rpcDb([{ kind: "gift", balance: 5 }, { kind: "bought", balance: 3 }]).db as never, "u1", 8)).toBe(true);
    expect(await canPayForVoice(rpcDb(null, { m: 1 }).db as never, "u1", 8)).toBeNull();
  });
  it("charge: reason <purpose>_voice, ref per listen, personal order", async () => {
    const f = rpcDb("spent");
    expect(await chargeVoice(f.db as never, { userId: "u1", purpose: "story", ref: "story:abcdefgh", price: 8 })).toBe("spent");
    expect(f.calls[0]).toEqual({ fn: "imotara_token_spend", args: { p_user: "u1", p_amount: 8, p_reason: "story_voice", p_ref: "story:abcdefgh", p_order: ["free", "gift", "converted", "bought"] } });
    expect(await chargeVoice(rpcDb("already").db as never, { userId: "u1", purpose: "yoga", ref: "yoga:abcdefgh", price: 5 })).toBe("already");
    expect(await chargeVoice(rpcDb("spent").db as never, { userId: "u1", purpose: "yoga", ref: "yoga:abcdefgh", price: 0 })).toBeNull();
    expect(await chargeVoice(rpcDb(null, { m: 1 }).db as never, { userId: "u1", purpose: "yoga", ref: "yoga:abcdefgh", price: 5 })).toBeNull();
  });
  describe("prices", () => {
    beforeEach(() => _resetVoicePriceMemo());
    it("defaults 8 and 5; the admin price list wins; read at most once a minute", async () => {
      let reads = 0;
      const db = (value: unknown) => ({
        from: () => { reads++; const c: Record<string, unknown> = {}; c.select = () => c; c.eq = () => c; c.maybeSingle = async () => ({ data: value }); return c; },
      });
      expect(await voicePrice(db(null) as never, "story", 0)).toBe(8);
      expect(await voicePrice(db(null) as never, "yoga", 1000)).toBe(5);
      expect(reads).toBe(1);
      _resetVoicePriceMemo();
      expect(await voicePrice(db({ value: { prices: { storyVoice: 9 } } }) as never, "story", 0)).toBe(9);
    });
  });
});

describe("voice route wiring", () => {
  const s = read("src/app/api/tts/route.ts");
  it("switch off ⇒ no purpose is read at all", () => {
    expect(s).toContain("const paidPurpose = tokensEnabled() ? voicePurpose(body.purpose) : null;");
  });
  it("only the first clip of a listen is checked / charged — and everyone pays (no tier exemption)", () => {
    expect(s).toContain("if (paidPurpose && body.chunkIndex === 0) {");
    const block = s.slice(s.indexOf("let voiceCharge"), s.indexOf("const voice   = resolveVoice"));
    expect(block).not.toMatch(/tier|isFree|trial|plus|organisation/i);
  });
  it("checked BEFORE the voice is made: not enough ⇒ 402, nothing made", () => {
    const check = s.indexOf("const can = await canPayForVoice(");
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(s.indexOf("let azureRes: Response;"));
    expect(s).toContain('{ error: "Not enough tokens for the voice.", code: "needs_tokens", need: price }, { status: 402 }');
  });
  it("taken AFTER the voice service answered, once; a lost race serves nothing", () => {
    const failed = s.indexOf('{ error: "TTS synthesis failed" }, { status: 502 }');
    const charge = s.indexOf("const o = await chargeVoice(");
    expect(charge).toBeGreaterThan(failed);
    expect(s.slice(charge, charge + 600)).toContain('if (o === "insufficient") {');
    expect(s.slice(charge, charge + 600)).toContain("azureRes.body?.cancel()");
  });
  it("a paid listen without a session id is refused (never charged without the once-only ref)", () => {
    expect(s).toContain('if (!ref) return NextResponse.json({ error: "session required" }, { status: 400 });');
  });
});

describe("pages label their voice", () => {
  it("story: purpose story, one id per listen, the first clip asked for carries chunkIndex 0 (any paragraph)", () => {
    const s = read("src/app/stories/[id]/StoryReader.tsx");
    expect(s).toContain('purpose: "story", session: l.id, chunkIndex: first ? 0 : 1');
    expect(s).toContain("if (listen.current?.key !== key) listen.current = { key, id: newListenId(), first: true };");
    expect(s).not.toContain("chunkIndex: i === 0 ? 0 : 1");
  });
  it("yoga: purpose yoga, one id for the whole guided session", () => {
    const s = read("src/app/yoga/YogaClient.tsx");
    expect(s).toContain('purpose: "yoga", session: listenId.current, chunkIndex: firstClip.current ? 0 : 1');
    expect(s).toContain("const listenId = useRef(newListenId());");
  });
});
