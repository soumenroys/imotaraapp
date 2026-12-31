// src/app/grow/page.tsx
"use client";

import LanguageButton from "@/components/imotara/LanguageButton";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Download, Pencil, Check, MoreVertical } from "lucide-react";
import Link from "next/link";
import Toast, { type ToastType } from "@/components/imotara/Toast";
import SkeletonLoader from "@/components/imotara/SkeletonLoader";
import Modal from "@/components/ui/Modal";
import useFeatureGate from "@/hooks/useFeatureGate";
import { usePageText, fmt, fmtNodes } from "@/lib/lang/pageText";
import GROW_EN from "@/lib/lang/pageText/grow/en.json";

// #362: every word on this page follows the one Imotara language (grow/<lang>.json).
type GrowText = typeof GROW_EN;
type GrowKey = keyof GrowText;
const useGrowText = () => usePageText("grow", GROW_EN);
/** prefix1 … prefixN as keys of grow/<lang>.json (built-in prompt lists). */
function growKeys(prefix: string, n: number): GrowKey[] {
  return Array.from({ length: n }, (_, i) => `${prefix}${i + 1}` as GrowKey);
}

// ── Storage ──────────────────────────────────────────────────────────────────
const STORAGE_KEY = "imotara.reflections.v1";
const HISTORY_KEY = "imotara:history:v1";
const FUTURE_LETTERS_KEY = "imotara.futureletters.v1";

// ── Future Letter ─────────────────────────────────────────────────────────────
type FutureLetter = {
  id: string;
  body: string;
  createdAt: number;
  unlockAt: number;
  unlocked: boolean;
};

function loadFutureLetters(): FutureLetter[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FUTURE_LETTERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function saveFutureLetters(letters: FutureLetter[]) {
  try { window.localStorage.setItem(FUTURE_LETTERS_KEY, JSON.stringify(letters)); } catch { /* ignore */ }
}

function FutureLetterSection({ showToast }: { showToast: (msg: string, type?: any) => void }) {
  const [letters, setLetters] = useState<FutureLetter[]>([]);
  const [body, setBody] = useState("");
  const [days, setDays] = useState(30);
  const [showForm, setShowForm] = useState(false);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const { t } = useGrowText();
  // Capture render-time timestamp before any early return (hooks must be unconditional)
  const now = useMemo(() => Date.now(), []);

  useEffect(() => {
    setLetters(loadFutureLetters());
    setMounted(true);
  }, []);

  if (!mounted) return null;

  // Mark any newly unlocked letters
  const lettersWithStatus = letters.map((l) => ({
    ...l,
    unlocked: l.unlocked || l.unlockAt <= now,
  }));

  function saveLetter() {
    const text = body.trim();
    if (!text) return;
    const letter: FutureLetter = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      body: text,
      createdAt: now,
      unlockAt: now + days * 86_400_000,
      unlocked: false,
    };
    const updated = [letter, ...letters];
    setLetters(updated);
    saveFutureLetters(updated);
    setBody("");
    setShowForm(false);
    showToast(fmt(days === 1 ? t.letterSealedOne : t.letterSealedMany, { n: days }));
  }

  function deleteLetter(id: string) {
    const updated = letters.filter((l) => l.id !== id);
    setLetters(updated);
    saveFutureLetters(updated);
    showToast(t.letterDeleted, "info");
  }

  const unlocked = lettersWithStatus.filter((l) => l.unlocked);
  const locked = lettersWithStatus.filter((l) => !l.unlocked);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-sm backdrop-blur-md">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">{t.letterTitle}</p>
          <p className="text-[11px] text-zinc-500 mt-0.5">{t.letterNote}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-zinc-300 transition hover:bg-white/10"
        >
          {showForm ? t.cancel : t.letterWrite}
        </button>
      </div>

      {showForm && (
        <div className="mb-4 space-y-3 animate-fade-in">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={4}
            placeholder={t.letterPlaceholder}
            className="w-full resize-none rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-white/25 focus:ring-1 focus:ring-white/10"
          />
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-zinc-500">{t.unlockIn}</label>
              {[7, 30, 90, 180, 365].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`rounded-full px-2.5 py-1 text-[10px] transition ${
                    days === d
                      ? "bg-indigo-500/40 text-indigo-200 border border-indigo-400/40"
                      : "border border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10"
                  }`}
                >
                  {d === 365 ? t.unlockYear : fmt(t.unlockDays, { n: d })}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={saveLetter}
              disabled={!body.trim()}
              className="ms-auto rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 px-4 py-1.5 text-xs font-medium text-black shadow transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t.sealLetter}
            </button>
          </div>
        </div>
      )}

      {/* Unlocked letters — revealed with animation */}
      {unlocked.length > 0 && (
        <div className="mb-3 space-y-2">
          {unlocked.map((l) => (
            <div key={l.id} className="rounded-xl border border-emerald-400/25 bg-emerald-500/8 p-3">
              <p className="mb-1 text-[10px] font-semibold text-emerald-400">
                {(() => {
                  const n = Math.round((now - l.createdAt) / 86_400_000);
                  return fmt(n === 1 ? t.unlockedWrittenOne : t.unlockedWrittenMany, { n });
                })()}
              </p>
              {revealedId === l.id ? (
                <div className="animate-fade-in">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-100">{l.body}</p>
                  <button
                    type="button"
                    onClick={() => deleteLetter(l.id)}
                    className="mt-2 text-[10px] text-zinc-600 hover:text-red-400 transition"
                  >
                    {t.delete}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setRevealedId(l.id)}
                  className="text-xs text-indigo-400 underline underline-offset-2 hover:text-indigo-300 transition"
                >
                  {t.openLetter}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Locked letters */}
      {locked.length > 0 && (
        <div className="space-y-1.5">
          {locked.map((l) => {
            const daysLeft = Math.ceil((l.unlockAt - now) / 86_400_000);
            return (
              <div key={l.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                <div>
                  <p className="text-[11px] text-zinc-300">{t.sealedLetter}</p>
                  <p className="text-[10px] text-zinc-600">{fmt(daysLeft === 1 ? t.unlocksInOne : t.unlocksInMany, { n: daysLeft })}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteLetter(l.id)}
                  className="text-[10px] text-zinc-600 hover:text-red-400 transition"
                >
                  {t.delete}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {letters.length === 0 && !showForm && (
        <p className="text-[11px] text-zinc-600 italic">{t.noLetters}</p>
      )}
    </div>
  );
}

type ReflectionEntry = {
  id: string;
  prompt: string;
  response: string;
  createdAt: number;
};

function loadEntries(): ReflectionEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveEntries(entries: ReflectionEntry[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore quota errors
  }
}

// ── Emotional arc ─────────────────────────────────────────────────────────────

type EmotionArc = {
  dominantEmotion: string | null;
  weekEmotions: string[]; // last 7 days, one per day (or "" if no data)
  trend: "lighter" | "heavier" | "steady" | null;
};

const EMOTION_EMOJI: Record<string, string> = {
  joy: "😊", happy: "😊", happiness: "😊",
  sad: "😔", sadness: "😔", lonely: "🌧️",
  angry: "😤", anger: "😤", frustrated: "😤",
  stressed: "😰", stress: "😰",
  anxious: "😟", anxiety: "😟", fear: "😟",
  neutral: "😐",
  surprise: "😮",
};

function emotionEmoji(e: string): string {
  const k = e.toLowerCase().trim();
  return EMOTION_EMOJI[k] ?? "💭";
}

// Human-readable label for canonical emotion names (e.g. "sadness" → "Sad")
// #362: values are keys of grow/<lang>.json
const EMOTION_LABEL: Record<string, GrowKey> = {
  joy: "labelJoyful", happy: "labelHappy", happiness: "labelHappy",
  sad: "labelSad", sadness: "labelSad",
  angry: "labelFrustrated", anger: "labelFrustrated",
  stressed: "labelStressed", stress: "labelStressed",
  anxious: "labelAnxious", anxiety: "labelAnxious",
  fear: "labelWorried",
  lonely: "labelLonely",
  hopeful: "labelHopeful",
  confused: "labelConfused",
  neutral: "labelNeutral",
};

function emotionLabel(e: string, t: GrowText): string {
  const k = EMOTION_LABEL[e.toLowerCase().trim()];
  return k ? t[k] : (e.charAt(0).toUpperCase() + e.slice(1).toLowerCase());
}

function loadEmotionArc(): EmotionArc {
  if (typeof window === "undefined") return { dominantEmotion: null, weekEmotions: [], trend: null };
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return { dominantEmotion: null, weekEmotions: [], trend: null };
    const all = JSON.parse(raw) as any[];
    if (!Array.isArray(all) || !all.length) return { dominantEmotion: null, weekEmotions: [], trend: null };

    const now = Date.now();
    const dayMs = 86_400_000;
    const relevant = all.filter((r) => !r.deleted && r.emotion && r.emotion !== "neutral");

    // Last 7 days: pick the most frequent emotion per day
    const weekEmotions: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const dayStart = now - (i + 1) * dayMs;
      const dayEnd = now - i * dayMs;
      const dayRecords = relevant.filter((r) => {
        const ts = r.createdAt ?? 0;
        return ts >= dayStart && ts < dayEnd;
      });
      if (!dayRecords.length) {
        weekEmotions.push("");
        continue;
      }
      const freq: Record<string, number> = {};
      for (const r of dayRecords) freq[r.emotion] = (freq[r.emotion] ?? 0) + 1;
      const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
      weekEmotions.push(top);
    }

    // Dominant emotion over last 7 days
    const last7 = relevant.filter((r) => (r.createdAt ?? 0) >= now - 7 * dayMs);
    let dominantEmotion: string | null = null;
    if (last7.length) {
      const freq: Record<string, number> = {};
      for (const r of last7) freq[r.emotion] = (freq[r.emotion] ?? 0) + 1;
      dominantEmotion = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
    }

    // Trend: compare avg intensity of last 3 days vs days 4–7
    const last3 = relevant.filter((r) => (r.createdAt ?? 0) >= now - 3 * dayMs);
    const prev4 = relevant.filter((r) => {
      const ts = r.createdAt ?? 0;
      return ts >= now - 7 * dayMs && ts < now - 3 * dayMs;
    });
    let trend: EmotionArc["trend"] = null;
    if (last3.length >= 2 && prev4.length >= 2) {
      const avg = (arr: any[]) => arr.reduce((s, r) => s + (r.intensity ?? 0.5), 0) / arr.length;
      const diff = avg(last3) - avg(prev4);
      if (diff < -0.08) trend = "lighter";
      else if (diff > 0.08) trend = "heavier";
      else trend = "steady";
    }

    return { dominantEmotion, weekEmotions, trend };
  } catch {
    return { dominantEmotion: null, weekEmotions: [], trend: null };
  }
}

// ── Emotion analytics (heatmap + radar) ───────────────────────────────────────

type EmotionBucket = "joy" | "hopeful" | "sadness" | "stressed" | "anger" | "confused" | "neutral";

const EMOTION_BUCKET_MAP: Record<string, EmotionBucket> = {
  joy: "joy", happy: "joy", happiness: "joy",
  hopeful: "hopeful", grateful: "hopeful", gratitude: "hopeful",
  sad: "sadness", sadness: "sadness", lonely: "sadness",
  stressed: "stressed", stress: "stressed",
  anxious: "stressed", anxiety: "stressed", fear: "stressed",
  angry: "anger", anger: "anger", frustrated: "anger",
  confused: "confused",
  neutral: "neutral",
};

// #362: label is a key of grow/<lang>.json
const EMOTION_BUCKET_META: Record<EmotionBucket, { color: string; label: GrowKey; emoji: string }> = {
  joy:      { color: "rgba(250,204,21,0.85)",  label: "bucketJoy",      emoji: "😄" },
  hopeful:  { color: "rgba(5,150,105,0.75)",   label: "bucketHopeful",  emoji: "💚" },
  sadness:  { color: "rgba(37,99,235,0.75)",   label: "bucketSad",      emoji: "💙" },
  stressed: { color: "rgba(202,138,4,0.75)",   label: "bucketStressed", emoji: "💛" },
  anger:    { color: "rgba(220,38,38,0.75)",   label: "bucketAngry",    emoji: "❤️" },
  confused: { color: "rgba(124,58,237,0.75)",  label: "bucketConfused", emoji: "🟣" },
  neutral:  { color: "rgba(100,116,139,0.35)", label: "bucketNeutral",  emoji: "⚪" },
};

type HeatmapCell = { dateKey: string; dominant: EmotionBucket; count: number };

type AnalyticsData = {
  heatmapWeeks: HeatmapCell[][];
  radarFreq: Partial<Record<EmotionBucket, number>>;
  radarMax: number;
};

function toBucketDateKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function toEmotionBucket(raw: string): EmotionBucket {
  return EMOTION_BUCKET_MAP[raw.toLowerCase().trim()] ?? "neutral";
}

function loadAnalyticsData(): AnalyticsData {
  const empty: AnalyticsData = { heatmapWeeks: [], radarFreq: {}, radarMax: 1 };
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return empty;
    const all = JSON.parse(raw) as any[];
    if (!Array.isArray(all)) return empty;

    const relevant = all.filter((r) => !r.deleted && r.emotion);
    const now = Date.now();
    const dayMs = 86_400_000;

    // ── Heatmap: 12 weeks (Mon-aligned, newest row last) ─────────────────────
    const byDay: Record<string, EmotionBucket[]> = {};
    for (const r of relevant) {
      const key = toBucketDateKey(r.createdAt ?? 0);
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(toEmotionBucket(r.emotion));
    }

    const NUM_WEEKS = 12;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayDow = (today.getDay() + 6) % 7; // Mon=0
    const totalDays = NUM_WEEKS * 7;

    const cells: HeatmapCell[] = [];
    for (let i = totalDays - 1 - todayDow; i >= -todayDow; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = toBucketDateKey(d.getTime());
      const emotions = byDay[key] ?? [];
      const freq: Partial<Record<EmotionBucket, number>> = {};
      for (const e of emotions) freq[e] = (freq[e] ?? 0) + 1;
      const dominant = (
        Object.entries(freq).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] ?? "neutral"
      ) as EmotionBucket;
      cells.push({ dateKey: key, dominant, count: emotions.length });
    }
    const heatmapWeeks: HeatmapCell[][] = [];
    for (let w = 0; w < NUM_WEEKS; w++) heatmapWeeks.push(cells.slice(w * 7, w * 7 + 7));

    // ── Radar: last 7 days ────────────────────────────────────────────────────
    const last7 = relevant.filter((r) => (r.createdAt ?? 0) >= now - 7 * dayMs);
    const radarFreq: Partial<Record<EmotionBucket, number>> = {};
    for (const r of last7) {
      const b = toEmotionBucket(r.emotion);
      if (b !== "neutral") radarFreq[b] = (radarFreq[b] ?? 0) + 1;
    }
    const radarMax = Math.max(1, ...Object.values(radarFreq).map((v) => v ?? 0));

    return { heatmapWeeks, radarFreq, radarMax };
  } catch {
    return empty;
  }
}

// ── 12-week heatmap component ─────────────────────────────────────────────────
function MoodHeatmap({ weeks }: { weeks: HeatmapCell[][] }) {
  const { t, lang } = useGrowText();
  // Monday-first one-letter weekday names in the person's language (5 Jan 2026 was a Monday)
  const weekdayLetters = useMemo(() => {
    try {
      const f = new Intl.DateTimeFormat(lang, { weekday: "narrow" });
      return Array.from({ length: 7 }, (_, i) => f.format(new Date(2026, 0, 5 + i)));
    } catch {
      return ["M", "T", "W", "T", "F", "S", "S"];
    }
  }, [lang]);
  const hasData = weeks.some((w) => w.some((c) => c.count > 0));
  if (!hasData) return null;

  const maxCount = Math.max(1, ...weeks.flatMap((w) => w.map((c) => c.count)));

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-sm backdrop-blur-md">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
        {t.moodMap}
      </p>
      <div className="overflow-x-auto">
        {/* Day-of-week labels */}
        <div className="mb-1 flex gap-[3px]">
          {weekdayLetters.map((d, i) => (
            <div key={i} className="w-[15px] shrink-0 text-center text-[8px] text-zinc-600">{d}</div>
          ))}
        </div>
        {/* Grid rows */}
        <div className="flex flex-col gap-[3px]">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex gap-[3px]">
              {week.map((cell, di) => {
                const meta = EMOTION_BUCKET_META[cell.dominant];
                const opacity = cell.count === 0
                  ? 0
                  : Math.min(0.95, 0.28 + (cell.count / maxCount) * 0.67);
                const bg = cell.count === 0
                  ? "rgba(100,116,139,0.10)"
                  : meta.color.replace(/[\d.]+\)$/, `${opacity})`);
                return (
                  <div
                    key={di}
                    title={cell.count > 0 ? fmt(t.heatCellTitle, { date: cell.dateKey, emotion: t[meta.label], n: cell.count }) : cell.dateKey}
                    className="h-[15px] w-[15px] shrink-0 rounded-[3px] transition-opacity"
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>
          ))}
        </div>
        {/* Legend */}
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
          {(["sadness", "stressed", "anger", "confused", "hopeful", "joy"] as EmotionBucket[]).map((e) => (
            <div key={e} className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: EMOTION_BUCKET_META[e].color }} />
              <span className="text-[8px] text-zinc-500">{t[EMOTION_BUCKET_META[e].label]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Emotion radar chart (SVG) ─────────────────────────────────────────────────
const RADAR_AXES_WEB: { key: EmotionBucket; label: GrowKey; angleDeg: number }[] = [
  { key: "joy",      label: "bucketJoy",      angleDeg: -90  },
  { key: "hopeful",  label: "bucketHopeful",  angleDeg: -30  },
  { key: "sadness",  label: "bucketSad",      angleDeg:  30  },
  { key: "stressed", label: "bucketStressed", angleDeg:  90  },
  { key: "anger",    label: "bucketAngry",    angleDeg:  150 },
  { key: "confused", label: "bucketConfused", angleDeg: -150 },
];

function EmotionRadarChart({
  radarFreq,
  radarMax,
}: {
  radarFreq: Partial<Record<EmotionBucket, number>>;
  radarMax: number;
}) {
  const { t } = useGrowText();
  const hasData = Object.values(radarFreq).some((v) => (v ?? 0) > 0);
  if (!hasData) return null;

  const SIZE = 200;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const MAX_R = 70;

  const rad = (deg: number) => (deg * Math.PI) / 180;
  const toXY = (angleDeg: number, r: number) => ({
    x: CX + r * Math.cos(rad(angleDeg)),
    y: CY + r * Math.sin(rad(angleDeg)),
  });

  const dataPoints = RADAR_AXES_WEB.map(({ key, angleDeg }) => {
    const count = radarFreq[key] ?? 0;
    const v = Math.max(0.07, radarMax > 0 ? Math.min(1, count / radarMax) : 0.07);
    return { ...toXY(angleDeg, MAX_R * v), key };
  });

  const spokeEnds = RADAR_AXES_WEB.map(({ angleDeg }) => toXY(angleDeg, MAX_R));
  const polygonPoints = dataPoints.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-sm backdrop-blur-md">
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
        {t.emotionRadar}
      </p>
      <p className="mb-3 text-[10px] text-zinc-600">{t.radarNote}</p>
      <div className="flex justify-center">
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {/* Concentric rings */}
          {[0.33, 0.66, 1.0].map((r, i) => (
            <circle key={i} cx={CX} cy={CY} r={MAX_R * r} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth={1} />
          ))}
          {/* Spokes */}
          {spokeEnds.map((end, i) => (
            <line key={i} x1={CX} y1={CY} x2={end.x} y2={end.y} stroke="rgba(148,163,184,0.18)" strokeWidth={1} />
          ))}
          {/* Data polygon */}
          <polygon
            points={polygonPoints}
            fill="rgba(99,102,241,0.12)"
            stroke="rgba(99,102,241,0.65)"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          {/* Data dots */}
          {dataPoints.map((pt, i) => {
            const meta = EMOTION_BUCKET_META[pt.key];
            return (
              <circle key={i} cx={pt.x} cy={pt.y} r={4} fill={meta.color} stroke="white" strokeWidth={1.5} />
            );
          })}
          {/* Axis labels */}
          {RADAR_AXES_WEB.map(({ key, label, angleDeg }, i) => {
            const pos = toXY(angleDeg, MAX_R + 17);
            const meta = EMOTION_BUCKET_META[key];
            return (
              <text
                key={i}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={9}
                fill="rgba(161,161,170,0.9)"
              >
                {meta.emoji} {t[label]}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ── Quick emotion check-in ────────────────────────────────────────────────────

const FEEL_BUTTONS_WEB: {
  emotion: EmotionBucket;
  apiEmotion: string;
  emoji: string;
  label: string; // English, kept as the id and in the saved history line (stored data)
  textKey: GrowKey; // what the person sees (#362)
}[] = [
  { emotion: "joy",      apiEmotion: "joy",      emoji: "😄", label: "Joy",      textKey: "bucketJoy" },
  { emotion: "hopeful",  apiEmotion: "hopeful",  emoji: "💚", label: "Hopeful",  textKey: "bucketHopeful" },
  { emotion: "hopeful",  apiEmotion: "grateful", emoji: "🙏", label: "Grateful", textKey: "bucketGrateful" },
  { emotion: "sadness",  apiEmotion: "sadness",  emoji: "💙", label: "Sad",      textKey: "bucketSad" },
  { emotion: "stressed", apiEmotion: "stressed", emoji: "💛", label: "Stressed", textKey: "bucketStressed" },
  { emotion: "anger",    apiEmotion: "anger",    emoji: "❤️", label: "Angry",    textKey: "bucketAngry" },
  { emotion: "confused", apiEmotion: "confused", emoji: "🟣", label: "Confused", textKey: "bucketConfused" },
  { emotion: "neutral",  apiEmotion: "neutral",  emoji: "⚪", label: "Neutral",  textKey: "bucketNeutral" },
];

function saveCheckinToHistory(apiEmotion: string, label: string, note: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY) ?? "[]";
    const all = JSON.parse(raw);
    const items = Array.isArray(all) ? all : [];
    items.push({
      id: `feel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: note.trim() || `Feeling ${label.toLowerCase()} right now.`,
      from: "user",
      emotion: apiEmotion,
      createdAt: Date.now(),
      intensity: 0.6,
    });
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch { /* ignore quota */ }
}

function WebFeelSection({ onCheckin }: { onCheckin: () => void }) {
  const [selected, setSelected] = useState<{ emotion: EmotionBucket; apiEmotion: string; label: string; textKey: GrowKey } | null>(null);
  const { t, lang } = useGrowText();
  const [note, setNote] = useState("");
  const [justSaved, setJustSaved] = useState(false);

  function handleSave() {
    if (!selected) return;
    saveCheckinToHistory(selected.apiEmotion, selected.label, note);
    setSelected(null);
    setNote("");
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2200);
    onCheckin();
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-sm backdrop-blur-md">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
        {t.feelTitle}
      </p>

      {/* Emotion buttons */}
      <div className="flex flex-wrap gap-2 mb-3">
        {FEEL_BUTTONS_WEB.map((btn) => {
          const isActive = selected?.label === btn.label;
          const meta = EMOTION_BUCKET_META[btn.emotion];
          return (
            <button
              key={btn.label}
              type="button"
              onClick={() => setSelected(isActive ? null : { emotion: btn.emotion, apiEmotion: btn.apiEmotion, label: btn.label, textKey: btn.textKey })}
              className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] transition"
              style={{
                borderColor: isActive ? meta.color : "rgba(255,255,255,0.12)",
                backgroundColor: isActive ? meta.color.replace(/[\d.]+\)$/, "0.18)") : "rgba(255,255,255,0.04)",
                color: isActive ? "#f1f5f9" : "#94a3b8",
                fontWeight: isActive ? 600 : 400,
              }}
            >
              <span>{btn.emoji}</span>
              <span>{t[btn.textKey]}</span>
            </button>
          );
        })}
      </div>

      {/* Note + save — only when an emotion is selected */}
      {selected && (
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2 animate-fade-in">
          <p className="text-[11px] text-zinc-500">{t.addNote}</p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder={fmt(t.feelPlaceholder, { emotion: t[selected.textKey].toLocaleLowerCase(lang) })}
            className="w-full resize-none rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-white/20"
          />
          <button
            type="button"
            onClick={handleSave}
            className="w-full rounded-full py-2 text-sm font-semibold text-white transition hover:brightness-110"
            style={{
              backgroundColor: EMOTION_BUCKET_META[selected.emotion].color.replace(/[\d.]+\)$/, "0.80)"),
            }}
          >
            {t.logCheckIn}
          </button>
        </div>
      )}

      {justSaved && (
        <p className="mt-2 text-center text-[11px] text-zinc-500">{t.checkInLogged}</p>
      )}
    </div>
  );
}

// ── Personalized prompts ───────────────────────────────────────────────────────

// Map canonical API emotion names → prompt bank keys
// Stored emotions: sadness, anger, joy, fear, neutral, stressed, anxious, lonely, hopeful, confused
// Prompt bank keys: sad, angry, happy, fear, anxious, stressed, lonely, hopeful, confused
const EMOTION_KEY_MAP: Record<string, string> = {
  sadness: "sad",
  anger: "angry",
  joy: "happy",
  happiness: "happy",
  anxious: "anxious",
  anxiety: "anxious",
  stress: "stressed",
  grateful: "hopeful",
  gratitude: "hopeful",
};

function toPromptKey(emotion: string): string {
  const e = emotion.toLowerCase().trim();
  return EMOTION_KEY_MAP[e] ?? e;
}

// #362: the words live in grow/<lang>.json (emo<Bank>1…5); this keeps the order and bank names.
const EMOTION_PROMPTS: Record<string, GrowKey[]> = {
  stressed: growKeys("emoStressed", 5),
  anxious: growKeys("emoAnxious", 5),
  fear: growKeys("emoFear", 5),
  sad: growKeys("emoSad", 5),
  lonely: growKeys("emoLonely", 5),
  angry: growKeys("emoAngry", 5),
  happy: growKeys("emoHappy", 5),
  hopeful: growKeys("emoHopeful", 5),
  confused: growKeys("emoConfused", 5),
};

/** Pick a prompt index personalised to current emotional arc. Returns null if no relevant arc. */
function getPersonalisedPromptIndex(arc: EmotionArc): number | null {
  const key = toPromptKey(arc.dominantEmotion ?? "");
  const bank = EMOTION_PROMPTS[key];
  if (!bank?.length) return null;
  const dayOffset = new Date().getDay();
  return -(bank.length + 1 + dayOffset); // sentinel: negative = personalized bank
}

// ── Prompts ───────────────────────────────────────────────────────────────────
// #362: prompt1…prompt15 in grow/<lang>.json
const PROMPTS = growKeys("prompt", 15);

function getDailyPromptIndex(): number {
  return Math.floor(Date.now() / 86_400_000) % PROMPTS.length;
}


// ── Streak helper ─────────────────────────────────────────────────────────────
// #15: Quality streak — only count days with a substantive response (> 30 chars)
const MIN_QUALITY_CHARS = 30;

function loadChatActiveDays(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return new Set();
    const all = JSON.parse(raw) as any[];
    if (!Array.isArray(all)) return new Set();
    return new Set(
      all
        .filter((r) => !r.deleted && r.from === "user" && r.createdAt)
        .map((r) => new Date(r.createdAt as number).toDateString()),
    );
  } catch { return new Set(); }
}

function computeStreak(entries: ReflectionEntry[]): number {
  const chatDays = loadChatActiveDays();

  const days = new Set([
    ...entries
      .filter((e) => (e.response ?? "").trim().length >= MIN_QUALITY_CHARS)
      .map((e) => new Date(e.createdAt).toDateString()),
    ...chatDays,
  ]);

  // #7: Allow 1 grace day so a single missed day doesn't break the streak
  let streak = 0;
  let graceUsed = false;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    if (days.has(d.toDateString())) {
      streak++;
    } else if (!graceUsed && (streak > 0 || i === 0)) {
      // Grace: today not yet logged, or one gap in the middle of an active streak
      graceUsed = true;
    } else {
      break;
    }
  }
  return streak;
}

// ── Reflection theme detection ─────────────────────────────────────────────────
// #2/#3: Find recurring words across past reflections (appears ≥ 2 times)
const THEME_STOP_WORDS = new Set([
  "i","me","my","the","a","an","and","or","but","in","on","at","to","for",
  "of","with","is","are","was","were","it","this","that","have","had","has",
  "do","did","be","been","so","am","not","no","you","we","they","he","she",
  "what","when","how","why","if","can","will","just","more","about","there",
  "from","than","like","your","its","their","really","very","much","still",
  "even","feel","feels","felt","feeling","time","day","days","week","know",
  "think","want","need","get","got","make","made","could","would","should",
  "im","its","ive","dont","cant","wont","thats","theres","heres","going",
]);

function computeThemes(entries: ReflectionEntry[]): string[] {
  if (entries.length < 3) return [];
  const wordCount: Record<string, number> = {};
  for (const entry of entries) {
    const words = entry.response.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? [];
    for (const w of words) {
      if (!THEME_STOP_WORDS.has(w)) wordCount[w] = (wordCount[w] ?? 0) + 1;
    }
  }
  return Object.entries(wordCount)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word]) => word);
}

// ── Export reflections ─────────────────────────────────────────────────────────
// #14: Export all reflections as a plain-text file
function exportReflections(entries: ReflectionEntry[], t: GrowText, lang: string) {
  if (!entries.length) return;
  const lines = entries
    .map((e) =>
      `${new Date(e.createdAt).toLocaleDateString(lang, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}\n${t.exportPrompt} ${e.prompt}\n\n${e.response}`,
    )
    .join("\n\n────────────────────────\n\n");
  const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `imotara_reflections_${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Daily Journal ─────────────────────────────────────────────────────────────
const JOURNAL_KEY = "imotara.journal.v1";

type JournalEntry = { id: string; prompt: string; body: string; createdAt: number };

// #362: journalPrompt1…15 in grow/<lang>.json
const JOURNAL_PROMPTS_DAILY = growKeys("journalPrompt", 15);

const JOURNAL_EMOTION_PROMPTS: Record<string, GrowKey[]> = {
  sadness: growKeys("journalSadness", 5),
  stressed: growKeys("journalStressed", 5),
  anger: growKeys("journalAnger", 5),
  confused: growKeys("journalConfused", 5),
  hopeful: growKeys("journalHopeful", 5),
  joy: growKeys("journalJoy", 5),
};

const JOURNAL_STOP_WORDS = new Set([
  "i","me","my","the","a","an","and","or","but","in","on","at","to","for",
  "of","with","is","are","was","were","it","this","that","have","had","has",
  "do","did","be","been","so","am","not","no","you","we","they","he","she",
  "what","when","how","why","if","can","will","just","more","about","there",
  "from","than","like","your","its","their","really","very","much","still",
  "even","feel","feels","felt","feeling","time","day","days","week","know",
  "think","want","need","get","got","make","made","could","would","should",
  "im","ive","dont","cant","wont","thats","theres","heres","going",
]);

function computeJournalThemes(entries: JournalEntry[]): string[] {
  if (entries.length < 3) return [];
  const wordCount: Record<string, number> = {};
  for (const entry of entries) {
    const words = entry.body.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? [];
    for (const w of words) {
      if (!JOURNAL_STOP_WORDS.has(w)) wordCount[w] = (wordCount[w] ?? 0) + 1;
    }
  }
  return Object.entries(wordCount)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word]) => word);
}

function loadJournalEntries(): JournalEntry[] {
  try {
    const raw = window.localStorage.getItem(JOURNAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function saveJournalEntries(entries: JournalEntry[]) {
  try { window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries)); } catch {}
}

function exportJournal(entries: JournalEntry[], t: GrowText, lang: string) {
  if (!entries.length) return;
  const lines = entries
    .map((e) =>
      `${new Date(e.createdAt).toLocaleDateString(lang, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}\n${t.exportPrompt} ${e.prompt}\n\n${e.body}`,
    )
    .join("\n\n────────────────────────\n\n");
  const blob = new Blob([`${t.exportJournalTitle}\n${"=".repeat(32)}\n\n${lines}`], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `imotara_journal_${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function JournalSection({ dominantEmotion }: { dominantEmotion?: string }) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [mounted, setMounted] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [expandedEntry, setExpandedEntry] = useState<JournalEntry | null>(null);
  const { t, lang } = useGrowText();

  const dayIndex = Math.floor(Date.now() / 86400000);
  const emotionKey = dominantEmotion ? toPromptKey(dominantEmotion) : "";
  const emotionBank = emotionKey && JOURNAL_EMOTION_PROMPTS[emotionKey] ? JOURNAL_EMOTION_PROMPTS[emotionKey] : undefined;
  const todayPrompt = t[emotionBank
    ? emotionBank[dayIndex % emotionBank.length]
    : JOURNAL_PROMPTS_DAILY[dayIndex % JOURNAL_PROMPTS_DAILY.length]];
  const todayKey = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    setEntries(loadJournalEntries());
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const hasEntryToday = entries.some((e) => new Date(e.createdAt).toISOString().slice(0, 10) === todayKey);
  const recent = entries.slice(0, 5);
  const themes = computeJournalThemes(entries);

  function handleSave() {
    const trimmed = body.trim();
    if (!trimmed) return;
    let next: JournalEntry[];
    if (editingId) {
      next = entries.map((e) => e.id === editingId ? { ...e, body: trimmed } : e);
    } else {
      next = [{ id: `j-${Date.now()}`, prompt: todayPrompt, body: trimmed, createdAt: Date.now() }, ...entries];
    }
    setEntries(next);
    saveJournalEntries(next);
    setBody("");
    setEditingId(null);
    setShowForm(false);
  }

  function handleEdit(entry: JournalEntry) {
    setEditingId(entry.id);
    setBody(entry.body);
    setShowForm(true);
  }

  function handleDelete(id: string) {
    if (!window.confirm(t.journalDeleteConfirm)) return;
    const next = entries.filter((e) => e.id !== id);
    setEntries(next);
    saveJournalEntries(next);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">{t.journalTitle}</p>
          {emotionBank && (
            <span className="rounded-full border border-indigo-400/30 bg-indigo-500/10 px-2 py-0.5 text-[9px] font-semibold text-indigo-300">
              {t.moodMatched}
            </span>
          )}
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={() => exportJournal(entries, t, lang)}
            className="flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 transition"
          >
            <Download className="h-3 w-3" /> {t.export}
          </button>
        )}
      </div>

      {/* Today's prompt card */}
      {!showForm && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-sm backdrop-blur-md">
          <p className="mb-1.5 text-[10px] text-zinc-500">{t.todaysPrompt}</p>
          <p className="mb-3 text-sm italic text-zinc-300 leading-relaxed">&ldquo;{todayPrompt}&rdquo;</p>
          <button
            type="button"
            onClick={() => { setEditingId(null); setBody(""); setShowForm(true); }}
            className="rounded-full bg-indigo-500/80 px-4 py-1.5 text-[12px] font-semibold text-white transition hover:bg-indigo-500"
          >
            {hasEntryToday ? t.writeAnother : t.writeNow}
          </button>
        </div>
      )}

      {/* Write / edit form */}
      {showForm && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-sm backdrop-blur-md space-y-3">
          <p className="text-[12px] italic text-zinc-400">
            {editingId ? t.editEntry : `"${todayPrompt}"`}
          </p>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); handleSave(); }
              if (e.key === "Escape") { setShowForm(false); setEditingId(null); setBody(""); }
            }}
            autoFocus
            rows={5}
            placeholder={t.writeHere}
            className="w-full resize-none rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-indigo-400/50 focus:ring-1 focus:ring-indigo-500/40"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={!body.trim()}
              className="flex-1 rounded-full bg-indigo-500/80 py-2 text-[12px] font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-40"
            >
              {t.save}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setEditingId(null); setBody(""); }}
              className="flex-1 rounded-full border border-white/10 py-2 text-[12px] text-zinc-400 transition hover:bg-white/5"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {/* Recent entries */}
      {recent.map((entry) => {
        const dateStr = new Date(entry.createdAt).toLocaleDateString(lang, { day: "numeric", month: "short" });
        const isLong = entry.body.length > 200;
        return (
          <div
            key={entry.id}
            onClick={isLong ? () => setExpandedEntry(entry) : undefined}
            className={`rounded-2xl border border-white/10 bg-white/[0.03] p-3 shadow-sm ${isLong ? "cursor-pointer hover:bg-white/[0.06] transition" : ""}`}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10px] text-zinc-500">{dateStr}</span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleEdit(entry); }}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 transition"
                >
                  {t.edit}
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleDelete(entry.id); }}
                  className="text-[11px] text-rose-400/70 hover:text-rose-400 transition"
                >
                  {t.delete}
                </button>
              </div>
            </div>
            <p className="mb-1 text-[10px] italic text-zinc-500 leading-snug line-clamp-1">{entry.prompt}</p>
            <p className="text-[12px] text-zinc-300 leading-relaxed line-clamp-4">{entry.body}</p>
            {isLong && <p className="mt-1 text-[10px] text-indigo-400">{t.readMore}</p>}
          </div>
        );
      })}

      {/* Expanded entry overlay */}
      {expandedEntry && (
        <Modal
          open
          onClose={() => setExpandedEntry(null)}
          label={t.reflectionEntry}
          // It already closed on a backdrop click, so that behaviour is kept.
          // What it never had was a role, a name, a focus trap or Escape.
          backdropClassName="flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
          className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 p-5 shadow-2xl"
        >
          <div>
            <p className="mb-1 text-[10px] text-zinc-500">
              {new Date(expandedEntry.createdAt).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" })}
            </p>
            <p className="mb-3 text-[11px] italic text-zinc-400">{expandedEntry.prompt}</p>
            <div className="max-h-72 overflow-y-auto">
              <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">{expandedEntry.body}</p>
            </div>
            <button
              type="button"
              onClick={() => setExpandedEntry(null)}
              className="mt-4 self-end rounded-full border border-white/10 px-4 py-1.5 text-[12px] text-zinc-400 transition hover:bg-white/5"
            >
              {t.close}
            </button>
          </div>
        </Modal>
      )}

      {/* Recurring themes */}
      {themes.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            {t.themesJournal}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {themes.map((theme) => (
              <span key={theme} className="rounded-full border border-indigo-400/20 bg-indigo-500/10 px-2.5 py-1 text-[11px] capitalize text-indigo-300">
                {theme}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-zinc-600">{t.themesJournalNote}</p>
        </div>
      )}
    </div>
  );
}

// ── EN-4: 30-Day Reflection Challenge ────────────────────────────────────────
const CHALLENGE_KEY = "imotara.challenge30.v1";
// #362: challenge1…30 in grow/<lang>.json
const CHALLENGE_PROMPTS = growKeys("challenge", 30);

type ChallengeState = { startDate: string; completedDays: number[] };

function loadChallenge(): ChallengeState {
  try {
    const raw = window.localStorage.getItem(CHALLENGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p?.startDate && Array.isArray(p.completedDays)) return p;
    }
  } catch {}
  return { startDate: new Date().toISOString().slice(0, 10), completedDays: [] };
}

function saveChallenge(state: ChallengeState) {
  try { window.localStorage.setItem(CHALLENGE_KEY, JSON.stringify(state)); } catch {}
}

function getChallengeDay(startDate: string): number {
  const start = new Date(startDate).setHours(0, 0, 0, 0);
  const today = new Date().setHours(0, 0, 0, 0);
  return Math.floor((today - start) / 86_400_000);
}

function ChallengeSection() {
  const [challenge, setChallenge] = useState<ChallengeState | null>(null);
  const { t } = useGrowText();

  useEffect(() => { setChallenge(loadChallenge()); }, []);

  function startChallenge() {
    const next: ChallengeState = { startDate: new Date().toISOString().slice(0, 10), completedDays: [] };
    saveChallenge(next);
    setChallenge(next);
  }

  function markToday() {
    if (!challenge) return;
    const day = getChallengeDay(challenge.startDate);
    if (challenge.completedDays.includes(day)) return;
    const next = { ...challenge, completedDays: [...challenge.completedDays, day] };
    saveChallenge(next);
    setChallenge(next);
  }

  function resetChallenge() {
    const next: ChallengeState = { startDate: new Date().toISOString().slice(0, 10), completedDays: [] };
    saveChallenge(next);
    setChallenge(next);
  }

  if (!challenge) return null;

  const dayIndex = getChallengeDay(challenge.startDate);
  const currentDay = Math.min(dayIndex, 29); // clamp to 30 days
  const isComplete = dayIndex >= 30;
  const todayDone = challenge.completedDays.includes(dayIndex);
  const totalDone = challenge.completedDays.length;
  const prompt = t[CHALLENGE_PROMPTS[currentDay] ?? CHALLENGE_PROMPTS[29]];

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-sm backdrop-blur-md">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">{t.challengeTitle}</p>
          <p className="text-sm font-medium text-zinc-200">
            {isComplete ? t.challengeComplete : fmt(t.dayXOf30, { n: currentDay + 1 })}
          </p>
        </div>
        <div className="flex items-center gap-2 me-8">
          <span className="text-xs text-zinc-500">{totalDone}/30</span>
          <button
            type="button"
            onClick={resetChallenge}
            className="text-[10px] text-zinc-600 hover:text-zinc-400 transition underline underline-offset-2"
          >
            {t.restart}
          </button>
        </div>
      </div>

      {/* Progress dots grid */}
      <div className="mb-3 flex flex-wrap gap-1">
        {Array.from({ length: 30 }, (_, i) => {
          const done = challenge.completedDays.includes(i);
          const isToday = i === dayIndex && dayIndex < 30;
          const isFuture = i > dayIndex;
          return (
            <div
              key={i}
              title={`${fmt(t.dayX, { n: i + 1 })}${done ? " ✓" : ""}`}
              className={`h-[14px] w-[14px] rounded-full transition ${
                done
                  ? "bg-emerald-500"
                  : isToday
                  ? "bg-indigo-500 ring-2 ring-indigo-400/40"
                  : isFuture
                  ? "bg-white/8"
                  : "bg-zinc-700"
              }`}
            />
          );
        })}
      </div>

      {!isComplete && (
        <>
          <p className="text-xs text-zinc-300 leading-relaxed italic mb-3">&ldquo;{prompt}&rdquo;</p>
          {!todayDone ? (
            <button
              type="button"
              onClick={markToday}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <Check className="h-3 w-3" /> {t.markTodayDone}
            </button>
          ) : (
            <p className="text-[11px] text-emerald-400">{t.todayMarked}</p>
          )}
        </>
      )}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function GrowPage() {
  const insightsGate = useFeatureGate("TRENDS_INSIGHTS");
  const [mounted, setMounted] = useState(false);
  const [entries, setEntries] = useState<ReflectionEntry[]>([]);
  const [promptIndex, setPromptIndex] = useState(getDailyPromptIndex);
  const [arc, setArc] = useState<EmotionArc>({ dominantEmotion: null, weekEmotions: [], trend: null });
  const [analytics, setAnalytics] = useState<AnalyticsData>({ heatmapWeeks: [], radarFreq: {}, radarMax: 1 });
  const [usePersonalised, setUsePersonalised] = useState(false);
  // #362: the one Imotara language (changes elsewhere show here at once)
  const { t, lang } = useGrowText();
  const [response, setResponse] = useState("");
  const [saved, setSaved] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [themes, setThemes] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const editRef = useRef<HTMLTextAreaElement>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; type?: ToastType } | null>(null);
  function showToast(message: string, type: ToastType = "success") {
    setToast({ message, type });
  }

  // S-4/S-8 — challenge and journal visibility (read settings keys)
  const [challengeShow, setChallengeShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.challenge.show.v1") !== "0";
  });
  const [journalShow, setJournalShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.journal.show.v1") !== "0";
  });
  const [openGrowMenu, setOpenGrowMenu] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadEntries();
    setEntries(loaded);
    setThemes(computeThemes(loaded));
    const loadedArc = loadEmotionArc();
    setArc(loadedArc);
    setAnalytics(loadAnalyticsData());
    const pidx = getPersonalisedPromptIndex(loadedArc);
    if (pidx !== null) setUsePersonalised(true);
    setMounted(true);
  }, []);

  // Active general prompt bank: localised if available, English fallback
  const generalBank = PROMPTS.map((k) => t[k]);

  // Active emotion-specific bank: normalise canonical names (sadness→sad, anger→angry, joy→happy, etc.)
  const emotionKey = toPromptKey(arc.dominantEmotion ?? "");
  const personalisedBank = usePersonalised
    ? (EMOTION_PROMPTS[emotionKey]?.map((k) => t[k]) ?? null)
    : null;

  const prompt = personalisedBank
    ? personalisedBank[promptIndex % personalisedBank.length]
    : generalBank[promptIndex % generalBank.length];

  function handleCheckin() {
    setAnalytics(loadAnalyticsData());
    setArc(loadEmotionArc());
  }

  function handleTryAnother() {
    setUsePersonalised(false);
    setPromptIndex((i) => (i + 1) % generalBank.length);
    setResponse("");
    setSaved(false);
  }

  function handleSave() {
    const text = response.trim();
    if (!text) return;

    const entry: ReflectionEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      prompt,
      response: text,
      createdAt: Date.now(),
    };

    const updated = [entry, ...entries];
    setEntries(updated);
    saveEntries(updated);
    setThemes(computeThemes(updated));
    setResponse("");
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    showToast(t.toastSaved);
  }

  function handleSaveEdit(id: string) {
    const text = editText.trim();
    if (!text) return;
    const updated = entries.map((e) => e.id === id ? { ...e, response: text } : e);
    setEntries(updated);
    saveEntries(updated);
    setThemes(computeThemes(updated));
    setEditingId(null);
    showToast(t.toastUpdated);
  }

  // #15: Ctrl/Cmd+Enter to save reflection
  function onReflectionKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleSave();
    }
  }

  function handleDelete(id: string) {
    const updated = entries.filter((e) => e.id !== id);
    setEntries(updated);
    saveEntries(updated);
    setThemes(computeThemes(updated));
    showToast(t.toastDeleted, "info");
  }

  function handleExport() {
    exportReflections(entries, t, lang);
    if (entries.length > 0) showToast(t.toastDownloaded);
  }

  const todayStr = new Date().toDateString();
  const todayEntries = useMemo(
    () => entries.filter((e) => new Date(e.createdAt).toDateString() === todayStr),
    [entries, todayStr],
  );
  const alreadyAnsweredToday = useMemo(
    () => todayEntries.some((e) => e.prompt === prompt),
    [todayEntries, prompt],
  );
  const streak = useMemo(() => computeStreak(entries), [entries]);

  // EN-5: Social Proof Benchmarking
  const [socialProof, setSocialProof] = useState<{ percentileBetter: number; userActiveDays: number } | null>(null);
  useEffect(() => {
    fetch("/api/social-proof").then((r) => r.json()).then((data) => {
      if (data.available) setSocialProof({ percentileBetter: data.percentileBetter, userActiveDays: data.userActiveDays });
    }).catch(() => {});
  }, []);

  if (!mounted) return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-10">
      <SkeletonLoader rows={1} variant="card" />
      <SkeletonLoader rows={3} variant="list" />
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-sky-500 to-emerald-400 text-lg shadow-[0_8px_24px_rgba(15,23,42,0.5)]">
            🌱
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold text-zinc-50">{t.title}</h1>
              <LanguageButton />
            </div>
            <p className="text-[11px] text-zinc-500">
              {new Date().toLocaleDateString(lang, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </div>

        {/* Streak badge + Export */}
        <div className="flex items-center gap-2">
          {streak > 0 && (
            <div
              className="flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300"
              title={fmt(t.streakTitle, { n: streak })}
            >
              <span>🔥</span>
              <span>{fmt(streak === 1 ? t.streakOne : t.streakMany, { n: streak })}</span>
            </div>
          )}
          {/* #14: Export reflections as plain text */}
          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleExport}
              title={t.exportTitle}
              className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
            >
              <Download className="h-3 w-3" />
              {t.export}
            </button>
          )}
        </div>
      </div>

      {/* EN-5: Social Proof Benchmarking */}
      {socialProof && (
        <div className="rounded-xl border border-sky-400/15 bg-sky-500/5 px-4 py-2.5 text-xs text-zinc-400 leading-relaxed">
          {fmtNodes(t.socialProof, {
            days: (
              <span key="d" className="text-sky-300 font-medium">
                {fmt(socialProof.userActiveDays === 1 ? t.socialDaysOne : t.socialDaysMany, { n: socialProof.userActiveDays })}
              </span>
            ),
            pct: <span key="p" className="text-sky-300 font-medium">{socialProof.percentileBetter}%</span>,
          })}
        </div>
      )}

      {/* #4: Emotional arc card — shown when history data exists */}
      {arc.weekEmotions.some(Boolean) && (
        <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 shadow-sm backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              {t.yourWeek}
            </p>
            {arc.trend && (
              <span className={`text-[10px] font-medium ${
                arc.trend === "lighter" ? "text-emerald-400" :
                arc.trend === "heavier" ? "text-amber-400" : "text-zinc-400"
              }`}>
                {arc.trend === "lighter" ? t.trendLighter :
                 arc.trend === "heavier" ? t.trendHeavier : t.trendSteady}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {arc.weekEmotions.map((e, i) => (
              <div
                key={i}
                title={e || t.noData}
                className={`flex h-7 w-7 items-center justify-center rounded-full text-base transition ${
                  e ? "bg-white/10" : "bg-white/5 opacity-30"
                }`}
              >
                {e ? emotionEmoji(e) : "·"}
              </div>
            ))}
            {arc.dominantEmotion && (
              <span className="ms-2 text-[11px] text-zinc-400">
                {fmt(t.mostlyX, { emotion: emotionLabel(arc.dominantEmotion, t) })}
              </span>
            )}
          </div>
          {/* #14: Chat-to-Grow bridge — link back to chat when emotion data comes from chat history */}
          {arc.dominantEmotion && (
            <p className="mt-2 text-[10px] text-zinc-500">
              {t.basedOnChats}{" "}
              <a href="/chat" className="text-indigo-400/80 underline underline-offset-2 hover:text-indigo-300 transition">
                {t.continueInChat}
              </a>
            </p>
          )}
          {usePersonalised && personalisedBank && (
            <p className="mt-1 text-[10px] text-indigo-400/80">
              {t.tailored}{" "}
              <button
                type="button"
                onClick={() => { setUsePersonalised(false); setPromptIndex(getDailyPromptIndex()); }}
                className="underline underline-offset-2 hover:text-indigo-300 transition"
              >
                {t.useGeneral}
              </button>
            </p>
          )}
        </div>
      )}

      {/* Quick emotion check-in */}
      <WebFeelSection onCheckin={handleCheckin} />

      {/* Emotion analytics — TRENDS_INSIGHTS.
        *
        * 🔴 THE `.allowed` CHECK IS DELIBERATELY ABSENT. Do not "fix" this.
        *
        * Every other feature gate in the product blocks with `.allowed`; this
        * one shows a nudge and renders the charts anyway. That asymmetry looks
        * like an oversight and was nearly corrected as one on 2026-09-26.
        *
        * It is a product decision (owner, 2026-09-26): free plans SEE the
        * radar chart and heatmap with an upgrade prompt. The data is not
        * withheld — the preview IS the upsell. Blocking it would remove the
        * only reason a free user learns the feature exists.
        *
        * The tutorial matches: those cards read `free: "Preview"`, not
        * `free: false`. `trendsInsightsIsPreviewNotBlocked.test.ts` pins both
        * halves, so changing one without the other fails the build.
        */}
      {insightsGate.nudge && !insightsGate.loading && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-400/20 bg-indigo-500/8 px-3 py-2.5">
          <p className="text-[11px] text-indigo-200/80">
            {fmtNodes(t.insightsNudge, {
              plus: <span key="p" className="font-semibold text-indigo-300">{t.imotaraPlus}</span>,
            })}
          </p>
          <Link
            href="/upgrade"
            className="shrink-0 rounded-full bg-indigo-500/20 px-2.5 py-1 text-[10px] font-semibold text-indigo-300 transition hover:bg-indigo-500/30"
          >
            {t.upgrade}
          </Link>
        </div>
      )}

      {/* Emotion radar chart */}
      <EmotionRadarChart radarFreq={analytics.radarFreq} radarMax={analytics.radarMax} />

      {/* 12-week mood heatmap */}
      <MoodHeatmap weeks={analytics.heatmapWeeks} />

      {/* First-time nudge — shown when no emotion history yet */}
      {!arc.weekEmotions.some(Boolean) && entries.length === 0 && (
        <div className="rounded-2xl border border-indigo-400/15 bg-indigo-500/5 px-4 py-3 text-[11px] text-zinc-400">
          <span className="me-1">💬</span>
          {t.firstNudge}{" "}
          <a href="/chat" className="text-indigo-400/80 underline underline-offset-2 hover:text-indigo-300 transition">
            {t.startChat}
          </a>
        </div>
      )}

      {/* EN-4: 30-Day Reflection Challenge */}
      {challengeShow && (
        <div className="relative">
          <ChallengeSection />
          <div className="absolute end-3 top-3 z-10">
            <button
              type="button"
              aria-label={t.challengeOptions}
              onClick={() => setOpenGrowMenu(openGrowMenu === "challenge" ? null : "challenge")}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/30 text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </button>
            {openGrowMenu === "challenge" && (
              <div className="absolute end-0 top-8 z-50 min-w-[180px] overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-xl">
                <button type="button" onClick={() => setOpenGrowMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.dismissForNow}</button>
                <button type="button" onClick={() => { try { localStorage.setItem("imotara.challenge.show.v1", "0"); } catch {} setChallengeShow(false); setOpenGrowMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.dontShowAgain}</button>
                <a href="/settings" className="block w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.settings}</a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Today's prompt card */}
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-sm backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            {t.todaysPrompt}
          </p>
          {!alreadyAnsweredToday && (
            <button
              type="button"
              onClick={handleTryAnother}
              className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
              title={t.seeDifferentPrompt}
            >
              <span>↻</span> {t.tryAnother}
            </button>
          )}
        </div>
        <p className="text-sm leading-relaxed text-zinc-100">{prompt}</p>
      </div>

      {/* Response area */}
      {alreadyAnsweredToday ? (
        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {t.alreadyReflected}
          <button
            type="button"
            onClick={handleTryAnother}
            className="ms-3 text-[11px] underline underline-offset-2 opacity-70 hover:opacity-100"
          >
            {t.tryDifferentAnyway}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            ref={textareaRef}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            onKeyDown={onReflectionKeyDown}
            rows={5}
            aria-label={t.yourReflection}
            placeholder={t.reflectionPlaceholder}
            className="w-full resize-none rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-white/25 focus:ring-1 focus:ring-white/10"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-zinc-600">{t.savedLocally}</span>
              {/* Keyboard shortcut pill */}
              <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-500 font-mono select-none">
                ⌘↵
              </span>
              {/* Char count */}
              <span className={`text-[11px] tabular-nums transition-colors ${
                response.trim().length >= MIN_QUALITY_CHARS ? "text-emerald-400/80" : "text-zinc-600"
              }`}>
                {response.length}{response.trim().length >= MIN_QUALITY_CHARS
                  ? " ✓"
                  : response.length > 0 ? ` / ${MIN_QUALITY_CHARS}` : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={!response.trim()}
              className="rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 px-5 py-2 text-sm font-medium text-black shadow transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {saved ? t.savedCheck : t.saveReflection}
            </button>
          </div>
        </div>
      )}

      {/* #2/#3: Recurring themes from past reflections */}
      {themes.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 shadow-sm backdrop-blur-md">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            {t.themesReflections}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {themes.map((theme) => (
              <span
                key={theme}
                className="rounded-full border border-indigo-400/20 bg-indigo-500/10 px-2.5 py-1 text-[11px] capitalize text-indigo-300"
              >
                {theme}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-zinc-600">
            {t.themesReflectionsNote}
          </p>
        </div>
      )}

      {/* Letter to future self */}
      <FutureLetterSection showToast={showToast} />

      {/* Daily Journal */}
      {journalShow && (
        <div className="relative">
          <JournalSection dominantEmotion={arc.dominantEmotion ?? undefined} />
          <div className="absolute end-3 top-3 z-10">
            <button
              type="button"
              aria-label={t.journalOptions}
              onClick={() => setOpenGrowMenu(openGrowMenu === "journal" ? null : "journal")}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/30 text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </button>
            {openGrowMenu === "journal" && (
              <div className="absolute end-0 top-8 z-50 min-w-[180px] overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-xl">
                <button type="button" onClick={() => setOpenGrowMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.dismissForNow}</button>
                <button type="button" onClick={() => { try { localStorage.setItem("imotara.journal.show.v1", "0"); } catch {} setJournalShow(false); setOpenGrowMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.dontShowAgain}</button>
                <a href="/settings" className="block w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.settings}</a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast(null)}
        />
      )}

      {/* Past reflections */}
      {entries.length > 0 && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition"
          >
            <span>{showHistory ? "▲" : "▼"}</span>
            {fmt(t.pastReflections, { n: entries.length })}
          </button>

          {showHistory && (
            <ul className="space-y-3">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-sm"
                >
                  <p className="mb-1 text-[10px] text-zinc-500">
                    {new Date(entry.createdAt).toLocaleDateString(lang, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  <p className="mb-2 text-[11px] italic text-zinc-400 leading-snug">
                    {entry.prompt}
                  </p>

                  {editingId === entry.id ? (
                    <div className="space-y-2">
                      <textarea
                        ref={editRef}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                            e.preventDefault();
                            handleSaveEdit(entry.id);
                          }
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        rows={4}
                        autoFocus
                        className="w-full resize-none rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-indigo-400/50 focus:ring-1 focus:ring-indigo-500/40"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(entry.id)}
                          disabled={!editText.trim()}
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-500/80 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-indigo-500 disabled:opacity-40"
                        >
                          <Check className="h-3 w-3" /> {t.save}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="text-[11px] text-zinc-500 hover:text-zinc-300 transition"
                        >
                          {t.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">
                      {entry.response}
                    </p>
                  )}

                  <div className="mt-3 flex items-center gap-3">
                    {editingId !== entry.id && (
                      <button
                        type="button"
                        onClick={() => { setEditingId(entry.id); setEditText(entry.response); }}
                        className="inline-flex items-center gap-1 text-[10px] text-zinc-600 hover:text-zinc-300 transition"
                      >
                        <Pencil className="h-3 w-3" /> {t.edit}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id)}
                      className="text-[10px] text-zinc-600 hover:text-red-400 transition"
                    >
                      {t.delete}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
