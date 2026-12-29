// #360 Stories — every word on the page in 22 languages (owner rule: every screen in 22 languages).
// The stories themselves are English for now (translations are the next step; ta/kn/gu/ml/or wait for reviewers,
// owner 29 Dec). The other 21 languages live in ./i18n/<code>.ts; anything a file lacks falls back to English.
// 🔒 Same wording rules everywhere: no "AI" / "bot", no therapy / cure / treatment words; stories are "retold".
import type { FeelingId, RegionId } from "./catalog";
import { ar } from "./i18n/ar";
import { bn } from "./i18n/bn";
import { de } from "./i18n/de";
import { es } from "./i18n/es";
import { fr } from "./i18n/fr";
import { gu } from "./i18n/gu";
import { he } from "./i18n/he";
import { hi } from "./i18n/hi";
import { id } from "./i18n/id";
import { ja } from "./i18n/ja";
import { kn } from "./i18n/kn";
import { ml } from "./i18n/ml";
import { mr } from "./i18n/mr";
import { or } from "./i18n/or";
import { pa } from "./i18n/pa";
import { pt } from "./i18n/pt";
import { ru } from "./i18n/ru";
import { ta } from "./i18n/ta";
import { te } from "./i18n/te";
import { ur } from "./i18n/ur";
import { zh } from "./i18n/zh";

export interface StoriesUi {
  title: string;
  /** "{n}" = how many stories */
  intro: string;
  free: string;
  howFeeling: string;
  /** shown under the feelings: tapping again clears the filter */
  feelingHint: string;
  whereTravel: string;
  /** "{region}" = region name */
  chooseSub: string;
  all: string;
  /** "{n}" = how many */
  count: string;
  none: string;
  showMore: string;
  read: string;
  unreadOnly: string;
  savedOnly: string;
  /** "{n}" read of "{m}" */
  readCount: string;
  /** "{n}" minutes */
  minutes: string;
  back: string;
  listen: string;
  stopListening: string;
  textSize: string;
  teaches: string;
  talk: string;
  /** put in the chat box (the person presses Send); "{title}" = the story's title */
  talkDraft: string;
  save: string;
  saved: string;
  markRead: string;
  markUnread: string;
  nextStory: string;
  source: string;
  retold: string;
  /** shown while the stories are only in English */
  englishOnly: string;
  privacy: string;
}

export interface StoriesLang {
  ui: StoriesUi;
  feelings: Record<FeelingId, string>;
  regions: Record<RegionId, string>;
  /** "<region>.<sub>" ⇒ name */
  subs: Record<string, string>;
  /** Optional native digits 0–9 */
  digits?: string;
}

const enUi: StoriesUi = {
  title: "Stories",
  intro: "{n} old stories from every corner of the world, told simply. Read or listen.",
  free: "FREE",
  howFeeling: "How are you feeling today?",
  feelingHint: "Pick one to see stories for it — tap it again to see all.",
  whereTravel: "Where would you like to travel?",
  chooseSub: "{region}: choose a tradition or country",
  all: "All",
  count: "{n} stories",
  none: "No story here yet. Try another feeling or place.",
  showMore: "Show more",
  read: "Read",
  unreadOnly: "Not read yet",
  savedOnly: "Saved",
  readCount: "You have read {n} of {m}",
  minutes: "{n} min",
  back: "Back",
  listen: "Listen to the story",
  stopListening: "Stop",
  textSize: "Text size",
  teaches: "What this story teaches",
  talk: "Talk about this story with Imotara",
  talkDraft: "I just read the story \"{title}\". ",
  save: "Save",
  saved: "Saved",
  markRead: "Mark as read",
  markUnread: "Mark as not read",
  nextStory: "Next story",
  source: "Source",
  retold: "Retold in our own words from an old public-domain telling.",
  englishOnly: "The stories are in English for now. Your language is coming soon.",
  privacy: "What you read and save stays on this device only.",
};

export const EN_STORIES: StoriesLang = {
  ui: enUi,
  feelings: {
    joy: "Joy", sorrow: "Sorrow", love: "Love", anger: "Anger", fear: "Fear",
    hope: "Hope", courage: "Courage", kindness: "Kindness", friendship: "Friendship", wisdom: "Wisdom",
  },
  regions: {
    all: "Whole world", india: "India & South Asia", asia: "East & SE Asia", me: "Middle East",
    europe: "Europe", africa: "Africa", americas: "Americas & Pacific",
  },
  subs: {
    "india.vedas": "Vedas & Upanishads", "india.epics": "Mahabharata & Ramayana", "india.puranas": "Puranas",
    "india.ramakrishna": "Sri Ramakrishna", "india.saints": "Buddhist, Jain & Sikh", "india.folk": "Fables & folk tales",
    "india.bengali": "Bengali classics", "india.srilanka": "Sri Lanka",
    "asia.china": "China", "asia.japan": "Japan", "asia.korea": "Korea", "asia.tibet": "Tibet & Mongolia",
    "asia.central": "Central Asia", "asia.sea": "Southeast Asia",
    "me.persia": "Persia", "me.arab": "Arab world", "me.turkey": "Turkey", "me.caucasus": "Armenia & Georgia",
    "me.jewish": "Jewish tales", "me.christian": "Christian tales", "me.sufi": "Sufi poets & saints",
    "europe.greece": "Greece & Rome", "europe.fables": "Aesop & La Fontaine", "europe.central": "Germany, Netherlands & Denmark",
    "europe.russia": "Russia & Slavic lands", "europe.balkans": "Hungary, Romania & Balkans", "europe.british": "Ireland, Wales & Britain",
    "europe.nordic": "Nordic & Baltic", "europe.south": "France, Spain, Portugal & Italy",
    "africa.west": "West Africa", "africa.central": "Central Africa", "africa.east": "East Africa",
    "africa.southern": "Southern Africa", "africa.north": "North Africa",
    "americas.latin": "Latin America", "americas.caribbean": "Caribbean", "americas.north": "North America",
    "americas.pacific": "Pacific islands",
  },
};

/** A language file: any part may be missing (falls back to English). */
export type StoriesLangFile = {
  ui?: Partial<StoriesUi>;
  feelings?: Partial<Record<FeelingId, string>>;
  regions?: Partial<Record<RegionId, string>>;
  subs?: Record<string, string>;
  digits?: string;
};

const FILES: Record<string, StoriesLangFile> = { ar, bn, de, es, fr, gu, he, hi, id, ja, kn, ml, mr, or, pa, pt, ru, ta, te, ur, zh };
export const STORIES_LANG_CODES = ["en", ...Object.keys(FILES)];

const cache = new Map<string, StoriesLang>();
export function storiesLang(lang: string | null | undefined): StoriesLang {
  const code = String(lang ?? "en").toLowerCase().split(/[-_]/)[0];
  const hit = cache.get(code);
  if (hit) return hit;
  const f = FILES[code];
  const L: StoriesLang = f ? {
    ui: { ...enUi, ...f.ui },
    feelings: { ...EN_STORIES.feelings, ...f.feelings },
    regions: { ...EN_STORIES.regions, ...f.regions },
    subs: { ...EN_STORIES.subs, ...f.subs },
    digits: f.digits,
  } : EN_STORIES;
  cache.set(code, L);
  return L;
}

export function num(n: number, L: StoriesLang): string {
  const s = String(n);
  return L.digits ? s.replace(/\d/g, (d) => L.digits![Number(d)]) : s;
}
export function fill(t: string, vars: Record<string, string | number>, L: StoriesLang): string {
  return t.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? (typeof vars[k] === "number" ? num(vars[k] as number, L) : String(vars[k])) : `{${k}}`));
}

/** Languages whose stories wait for a native reader (owner 18 + 29 Dec): the page words are there, the note says why. */
export const STORIES_WAIT_LANGS = new Set(["ta", "kn", "gu", "ml", "or"]);
