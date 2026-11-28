// #200 (28 Nov 2026): a redraw queued while a reply streamed could fire AFTER the reply finished and
// put the text back into streamingReply — and Send is disabled while streamingReply is non-empty,
// so the website's Send button stayed locked (on a phone browser the person was stuck).
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const PAGE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");

describe("#200 Send is never left locked by a late redraw", () => {
  it("every clear goes through clearStreamingReply, which moves the run number on", () => {
    expect(PAGE).toContain('const clearStreamingReply = useCallback(() => { streamRunRef.current++; setStreamingReply(""); }, []);');
    expect(PAGE.match(/setStreamingReply\(""\)/g)).toHaveLength(1); // only inside the helper
  });
  it("a queued redraw writes only if its reply is still the current run", () => {
    expect(PAGE).toContain("const myRun = ++streamRunRef.current;");
    expect(PAGE).toContain("if (streamRunRef.current === myRun) setStreamingReply(partial);");
    expect(PAGE.match(/setStreamingReply\(partial\)/g)).toHaveLength(1);
  });
  it("the Send button's rule itself is unchanged", () => {
    expect(PAGE).toContain("disabled={analyzing || !draft.trim() || streamingReply.length > 0}");
  });
});
