// #364 (owner 31 Dec 2026): Stories inside the phone/TV app = the website's pages at /embed/stories.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { embedQuery } from "@/app/embed/stories/embedQuery";

const src = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

describe("#364 Stories in the app", () => {
  it("carries only the app's language and TV mode from page to page", () => {
    expect(embedQuery({ lang: "bn", tv: "1", x: "y" })).toBe("?lang=bn&tv=1");
    expect(embedQuery({ lang: "xx" })).toBe("");
    expect(embedQuery({})).toBe("");
  });
  it("embed pages are behind the same switch, never indexed, and keep links under /embed/stories", () => {
    for (const f of ["app/embed/stories/page.tsx", "app/embed/stories/[id]/page.tsx"]) {
      const s = src(f);
      expect(s).toContain("storiesOn()");
      expect(s).toContain("index: false");
      expect(s).toContain('base="/embed/stories"');
    }
    expect(src("app/stories/StoriesClient.tsx")).toContain("${base}/${s.id}${q}");
    const r = src("app/stories/[id]/StoryReader.tsx");
    expect(r).toContain("${base}/${nxt.id}${q}");
    expect(r).not.toMatch(/href="\/stories"/);
  });
  it("inside the app: Listen uses the app's sign-in and Talk opens the app's chat", () => {
    const r = src("app/stories/[id]/StoryReader.tsx");
    expect(r).toMatch(/const app = appToken\(\);[\s\S]{0,120}Authorization: `Bearer \$\{app\}`/);
    expect(r).toContain('askApp({ type: "talk", text: draft })');
  });
  it("TV: the remote's Back steps back (story ⇒ list ⇒ leave)", () => {
    const s = src("app/embed/stories/EmbedStoriesShell.tsx");
    expect(s).toContain('m?.type !== "back"');
    expect(s).toContain('tellApp({ type: "leave" })');
    expect(s).toContain("followAppToken()");
  });
});
