"use client";
// #334 "Your stars" birth details — round 3 (owner 26 Dec 2026, approved mock-up):
//  ① (removed 31 Dec 2026, #362: Your stars follows the one Imotara language — 🌐 button on the page),
//  ③ ≈238,000 places worldwide + "📍 Pick on map" (detailed street map, the pin's own coordinates),
//  ④ birth time: exact · roughly (part of the day, the middle is used) · don't know — and
//    "Help me narrow the time": 2–5 life moments picked from a list → the best-fitting time (estimated).
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import type { Chart } from "@/lib/astro/chart";
import type { StarsStrings } from "@/lib/astro/strings";
import { peopleStrings } from "@/lib/astro/peopleStrings";
import type { Round3Strings, WindowKey, EventKey, SignKey } from "@/lib/astro/strings3";
import { signNameOf } from "@/lib/astro/signNames";
import { mapStrings } from "@/lib/astro/mapStrings";
import { satelliteKey, googleSession, type GoogleLayer } from "@/lib/astro/satellite";
import { parseCoords } from "@/lib/astro/coords";

// iPhone/iPad (Safari or the app's in-app page) — the only place the empty date/time box is blank.
const noSubscribe = () => () => {};
function isIOSDevice(): boolean {
  const n = navigator;
  return /iP(hone|ad|od)/.test(n.userAgent) || (n.platform === "MacIntel" && n.maxTouchPoints > 1);
}

const PlaceMap = dynamic(() => import("@/components/astro/PlaceMap"), { ssr: false });

export type TimeMode = "exact" | "rough" | "unknown" | "estimated";
export interface Place { name: string; country: string; near?: string; lat: number; lon: number; tz: string; pop?: number }
export interface Profile {
  birth_date: string; birth_time: string | null; time_known: boolean; place_name: string; country: string | null;
  lat: number; lon: number; tz: string; lang?: string | null; time_mode?: TimeMode | null; time_window?: WindowKey | null;
  /** a saved person's name (owner 31 Dec 2026); "Me" has none */
  label?: string | null;
}
export interface RisingRange { sign: string; from: string; to: string }
export interface TimeInfo { mode: TimeMode; window: WindowKey | null; ranges: { vedic: RisingRange[]; western: RisingRange[] } | null }
export interface SavedPayload { person?: string | null; profile: Profile; chart: Chart; dashaNow: { maha: string; antar: string; until: string } | null; timeInfo?: TimeInfo }

const WINDOWS: { key: WindowKey; icon: string; span: string }[] = [
  { key: "latenight", icon: "🌌", span: "0–4" }, { key: "early", icon: "🌄", span: "4–8" }, { key: "morning", icon: "☀️", span: "8–12" },
  { key: "afternoon", icon: "🌞", span: "12–16" }, { key: "evening", icon: "🌇", span: "16–20" }, { key: "night", icon: "🌙", span: "20–24" },
];
const EVENTS: { key: EventKey; icon: string }[] = [
  { key: "marriage", icon: "💍" }, { key: "class10", icon: "🎓" }, { key: "class12", icon: "📘" }, { key: "graduation", icon: "🎓" },
  { key: "firstJob", icon: "💼" }, { key: "promotion", icon: "📈" }, { key: "child", icon: "👶" }, { key: "moved", icon: "🏠" },
  { key: "abroad", icon: "✈️" }, { key: "fatherLoss", icon: "🕯️" }, { key: "motherLoss", icon: "🕯️" }, { key: "illness", icon: "🏥" },
  { key: "home", icon: "🏡" }, { key: "other", icon: "✏️" },
];
const MID: Record<WindowKey, string> = { latenight: "02:00", early: "06:00", morning: "10:00", afternoon: "14:00", evening: "18:00", night: "22:00" };

function countryName(cc: string, lang: string): string {
  try { return new Intl.DisplayNames([lang, "en"], { type: "region" }).of(cc) ?? cc; } catch { return cc; }
}
function monthNames(lang: string): string[] {
  return Array.from({ length: 12 }, (_, i) => { try { return new Date(Date.UTC(2020, i, 15)).toLocaleDateString(lang, { month: "short", timeZone: "UTC" }); } catch { return String(i + 1); } });
}

export default function BirthForm({ t, t3, lang, initial, headers, onSaved, onCancel, who = null }: {
  t: StarsStrings; t3: Round3Strings; lang: string; initial: Profile | null;
  headers: () => Promise<Record<string, string>>;
  onSaved: (j: SavedPayload) => void; onCancel?: () => void;
  /** Saved people (owner 31 Dec 2026): null = "Me" (as before) · "new" = add a person · an id = edit that person. */
  who?: string | null;
}) {
  const other = who !== null; // someone else's chart: needs a name, shows the permission note
  const tp = peopleStrings(lang);
  const [personName, setPersonName] = useState(initial?.label ?? "");
  const initialMode: TimeMode = initial?.time_mode ?? (initial ? (initial.time_known ? "exact" : "unknown") : "exact");
  const [date, setDate] = useState(initial?.birth_date ?? "");
  const [time, setTime] = useState(initial?.birth_time?.slice(0, 5) ?? "");
  const [mode, setMode] = useState<TimeMode>(initialMode);
  const [win, setWin] = useState<WindowKey | null>(initial?.time_window ?? null);
  const [query, setQuery] = useState(initial?.place_name ?? "");
  const [place, setPlace] = useState<Place | null>(initial ? { name: initial.place_name, country: initial.country ?? "", lat: initial.lat, lon: initial.lon, tz: initial.tz } : null);
  const [options, setOptions] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [ranges, setRanges] = useState<RisingRange[] | null>(null);
  const [showRectify, setShowRectify] = useState(false);

  // Place search on our own server.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || (place && q === place.name)) { const id = window.setTimeout(() => setOptions([]), 0); return () => window.clearTimeout(id); }
    const id = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/astro/places?q=${encodeURIComponent(q)}`, { headers: await headers() });
        const j = await res.json().catch(() => ({}));
        setOptions(Array.isArray(j.places) ? j.places : []);
      } catch { setOptions([]); }
    }, 250);
    return () => window.clearTimeout(id);
  }, [query, place, headers]);

  // Rough time ⇒ which rising signs are possible in that part of the day (calculated on our server).
  const windowForRanges = mode === "rough" || mode === "estimated" ? win : null;
  useEffect(() => {
    if (!windowForRanges || !date || !place) { const id = window.setTimeout(() => setRanges(null), 0); return () => window.clearTimeout(id); }
    let gone = false;
    const id = window.setTimeout(async () => {
      try {
        const qs = new URLSearchParams({ date, lat: String(place.lat), lon: String(place.lon), tz: place.tz, window: windowForRanges });
        const res = await fetch(`/api/astro/rectify?${qs}`, { headers: await headers() });
        const j = await res.json().catch(() => ({}));
        if (!gone) setRanges(res.ok && Array.isArray(j.vedic) ? j.vedic : null);
      } catch { if (!gone) setRanges(null); }
    }, 200);
    return () => { gone = true; window.clearTimeout(id); };
  }, [windowForRanges, date, place, headers]);

  const save = async () => {
    setErr(null);
    if (!place) { setErr(t.placeHint); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/astro/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...(await headers()) },
        body: JSON.stringify({
          birthDate: date, birthTime: mode === "exact" || mode === "estimated" ? time : null, timeMode: mode, timeWindow: win,
          timeKnown: mode !== "unknown", lang: null, // #362: Stars follows the one Imotara language
          placeName: place.name, country: place.country, lat: place.lat, lon: place.lon, tz: place.tz,
          ...(who === "new" ? { newPerson: true, label: personName } : who ? { person: who, label: personName } : {}),
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.profile) onSaved(j); else setErr(j.error ?? t.askFailed);
    } finally { setBusy(false); }
  };

  const label = "mb-1 mt-3 block text-xs text-zinc-400";
  const input = "h-11 w-full rounded-xl border border-zinc-500/40 bg-black/25 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-400";
  // iPhone Safari draws date/time boxes wider than the card, taller, and blank when empty (owner 28 Dec):
  // imotara-dt (globals.css) keeps them inside, 44 px like the other boxes, and shows a hint on iPhone only.
  // iPhone/iPad only (incl. the app's in-app page): other browsers already draw their own empty hint.
  const isIOS = useSyncExternalStore(noSubscribe, isIOSDevice, () => false);
  const dtInput = `${input} imotara-dt block min-w-0 max-w-full appearance-none`;
  // one even row of three (owner 28 Dec): same words, equal boxes; long words wrap inside their own box.
  const pill = (on: boolean) => `border-s border-zinc-500/30 px-1.5 py-2 text-center text-[13px] leading-tight first:border-s-0 ${on ? "bg-violet-500/25 font-semibold text-violet-900 dark:text-violet-100" : "text-zinc-300 hover:bg-white/5"}`;
  const pillMode = mode === "estimated" ? (win ? "rough" : "unknown") : mode;
  const ready = Boolean((!other || personName.trim()) && date && place && (mode === "unknown" || (mode === "rough" && win) || ((mode === "exact" || mode === "estimated") && time)));
  const signsText = ranges?.map((r) => signNameOf(r.sign, lang)).join(" · ") ?? "";

  return (
    <form className="imotara-glass-soft rounded-2xl p-4" onSubmit={(e) => { e.preventDefault(); void save(); }} data-testid="birth-form">
      {who === "new" && <h2 className="text-lg font-semibold text-zinc-100">＋ {tp.addTitle}</h2>}
      {other && <>
        <label className={label} htmlFor="who-name">{tp.nameLabel}</label>
        <input id="who-name" data-testid="person-label" value={personName} maxLength={40} placeholder={tp.nameHint} autoComplete="off"
          onChange={(e) => setPersonName(e.target.value)} className={input} />
      </>}
      <label className={label} htmlFor="dob">{t.dob}</label>
      <div className="relative">
        <input id="dob" type="date" required value={date} max={new Date().toISOString().slice(0, 10)} min="1800-01-01" onChange={(e) => setDate(e.target.value)} className={dtInput} />
        {isIOS && !date && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-zinc-500">📅&nbsp; dd / mm / yyyy</span>}
      </div>

      {/* ③ birthplace: search + map */}
      <label className={label} htmlFor="pob">{t.place}</label>
      <input id="pob" value={query} placeholder={t.placeHint} autoComplete="off" onChange={(e) => { setQuery(e.target.value); setPlace(null); }} className={input} />
      <button type="button" onClick={() => setShowMap(true)} className="mt-1.5 rounded-lg px-1 py-0.5 text-sm font-semibold text-violet-700 hover:underline dark:text-violet-300">📍 {t3.pickOnMap}</button>
      {options.length > 0 && (
        <ul className="mt-1 overflow-hidden rounded-xl border border-zinc-500/40" role="listbox">
          {options.map((o) => (
            <li key={`${o.name}-${o.lat}-${o.lon}`}>
              <button type="button" onClick={() => { setPlace(o); setQuery(o.name); setOptions([]); }}
                className="flex w-full justify-between gap-2 border-b border-zinc-500/20 px-3 py-2 text-start text-sm text-zinc-100 hover:bg-indigo-500/20">
                <span>{o.name}{o.near ? <span className="text-zinc-400"> · {o.near}</span> : null}, {countryName(o.country, lang)}</span>
                <span className="shrink-0 text-[11px] text-zinc-500">{o.tz}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {place && <p className="mt-1 text-[11px] text-zinc-500">📍 {place.lat.toFixed(4)}, {place.lon.toFixed(4)} · {place.tz}</p>}
      {showMap && (
        <MapPicker t3={t3} lang={lang} place={place} headers={headers}
          onUse={(p) => { setPlace(p); setQuery(p.name); setOptions([]); setShowMap(false); }} onClose={() => setShowMap(false)} />
      )}

      {/* ④ birth time */}
      <label className={label}>{t.tob}</label>
      <div className="grid grid-cols-3 overflow-hidden rounded-xl border border-zinc-500/40" role="radiogroup">
        <button type="button" role="radio" aria-checked={pillMode === "exact"} onClick={() => setMode("exact")} className={pill(pillMode === "exact")}>{t3.timeExact}</button>
        <button type="button" role="radio" aria-checked={pillMode === "rough"} onClick={() => setMode("rough")} className={pill(pillMode === "rough")}>{t3.timeRough}</button>
        <button type="button" role="radio" aria-checked={pillMode === "unknown"} onClick={() => { setMode("unknown"); setWin(null); }} className={pill(pillMode === "unknown")}>{t3.timeUnknown}</button>
      </div>
      {mode === "exact" && (
        <div className="relative mt-2">
          <input id="tob" type="time" value={time} required onChange={(e) => setTime(e.target.value)} className={dtInput} aria-label={t.tob} />
          {isIOS && !time && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-zinc-500">🕐&nbsp; -- : --</span>}
        </div>
      )}
      {(mode === "rough" || (mode === "estimated" && win)) && (
        <>
          <p className="mb-1 mt-3 text-xs text-zinc-400">{t3.roughWhen}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {WINDOWS.map((w) => (
              <button key={w.key} type="button" onClick={() => { setWin(w.key); setMode("rough"); }} aria-pressed={win === w.key}
                className={`rounded-xl border px-2 py-1.5 text-start text-xs ${win === w.key ? "border-violet-400 bg-violet-500/20 font-semibold text-violet-900 dark:text-violet-100" : "border-zinc-500/40 text-zinc-300"}`}>
                {w.icon} {t3.windows[w.key]}<br /><span className="text-[10px] text-zinc-500">{w.span}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {mode === "rough" && win && (
        <p className="mt-2 rounded-xl border border-teal-400/40 bg-teal-400/10 px-3 py-2 text-xs leading-5 text-teal-900 dark:text-teal-100">
          🕰️ {t3.roughNote(MID[win], signsText || "…")}
        </p>
      )}
      {mode === "unknown" && <p className="mt-2 text-xs leading-5 text-zinc-400">{t.noTimeHint}</p>}
      {mode === "estimated" && (
        <p className="mt-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-xs leading-5 text-emerald-900 dark:text-emerald-100">
          ✅ {time} ({t3.estimatedTag}) · {t3.estimateWarn}
        </p>
      )}
      {(mode === "rough" || mode === "unknown" || mode === "estimated") && date && place && (
        <button type="button" onClick={() => setShowRectify((v) => !v)} aria-expanded={showRectify}
          className="mt-2 rounded-full bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-violet-500">🔍 {t3.narrowTime}</button>
      )}
      {showRectify && date && place && (
        <Rectify t3={t3} lang={lang} date={date} place={place} win={mode === "unknown" ? null : win} ranges={mode === "unknown" ? null : ranges} headers={headers}
          keepLabel={mode === "rough" && win ? MID[win] : null}
          onUse={(tm) => { setTime(tm); setMode("estimated"); setShowRectify(false); }} onKeep={() => setShowRectify(false)} />
      )}

      {err && <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">{err}</p>}
      <button type="submit" disabled={busy || !ready}
        className="mt-4 w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-emerald-400 py-3 font-semibold text-white disabled:opacity-50">
        {other ? tp.makeOther : t.make}
      </button>
      {onCancel && <button type="button" onClick={onCancel} className="mt-2 w-full py-1 text-sm text-zinc-400 hover:text-zinc-200">{t3.cancel}</button>}
      <p className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-xs leading-5 text-emerald-800 dark:text-emerald-200" data-testid="form-privacy">🔒 {other ? tp.permission : t.noNameLine}</p>
      <p className="mt-2 text-xs leading-5 text-zinc-400">{t.keptLine}</p>
    </form>
  );
}

/** The map, on top of the page. The nearest town only names the place; the pin's coordinates make the chart. */
function MapPicker({ t3, lang, place, headers, onUse, onClose }: {
  t3: Round3Strings; lang: string; place: Place | null; headers: () => Promise<Record<string, string>>;
  onUse: (p: Place) => void; onClose: () => void;
}) {
  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(place ? { lat: place.lat, lon: place.lon } : null);
  const [found, setFound] = useState<(Place & { km: number }) | null>(null);
  const [loading, setLoading] = useState(false);
  const start = place ? { lat: place.lat, lon: place.lon } : { lat: 22.5, lon: 80 };
  const pick = async (p: { lat: number; lon: number }) => {
    setPin(p); setFound(null); setLoading(true);
    try {
      const res = await fetch(`/api/astro/places?lat=${p.lat}&lon=${p.lon}`, { headers: await headers() });
      const j = await res.json().catch(() => ({}));
      setFound(res.ok && j.place ? j.place : null);
    } finally { setLoading(false); }
  };
  const use = () => {
    if (!pin || !found) return;
    const name = found.km <= 3 ? found.name : `${found.name} (${pin.lat.toFixed(3)}, ${pin.lon.toFixed(3)})`;
    onUse({ name, country: found.country, near: found.near, lat: pin.lat, lon: pin.lon, tz: found.tz });
  };
  // Owner 26 Dec 2026 (mock-up "Birthplace map — bigger"): opens big; ⛶ fills the whole screen; Esc closes.
  const [full, setFull] = useState(false);
  const ms = mapStrings(lang);
  // Owner 27 Dec 2026: Map | Satellite (Google's pictures, loaded by the browser only after this switch).
  // #367 (owner 31 Dec 2026, mock-up A): Map | Google map (Google's clean road map) | Satellite.
  const satOn = Boolean(satelliteKey());
  const [google, setGoogle] = useState<{ session: string; layer: GoogleLayer } | null>(null);
  const [gBusy, setGBusy] = useState<GoogleLayer | null>(null);
  const chooseLayer = async (want: GoogleLayer | null) => {
    if (!want) { setGoogle(null); return; }
    setGBusy(want);
    try { const s = await googleSession(want, lang); setGoogle(s ? { session: s, layer: want } : null); } finally { setGBusy(null); }
  };
  // #367: paste coordinates copied from Google Maps ⇒ the pin goes exactly there and the map moves to it.
  const [paste, setPaste] = useState("");
  const [pasteBad, setPasteBad] = useState(false);
  const [mapAt, setMapAt] = useState({ start, z: place ? 14 : 4, n: 0 });
  const placePasted = (text: string) => {
    const c = parseCoords(text);
    setPasteBad(!c);
    if (!c) return;
    setMapAt((m) => ({ start: c, z: 17, n: m.n + 1 }));
    void pick(c);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // Drawn on the page body: the form's glass background would otherwise trap a fixed layer inside it.
  return createPortal(
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 ${full ? "p-0" : "p-3"}`} role="dialog" aria-modal="true" aria-label={t3.mapTitle}>
      <div data-testid="map-dialog" data-full={full ? "1" : "0"}
        className={`flex flex-col bg-white p-3 text-zinc-800 shadow-xl dark:bg-zinc-900 dark:text-zinc-100 ${full ? "h-full w-full" : "h-[92vh] w-full max-w-5xl rounded-2xl"}`}>
        <div className="mb-1 flex items-start justify-between gap-2">
          <p className="font-semibold">📍 {t3.mapTitle}</p>
          <div className="flex shrink-0 gap-1">
            <button type="button" data-testid="map-full" onClick={() => setFull((f) => !f)}
              className="rounded-lg border border-zinc-400/60 px-2 py-1 text-xs font-semibold">{full ? `↙ ${ms.exitFull}` : `⛶ ${ms.full}`}</button>
            <button type="button" onClick={onClose} aria-label={t3.cancel} className="rounded-lg border border-zinc-400/60 px-2 py-1 text-xs">✕</button>
          </div>
        </div>
        <p className="mb-2 text-xs text-zinc-500">{t3.mapHint}</p>
        <form className="mb-2 flex gap-2" data-testid="map-paste" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); placePasted(paste); }}>
          {/* stopPropagation: React passes events from this on-top layer up to the birth form — never save it from here. */}
          <input type="text" inputMode="text" value={paste} aria-label={ms.pastePlaceholder} placeholder={ms.pastePlaceholder} data-testid="map-paste-input"
            onChange={(e) => { setPaste(e.target.value); if (pasteBad) setPasteBad(false); }}
            onPaste={(e) => { const t = e.clipboardData.getData("text"); if (parseCoords(t)) { e.preventDefault(); setPaste(t.trim()); placePasted(t); } }}
            className="min-w-0 flex-1 rounded-lg border border-zinc-400/60 bg-transparent px-2.5 py-1.5 text-sm" />
          <button type="submit" disabled={!paste.trim()} data-testid="map-paste-go" className="shrink-0 rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{ms.pasteGo}</button>
        </form>
        {pasteBad && <p className="-mt-1 mb-2 text-xs text-rose-700 dark:text-rose-300" role="alert" data-testid="map-paste-bad">{ms.pasteBad}</p>}
        <div className="relative min-h-[260px] flex-1">
          <PlaceMap key={mapAt.n} start={mapAt.start} zoomStart={mapAt.z} pin={pin} onPick={(p) => void pick(p)} labels={{ zoomIn: t3.zoomIn, zoomOut: t3.zoomOut }} google={google} />
          {satOn && (
            <div className="absolute bottom-7 start-2 z-10 flex overflow-hidden rounded-lg border border-zinc-400/60 bg-white text-xs font-semibold text-zinc-800 shadow" role="group" data-testid="map-layer">
              <button type="button" aria-pressed={!google} onClick={() => void chooseLayer(null)} className={`px-2.5 py-1.5 ${!google ? "bg-violet-600 text-white" : ""}`}>{ms.street}</button>
              {(["roadmap", "satellite"] as const).map((l) => {
                const on = google?.layer === l;
                return (
                  <button key={l} type="button" aria-pressed={on} disabled={gBusy !== null} onClick={() => void chooseLayer(l)} data-testid={l === "roadmap" ? "map-google" : "map-satellite"}
                    className={`border-s border-zinc-300 px-2.5 py-1.5 disabled:opacity-60 ${on ? "bg-violet-600 text-white" : ""}`}>{gBusy === l ? "…" : l === "roadmap" ? ms.google : ms.satellite}</button>
                );
              })}
            </div>
          )}
        </div>
        <p className="mt-2 min-h-[1.5rem] text-sm" data-testid="map-found">
          {!pin ? t3.tapToPin : loading ? t3.mapLoading : found
            ? <>📍 {pin.lat.toFixed(4)}, {pin.lon.toFixed(4)} · <b>{found.name}</b>{found.near ? ` (${found.near})` : ""}, {countryName(found.country, lang)} · {found.tz}</>
            : "—"}
        </p>
        <div className="mt-2 flex gap-2">
          <button type="button" data-testid="map-use" disabled={!pin || !found} onClick={use} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t3.usePlace}</button>
          <button type="button" onClick={onClose} className="rounded-xl border border-zinc-400/60 px-4 py-2 text-sm">{t3.cancel}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

interface Pick { key: EventKey; month: number | null; year: number | null; note: string }
interface Fit { time: string; sign: string; fits: number; total: number }

/** "Help me narrow the time": (1) which rising sign feels like you (optional), (2) 2–5 life moments → best time. */
function Rectify({ t3, lang, date, place, win, ranges, headers, keepLabel, onUse, onKeep }: {
  t3: Round3Strings; lang: string; date: string; place: Place; win: WindowKey | null; ranges: RisingRange[] | null;
  headers: () => Promise<Record<string, string>>; keepLabel: string | null; onUse: (time: string) => void; onKeep: () => void;
}) {
  const [rising, setRising] = useState<string | null>(null);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ best: Fit | null; next: Fit | null } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const months = useMemo(() => monthNames(lang), [lang]);
  const born = Number(date.slice(0, 4));
  const years = useMemo(() => { const now = new Date().getFullYear(); return Array.from({ length: Math.max(0, now - born + 1) }, (_, i) => now - i); }, [born]);
  const toggle = (k: EventKey) => setPicks((ps) => ps.some((p) => p.key === k) ? ps.filter((p) => p.key !== k) : ps.length >= 5 ? ps : [...ps, { key: k, month: null, year: null, note: "" }]);
  const set = (k: EventKey, patch: Partial<Pick>) => setPicks((ps) => ps.map((p) => (p.key === k ? { ...p, ...patch } : p)));
  const complete = picks.filter((p) => p.year);

  const find = async () => {
    setErr(null); setRes(null);
    if (complete.length < 2) { setErr(t3.pickTwo); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/astro/rectify", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await headers()) },
        body: JSON.stringify({ date, lat: place.lat, lon: place.lon, tz: place.tz, window: win ?? "all", rising, moments: complete.map((p) => ({ type: p.key, year: p.year, month: p.month })) }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setRes(j); else setErr(t3.pickTwo);
    } finally { setBusy(false); }
  };

  const sel = "rounded-lg border border-zinc-500/40 bg-black/25 px-2 py-1 text-xs text-zinc-100";
  return (
    <div className="mt-3 rounded-xl border border-violet-400/40 bg-black/10 p-3 text-sm" data-testid="rectify">
      {ranges && ranges.length > 1 && (
        <>
          <p className="mb-1 font-semibold text-zinc-100">{t3.step1}</p>
          <div className="flex flex-col gap-1.5">
            {ranges.map((r) => (
              <button key={r.sign} type="button" onClick={() => setRising(rising === r.sign ? null : r.sign)} aria-pressed={rising === r.sign}
                className={`rounded-xl border px-3 py-2 text-start text-xs leading-5 ${rising === r.sign ? "border-violet-400 bg-violet-500/20" : "border-zinc-500/30 bg-black/10"}`}>
                <b className="text-zinc-100">{t3.risingLabel(signNameOf(r.sign, lang))}</b> <span className="text-zinc-500">({r.from}–{r.to})</span> — <span className="text-zinc-300">{t3.risingDesc[r.sign as SignKey] ?? ""}</span>
              </button>
            ))}
            <button type="button" onClick={() => setRising(null)} className="w-fit text-xs text-zinc-400 underline">{t3.step1Skip}</button>
          </div>
        </>
      )}
      <p className="mb-1 mt-3 font-semibold text-zinc-100">{t3.step2}</p>
      <div className="flex flex-wrap gap-1.5">
        {EVENTS.map((e) => {
          const on = picks.some((p) => p.key === e.key);
          return (
            <button key={e.key} type="button" onClick={() => toggle(e.key)} aria-pressed={on}
              className={`rounded-full border px-2.5 py-1 text-xs ${on ? "border-violet-400 bg-violet-500/20 font-semibold text-violet-900 dark:text-violet-100" : "border-zinc-500/40 text-zinc-300"}`}>
              {e.icon} {t3.events[e.key]}
            </button>
          );
        })}
      </div>
      {picks.length > 0 && (
        <div className="mt-2 flex flex-col gap-1.5">
          {picks.map((p) => (
            <div key={p.key} className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-200">
              <span className="min-w-[8rem]">{EVENTS.find((e) => e.key === p.key)?.icon} {t3.events[p.key]}</span>
              {p.key === "other" && <input value={p.note} maxLength={60} onChange={(e) => set(p.key, { note: e.target.value })} placeholder={t3.otherPlaceholder} className={`${sel} w-32`} />}
              <select aria-label={t3.monthUnknown} value={p.month ?? ""} onChange={(e) => set(p.key, { month: e.target.value ? Number(e.target.value) : null })} className={sel}>
                <option value="">{t3.monthUnknown}</option>
                {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
              </select>
              <select aria-label={t3.year} value={p.year ?? ""} onChange={(e) => set(p.key, { year: e.target.value ? Number(e.target.value) : null })} className={sel}>
                <option value="">{t3.year}</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <button type="button" onClick={() => toggle(p.key)} aria-label="✕" className="px-1 text-zinc-500">✕</button>
            </div>
          ))}
        </div>
      )}
      <button type="button" disabled={busy || complete.length < 2} onClick={() => void find()}
        className="mt-3 rounded-full bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">✨ {busy ? t3.finding : t3.findTime}</button>
      {complete.length < 2 && <p className="mt-1 text-[11px] text-zinc-500">{t3.pickTwo}</p>}
      {err && <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">{err}</p>}
      {res && (res.best ? (
        <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-xs leading-5 text-emerald-900 dark:text-emerald-100" data-testid="rectify-result">
          <p>✅ {t3.bestFit(res.best.time, signNameOf(res.best.sign, lang), res.best.fits, res.best.total)}</p>
          {res.next && <p className="text-[11px] opacity-80">{t3.nextBest(res.next.time, signNameOf(res.next.sign, lang), res.next.fits, res.next.total)}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => onUse(res.best!.time)} className="rounded-lg bg-violet-600 px-3 py-1 font-semibold text-white">{t3.useEstimated(res.best.time)}</button>
            {keepLabel && <button type="button" onClick={onKeep} className="rounded-lg border border-zinc-400/60 px-3 py-1">{t3.keepTime(keepLabel)}</button>}
          </div>
        </div>
      ) : <p className="mt-3 text-xs text-zinc-300">{t3.noFit}</p>)}
      <p className="mt-2 text-[11px] leading-5 text-zinc-500">{t3.rectifyHow}</p>
      <p className="mt-1 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2 py-1 text-[11px] leading-5 text-amber-800 dark:text-amber-200">{t3.estimateWarn}</p>
    </div>
  );
}
