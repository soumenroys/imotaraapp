// #362 (owner 31 Dec 2026): ONE language for all of Imotara — change it on Stars, Yoga, Stories, the ☰ menu or
// Settings and every part follows. #363: the menu speaks that language too.
import { describe, it, expect, beforeEach, vi } from "vitest";
import fs from "fs";
import path from "path";
import { IMOTARA_LANGS, PROFILE_EVENT, PROFILE_KEY, inAppLang, readImotaraLang, setImotaraLang } from "@/lib/lang/imotaraLang";
import { LANG_SHEET_CODES, langSheetStrings } from "@/lib/lang/langSheetStrings";
import { MENU_LANG_CODES, menuStrings } from "@/lib/imotara/menuStrings";

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), "utf8");

// No DOM test environment here (as connectTabOptIn): a minimal window — real EventTarget, Map-backed
// localStorage and a settable address for ?lang=.
const store = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  clear: () => store.clear(),
};
const loc = { search: "" };
const window = Object.assign(new EventTarget(), { localStorage, location: loc });
(globalThis as unknown as { window: unknown }).window = window;
const ALL = IMOTARA_LANGS.map((l) => l.code);

describe("the one language", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("{}"))));
  });

  it("22 languages, each once", () => {
    expect(ALL).toHaveLength(22);
    expect(new Set(ALL).size).toBe(22);
  });

  it("setting it saves the profile language, keeps the rest of the profile, and tells every page", () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ user: { name: "A", ageRange: "25_34" }, companion: { enabled: true } }));
    const seen: unknown[] = [];
    window.addEventListener(PROFILE_EVENT, (e) => seen.push((e as CustomEvent).detail));
    setImotaraLang("bn");
    expect(readImotaraLang()).toBe("bn");
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY)!);
    expect(p).toEqual({ user: { name: "A", ageRange: "25_34", preferredLang: "bn" }, companion: { enabled: true } });
    expect(seen).toHaveLength(1);
    expect((seen[0] as { user: { preferredLang: string } }).user.preferredLang).toBe("bn");
  });

  it("saves to the account with ONLY the language key (the sync route upserts just what it is given)", () => {
    setImotaraLang("hi");
    const f = fetch as unknown as ReturnType<typeof vi.fn>;
    expect(f).toHaveBeenCalledWith("/api/profile/sync", expect.objectContaining({ method: "POST" }));
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ user: { preferredLang: "hi" } });
  });

  it("ignores a code that is not one of the 22", () => {
    setImotaraLang("xx" as never);
    expect(readImotaraLang()).toBeNull();
  });

  it("inside the phone/TV app (?lang=) the app's language wins", () => {
    loc.search = "?lang=ta";
    expect(inAppLang()).toBe("ta");
    loc.search = "";
    expect(inAppLang()).toBeNull();
  });
});

describe("every page follows it", () => {
  it("Stars, Yoga, Stories and the menu read the shared hook; Stars no longer keeps its own language", () => {
    expect(read("src/app/stars/StarsClient.tsx")).toMatch(/const lang = useImotaraLang\(\)/);
    expect(read("src/app/stars/StarsClient.tsx")).not.toMatch(/profileLang/);
    expect(read("src/components/astro/BirthForm.tsx")).not.toMatch(/starsLang/);
    expect(read("src/app/yoga/YogaClient.tsx")).toMatch(/const lang = useImotaraLang\(\)/);
    expect(read("src/lib/stories/local.ts")).toMatch(/const lang = useImotaraLang\(\)/);
    expect(read("src/components/SiteHeader.tsx")).toMatch(/const uiLang = useImotaraLang\(\)/);
  });

  it("the 🌐 button is on Stars, Yoga, the Stories list, each story and first in the ☰ menu", () => {
    for (const f of ["src/app/stars/StarsClient.tsx", "src/app/yoga/YogaClient.tsx", "src/app/stories/StoriesClient.tsx", "src/app/stories/[id]/StoryReader.tsx"]) {
      expect(read(f)).toMatch(/<LanguageButton \/>/);
    }
    expect(read("src/components/SiteHeader.tsx")).toMatch(/<LanguageButton variant="row"/);
  });

  it("other tabs follow: RtlInit turns the storage event into the same profile event", () => {
    const r = read("src/components/imotara/RtlInit.tsx");
    expect(r).toMatch(/addEventListener\("storage"/);
    expect(r).toMatch(/dispatchEvent\(new CustomEvent\("imotara:profile-updated"/);
  });

  it("Settings shows a language changed elsewhere (never writes the old one back)", () => {
    expect(read("src/app/settings/page.tsx")).toMatch(/#362[\s\S]*addEventListener\("imotara:profile-updated", onProfile\)/);
  });
});

describe("words in 22 languages", () => {
  it("language list words: all 22, every field filled, {name} kept", () => {
    expect(new Set(LANG_SHEET_CODES)).toEqual(new Set(ALL));
    for (const l of ALL) {
      const u = langSheetStrings(l);
      for (const v of Object.values(u)) expect(v.trim()).not.toBe("");
      expect(u.done).toContain("{name}");
    }
  });

  it("menu words: all 22, every field filled", () => {
    expect(new Set(MENU_LANG_CODES)).toEqual(new Set(ALL));
    const keys = Object.keys(menuStrings("en"));
    for (const l of ALL) {
      const m = menuStrings(l);
      expect(Object.keys(m).sort()).toEqual([...keys].sort());
      for (const v of Object.values(m)) expect(v.trim()).not.toBe("");
    }
  });

  it("no 'AI' / 'bot' / 'chatbot' words", () => {
    for (const l of ALL) {
      const text = [...Object.values(menuStrings(l)), ...Object.values(langSheetStrings(l))].join(" ");
      expect(text).not.toMatch(/\bAI\b|\bbot\b|chatbot/i);
    }
  });
});
