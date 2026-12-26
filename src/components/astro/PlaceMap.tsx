"use client";
// #334 round 3 "📍 Pick on map" (owner 26 Dec 2026: a clear, DETAILED map — streets, villages and names —
// not big circles per city). A small map of our own over standard street-map pictures (OpenStreetMap,
// whose licence requires the credit line in the corner). Drag to move, + / − or the wheel to zoom,
// tap to drop the pin. The chart uses the pin's own coordinates; our server only names the nearest town
// and its time zone. Nothing is sent anywhere until the person taps.
// The pictures come through OUR server (/api/astro/tile, owner 26 Dec) — the browser never contacts
// OpenStreetMap, so they never see a visitor's IP address or the area being looked at.
import { useCallback, useEffect, useRef, useState } from "react";
import { appToken } from "@/lib/astro/inApp";
import { SAT_MAX_Z, satelliteTileUrl, satelliteCopyright } from "@/lib/astro/satellite";

const TILE = 256;
const MIN_Z = 2, MAX_Z = 18;

const tileUrl = (z: number, x: number, y: number) => `/api/astro/tile/${z}/${x}/${y}`;

const world = (z: number) => TILE * 2 ** z;
const lonToX = (lon: number, z: number) => ((lon + 180) / 360) * world(z);
const latToY = (lat: number, z: number) => {
  const r = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * world(z);
};
const xToLon = (x: number, z: number) => (x / world(z)) * 360 - 180;
const yToLat = (y: number, z: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / world(z)))) * 180) / Math.PI;

export interface MapPick { lat: number; lon: number }

export default function PlaceMap({ start, zoomStart, pin, onPick, labels, satSession = null }: {
  start: { lat: number; lon: number };
  zoomStart: number;
  pin: MapPick | null;
  onPick: (p: MapPick) => void;
  labels: { zoomIn: string; zoomOut: string };
  /** Satellite (owner 27 Dec 2026): a Google session ⇒ the browser loads Google's pictures; null ⇒ street map. */
  satSession?: string | null;
}) {
  const maxZ = satSession ? SAT_MAX_Z : MAX_Z;
  const box = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 600, h: 340 });
  const [z, setZ] = useState(Math.max(MIN_Z, Math.min(MAX_Z, zoomStart)));
  // The map centre in world pixels at zoom z.
  const [c, setC] = useState(() => ({ x: lonToX(start.lon, zoomStart), y: latToY(start.lat, zoomStart) }));
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  // Two-finger pinch (owner 26 Dec 2026): fingers on the map, and the pinch that started with two of them.
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d0: number; z0: number } | null>(null);
  const pinched = useRef(false); // a pinch never drops the pin when the fingers lift
  const spread = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const zoomTo = useCallback((nz: number, at?: { x: number; y: number }) => {
    nz = Math.max(MIN_Z, Math.min(maxZ, nz));
    if (nz === z) return;
    // Keep the point under the cursor (or the centre) still while zooming.
    const ax = at ? c.x - size.w / 2 + at.x : c.x, ay = at ? c.y - size.h / 2 + at.y : c.y;
    const k = 2 ** (nz - z);
    setC({ x: ax * k - (ax - c.x), y: ay * k - (ay - c.y) });
    setZ(nz);
  }, [z, c.x, c.y, size.w, size.h, maxZ]);

  const left = c.x - size.w / 2, top = c.y - size.h / 2;
  const n = 2 ** z;
  const tiles: { key: string; src: string; l: number; t: number }[] = [];
  // z above this layer's closest zoom (just switched back from Satellite) ⇒ no pictures until it steps out.
  if (z <= maxZ) for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + size.h) / TILE); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + size.w) / TILE); tx++) {
      const wx = ((tx % n) + n) % n;
      tiles.push({ key: `${satSession ? "s" : "m"}${z}/${tx}/${ty}`, src: satSession ? satelliteTileUrl(satSession, z, wx, ty) : tileUrl(z, wx, ty), l: tx * TILE - left, t: ty * TILE - top });
    }
  }
  // Back to the street map from a closer satellite zoom ⇒ step out to the street map's closest zoom.
  useEffect(() => { if (z > maxZ) { const id = window.setTimeout(() => zoomTo(maxZ), 0); return () => window.clearTimeout(id); } }, [z, maxZ, zoomTo]);
  // Google asks for the copyright text of the area in view (asked again after the map settles).
  const [copyright, setCopyright] = useState("");
  const north = yToLat(top, z), south = yToLat(top + size.h, z), west = xToLon(left, z), east = xToLon(left + size.w, z);
  useEffect(() => {
    if (!satSession) return;
    let live = true;
    const id = window.setTimeout(() => {
      void satelliteCopyright(satSession, z, { north, south, east: Math.min(180, east), west: Math.max(-180, west) }).then((c) => { if (live) setCopyright(c); });
    }, 400);
    return () => { live = false; window.clearTimeout(id); };
  }, [satSession, z, north, south, east, west]);
  const pinPos = pin ? { l: lonToX(pin.lon, z) - left, t: latToY(pin.lat, z) - top } : null;

  return (
    <div className="relative h-full">
      <div ref={box} data-testid="place-map"
        className="relative h-full w-full touch-none select-none overflow-hidden rounded-xl border border-zinc-500/40 bg-[#e8eef3]"
        style={{ cursor: "crosshair" }}
        onPointerDown={(e) => {
          try { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (fingers.current.size === 2) { drag.current = null; pinched.current = true; pinch.current = { d0: spread(), z0: z }; return; }
          if (fingers.current.size === 1) pinched.current = false;
          drag.current = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, moved: false };
        }}
        onPointerMove={(e) => {
          if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const p = pinch.current;
          if (p && fingers.current.size === 2 && box.current) {
            const want = p.z0 + Math.round(Math.log2(Math.max(0.01, spread() / Math.max(1, p.d0))));
            if (want !== z) {
              const [a, b] = [...fingers.current.values()];
              const r = box.current.getBoundingClientRect();
              zoomTo(want, { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top });
            }
            return;
          }
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
          if (d.moved) setC({ x: d.cx - dx, y: Math.max(0, Math.min(world(z), d.cy - dy)) });
        }}
        onPointerUp={(e) => {
          fingers.current.delete(e.pointerId);
          if (fingers.current.size < 2) pinch.current = null;
          const d = drag.current; drag.current = null;
          if (!d || d.moved || pinched.current || !box.current) return;
          const r = box.current.getBoundingClientRect();
          const px = left + (e.clientX - r.left), py = top + (e.clientY - r.top);
          let lon = xToLon(px, z); lon = ((((lon + 180) % 360) + 360) % 360) - 180;
          onPick({ lat: +yToLat(py, z).toFixed(5), lon: +lon.toFixed(5) });
        }}
        onPointerCancel={(e) => { fingers.current.delete(e.pointerId); pinch.current = null; drag.current = null; }}
        onWheel={(e) => { const r = box.current!.getBoundingClientRect(); zoomTo(z + (e.deltaY < 0 ? 1 : -1), { x: e.clientX - r.left, y: e.clientY - r.top }); }}
        onDoubleClick={(e) => { const r = box.current!.getBoundingClientRect(); zoomTo(z + 1, { x: e.clientX - r.left, y: e.clientY - r.top }); }}
      >
        {tiles.map((t) => (
          <TileImg key={t.key} src={t.src} l={t.l} t={t.t} external={Boolean(satSession)} />
        ))}
        {pinPos && <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-full text-3xl drop-shadow" style={{ left: pinPos.l, top: pinPos.t }} aria-hidden>📍</span>}
        <div className="absolute end-2 top-2 flex flex-col overflow-hidden rounded-lg border border-zinc-400/60 bg-white/90 text-lg text-zinc-800 shadow">
          <button type="button" aria-label={labels.zoomIn} onPointerDown={(e) => e.stopPropagation()} onClick={() => zoomTo(z + 1)} className="h-9 w-9 border-b border-zinc-300 hover:bg-zinc-100">+</button>
          <button type="button" aria-label={labels.zoomOut} onPointerDown={(e) => e.stopPropagation()} onClick={() => zoomTo(z - 1)} className="h-9 w-9 hover:bg-zinc-100">−</button>
        </div>
        {satSession ? (
          <>
            {/* Google's rule: the "Google Maps" mark + the data copyright, not covered by anything else. */}
            <span data-testid="sat-mark" aria-label="Google Maps" className="pointer-events-none absolute bottom-1 start-2 rounded bg-white/85 px-1.5 text-[12px] font-semibold text-zinc-800">Google Maps</span>
            <span data-testid="sat-copyright" className="pointer-events-none absolute bottom-0 end-0 max-w-[70%] truncate bg-white/80 px-1.5 text-[10px] text-zinc-700">{copyright}</span>
          </>
        ) : (
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-0 end-0 bg-white/80 px-1.5 text-[10px] text-zinc-700">© OpenStreetMap contributors · Place data: GeoNames</a>
        )}
      </div>
    </div>
  );
}

/** One map picture. Inside the Android app (no cookies) the picture is fetched with the app's sign-in. */
function TileImg({ src, l, t, external = false }: { src: string; l: number; t: number; external?: boolean }) {
  // Satellite pictures come straight from Google — never with our app sign-in.
  const [url, setUrl] = useState<string | null>(appToken() && !external ? null : src);
  useEffect(() => {
    const tok = appToken();
    if (!tok || external) return;
    let live = true, made = "";
    fetch(src, { headers: { Authorization: `Bearer ${tok}` }, credentials: "omit" })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (b && live) { made = URL.createObjectURL(b); setUrl(made); } })
      .catch(() => {});
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [src, external]);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element -- map pictures: plain images, positioned by hand
  // referrerPolicy: the key only works on imotara.com pages, so Google must see our site's address (origin only).
  return <img src={url} alt="" draggable={false} width={TILE} height={TILE} referrerPolicy={external ? "origin" : undefined} className="pointer-events-none absolute max-w-none" style={{ left: l, top: t }} />;
}
