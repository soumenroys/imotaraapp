// #334: birthplace search on OUR server — the place a person types never goes to a map company.
// Data: GeoNames cities500 (CC-BY 4.0, geonames.org) — ≈238,000 towns and villages with ≥500 people,
// with local-script names and other spellings (owner 26 Dec 2026: "as many places as possible").
// Trimmed and gzipped into data/cities.tsv.gz (see the header line for the columns).
// ⚠️ The page must show the credit line "Place data: GeoNames" (licence condition).
// + data/in_villages.tsv.gz (owner 26 Dec 2026: "Daspur showed as Ghatal"): ≈550,000 more Indian villages from
// GeoNames IN (same licence), built by scripts/build-in-villages.py — names a map pin and fills typed search.
import "server-only";
import fs from "fs";
import path from "path";
import zlib from "zlib";

export interface Place {
  name: string;
  country: string;  // ISO 3166-1 alpha-2
  admin1: string;   // kept for old callers; always ""
  near: string;     // nearest big city (≥100k) in the same country, for telling same-name places apart
  lat: number;
  lon: number;
  tz: string;
  pop: number;
}

interface Row extends Place { keys: string[] }

let cache: Row[] | null = null;

export const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function load(): Row[] {
  if (cache) return cache;
  const file = path.join(process.cwd(), "src", "lib", "astro", "data", "cities.tsv.gz");
  const text = zlib.gunzipSync(fs.readFileSync(file)).toString("utf8");
  const rows: Row[] = [];
  for (const line of text.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const [name, ascii, lat, lon, country, near, pop, tz, others] = line.split("\t");
    const keys = [...new Set([fold(name), fold(ascii), ...(others ? others.split("|").map(fold) : [])].filter(Boolean))];
    rows.push({ name, country, admin1: "", near: near ?? "", lat: +lat, lon: +lon, tz, pop: +pop, keys });
  }
  rows.sort((a, b) => b.pop - a.pop);
  cache = rows;
  return rows;
}

/**
 * Sound skeleton for Indian scripts (owner 26 Dec: as many places as possible). Many villages have no
 * বাংলা / हिन्दी spelling in the data, so a query in any Indian script is turned into its consonants and
 * compared with the consonants of the Latin names: বিষ্ণুপুর → "bsnpr" = Bishnupur.
 * The nine Indian scripts share one layout (offsets inside each 128-letter block).
 */
const INDIC_CONSONANT: Record<number, string> = {
  0x15: "k", 0x16: "k", 0x17: "g", 0x18: "g", 0x19: "n", 0x1a: "c", 0x1b: "c", 0x1c: "j", 0x1d: "j", 0x1e: "n",
  0x1f: "t", 0x20: "t", 0x21: "d", 0x22: "d", 0x23: "n", 0x24: "t", 0x25: "t", 0x26: "d", 0x27: "d", 0x28: "n",
  0x2a: "p", 0x2b: "f", 0x2c: "b", 0x2d: "b", 0x2e: "m", 0x30: "r", 0x31: "r", 0x32: "l", 0x33: "l", 0x34: "l",
  0x35: "b", 0x36: "s", 0x37: "s", 0x38: "s", 0x02: "n", 0x01: "n", 0x4e: "t",
  0x58: "k", 0x59: "k", 0x5a: "g", 0x5b: "j", 0x5c: "r", 0x5d: "r", 0x5e: "f",
};
export function isIndicScript(s: string): boolean { return /[\u0900-\u0dff]/.test(s); }
export function indicSkeleton(s: string): string {
  let o = "";
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c < 0x900 || c > 0xdff) continue;
    const k = INDIC_CONSONANT[c & 0x7f];
    if (k) o += k;
  }
  return o.replace(/(.)\1+/g, "$1");
}
export function latinSkeleton(s: string): string {
  return fold(s).replace(/[^a-z]/g, "")
    .replace(/chh|ch/g, "c").replace(/sh/g, "s").replace(/ph/g, "f")
    .replace(/h/g, "").replace(/[vw]/g, "b").replace(/z/g, "j").replace(/q/g, "k").replace(/x/g, "ks")
    .replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
}
const SOUTH_ASIA = new Set(["IN", "BD", "NP", "LK", "PK", "BT", "MV"]);
let skeletons: string[] | null = null;
function skeletonSearch(query: string, limit: number): Row[] {
  const q = indicSkeleton(query);
  if (q.length < 2) return [];
  const rows = load();
  if (!skeletons) skeletons = rows.map((r) => latinSkeleton(r.name));
  // Same sound first (হলদিয়া = Haldia), then names that start with it — biggest first within each.
  const same: Row[] = [], starts: Row[] = [];
  for (let i = 0; i < rows.length && same.length < limit * 4; i++) {
    if (skeletons[i] === q) same.push(rows[i]);
    else if (q.length >= 3 && starts.length < limit && skeletons[i].startsWith(q)) starts.push(rows[i]);
  }
  // An Indian-script spelling ⇒ South Asian places first.
  const sa = (r: Row) => (SOUTH_ASIA.has(r.country) ? 0 : 1);
  return [...same.sort((a, b) => sa(a) - sa(b)), ...starts.sort((a, b) => sa(a) - sa(b))].slice(0, limit);
}

const out = (r: Row): Place => ({ name: r.name, country: r.country, admin1: "", near: r.near, lat: r.lat, lon: r.lon, tz: r.tz, pop: r.pop });

/**
 * Up to `limit` places: exact name first, then names that start with the query, then (3+ letters)
 * names that contain it — biggest first within each. "Bishnupur, Bankura" or "Bishnupur, IN" narrows
 * by the nearby city or the country code after the comma.
 */
export function searchPlaces(query: string, limit = 8, country?: string): Place[] {
  const [head, tail] = query.split(",", 2);
  const q = fold(head ?? "");
  const t = fold(tail ?? "");
  if (q.length < 2) return [];
  const exact: Row[] = [], starts: Row[] = [], contains: Row[] = [];
  for (const r of load()) {
    if (country && r.country !== country) continue;
    if (t && !(fold(r.near).startsWith(t) || r.country.toLowerCase() === t)) continue;
    if (r.keys.some((k) => k === q)) exact.push(r);
    else if (starts.length < limit && r.keys.some((k) => k.startsWith(q))) starts.push(r);
    else if (q.length >= 3 && contains.length < limit && r.keys.some((k) => k.includes(q))) contains.push(r);
    if (exact.length >= limit) break;
  }
  let found = [...exact, ...starts, ...contains];
  // Nothing (or little) under the Indian-script spelling ⇒ match by sound against the Latin names.
  if (found.length < limit && isIndicScript(head ?? "")) {
    const have = new Set(found);
    found = [...found, ...skeletonSearch(head ?? "", limit).filter((r) => !have.has(r) && (!t || fold(r.near).startsWith(t)) && (!country || r.country === country))];
  }
  let res = found.slice(0, limit).map(out);
  // Few hits ⇒ the Indian village list too (exact name first, then names that start with it).
  if (res.length < limit && (!country || country === "IN")) {
    const v = loadVillages();
    const ex: Place[] = [], st: Place[] = [];
    for (let i = 0; i < v.lat.length && ex.length < limit; i++) {
      if (t && t !== "in" && !fold(v.near[i]).startsWith(t)) continue;
      const a = v.ascii[i], loc = v.local[i];
      const isEx = a === q || (loc !== "" && loc.split("|").some((n) => fold(n) === q));
      if (isEx) ex.push(villageOut(v, i));
      else if (q.length >= 3 && st.length < limit && a.startsWith(q)) st.push(villageOut(v, i));
    }
    res = [...res, ...ex, ...st].slice(0, limit);
  }
  return res;
}

interface Villages { name: string[]; ascii: string[]; near: string[]; local: string[]; lat: Float64Array; lon: Float64Array }
let villageCache: Villages | null = null;
function loadVillages(): Villages {
  if (villageCache) return villageCache;
  const file = path.join(process.cwd(), "src", "lib", "astro", "data", "in_villages.tsv.gz");
  const lines = zlib.gunzipSync(fs.readFileSync(file)).toString("utf8").split("\n").filter((l) => l && !l.startsWith("#"));
  const v: Villages = { name: [], ascii: [], near: [], local: [], lat: new Float64Array(lines.length), lon: new Float64Array(lines.length) };
  lines.forEach((line, i) => {
    const [name, ascii, lat, lon, near, local] = line.split("\t");
    v.name.push(name); v.ascii.push(fold(ascii)); v.near.push(near ?? ""); v.local.push(local ?? "");
    v.lat[i] = +lat; v.lon[i] = +lon;
  });
  villageCache = v;
  return v;
}
const villageOut = (v: Villages, i: number): Place =>
  ({ name: v.name[i], country: "IN", admin1: "", near: v.near[i], lat: v.lat[i], lon: v.lon[i], tz: "Asia/Kolkata", pop: 0 });

/** The nearest town to a map pin (for its name and time zone; the chart uses the pin itself). */
export function nearestPlace(lat: number, lon: number): (Place & { km: number }) | null {
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  let best: Row | null = null, bd = Infinity;
  const c = Math.cos((lat * Math.PI) / 180);
  for (const r of load()) {
    const dLat = r.lat - lat;
    if (Math.abs(dLat) > 5) continue;
    let dLon = Math.abs(r.lon - lon); if (dLon > 180) dLon = 360 - dLon;
    const d = dLat * dLat + (dLon * c) * (dLon * c);
    if (d < bd) { bd = d; best = r; }
  }
  if (!best) return null;
  // In India, a closer village from the fuller list names the pin (its time zone is the same: India has one).
  // Only when the nearest town is Indian — a pin across a border must never take India's time zone.
  if (best.country === "IN") {
    const v = loadVillages();
    let vi = -1, vd = bd;
    for (let i = 0; i < v.lat.length; i++) {
      const dLat = v.lat[i] - lat;
      if (dLat > 0.5 || dLat < -0.5) continue;
      const dLon = (v.lon[i] - lon) * c;
      const d = dLat * dLat + dLon * dLon;
      if (d < vd) { vd = d; vi = i; }
    }
    if (vi >= 0) return { ...villageOut(v, vi), km: Math.round(Math.sqrt(vd) * 111) };
  }
  return { ...out(best), km: Math.round(Math.sqrt(bd) * 111) };
}
