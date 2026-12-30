// #360 Stories library (owner 29 Dec 2026, mock-up "NEW · Home" approved 22:53 IST):
// feelings first (a filter, optional) ⇒ 7 big regions ⇒ the region's own traditions / countries as sub-filters.
// Ids only — every word people see lives in ./i18n (22 languages).
// The data (849 retold stories) is built from the owner-approved master file by scripts/stories/build-stories.py.

export const FEELINGS = ["joy", "sorrow", "love", "anger", "fear", "hope", "courage", "kindness", "friendship", "wisdom"] as const;
export type FeelingId = (typeof FEELINGS)[number];

export const REGIONS = ["all", "india", "asia", "me", "europe", "africa", "americas"] as const;
export type RegionId = (typeof REGIONS)[number];

/** Sub-filters inside each region, in the order shown. Key = "<region>.<sub>" in the words files. */
export const SUBS: Record<Exclude<RegionId, "all">, readonly string[]> = {
  india: ["vedas", "epics", "puranas", "ramakrishna", "saints", "folk", "bengali", "srilanka"],
  asia: ["china", "japan", "korea", "tibet", "central", "sea"],
  me: ["persia", "arab", "turkey", "caucasus", "jewish", "christian", "sufi"],
  europe: ["greece", "fables", "central", "russia", "balkans", "british", "nordic", "south"],
  africa: ["west", "central", "east", "southern", "north"],
  americas: ["latin", "caribbean", "north", "pacific"],
};
export const subKey = (region: string, sub: string) => `${region}.${sub}`;
export const ALL_SUB_KEYS: string[] = Object.entries(SUBS).flatMap(([r, subs]) => subs.map((s) => subKey(r, s)));

/** One story as the list needs it (the home page gets only this — the text loads with the story page). */
export type StoryCard = {
  id: string; title: string; region: Exclude<RegionId, "all">; sub: string;
  feelings: FeelingId[]; teen: boolean; minutes: number;
};
export type Story = StoryCard & { tradition: string; paras: string[]; teaches: string; source: string };

/** A tile colour per region (mock-up). */
export const REGION_TINT: Record<RegionId, { bg: string; ring: string; ink: string }> = {
  all: { bg: "#e0f2fe", ring: "#0284c7", ink: "#075985" },
  india: { bg: "#fce7f3", ring: "#db2777", ink: "#9d174d" },
  asia: { bg: "#fee2e2", ring: "#dc2626", ink: "#991b1b" },
  me: { bg: "#fef3c7", ring: "#d97706", ink: "#92400e" },
  europe: { bg: "#ede9fe", ring: "#7c3aed", ink: "#5b21b6" },
  africa: { bg: "#ffedd5", ring: "#ea580c", ink: "#9a3412" },
  americas: { bg: "#dcfce7", ring: "#16a34a", ink: "#166534" },
};

/** Stories marked "teen: no" are hidden for 13–17 (owner answer ③, 29 Dec). */
export function visibleFor<T extends { teen: boolean }>(list: T[], minor: boolean): T[] {
  return minor ? list.filter((s) => s.teen) : list;
}

export type Filter = { feel: FeelingId | null; region: RegionId; sub: string | null; unreadOnly?: boolean; savedOnly?: boolean };

export function filterStories<T extends StoryCard>(list: T[], f: Filter, read: ReadonlySet<string>, saved: ReadonlySet<string>): T[] {
  return list.filter((s) =>
    (!f.feel || s.feelings.includes(f.feel)) &&
    (f.region === "all" || s.region === f.region) &&
    (!f.sub || s.sub === f.sub) &&
    (!f.unreadOnly || !read.has(s.id)) &&
    (!f.savedOnly || saved.has(s.id)));
}

/** The same order all day (so "Show more" and coming back feel stable), a new mix the next day. */
export function dailyOrder<T extends { id: string }>(list: T[], day: string): T[] {
  const h = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
  return [...list].sort((a, b) => h(day + a.id) - h(day + b.id));
}

/** Today's date in India (where most readers are) — the list's mix changes once a day. */
export function indiaDay(now: number = Date.now()): string {
  return new Date(now + 5.5 * 3600_000).toISOString().slice(0, 10);
}

/** "Next <feeling> story": the next one sharing the story's first feeling, unread first. */
export function nextStory<T extends StoryCard>(list: T[], current: StoryCard, read: ReadonlySet<string>): T | null {
  const feel = current.feelings[0];
  const same = list.filter((s) => s.id !== current.id && s.feelings.includes(feel));
  if (!same.length) return null;
  const i = list.findIndex((s) => s.id === current.id);
  const after = [...same.filter((s) => list.indexOf(s) > i), ...same.filter((s) => list.indexOf(s) < i)];
  return after.find((s) => !read.has(s.id)) ?? after[0] ?? null;
}
