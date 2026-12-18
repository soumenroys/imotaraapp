/**
 * #249 (owner, 12 Dec 2026): web hands-free sends the WHOLE sentence.
 *
 * Live echo check (#242, 12 Dec 20:12): "I had a long day at work today." was sent as "I" —
 * Chrome finished "I" as its own piece, hands-free sent it at once, the rest arrived while
 * that reply was loading and was dropped. Silent tests: no audio, no network.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { createSentenceGatherer, finalPiecesFrom, HANDSFREE_SEND_PAUSE_MS } from "@/lib/imotara/handsfreeSentence";

/** A hand-driven clock, so the pause is tested without waiting. */
function fakeClock() {
  let now = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  let id = 0;
  return {
    setTimer: (fn: () => void, ms: number) => { timers.set(++id, { at: now + ms, fn }); return id; },
    clearTimer: (t: unknown) => { timers.delete(t as number); },
    advance(ms: number) {
      now += ms;
      for (const [k, t] of [...timers]) if (t.at <= now) { timers.delete(k); t.fn(); }
    },
  };
}

const piece = (t: string, isFinal = true) => Object.assign([{ transcript: t }], { isFinal });

describe("#249 gathering a spoken sentence", () => {
  it("the live case: 'I' then the rest ⇒ ONE message with the whole sentence", () => {
    const sent: string[] = [];
    const c = fakeClock();
    const g = createSentenceGatherer((t) => sent.push(t), c);
    // event 1: Chrome finishes "I"
    let results = [piece("I")];
    for (const p of finalPiecesFrom(results, 0)) g.add(p);
    c.advance(600); // the person is still talking
    expect(sent).toEqual([]);
    // event 2: the rest arrives as a new result (resultIndex 1)
    results = [piece("I"), piece(" had a long day at work today")];
    for (const p of finalPiecesFrom(results, 1)) g.add(p);
    c.advance(HANDSFREE_SEND_PAUSE_MS - 1);
    expect(sent).toEqual([]);
    c.advance(1);
    expect(sent).toEqual(["I had a long day at work today"]);
  });

  it("two sentences with a real pause between them are still two messages", () => {
    const sent: string[] = [];
    const c = fakeClock();
    const g = createSentenceGatherer((t) => sent.push(t), c);
    g.add("I am tired.");
    c.advance(HANDSFREE_SEND_PAUSE_MS);
    g.add("Work was long.");
    c.advance(HANDSFREE_SEND_PAUSE_MS);
    expect(sent).toEqual(["I am tired.", "Work was long."]);
  });

  it("an explicit stop sends what was said at once; closing the page drops it; empty is never sent", () => {
    const sent: string[] = [];
    const c = fakeClock();
    const g = createSentenceGatherer((t) => sent.push(t), c);
    g.add("  ");
    g.flush();
    expect(sent).toEqual([]);
    g.add("hello there");
    g.flush();
    expect(sent).toEqual(["hello there"]);
    c.advance(5000);
    expect(sent).toEqual(["hello there"]); // the timer was cleared — no double send
    g.add("never sent");
    g.cancel();
    c.advance(5000);
    expect(sent).toEqual(["hello there"]);
  });

  it("finalPiecesFrom keeps every finished piece from resultIndex on, skips interim and empty ones", () => {
    const results = [piece("old"), piece("one"), piece("", true), piece("maybe", false), piece("two")];
    expect(finalPiecesFrom(results, 1)).toEqual(["one", "two"]);
    expect(finalPiecesFrom(null, 0)).toEqual([]);
  });

  it("works in Bengali / Hindi script and with the iPhone apostrophe — text passes through untouched", () => {
    const sent: string[] = [];
    const c = fakeClock();
    const g = createSentenceGatherer((t) => sent.push(t), c);
    g.add("আজ"); g.add("আমার মন ভালো নেই"); c.advance(HANDSFREE_SEND_PAUSE_MS);
    g.add("मैं"); g.add("ठीक नहीं हूँ"); c.advance(HANDSFREE_SEND_PAUSE_MS);
    g.add("I don’t"); g.add("want to talk"); c.advance(HANDSFREE_SEND_PAUSE_MS);
    expect(sent).toEqual(["আজ আমার মন ভালো নেই", "मैं ठीक नहीं हूँ", "I don’t want to talk"]);
  });
});

describe("#249 wiring in the chat page", () => {
  const SRC = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
  const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
  const onresult = CODE.slice(CODE.indexOf("rec.onresult"), CODE.indexOf("rec.onerror"));
  const hf = onresult.slice(onresult.indexOf("if (handsfreeRef.current) {"), onresult.indexOf("} else if (voiceConfirmEnabled)"));

  it("hands-free gathers pieces instead of sending the first one at once", () => {
    expect(onresult).toMatch(/finalPiecesFrom\(e\.results, e\.resultIndex\)/);
    expect(hf).toMatch(/handsfreeGatherRef\.current\?\.add\(p\)/);
    expect(hf).not.toMatch(/sendMessageRef\.current\(/);
  });

  it("🔴 our own voice is still refused first, and the gathered send re-checks speaking + reply in flight", () => {
    expect(onresult.indexOf("if (speakingRef.current) return;")).toBeLessThan(onresult.indexOf("if (handsfreeRef.current) {"));
    const g = CODE.slice(CODE.indexOf("createSentenceGatherer((text) => {"), CODE.indexOf("useEffect(() => () => handsfreeGatherRef.current?.cancel(), []);"));
    expect(g).toMatch(/if \(speakingRef\.current\) return;/);
    expect(g).toMatch(/if \(!analyzingRef\.current\) sendMessageRef\.current\(text\);/);
    expect(g).toMatch(/pendingSpokenRef\.current = !analyzingRef\.current;/);
  });

  it("an explicit stop sends what was already said (as before) and the page closing drops the timer", () => {
    expect(CODE).toMatch(/stopping\?\.stop\(\);\s*handsfreeGatherRef\.current\?\.flush\(\);/);
    expect(CODE).toContain("useEffect(() => () => { handsfreeGatherRef.current?.cancel(); voiceGatherRef.current?.cancel(); }, []);");
  });

  it("voice mode (#185, one utterance per session) is unchanged", () => {
    const vm = onresult.slice(onresult.indexOf('} else if (inputModeRef.current === "voice")'));
    expect(vm.slice(0, 400)).toContain("if (!analyzingRef.current) sendMessageRef.current(transcript.trim());");
  });
});
