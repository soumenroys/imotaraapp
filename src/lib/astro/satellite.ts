// #334 (owner 26–27 Dec 2026): "Satellite" on the birthplace map, so people can find their house in a village.
// Owner chose Google's satellite pictures, loaded BY THE BROWSER (Google's documented way) — only after the person
// switches to Satellite; the street map still comes through our server. /privacy says so (owner-approved line).
// Google's rules: a session token per map type, the "Google Maps" mark + the copyright text from the viewport
// call shown on the map, the browser keeps pictures only as Google's cache headers allow (we store nothing).
// The key is a PUBLIC browser key, restricted by Google to imotara.com pages and to the Map Tiles API, with a
// daily quota at the India free amount (owner sets it up). No key ⇒ no Satellite switch.

export const SAT_HOST = "https://tile.googleapis.com";
export const SAT_MAX_Z = 20;

export function satelliteKey(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_MAP_TILES_KEY ?? "";
}

// #367 (owner 31 Dec 2026): a second Google layer, "Google map" — Google's ordinary road map (roads, buildings,
// names), far cleaner than the satellite photo. Same Map Tiles API, same billing item ("2D Map Tiles") and the same
// daily quota on the key ⇒ no extra cost. Each map type needs its own session.
export type GoogleLayer = "roadmap" | "satellite";

const STORE: Record<GoogleLayer, string> = { satellite: "imotara.sat.session.v1", roadmap: "imotara.road.session.v1" };
const BODY: Record<GoogleLayer, (lang: string) => Record<string, unknown>> = {
  // Satellite + road/place labels on top (Google's "hybrid"); region IN: India's official borders.
  satellite: (lang) => ({ mapType: "satellite", language: lang || "en", region: "IN", layerTypes: ["layerRoadmap"], overlay: false }),
  roadmap: (lang) => ({ mapType: "roadmap", language: lang || "en", region: "IN" }),
};

/** A session token (valid ~2 weeks; kept on this device, renewed a day early). Null on any failure. */
export async function satelliteSession(lang: string): Promise<string | null> {
  return googleSession("satellite", lang);
}

export async function googleSession(layer: GoogleLayer, lang: string): Promise<string | null> {
  const key = satelliteKey();
  if (!key) return null;
  const STORE_KEY = STORE[layer];
  try {
    const kept = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "null") as { s: string; exp: number; lang: string } | null;
    if (kept && kept.lang === lang && kept.exp - 86_400_000 > Date.now()) return kept.s;
  } catch { /* storage blocked or bad value */ }
  try {
    const res = await fetch(`${SAT_HOST}/v1/createSession?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(BODY[layer](lang)),
      credentials: "omit",
      referrerPolicy: "origin",
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { session?: string; expiry?: string };
    if (!j.session) return null;
    const exp = Number(j.expiry) * 1000 || Date.now() + 7 * 86_400_000;
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify({ s: j.session, exp, lang })); } catch { /* blocked */ }
    return j.session;
  } catch { return null; }
}

export function satelliteTileUrl(session: string, z: number, x: number, y: number): string {
  return `${SAT_HOST}/v1/2dtiles/${z}/${x}/${y}?session=${encodeURIComponent(session)}&key=${encodeURIComponent(satelliteKey())}`;
}

/** The copyright text Google asks us to show for the area in view (not billed). "" on failure. */
export async function satelliteCopyright(session: string, z: number, b: { north: number; south: number; east: number; west: number }): Promise<string> {
  try {
    const q = new URLSearchParams({ session, key: satelliteKey(), zoom: String(z), north: b.north.toFixed(5), south: b.south.toFixed(5), east: b.east.toFixed(5), west: b.west.toFixed(5) });
    const res = await fetch(`${SAT_HOST}/tile/v1/viewport?${q}`, { credentials: "omit", referrerPolicy: "origin" });
    if (!res.ok) return "";
    const j = (await res.json()) as { copyright?: string };
    return String(j.copyright ?? "");
  } catch { return ""; }
}
