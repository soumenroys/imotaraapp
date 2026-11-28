// 🔑 Owner, 29 Nov 2026: long-press (phones) / right-click (computers) on a capsule opens the same menu as its ⋮.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
const PAGE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");

const menuKeys = [...new Set([...PAGE.matchAll(/(?:p|openCapsuleMenu) === "([a-zA-Z]+)" \? null : "\1"/g)].map((m) => m[1]))];
const holdKeys = [...PAGE.matchAll(/<div \{\.\.\.capsuleHold\("([a-zA-Z]+)"\)\}/g)].map((m) => m[1]);

describe("capsule long-press / right-click = the ⋮ menu", () => {
  it("every capsule with a ⋮ menu has it — except the Undo strip", () => {
    const expected = menuKeys.filter((k) => k !== "messageUndo");
    expect(expected.length).toBeGreaterThanOrEqual(12);
    expect([...holdKeys].sort()).toEqual([...expected].sort());
  });
  it("a hold does not select text or show Safari's Copy / Look Up bar", () => {
    expect(PAGE).toContain('style: { WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none" } as React.CSSProperties,');
  });
  it("⛔ never on the Undo strip", () => {
    expect(holdKeys).not.toContain("messageUndo");
  });
  it("right-click opens it, a 450 ms hold opens it, a scroll cancels, the follow-up click is swallowed", () => {
    expect(PAGE).toContain("onContextMenu: (e: React.MouseEvent) => {\n      e.preventDefault();");
    expect(PAGE).toContain("}, 450);");
    expect(PAGE).toMatch(/Math\.abs\(t\.clientX - capsuleHoldRef\.current\.x\) > 10 \|\| Math\.abs\(t\.clientY - capsuleHoldRef\.current\.y\) > 10\)\) cancelCapsuleHold\(\)/);
    expect(PAGE).toContain("if (Date.now() - capsuleHoldRef.current.firedAt < 700) { e.preventDefault(); e.stopPropagation(); }");
  });
});
