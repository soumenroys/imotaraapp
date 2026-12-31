"use client";
// #334 round 3 "📍 Pick on map" (owner 26 Dec 2026: a clear, DETAILED map — streets, villages and names —
// not big circles per city). A small map of our own over standard street-map pictures (OpenStreetMap,
// whose licence requires the credit line in the corner). Drag to move, + / − or the wheel to zoom,
// tap to drop the pin. The chart uses the pin's own coordinates; our server only names the nearest town
// and its time zone. Nothing is sent anywhere until the person taps.
// The pictures come through OUR server (/api/astro/tile, owner 26 Dec) — the browser never contacts
// OpenStreetMap, so they never see a visitor's IP address or the area being looked at.
// #367 (owner 31 Dec 2026): zoom glides like Google Maps (wheel, pinch, + / −, double-click). No extra picture
// requests: while the map is moving it only re-uses pictures already loaded; new pictures are asked for once
// it comes to rest, and the old ones stay underneath until they arrive.
import { useCallback, useEffect, useRef, useState } from "react";
import { appToken } from "@/lib/astro/inApp";
import { SAT_MAX_Z, satelliteTileUrl, satelliteCopyright, type GoogleLayer } from "@/lib/astro/satellite";

const TILE = 256;
const MIN_Z = 2, MAX_Z = 18;
const GLIDE_MS = 240;

const tileUrl = (z: number, x: number, y: number) => `/api/astro/tile/${z}/${x}/${y}`;

const world = (z: number) => TILE * 2 ** z;
// The map position as a share of the whole world (0–1), the same at every zoom.
const lonToU = (lon: number) => (lon + 180) / 360;
const latToV = (lat: number) => {
  const r = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
};
const uToLon = (u: number) => u * 360 - 180;
const vToLat = (v: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * 180) / Math.PI;
const clampV = (v: number) => Math.max(0, Math.min(1, v));

export interface MapPick { lat: number; lon: number }
interface View { z: number; u: number; v: number }

export default function PlaceMap({ start, zoomStart, pin, onPick, labels, google = null }: {
  start: { lat: number; lon: number };
  zoomStart: number;
  pin: MapPick | null;
  onPick: (p: MapPick) => void;
  labels: { zoomIn: string; zoomOut: string };
  /** Google map / Satellite (owner 27 + 31 Dec 2026): a Google session ⇒ the browser loads Google's pictures; null ⇒ street map. */
  google?: { session: string; layer: GoogleLayer } | null;
}) {
  const maxZ = google ? SAT_MAX_Z : MAX_Z;
  const box = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 600, h: 340 });
  const z0 = Math.max(MIN_Z, Math.min(MAX_Z, zoomStart));
  const [view, setView] = useState<View>(() => ({ z: z0, u: lonToU(start.lon), v: latToV(start.lat) }));
  const viewRef = useRef<View>(view);
  const apply = (next: View) => { viewRef.current = next; setView(next); };
  const levelOf = useCallback((z: number) => Math.max(MIN_Z, Math.min(maxZ, Math.round(z))), [maxZ]);

  // While zooming, pictures stay on the level they were on (`frozen`); afterwards the old level is kept
  // underneath (`backZ`) for a moment so the map never flashes empty.
  const motion = useRef<number | null>(null);
  const [frozen, setFrozen] = useState<number | null>(null);
  const [backZ, setBackZ] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<Set<string>>(() => new Set());
  const begin = useCallback(() => {
    if (motion.current !== null) return;
    motion.current = levelOf(viewRef.current.z);
    setFrozen(motion.current);
  }, [levelOf]);
  const end = useCallback(() => {
    const was = motion.current;
    motion.current = null;
    setFrozen(null);
    if (was !== null && was !== levelOf(viewRef.current.z)) setBackZ(was);
  }, [levelOf]);
  useEffect(() => {
    if (backZ === null) return;
    const id = window.setTimeout(() => setBackZ(null), 2500);
    return () => window.clearTimeout(id);
  }, [backZ]);

  const anim = useRef<number | null>(null);
  const animTarget = useRef<number | null>(null);
  const stopGlide = () => { if (anim.current !== null) cancelAnimationFrame(anim.current); anim.current = null; animTarget.current = null; };
  useEffect(() => () => { if (anim.current !== null) cancelAnimationFrame(anim.current); }, []);

  /** Glide to zoom `target`, keeping the point under `at` (or the centre) still. */
  const glideTo = useCallback((target: number, at?: { x: number; y: number }) => {
    target = Math.max(MIN_Z, Math.min(maxZ, target));
    if (anim.current !== null) cancelAnimationFrame(anim.current);
    const from = viewRef.current;
    if (Math.abs(target - from.z) < 1e-3) { anim.current = null; animTarget.current = null; return; }
    begin();
    animTarget.current = target;
    const dx = at ? at.x - size.w / 2 : 0, dy = at ? at.y - size.h / 2 : 0;
    const aU = from.u + dx / world(from.z), aV = from.v + dy / world(from.z);
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / GLIDE_MS), e = 1 - (1 - k) ** 3;
      const z = from.z + (target - from.z) * e;
      apply({ z, u: aU - dx / world(z), v: clampV(aV - dy / world(z)) });
      if (k < 1) anim.current = requestAnimationFrame(step);
      else { anim.current = null; animTarget.current = null; end(); }
    };
    anim.current = requestAnimationFrame(step);
  }, [maxZ, size.w, size.h, begin, end]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Mouse wheel: one notch = one glide step. Touchpad: follows the fingers continuously.
  const wheelIdle = useRef<number | null>(null);
  const onWheel = useRef<(e: WheelEvent) => void>(() => {});
  useEffect(() => {
    onWheel.current = (e: WheelEvent) => {
      const r = box.current!.getBoundingClientRect();
      const at = { x: e.clientX - r.left, y: e.clientY - r.top };
      const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY;
      if (Math.abs(dy) >= 50 && !e.ctrlKey) {
        const base = animTarget.current ?? viewRef.current.z;
        glideTo(dy < 0 ? Math.floor(base + 1e-6) + 1 : Math.ceil(base - 1e-6) - 1, at);
        return;
      }
      stopGlide();
      begin();
      const cur = viewRef.current;
      const z = Math.max(MIN_Z, Math.min(maxZ, cur.z - dy * (e.ctrlKey ? 0.02 : 0.008)));
      const ddx = at.x - size.w / 2, ddy = at.y - size.h / 2;
      const aU = cur.u + ddx / world(cur.z), aV = cur.v + ddy / world(cur.z);
      apply({ z, u: aU - ddx / world(z), v: clampV(aV - ddy / world(z)) });
      if (wheelIdle.current !== null) window.clearTimeout(wheelIdle.current);
      wheelIdle.current = window.setTimeout(() => { wheelIdle.current = null; end(); }, 220);
    };
  });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const h = (e: WheelEvent) => { e.preventDefault(); onWheel.current(e); };
    el.addEventListener("wheel", h, { passive: false });
    return () => { el.removeEventListener("wheel", h); if (wheelIdle.current !== null) window.clearTimeout(wheelIdle.current); };
  }, []);

  const drag = useRef<{ x: number; y: number; u: number; v: number; moved: boolean } | null>(null);
  // Two-finger pinch (owner 26 Dec 2026): fingers on the map, and the pinch that started with two of them.
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d0: number; z0: number; aU: number; aV: number } | null>(null);
  const pinched = useRef(false); // a pinch never drops the pin when the fingers lift
  const spread = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const middle = () => {
    const [a, b] = [...fingers.current.values()];
    const r = box.current!.getBoundingClientRect();
    return { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
  };

  const tz = frozen ?? levelOf(view.z);
  const W = world(view.z);
  const left = view.u * W - size.w / 2, top = view.v * W - size.h / 2;
  const kind = google ? (google.layer === "roadmap" ? "g" : "s") : "m";
  const layerTiles = (lz: number, onlyLoaded: boolean) => {
    const out: { key: string; src: string; l: number; t: number; w: number; h: number }[] = [];
    if (lz > maxZ) return out;
    const ts = TILE * 2 ** (view.z - lz), n = 2 ** lz;
    for (let ty = Math.floor(top / ts); ty <= Math.floor((top + size.h) / ts); ty++) {
      if (ty < 0 || ty >= n) continue;
      for (let tx = Math.floor(left / ts); tx <= Math.floor((left + size.w) / ts); tx++) {
        const wx = ((tx % n) + n) % n;
        const src = google ? satelliteTileUrl(google.session, lz, wx, ty) : tileUrl(lz, wx, ty);
        if (onlyLoaded && !loaded.has(src)) continue;
        // Whole pixels on both edges ⇒ no hairline gaps between pictures at in-between zooms.
        const l = Math.round(tx * ts - left), t = Math.round(ty * ts - top);
        out.push({ key: `${kind}${lz}/${tx}/${ty}`, src, l, t, w: Math.round((tx + 1) * ts - left) - l, h: Math.round((ty + 1) * ts - top) - t });
      }
    }
    return out;
  };
  // Back layer first (underneath), then the current one. Same keys ⇒ a picture moving between them is kept, not re-fetched.
  const tiles = [
    ...(backZ !== null && backZ !== tz ? layerTiles(backZ, true) : []),
    ...layerTiles(tz, frozen !== null),
  ];
  const markLoaded = useCallback((src: string) => setLoaded((s) => (s.has(src) ? s : new Set(s).add(src))), []);

  // Back to the street map from a closer Google zoom ⇒ glide out to the street map's closest zoom.
  useEffect(() => { if (view.z > maxZ + 1e-3 && anim.current === null) { const id = window.setTimeout(() => glideTo(maxZ), 0); return () => window.clearTimeout(id); } }, [view.z, maxZ, glideTo]);
  // Google asks for the copyright text of the area in view (asked again after the map settles).
  const [copyright, setCopyright] = useState("");
  const north = vToLat(top / W), south = vToLat((top + size.h) / W), west = uToLon(left / W), east = uToLon((left + size.w) / W);
  const gSession = google?.session ?? null;
  useEffect(() => {
    if (!gSession || frozen !== null) return;
    let live = true;
    const id = window.setTimeout(() => {
      void satelliteCopyright(gSession, tz, { north, south, east: Math.min(180, east), west: Math.max(-180, west) }).then((c) => { if (live) setCopyright(c); });
    }, 400);
    return () => { live = false; window.clearTimeout(id); };
  }, [gSession, tz, frozen, north, south, east, west]);
  const pinPos = pin ? { l: lonToU(pin.lon) * W - left, t: latToV(pin.lat) * W - top } : null;

  return (
    <div className="relative h-full">
      <div ref={box} data-testid="place-map" data-zoom={view.z.toFixed(2)}
        className="relative h-full w-full touch-none select-none overflow-hidden rounded-xl border border-zinc-500/40 bg-[#e8eef3]"
        style={{ cursor: "crosshair" }}
        onPointerDown={(e) => {
          try { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (fingers.current.size === 2) {
            drag.current = null; pinched.current = true; stopGlide(); begin();
            const cur = viewRef.current, m = middle();
            pinch.current = { d0: spread(), z0: cur.z, aU: cur.u + (m.x - size.w / 2) / world(cur.z), aV: cur.v + (m.y - size.h / 2) / world(cur.z) };
            return;
          }
          if (fingers.current.size === 1) pinched.current = false;
          stopGlide(); if (motion.current !== null) end();
          drag.current = { x: e.clientX, y: e.clientY, u: view.u, v: view.v, moved: false };
        }}
        onPointerMove={(e) => {
          if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const p = pinch.current;
          if (p && fingers.current.size === 2 && box.current) {
            // Follows the fingers: spread = zoom, moving both fingers = move the map.
            const z = Math.max(MIN_Z, Math.min(maxZ, p.z0 + Math.log2(Math.max(0.01, spread() / Math.max(1, p.d0)))));
            const m = middle();
            apply({ z, u: p.aU - (m.x - size.w / 2) / world(z), v: clampV(p.aV - (m.y - size.h / 2) / world(z)) });
            return;
          }
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
          if (d.moved) apply({ z: view.z, u: d.u - dx / W, v: clampV(d.v - dy / W) });
        }}
        onPointerUp={(e) => {
          fingers.current.delete(e.pointerId);
          if (fingers.current.size < 2 && pinch.current) { pinch.current = null; end(); }
          const d = drag.current; drag.current = null;
          if (!d || d.moved || pinched.current || !box.current) return;
          const r = box.current.getBoundingClientRect();
          let lon = uToLon((left + (e.clientX - r.left)) / W); lon = ((((lon + 180) % 360) + 360) % 360) - 180;
          onPick({ lat: +vToLat((top + (e.clientY - r.top)) / W).toFixed(5), lon: +lon.toFixed(5) });
        }}
        onPointerCancel={(e) => { fingers.current.delete(e.pointerId); if (pinch.current) { pinch.current = null; end(); } drag.current = null; }}
        onDoubleClick={(e) => { const r = box.current!.getBoundingClientRect(); glideTo(Math.floor((animTarget.current ?? view.z) + 1e-6) + 1, { x: e.clientX - r.left, y: e.clientY - r.top }); }}
      >
        {tiles.map((t) => (
          <TileImg key={t.key} src={t.src} l={t.l} t={t.t} w={t.w} h={t.h} external={Boolean(google)} onLoaded={markLoaded} />
        ))}
        {pinPos && <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-full text-3xl drop-shadow" style={{ left: pinPos.l, top: pinPos.t }} aria-hidden>📍</span>}
        <div className="absolute end-2 top-2 flex flex-col overflow-hidden rounded-lg border border-zinc-400/60 bg-white/90 text-lg text-zinc-800 shadow">
          <button type="button" aria-label={labels.zoomIn} data-testid="map-zoom-in" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
            onClick={() => glideTo(Math.floor((animTarget.current ?? view.z) + 1e-6) + 1)} className="h-9 w-9 border-b border-zinc-300 hover:bg-zinc-100">+</button>
          <button type="button" aria-label={labels.zoomOut} data-testid="map-zoom-out" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
            onClick={() => glideTo(Math.ceil((animTarget.current ?? view.z) - 1e-6) - 1)} className="h-9 w-9 hover:bg-zinc-100">−</button>
        </div>
        {google ? (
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
function TileImg({ src, l, t, w, h, external = false, onLoaded }: { src: string; l: number; t: number; w: number; h: number; external?: boolean; onLoaded: (src: string) => void }) {
  // Google's pictures come straight from Google — never with our app sign-in.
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
  // referrerPolicy: the key only works on imotara.com pages, so Google must see our site's address (origin only).
  // eslint-disable-next-line @next/next/no-img-element -- map pictures: plain images, positioned by hand
  return <img src={url} alt="" draggable={false} width={TILE} height={TILE} referrerPolicy={external ? "origin" : undefined} onLoad={() => onLoaded(src)}
    className="pointer-events-none absolute max-w-none" style={{ left: l, top: t, width: w, height: h }} />;
}
