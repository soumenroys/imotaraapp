// Owner 31 Dec 2026: "if light theme, everything light; if dark, everything dark — don't mix".
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { embedTheme } from "@/lib/theme/embedTheme";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("pages inside the app follow the app's theme", () => {
  it("uses ?theme=, else the remembered one, else dark; the TV follows the app too (#368)", () => {
    expect(embedTheme("?theme=light", null)).toBe("light");
    expect(embedTheme("?theme=dark", "light")).toBe("dark");
    expect(embedTheme("", "light")).toBe("light");
    expect(embedTheme("", null)).toBe("dark");
    expect(embedTheme("?tv=1&theme=light", null)).toBe("light");
    expect(embedTheme("?tv=1&theme=dark", "light")).toBe("dark");
    expect(embedTheme("?tv=1", null)).toBe("dark");
    expect(embedTheme("?theme=pink", null)).toBe("dark");
    // calls and family pages stay dark whatever the app or a remembered page says (#281)
    expect(embedTheme("?theme=light", "light", "/embed/call")).toBe("dark");
    expect(embedTheme("", "light", "/embed/family/x")).toBe("dark");
    expect(embedTheme("?theme=light", null, "/embed/yoga")).toBe("light");
  });
  it("the boot script and AppearanceInit both handle /embed/ the same way", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toMatch(/imotara\.embed\.theme/);
    expect(layout).toContain('if(!/^[/]embed[/](stars|yoga|stories)([/]|$)/.test(location.pathname))th="dark"');
    expect(layout).not.toContain('q.get("tv")==="1"||');
    const init = read("src/components/imotara/AppearanceInit.tsx");
    expect(init).toMatch(/embedTheme\(/);
  });
});

describe("the Stars history never mixes themes", () => {
  it("has a light background with a dark: twin, and no fixed dark-only colours on the phone/web part", () => {
    const s = read("src/components/astro/StarsTrail.tsx");
    const web = s.slice(0, s.indexOf("export function StarsTrailTv"));
    expect(web).toMatch(/bg-\[#f8fafc\][^"]*dark:bg-\[#0e0e19\]/);
    // a bare dark background (without the light one) would make zinc text unreadable in light mode
    expect(web.replace(/dark:bg-\[#0e0e19\]/g, "")).not.toMatch(/bg-\[#0e0e19\]/);
  });
});

describe("the pre-paint boot script really runs (not just matches text)", () => {
  const src = read("src/app/layout.tsx");
  const m = src.match(/__html: `(\(function\(\)\{try\{var d=document\.documentElement;[\s\S]*?)`/);
  // the template string is evaluated the same way React writes it into the page
  const code: string = m ? (0, eval)("`" + m[1] + "`") : "";
  const run = (pathname: string, search: string, remembered: string | null) => {
    let theme: string | null = null;
    const store: Record<string, string> = remembered ? { "imotara.embed.theme": remembered } : {};
    const document = { documentElement: { setAttribute: (k: string, v: string) => { if (k === "data-theme") theme = v; } } };
    const window = { sessionStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } }, matchMedia: () => ({ matches: false }) };
    const localStorage = { getItem: () => null, setItem: () => {}, key: () => null, length: 0 };
    new Function("document", "window", "location", "localStorage", "URLSearchParams", code)(document, window, { pathname, search }, localStorage, URLSearchParams);
    return theme;
  };
  it("sets the right theme on every /embed/ page", () => {
    expect(code).not.toBe("");
    expect(run("/embed/stars", "?theme=light", null)).toBe("light");
    expect(run("/embed/stars", "?theme=dark", "light")).toBe("dark");
    expect(run("/embed/yoga", "", "light")).toBe("light");
    expect(run("/embed/stories", "", null)).toBe("dark");
    expect(run("/embed/stars", "?tv=1&theme=light", null)).toBe("light");
    expect(run("/embed/yoga", "?tv=1&theme=dark", "light")).toBe("dark");
    expect(run("/embed/call", "?theme=light", "light")).toBe("dark");
    expect(run("/embed/family", "", "light")).toBe("dark");
  });
});
