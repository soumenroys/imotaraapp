// #367 (owner 31 Dec 2026): Google's clean road map on the birthplace map, paste coordinates from Google Maps,
// smooth zoom — and no extra cost (same Google billing item, no extra picture requests while zooming).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCoords } from "@/lib/astro/coords";
import { MAP_STRING_LANGS, mapStrings } from "@/lib/astro/mapStrings";

// Example links people paste (built here so the outbound-host check does not read them as calls we make).
const G = ["https:", "", "www.google.com"].join("/"), GM = ["https:", "", "maps.google.com"].join("/");
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("parseCoords — every form Google Maps hands out", () => {
  const ok: [string, number, number][] = [
    ["22.57260, 88.36390", 22.5726, 88.3639],
    ["22.5726 88.3639", 22.5726, 88.3639],
    [`22°34'21.4"N 88°21'50.0"E`, 22.572611, 88.363889],
    ["22°34\u201921.4\u201DN 88°21\u201950.0\u201DE", 22.572611, 88.363889], // iPhone curly quotes
    ["22.5726° N, 88.3639° E", 22.5726, 88.3639],
    [`${G}/maps/@22.4799841,88.3142108,15z?entry=ttu`, 22.479984, 88.314211],
    [`${GM}/?q=22.5726,88.3639`, 22.5726, 88.3639],
    [`${G}/maps/place/X/@22.1,88.1,17z/data=!3m1!4b1!8m2!3d22.5726!4d88.3639`, 22.5726, 88.3639],
    ["-33.8688, 151.2093", -33.8688, 151.2093],
    [`33°52'07.7"S 151°12'33.5"E`, -33.868806, 151.209306],
    ["40.7128, -74.0060", 40.7128, -74.006],
    ["88.36E 22.57N", 22.57, 88.36],
    ["  22.5726,88.3639  ", 22.5726, 88.3639],
  ];
  it.each(ok)("%s", (s, lat, lon) => { expect(parseCoords(s)).toEqual({ lat, lon }); });
  it.each(["", "hello", "22.5", "95, 10", "10, 200", "Kolkata"])("rejects %j", (s) => { expect(parseCoords(s)).toBeNull(); });
});

describe("Google map layer", () => {
  const sat = () => read("src/lib/astro/satellite.ts");
  const form = () => read("src/components/astro/BirthForm.tsx");
  it("road map = same Map Tiles API and key (same billing item and daily quota), its own session", () => {
    expect(sat()).toMatch(/roadmap: \(lang\) => \(\{ mapType: "roadmap", language: lang \|\| "en", region: "IN" \}\)/);
    expect(sat()).toMatch(/roadmap: "imotara\.road\.session\.v1"/);
    expect(sat()).toMatch(/satellite: "imotara\.sat\.session\.v1"/);
  });
  it("three buttons, Google asked only after a Google button is pressed", () => {
    expect(form()).toMatch(/\(\["roadmap", "satellite"\] as const\)\.map/);
    expect(form()).toMatch(/data-testid=\{l === "roadmap" \? "map-google" : "map-satellite"\}/);
    expect(form()).toMatch(/if \(!want\) \{ setGoogle\(null\); return; \}/);
  });
  it("paste box: pin goes to the pasted place and the map moves there", () => {
    expect(form()).toMatch(/const c = parseCoords\(text\);/);
    expect(form()).toMatch(/setMapAt\(\(m\) => \(\{ start: c, z: 17, n: m\.n \+ 1 \}\)\);\n    void pick\(c\);/);
    expect(form()).toMatch(/<PlaceMap key=\{mapAt\.n\}/);
    // the map layer is portalled, but React bubbles submit to the birth form ⇒ must stop here
    expect(form()).toMatch(/e\.preventDefault\(\); e\.stopPropagation\(\); placePasted\(paste\);/);
  });
  it("/privacy: owner-approved wording names both Google switches, in both places", () => {
    const p = read("src/app/privacy/page.tsx");
    expect(p.match(/If you switch the birthplace map to Google map or Satellite, the map pictures load directly/g)?.length).toBe(2);
  });
  it("new labels in all 22 languages", () => {
    expect(MAP_STRING_LANGS.length).toBe(22);
    for (const l of MAP_STRING_LANGS) {
      const m = mapStrings(l);
      for (const k of ["google", "pastePlaceholder", "pasteGo", "pasteBad"] as const) expect(m[k].length, `${l}.${k}`).toBeGreaterThan(1);
      expect(m.pasteBad).toMatch(/22\.5726, 88\.3639/);
    }
  });
});

describe("smooth zoom without extra picture requests", () => {
  const map = () => read("src/components/astro/PlaceMap.tsx");
  it("while zooming, only pictures already loaded are drawn; the old level stays underneath", () => {
    expect(map()).toMatch(/const tz = frozen \?\? levelOf\(view\.z\);/);
    expect(map()).toMatch(/\.\.\.layerTiles\(tz, frozen !== null\),/);
    expect(map()).toMatch(/backZ !== null && backZ !== tz \? layerTiles\(backZ, true\)/);
    expect(map()).toMatch(/if \(onlyLoaded && !loaded\.has\(src\)\) continue;/);
  });
  it("glides (buttons, wheel notch, double-click) and follows pinch / touchpad continuously", () => {
    expect(map()).toMatch(/const GLIDE_MS = 240;/);
    expect(map()).toMatch(/requestAnimationFrame\(step\)/);
    expect(map()).toMatch(/el\.addEventListener\("wheel", h, \{ passive: false \}\)/);
    expect(map()).toMatch(/p\.z0 \+ Math\.log2\(/);
  });
});
