// #334: birthplace search on OUR server — the place a person types never goes to a map company.
// Data: GeoNames cities15000 (CC-BY 4.0, geonames.org), trimmed into data/cities.tsv.
// ⚠️ The page must show the credit line "Place data: GeoNames" (licence condition).
import "server-only";
import fs from "fs";
import path from "path";

export interface Place {
  name: string;
  country: string;  // ISO 3166-1 alpha-2
  admin1: string;
  lat: number;
  lon: number;
  tz: string;
  pop: number;
}

interface Row extends Place { keys: string[] }

let cache: Row[] | null = null;

const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function load(): Row[] {
  if (cache) return cache;
  const file = path.join(process.cwd(), "src", "lib", "astro", "data", "cities.tsv");
  const rows: Row[] = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const [name, ascii, lat, lon, country, admin1, pop, tz, natives] = line.split("\t");
    const keys = [fold(name), fold(ascii), ...(natives ? natives.split("|").map(fold) : [])].filter(Boolean);
    rows.push({ name, country, admin1, lat: +lat, lon: +lon, tz, pop: +pop, keys });
  }
  rows.sort((a, b) => b.pop - a.pop);
  cache = rows;
  return rows;
}

/** Up to `limit` places whose name starts with (then contains) the query, biggest first. */
export function searchPlaces(query: string, limit = 8, country?: string): Place[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const rows = load().filter((r) => !country || r.country === country);
  const starts: Row[] = [], contains: Row[] = [];
  for (const r of rows) {
    if (r.keys.some((k) => k.startsWith(q))) starts.push(r);
    else if (q.length >= 3 && r.keys.some((k) => k.includes(q))) contains.push(r);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit).map((r) => ({ name: r.name, country: r.country, admin1: r.admin1, lat: r.lat, lon: r.lon, tz: r.tz, pop: r.pop }));
}
