// #197 — how the reply route uses the script-slip repair. The pure logic is in scriptSlip.test.ts.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
const helper = fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/scriptSlipRepair.ts"), "utf8");

describe("#197 wiring", () => {
  it("both reply paths repair with the same context: never in a crisis, never on a romanized chat", () => {
    const calls = ROUTE.match(/repairScriptSlips\((finalStreamed|finalText), \{ lastUserMsg, crisis: isCrisisAdjacent, romanizedInput: isRomanInput \}\)/g) ?? [];
    expect(calls).toHaveLength(2);
  });
  it("the stream sends ONE replace, only when the text changed (clean ending and/or repair)", () => {
    const end = ROUTE.slice(ROUTE.indexOf("let finalStreamed = streamed;"), ROUTE.indexOf('controller.enqueue(encoder.encode("data: [DONE]'));
    expect(end).toContain("if (clean !== streamed) finalStreamed = clean;");
    expect(end).toContain("if (repairedStream) finalStreamed = repairedStream;");
    expect(end).toContain("if (finalStreamed !== streamed) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ replace: finalStreamed })}");
    expect(end.match(/replace:/g)).toHaveLength(1);
  });
  it("the repair runs AFTER the clean ending, so the repaired text keeps the clean ending", () => {
    const a = ROUTE.indexOf("if (clean !== streamed) finalStreamed = clean;");
    const b = ROUTE.indexOf("const repairedStream = await repairScriptSlips(finalStreamed");
    expect(a).toBeGreaterThan(-1);
    expect(b).toBeGreaterThan(a);
  });
  it("the JSON path repairs only the native-script branch (never the romanized one)", () => {
    const at = ROUTE.indexOf("const repairedFinal = await repairScriptSlips(finalText");
    const romanBranch = ROUTE.lastIndexOf("if (isRomanInput) {", at);
    const elseBranch = ROUTE.lastIndexOf("} else {", at);
    expect(elseBranch).toBeGreaterThan(romanBranch);
  });
  it("any failure keeps the reply as it was; only OpenAI output is used; short timeout; counts only in logs", () => {
    expect(helper).toContain("return null; // any failure ⇒ the reply stays exactly as it was");
    expect(helper).toContain('r?.meta?.from === "openai"');
    expect(helper).toContain("abortMs: 4_000");
    expect(helper).toContain("noFallback: true");
    expect(helper).toContain("acceptRepair(text, repaired, slips, opts)");
    expect(helper).toContain("findScriptSlips(text, opts)");
    expect(helper).not.toMatch(/console\.\w+\([^)]*\$\{(text|repaired)/);
  });
  it("the reply instructions are not touched (no new prompt line)", () => {
    expect(ROUTE).not.toContain("SCRIPT PURITY");
  });
});
