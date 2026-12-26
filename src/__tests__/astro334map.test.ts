// #334 (owner 26 Dec 2026, mock-up "Birthplace map — bigger"): bigger map + full screen, pinch zoom, and the
// right village name ("Daspur showed as Ghatal" — the chart always used the exact pin; only the name was off).
import { describe, it, expect, vi } from "vitest";
import fs from "fs";
import path from "path";
vi.mock("server-only", () => ({}));
import { nearestPlace, searchPlaces } from "@/lib/astro/places";
import { mapStrings, MAP_STRING_LANGS } from "@/lib/astro/mapStrings";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("village names (GeoNames IN)", () => {
  it("a pin in Daspur is named Daspur, not Ghatal; the chart keeps the pin's own point", () => {
    const p = nearestPlace(22.6069, 87.7233)!;
    expect(p.name).toBe("Dāspur");
    expect(p.country).toBe("IN");
    expect(p.tz).toBe("Asia/Kolkata");
    expect(p.km).toBeLessThanOrEqual(1);
    expect(nearestPlace(22.6624, 87.734)!.name).toBe("Ghātāl");
  }, 30_000);

  it("across a border the town list decides — never India's time zone for a pin in Bangladesh", () => {
    const p = nearestPlace(23.81, 90.41)!;
    expect(p.country).toBe("BD");
    expect(p.tz).toBe("Asia/Dhaka");
  });

  it("typed search also finds villages missing from the town list", () => {
    const r = searchPlaces("Daspur", 8);
    expect(r.some((p) => p.name === "Dāspur" && p.near === "Uluberiya" && p.tz === "Asia/Kolkata")).toBe(true);
    expect(searchPlaces("Daspur", 8, "GB").every((p) => p.country === "GB")).toBe(true);
  });

  it("the village file is loaded like the town file (traced into the server function) and is credited", () => {
    const s = read("src/lib/astro/places.ts");
    expect(s).toMatch(/path\.join\(process\.cwd\(\), "src", "lib", "astro", "data", "in_villages\.tsv\.gz"\)/);
    expect(fs.existsSync(path.join(process.cwd(), "src/lib/astro/data/in_villages.tsv.gz"))).toBe(true);
    expect(read("src/components/astro/PlaceMap.tsx")).toMatch(/Place data: GeoNames/);
  });
});

describe("bigger map", () => {
  it("opens big, ⛶ fills the screen, Esc closes, closer zoom when a place is chosen", () => {
    const s = read("src/components/astro/BirthForm.tsx");
    expect(s).toMatch(/h-\[92vh\] w-full max-w-5xl/);
    expect(s).toMatch(/data-testid="map-full"/);
    expect(s).toMatch(/e\.key === "Escape"\) onClose\(\)/);
    expect(s).toMatch(/zoomStart=\{place \? 14 : 4\}/);
  });

  it("two-finger pinch zooms and never drops the pin; pointer capture can't break the handler", () => {
    const s = read("src/components/astro/PlaceMap.tsx");
    expect(s).toMatch(/fingers\.current\.size === 2/);
    expect(s).toMatch(/Math\.log2/);
    expect(s).toMatch(/pinched\.current \|\| !box\.current\) return;/);
    expect(s).toMatch(/try \{ \(e\.target as HTMLElement\)\.setPointerCapture/);
    expect(s).not.toMatch(/h-\[340px\]/);
  });

  it("full-screen labels in all 22 languages", () => {
    expect(MAP_STRING_LANGS.length).toBe(22);
    for (const l of MAP_STRING_LANGS) { expect(mapStrings(l).full.length).toBeGreaterThan(1); expect(mapStrings(l).exitFull.length).toBeGreaterThan(1); }
    expect(mapStrings("xx")).toEqual(mapStrings("en"));
  });
});
