// src/app/history/page.tsx
"use client";

import StatusLine, { useStatusText } from "@/components/imotara/StatusLine";
import { useTokenText } from "@/lib/imotara/tokenText";
import { fmt as fmtTok } from "@/lib/lang/pageText";
import LanguageButton from "@/components/imotara/LanguageButton";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MessageSquare, Download, Clock, Search, X as XIcon, MoreVertical } from "lucide-react";
import EmotionHistory from "@/components/imotara/EmotionHistory";
import MoodHeatmap from "@/components/imotara/MoodHeatmap";
import SkeletonLoader from "@/components/imotara/SkeletonLoader";
import OnThisDay from "@/components/imotara/OnThisDay";
import EmotionRadarChart from "@/components/imotara/EmotionRadarChart";
import { fmt, fmtNodes } from "@/lib/lang/pageText";
import { useHistoryText, emotionName, weekdayShort, type HistoryText } from "@/components/imotara/historyText";
import { useAnalysisConsent } from "@/hooks/useAnalysisConsent";
import { getHistory } from "@/lib/imotara/history";
import Toast, { type ToastType } from "@/components/imotara/Toast";
import useFeatureGate from "@/hooks/useFeatureGate";
import {
  loadStoredYearReview,
  generateYearReview,
  reviewYear,
  type YearReview,
} from "@/lib/imotara/yearInReview";

const MINDSET_PREFS_KEY = "imotara:mindset.analysis.prefs.v1";
type MindsetPrefs = { today: boolean; week7: boolean; days30: boolean; allTime: boolean };

const EMOTION_ICON: Record<string, string> = {
  joy: "😊", happy: "😊", happiness: "😊",
  sad: "😔", sadness: "😔", lonely: "🌧️",
  angry: "😤", anger: "😤", stressed: "😰", stress: "😰",
  anxious: "😟", anxiety: "😟", fear: "😟",
  neutral: "😐", surprise: "😮", hopeful: "🌱", hope: "🌱",
  gratitude: "🙏", grateful: "🙏", confused: "🤔",
};

type MindsetResult = {
  dominant: string;
  breakdown: [string, number][];
  total: number;
  avgIntensity: number;
  intensityLabel: "intensityIntense" | "intensityModerate" | "intensityCalm";
} | null;

function computeMindsetAnalysis(rawItems: any[], fromMs: number, toMs: number): MindsetResult {
  // Web history stores EmotionRecord (no "from" field — all entries are user emotion records).
  // createdAt is the canonical timestamp; timestamp is a legacy fallback.
  const items = rawItems.filter((r: any) =>
    !r.deleted &&
    (r.createdAt ?? r.timestamp ?? 0) >= fromMs &&
    (r.createdAt ?? r.timestamp ?? 0) <= toMs
  );
  if (items.length === 0) return null;
  const freq: Record<string, number> = {};
  const intensities: number[] = [];
  for (const r of items) {
    const e = (r.emotion?.trim().toLowerCase()) || "neutral";
    freq[e] = (freq[e] ?? 0) + 1;
    if (typeof r.intensity === "number" && r.intensity > 0) intensities.push(r.intensity);
  }
  const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]) as [string, number][];
  const dominant = sorted[0]?.[0] ?? "neutral";
  const avg = intensities.length ? intensities.reduce((a, b) => a + b, 0) / intensities.length : 0;
  return {
    dominant,
    breakdown: sorted.slice(0, 4),
    total: items.length,
    avgIntensity: avg,
    intensityLabel: avg >= 0.65 ? "intensityIntense" : avg >= 0.35 ? "intensityModerate" : "intensityCalm",
  };
}

function getChatMessagesForPeriod(fromMs: number, toMs: number): string[] {
  const results: string[] = [];

  // Primary: thread-based chat storage { threads: [{ messages: [{ role, content, createdAt }] }] }
  try {
    const PROFILE_KEY = "imotara.profile.v1";
    const LOCAL_USER_KEY = "imotara.localUserId.v1";
    let uid = "";
    try {
      const prof = window.localStorage.getItem(PROFILE_KEY);
      if (prof) uid = (JSON.parse(prof) as { id?: string })?.id?.trim() ?? "";
    } catch { /* ignore */ }
    if (!uid) uid = window.localStorage.getItem(LOCAL_USER_KEY) ?? "";
    const key = uid ? `imotara.chat.v1.${uid}` : "imotara.chat.v1";
    const raw = window.localStorage.getItem(key) ?? window.localStorage.getItem("imotara.chat.v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      const threads: any[] = Array.isArray(parsed.threads) ? parsed.threads : [];
      for (const thread of threads) {
        const messages: any[] = Array.isArray(thread.messages) ? thread.messages : [];
        for (const m of messages) {
          if (
            m.role === "user" &&
            typeof m.content === "string" && m.content.trim() &&
            (m.createdAt ?? 0) >= fromMs && (m.createdAt ?? 0) <= toMs
          ) {
            results.push(m.content.trim());
          }
        }
      }
    }
  } catch { /* ignore */ }

  if (results.length > 0) return results;

  // Fallback: use EmotionRecord.message from history (same source as the breakdown bars).
  // Always available when the capsule has data, so the insight is never empty when the graph shows.
  try {
    const hist: any[] = JSON.parse(window.localStorage.getItem("imotara:history:v1") ?? "[]");
    for (const r of hist) {
      if (
        !r.deleted &&
        typeof r.message === "string" && r.message.trim() &&
        (r.createdAt ?? r.timestamp ?? 0) >= fromMs &&
        (r.createdAt ?? r.timestamp ?? 0) <= toMs
      ) {
        results.push(r.message.trim());
      }
    }
  } catch { /* ignore */ }

  return results;
}

// ── 30-day mood line chart (pure SVG, no external library) ───────────────────
const EMOTION_SENTIMENT: Record<string, number> = {
  joy: 1, happy: 1, happiness: 1, hopeful: 0.8, hope: 0.8, gratitude: 0.7, grateful: 0.7,
  neutral: 0, surprise: 0.1,
  confused: -0.2, stressed: -0.5, stress: -0.5, anxious: -0.6, anxiety: -0.6, fear: -0.6,
  sad: -0.8, sadness: -0.8, lonely: -0.8, anger: -0.7, angry: -0.7, disgust: -0.6,
};

function MoodLineChart30({ t }: { t: HistoryText }) {
  const [points, setPoints] = useState<{ day: string; val: number | null }[]>([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("imotara:history:v1");
      if (!raw) return;
      const all: any[] = JSON.parse(raw);
      const byDay: Record<string, number[]> = {};
      const now = Date.now();
      for (const r of all) {
        if (r.deleted || !r.emotion) continue;
        const ts = r.createdAt ?? r.timestamp ?? 0;
        if (ts < now - 30 * 86_400_000) continue;
        const d = new Date(ts);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const s = EMOTION_SENTIMENT[r.emotion.toLowerCase().trim()] ?? 0;
        (byDay[key] = byDay[key] ?? []).push(s);
      }
      const result: { day: string; val: number | null }[] = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now - i * 86_400_000);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const vals = byDay[key];
        result.push({ day: key, val: vals ? vals.reduce((a, b) => a + b, 0) / vals.length : null });
      }
      setPoints(result);
    } catch { /* ignore */ }
  }, []);

  const hasData = points.some((p) => p.val !== null);
  if (!hasData) return null;

  const W = 560; const H = 80; const PAD = 8;
  const innerW = W - PAD * 2; const innerH = H - PAD * 2;
  // val range: -1 to 1 → y range: PAD to PAD+innerH (inverted, top = positive)
  const toY = (v: number) => PAD + innerH / 2 - (v * innerH) / 2;
  const toX = (i: number) => PAD + (i / 29) * innerW;

  const filled = points.map((p, i) => ({ x: toX(i), y: p.val !== null ? toY(p.val) : null }));
  // Build polyline skipping nulls — connect contiguous segments
  const segments: string[][] = [];
  let cur: string[] = [];
  for (const pt of filled) {
    if (pt.y === null) { if (cur.length) { segments.push(cur); cur = []; } }
    else { cur.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`); }
  }
  if (cur.length) segments.push(cur);

  const zerY = toY(0).toFixed(1);

  return (
    <div className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
      <p className="mb-3 text-sm font-semibold text-zinc-200">{t.trend30Title}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 80 }} aria-label={t.trend30Aria}>
        <defs>
          <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="50%" stopColor="#a5b4fc" />
            <stop offset="100%" stopColor="#f87171" />
          </linearGradient>
        </defs>
        {/* Zero line */}
        <line x1={PAD} y1={zerY} x2={W - PAD} y2={zerY} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        {/* Positive zone tint */}
        <rect x={PAD} y={PAD} width={innerW} height={innerH / 2} fill="rgba(52,211,153,0.04)" rx="2" />
        {/* Negative zone tint */}
        <rect x={PAD} y={PAD + innerH / 2} width={innerW} height={innerH / 2} fill="rgba(244,63,94,0.04)" rx="2" />
        {/* Mood line segments */}
        {segments.map((seg, si) => (
          <polyline key={si} points={seg.join(" ")} fill="none" stroke="url(#moodGrad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {/* Data dots */}
        {filled.map((pt, i) =>
          pt.y !== null ? (
            <circle key={i} cx={pt.x.toFixed(1)} cy={pt.y.toFixed(1)} r="2.5" fill={pt.y < toY(0) ? "#f87171" : "#34d399"} opacity="0.7" />
          ) : null
        )}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-zinc-600">
        <span>{t.trend30Ago}</span>
        <span className="text-zinc-500 text-center">{t.trendLegend}</span>
        <span>{t.trendToday}</span>
      </div>
    </div>
  );
}

// #1: Weekly trend summary computed from localStorage emotion history
const EMOTION_EMOJI: Record<string, string> = {
  joy: "😊", happy: "😊", happiness: "😊",
  sad: "😔", sadness: "😔", lonely: "🌧️",
  angry: "😤", anger: "😤",
  stressed: "😰", stress: "😰",
  anxious: "😟", anxiety: "😟", fear: "😟",
  neutral: "😐", surprise: "😮",
};

// ── 7-day dot calendar ───────────────────────────────────────────────────────
const DOT_STYLE: Record<string, { color: string; emoji: string; label: keyof HistoryText }> = {
  joy:       { color: "rgba(250,204,21,0.80)",  emoji: "😄", label: "dotJoy" },
  gratitude: { color: "rgba(5,150,105,0.80)",   emoji: "💚", label: "dotGratitude" },
  sadness:   { color: "rgba(37,99,235,0.75)",   emoji: "💙", label: "dotSadness" },
  anger:     { color: "rgba(220,38,38,0.75)",   emoji: "❤️", label: "dotAnger" },
  fear:      { color: "rgba(202,138,4,0.75)",   emoji: "💛", label: "dotFear" },
  disgust:   { color: "rgba(124,58,237,0.75)",  emoji: "🟣", label: "dotDisgust" },
  surprise:  { color: "rgba(6,182,212,0.75)",   emoji: "🩵", label: "dotSurprise" },
  neutral:   { color: "rgba(100,116,139,0.50)", emoji: "⚪️", label: "dotNeutral" },
};

function SevenDayDots({ t, lang }: { t: HistoryText; lang: string }) {
  // Was useMemo(..., []) — reading localStorage (external, mutable) inside a
  // memo with an empty dep array is a render-time side effect disguised as a
  // pure computation: React Compiler correctly refuses to optimize it, and
  // more importantly it meant this display could never refresh after mount
  // even when history changed elsewhere. useState+useEffect matches the
  // identical, already-correct pattern used by MoodLineChart30 above.
  const [days, setDays] = useState<{ dateKey: string; dominant: string | null; count: number; weekday: number; isToday: boolean }[]>([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("imotara:history:v1");
      if (!raw) { setDays([]); return; }
      const all = JSON.parse(raw) as any[];
      if (!Array.isArray(all)) { setDays([]); return; }
      setDays(Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        const dateKey = d.toISOString().slice(0, 10);
        const dayStart = new Date(dateKey).getTime();
        const dayEnd = dayStart + 86_400_000;
        const recs = all.filter((r: any) => !r.deleted && r.createdAt >= dayStart && r.createdAt < dayEnd && r.emotion);
        const freq: Record<string, number> = {};
        for (const r of recs as any[]) freq[r.emotion] = (freq[r.emotion] ?? 0) + 1;
        const dominant = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
        return { dateKey, dominant, count: recs.length, weekday: d.getDay(), isToday: i === 6 };
      }));
    } catch { setDays([]); }
  }, []);

  if (days.length === 0) return null;
  return (
    <div className="mb-4 rounded-2xl border border-white/8 bg-white/3 px-4 py-4">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-zinc-500">{t.sevenDayTitle}</p>
      <div className="flex justify-between gap-1">
        {days.map((day) => {
          const s = day.dominant ? DOT_STYLE[day.dominant] : null;
          return (
            <div key={day.dateKey} className="flex flex-1 flex-col items-center gap-1.5">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm${day.isToday ? " ring-2 ring-sky-400/50" : ""}`}
                style={{ backgroundColor: s ? s.color : "rgba(100,116,139,0.10)", border: s ? "none" : "1px solid rgba(100,116,139,0.20)" }}
                title={s ? fmt(day.count === 1 ? t.dotEntriesOne : t.dotEntriesMany, { label: t[s.label], n: day.count }) : t.noEntries}
              >
                {s ? <span>{s.emoji}</span> : <span className="text-zinc-600 text-base">·</span>}
              </div>
              <span className="text-[9px] text-zinc-500">{weekdayShort(lang, day.weekday)}</span>
              {day.count > 0 && <span className="text-[9px] text-zinc-600">{day.count}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type WeeklySummary = {
  topEmotion: string;
  topCount: number;
  total: number;
  trend: "up" | "down" | "steady" | null;
  suggestion: keyof HistoryText;
  peakDay: number | null;
  prevTotal: number;
};

// #362: keys into history/<lang>.json
const SUGGESTIONS: Record<string, keyof HistoryText> = {
  sadness: "suggestSadness",
  fear: "suggestFear",
  anger: "suggestAnger",
  joy: "suggestJoy",
  gratitude: "suggestGratitude",
  neutral: "suggestNeutral",
  surprise: "suggestSurprise",
  disgust: "suggestDisgust",
};

function computeWeeklySummary(): WeeklySummary | null {
  try {
    const raw = window.localStorage.getItem("imotara:history:v1");
    if (!raw) return null;
    const all = JSON.parse(raw) as any[];
    if (!Array.isArray(all)) return null;
    const now = Date.now();
    const weekMs = 7 * 86_400_000;
    const thisWeek = all.filter(
      (r) => !r.deleted && r.createdAt >= now - weekMs && r.emotion && r.emotion !== "neutral",
    );
    if (thisWeek.length < 3) return null;

    const freq: Record<string, number> = {};
    const intensities: number[] = [];
    const dayCount: Record<number, number> = {};
    for (const r of thisWeek) {
      freq[r.emotion] = (freq[r.emotion] ?? 0) + 1;
      if (typeof r.intensity === "number") intensities.push(r.intensity);
      const day = new Date(r.createdAt).getDay();
      dayCount[day] = (dayCount[day] ?? 0) + 1;
    }
    const topEmotion = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];

    const peakDayNum = Object.entries(dayCount).sort((a, b) => Number(b[1]) - Number(a[1]))[0]?.[0];
    const peakDay = peakDayNum != null && Number(peakDayNum) >= 0 && Number(peakDayNum) <= 6 ? Number(peakDayNum) : null;

    const avgThis =
      intensities.length ? intensities.reduce((a, b) => a + b, 0) / intensities.length : 0.5;
    const prevWeekRecords = all.filter(
      (r) =>
        !r.deleted &&
        r.createdAt >= now - 2 * weekMs &&
        r.createdAt < now - weekMs &&
        typeof r.intensity === "number",
    );
    let trend: WeeklySummary["trend"] = null;
    if (prevWeekRecords.length >= 2) {
      const avgPrev = prevWeekRecords.reduce((s: number, r: any) => s + r.intensity, 0) / prevWeekRecords.length;
      const diff = avgThis - avgPrev;
      trend = diff > 0.08 ? "up" : diff < -0.08 ? "down" : "steady";
    }

    const suggestion = SUGGESTIONS[topEmotion] ?? SUGGESTIONS.neutral;
    return { topEmotion, topCount: freq[topEmotion] ?? 1, total: thisWeek.length, trend, suggestion, peakDay, prevTotal: prevWeekRecords.length };
  } catch {
    return null;
  }
}

// Year review stores the peak month as an English name ("March"); show it in the page language.
const EN_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function monthNameIn(lang: string, stored: string, t: HistoryText): string {
  const i = EN_MONTHS.indexOf(String(stored ?? "").trim().toLowerCase());
  if (i < 0) return stored === "several months" ? t.severalMonths : stored;
  try {
    return new Date(2026, i, 1).toLocaleDateString(lang, { month: "long" });
  } catch {
    return stored;
  }
}

export default function HistoryPage() {
  const { t: tokT } = useTokenText();
  const { mode } = useAnalysisConsent();
  // #362: every word follows the one Imotara language (history/<lang>.json)
  const { t, lang } = useHistoryText();
  const exportGate = useFeatureGate("EXPORT_DATA");
  const historyDaysGate = useFeatureGate("HISTORY_DAYS_LIMIT");
  // HISTORY_DAYS_LIMIT always returns enabled:true with params.days
  const historyDays = (historyDaysGate.gateResult.enabled
    ? ((historyDaysGate.gateResult.params?.days as number | undefined) ?? 7)
    : 7);
  const [exporting, setExporting] = useState(false);
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummary | null>(null);
  const [hasHistory, setHasHistory] = useState(true);
  const [loading, setLoading] = useState(true);
  const historyStatusT = useStatusText();
  const [toast, setToast] = useState<{ message: string; type?: ToastType } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [searchResultCount, setSearchResultCount] = useState(-1);
  const [showSearch, setShowSearch] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [yearReview, setYearReview] = useState<YearReview | null>(null);
  const [yearReviewLoading, setYearReviewLoading] = useState(false);
  const [yearReviewExpanded, setYearReviewExpanded] = useState(false);
  const [mindsetPrefs, setMindsetPrefs] = useState<MindsetPrefs>({ today: false, week7: false, days30: false, allTime: false });
  const [mindsetAnalyses, setMindsetAnalyses] = useState<Record<string, MindsetResult>>({});
  const [expandedCapsules, setExpandedCapsules] = useState<Record<string, boolean>>({});
  // #361 step 24 (mock-up screen 5): tokens on ⇒ an insight is written only after "See insight · 18 tokens".
  const [capsuleInsights, setCapsuleInsights] = useState<Record<string, { analysis: string; advice: string } | "loading" | "error" | { need: number; enough: boolean }>>({});
  const [openCapsuleMenu, setOpenCapsuleMenu] = useState<string | null>(null);
  const [mindsetDismissedSession, setMindsetDismissedSession] = useState<Set<keyof MindsetPrefs>>(new Set());
  const [otdShow, setOtdShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.history.otd.show.v1") !== "0";
  });
  const [moodChartEnabled, setMoodChartEnabled] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.mood.chart.show.v1") !== "0";
  });

  const handleCapsuleToggle = (key: keyof MindsetPrefs) => {
    const nowExpanded = !(expandedCapsules[key] ?? false);
    setExpandedCapsules((v) => ({ ...v, [key]: nowExpanded }));
    if (!nowExpanded) return;
    // Already fetched
    if (capsuleInsights[key] && capsuleInsights[key] !== "error") return;
    // Determine time window
    const now = Date.now();
    const todayStart = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
    const fromMs = key === "today" ? todayStart : key === "week7" ? now - 7 * 86_400_000 : key === "days30" ? now - 30 * 86_400_000 : 0;
    const periodLabel = key === "today" ? "today" : key === "week7" ? "the last 7 days" : key === "days30" ? "the last 30 days" : "all time";
    const msgs = getChatMessagesForPeriod(fromMs, now);
    if (msgs.length === 0) {
      setCapsuleInsights((v) => ({ ...v, [key]: { analysis: "", advice: "" } }));
      return;
    }
    fetchInsight(key, msgs, periodLabel, false);
  };

  // One request id per card, so a retry after "See insight" is never charged twice (the server keys on it).
  const insightRequestIds = useRef<Record<string, string>>({});
  const fetchInsight = (key: string, msgs: unknown[], periodLabel: string, pay: boolean) => {
    if (pay && !insightRequestIds.current[key]) insightRequestIds.current[key] = `ins-${key}-${Date.now().toString(36)}`;
    setCapsuleInsights((v) => ({ ...v, [key]: "loading" }));
    fetch("/api/mindset-analysis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: msgs, period: periodLabel, ...(pay ? { pay: true, requestId: insightRequestIds.current[key] } : {}) }),
    })
      .then(async (r) => {
        if (r.status === 402) {
          const j = await r.json().catch(() => null);
          if (j?.error === "needs_tokens") return { __needs: { need: Number(j.need) || 18, enough: j.enough !== false } };
        }
        // ⛔ r.json() ran unconditionally, so a 502/500 body was read for
        // `analysis` it does not have, and `?? ""` below turned the failure
        // into an empty SUCCESS. An outage and "nothing to say about you"
        // looked identical. Same defect as mobile's HistoryScreen.
        if (!r.ok) throw new Error(`mindset-analysis HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => setCapsuleInsights((v) => ({ ...v, [key]: data.__needs ? data.__needs : { analysis: data.analysis ?? "", advice: data.advice ?? "" } })))
      .catch(() => setCapsuleInsights((v) => ({ ...v, [key]: "error" })));
  };
  const payForInsight = (key: keyof MindsetPrefs) => {
    const now = Date.now();
    const todayStart = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
    const fromMs = key === "today" ? todayStart : key === "week7" ? now - 7 * 86_400_000 : key === "days30" ? now - 30 * 86_400_000 : 0;
    const periodLabel = key === "today" ? "today" : key === "week7" ? "the last 7 days" : key === "days30" ? "the last 30 days" : "all time";
    fetchInsight(key, getChatMessagesForPeriod(fromMs, now), periodLabel, true);
  };

  useEffect(() => {
    setWeeklySummary(computeWeeklySummary());
    // Start with loading=true; show timeline (hasHistory=true) so EmotionHistory
    // component can mount and trigger its own server seed if localStorage is empty.
    // After a short delay, recheck localStorage so the empty-state card reflects
    // the result of any auto-seed that happened inside EmotionHistory.
    const checkStorage = () => {
      try {
        const raw = window.localStorage.getItem("imotara:history:v1");
        const all = raw ? JSON.parse(raw) : [];
        const count = Array.isArray(all) ? all.filter((r: any) => !r.deleted).length : 0;
        setHasHistory(count > 0);
      } catch {
        setHasHistory(true); // assume data exists on error
      }
    };

    // Always render EmotionHistory (hasHistory=true) so auto-seed can run;
    // recheck after 2s to reflect any newly seeded data.
    setHasHistory(true);
    setLoading(false);
    const timer = setTimeout(checkStorage, 2000);
    return () => clearTimeout(timer);
  }, []);

  // Load mindset analysis prefs and compute analyses
  // Uses a shared function so it can be called both on mount and when
  // localStorage changes (e.g. user toggled prefs in Settings without remounting this page).
  const reloadMindsetAnalyses = () => {
    try {
      const raw = localStorage.getItem(MINDSET_PREFS_KEY);
      const prefs: MindsetPrefs = raw
        ? { today: false, week7: false, days30: false, allTime: false, ...JSON.parse(raw) }
        : { today: false, week7: false, days30: false, allTime: false };
      setMindsetPrefs(prefs);
      const hist: any[] = (() => { try { return JSON.parse(localStorage.getItem("imotara:history:v1") ?? "[]"); } catch { return []; } })();
      const now = Date.now();
      const todayStart = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
      const results: Record<string, MindsetResult> = {};
      if (prefs.today)   results.today   = computeMindsetAnalysis(hist, todayStart, now);
      if (prefs.week7)   results.week7   = computeMindsetAnalysis(hist, now - 7 * 86_400_000, now);
      if (prefs.days30)  results.days30  = computeMindsetAnalysis(hist, now - 30 * 86_400_000, now);
      if (prefs.allTime) results.allTime = computeMindsetAnalysis(hist, 0, now);
      setMindsetAnalyses(results);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!openCapsuleMenu) return;
    const close = () => setOpenCapsuleMenu(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openCapsuleMenu]);

  useEffect(() => {
    reloadMindsetAnalyses();
    // Re-read prefs when Settings dispatches the custom event (same-tab SPA navigation)
    const onPrefsChanged = () => reloadMindsetAnalyses();
    window.addEventListener("imotara:mindsetPrefsChanged", onPrefsChanged);
    // Also handle cross-tab storage changes
    const onStorage = (e: StorageEvent) => {
      if (e.key === MINDSET_PREFS_KEY) reloadMindsetAnalyses();
      if (e.key === "imotara.mood.chart.show.v1") {
        setMoodChartEnabled(localStorage.getItem("imotara.mood.chart.show.v1") !== "0");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("imotara:mindsetPrefsChanged", onPrefsChanged);
      window.removeEventListener("storage", onStorage);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load or generate Year in Review
  useEffect(() => {
    const y = reviewYear();
    const stored = loadStoredYearReview(y);
    if (stored) { setYearReview(stored); return; }
    setYearReviewLoading(true);
    generateYearReview("you", y).then((review) => {
      if (review) setYearReview(review);
    }).finally(() => setYearReviewLoading(false));
  }, []);

  // Debounce search query before passing to EmotionHistory
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchQuery]);

  // Align wording with Chat + Settings
  const consentLabel =
    mode === "allow-remote"
      ? t.consentRemote
      : mode === "auto"
        ? t.consentAuto
        : t.consentLocal;

  async function handleExport() {
    if (!exportGate.allowed) {
      setToast({ message: t.exportPlusOnly, type: "error" });
      return;
    }
    // In log mode, show a soft nudge toast but still allow the export
    if (exportGate.nudge) {
      setToast({ message: t.exportNudge });
    }
    try {
      setExporting(true);
      const data = await getHistory();

      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);

      const ts = new Date().toISOString().replace(/[:.]/g, "-");
      const a = document.createElement("a");
      a.href = url;
      a.download = `imotara-history-${ts}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      URL.revokeObjectURL(url);
      setToast({ message: t.downloaded });
    } catch (err) {
      console.error("Failed to export history:", err);
      setToast({ message: t.exportFailed, type: "error" });
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      {toast && (
        <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
      )}
      {/* Global app top bar with nav + sync chip + conflicts */}
      <main className="mx-auto flex h-[calc(100vh-0px)] w-full max-w-7xl px-3 pb-6 pt-4 text-zinc-100 sm:px-4">
        <div className="flex flex-1 flex-col">
          {/* ---------------------------------------------------- */}
          {/* HEADER – Aurora glass with subtle glow / depth       */}
          {/* ---------------------------------------------------- */}
          <header
            className="relative z-20"
            aria-label={t.headerAria}
          >
            <div className="relative">
              {/* Soft aurora glow behind the header card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 -top-4 h-10 rounded-full bg-[radial-gradient(circle_at_10%_0%,rgba(129,140,248,0.38),transparent_55%),radial-gradient(circle_at_90%_0%,rgba(52,211,153,0.34),transparent_55%)] opacity-80 blur-2 sm:inset-x-6 sm:h-11"
              />

              <div className="imotara-glass-card animate-fade-in flex flex-col gap-2 rounded-2xl px-4 py-3 shadow-lg sm:flex-row sm:items-center sm:justify-between">
                {/* LEFT */}
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-sky-500 to-emerald-400 text-white shadow-[0_10px_30px_rgba(15,23,42,0.8)]">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <h1 className="truncate text-sm font-semibold text-zinc-50">
                        {t.title}
                      </h1>
                      <LanguageButton />
                    </div>
                    <p className="text-xs text-zinc-400">
                      {t.subtitle}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {t.groupedHint}
                    </p>
                    {/* Data controls hint – mirrors Chat header tone */}
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {fmtNodes(t.dataControls, {
                        link: (
                          <Link
                            key="link"
                            href="/privacy"
                            className="underline decoration-indigo-400/60 underline-offset-2 hover:text-indigo-300"
                          >
                            {t.dataControlsLink}
                          </Link>
                        ),
                      })}
                    </p>
                  </div>
                </div>

                {/* RIGHT */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] sm:justify-end">
                  {/* Consent badge */}
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] text-zinc-200 backdrop-blur-sm"
                    aria-label={fmt(t.consentAria, { mode: consentLabel })}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${mode === "allow-remote"
                        ? "bg-emerald-400"
                        : mode === "auto"
                        ? "bg-violet-400"
                        : "bg-zinc-500"
                        }`}
                      aria-hidden="true"
                    />
                    {consentLabel}
                  </span>

                  <span className="hidden max-w-xs text-[11px] text-zinc-500 sm:inline">
                    {t.consentShared}
                  </span>

                  {/* Search toggle */}
                  <button
                    type="button"
                    onClick={() => { setShowSearch((v) => !v); setSearchQuery(""); }}
                    aria-label={t.searchAria}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] shadow-sm transition ${
                      showSearch
                        ? "border-indigo-400/50 bg-indigo-500/20 text-indigo-200"
                        : "border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
                    }`}
                  >
                    <Search className="h-3 w-3" aria-hidden="true" />
                    <span>{t.search}</span>
                  </button>

                  {/* Export — gated on Imotara Plus */}
                  {exportGate.allowed || exportGate.nudge ? (
                    <button
                      type="button"
                      onClick={handleExport}
                      disabled={exporting}
                      aria-busy={exporting}
                      aria-label={t.exportAria}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200 shadow-sm transition hover:bg-white/10 hover:text-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>{exporting ? t.exporting : t.exportJson}</span>
                      {exportGate.nudge && !exportGate.loading && (
                        <span className="ms-0.5 rounded-full bg-indigo-500/25 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-300">{t.plus}</span>
                      )}
                    </button>
                  ) : (
                    <Link
                      href="/upgrade"
                      aria-label={t.upgradeExportAria}
                      className="inline-flex items-center gap-1 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-1 text-[11px] text-indigo-300 shadow-sm transition hover:bg-indigo-500/20"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>{t.exportJson}</span>
                      <span className="ms-0.5 rounded-full bg-indigo-500/25 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-300">{t.plus}</span>
                    </Link>
                  )}

                  {/* Back to Chat */}
                  <Link
                    href="/chat"
                    aria-label={t.backToChatAria}
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200 shadow-sm transition hover:bg-white/10 hover:text-zinc-50"
                  >
                    <MessageSquare className="h-3 w-3" aria-hidden="true" />
                    <span>{t.backToChat}</span>
                  </Link>
                </div>
              </div>
            </div>
          </header>

          {/* ---------------------------------------------------- */}
          {/* BODY                                                 */}
          {/* ---------------------------------------------------- */}
          <section className="flex-1 overflow-auto pt-6">
            <div className="mx-auto max-w-5xl space-y-4">
              {/* History retention notice — shown only when tier has a day limit */}
              {!historyDaysGate.loading && isFinite(historyDays) && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-amber-500/8 px-3 py-2">
                  <p className="text-[11px] text-amber-200/80">
                    <Clock className="me-1 inline h-3 w-3" aria-hidden="true" />
                    {fmtNodes(t.planLimit, { days: <strong key="days">{fmt(t.planDays, { n: historyDays })}</strong> })}{" "}
                    {/* After the Plus/Pro merge (L10) only Free has a finite
                        limit, so this notice reaches free users only and the
                        old "Plus for 90 days or Pro for unlimited" split no
                        longer describes anything that exists. */}
                    {t.planUpgrade}
                  </p>
                  <Link
                    href="/upgrade"
                    className="shrink-0 rounded-full bg-amber-500/20 px-2.5 py-1 text-[10px] font-semibold text-amber-300 transition hover:bg-amber-500/30"
                  >
                    {t.upgradeArrow}
                  </Link>
                </div>
              )}

              {/* Tip text + mini legend + guidance hint */}
              <div className="space-y-1 px-1">
                <p className="text-[11px] text-zinc-400">
                  {t.tipExport}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {fmtNodes(t.legend, {
                    synced: <span key="synced" className="text-emerald-300">●</span>,
                    conflict: <span key="conflict" className="text-amber-300">●</span>,
                  })}
                </p>
                {/* Guidance hint for teens – no functional change */}
                <p className="text-[11px] text-zinc-400">
                  {fmtNodes(t.entryHint, {
                    chat: (
                      <Link
                        key="chat"
                        href="/chat"
                        className="underline decoration-indigo-400/60 underline-offset-2 hover:text-indigo-300"
                      >
                        {t.chatLink}
                      </Link>
                    ),
                  })}
                </p>
              </div>

              {/* Weekly insight card */}
              {weeklySummary && (
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 shadow-sm backdrop-blur-md space-y-3">
                  {/* Header row */}
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                      {t.thisWeek}
                    </p>
                    <div className="flex items-center gap-2">
                      {weeklySummary.peakDay != null && (
                        <span className="text-[10px] text-zinc-500">
                          {fmtNodes(t.mostActive, { value: <span key="v" className="text-zinc-300">{weekdayShort(lang, weeklySummary.peakDay)}</span> })}
                        </span>
                      )}
                      {weeklySummary.trend && (
                        <span className={`text-[10px] font-medium ${
                          weeklySummary.trend === "down" ? "text-emerald-400" :
                          weeklySummary.trend === "up"   ? "text-amber-400"   : "text-zinc-400"
                        }`}>
                          {weeklySummary.trend === "down" ? t.trendEasing :
                           weeklySummary.trend === "up"   ? t.trendRising : t.trendSteady}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Emotion row */}
                  <div className="flex items-center gap-3">
                    <span className="text-2xl" aria-hidden="true">
                      {EMOTION_EMOJI[weeklySummary.topEmotion.toLowerCase()] ?? "💭"}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium capitalize text-zinc-100">
                        {fmt(t.mostlyX, { emotion: emotionName(t, weeklySummary.topEmotion) })}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {fmt(t.topOfTotal, { n: weeklySummary.topCount, total: weeklySummary.total })}
                        {weeklySummary.prevTotal > 0 && (
                          <> · {weeklySummary.total > weeklySummary.prevTotal ? t.vsLastWeekMore : weeklySummary.total < weeklySummary.prevTotal ? t.vsLastWeekFewer : t.vsLastWeekSame}</>
                        )}
                      </p>
                    </div>
                    <Link
                      href="/grow"
                      className="shrink-0 text-[11px] text-indigo-400/80 underline underline-offset-2 hover:text-indigo-300 transition"
                    >
                      {t.reflect}
                    </Link>
                  </div>

                  {/* Personalized suggestion */}
                  <p className="text-[11px] text-zinc-400 leading-relaxed border-t border-white/8 pt-3">
                    💡 {t[weeklySummary.suggestion]}
                  </p>
                </div>
              )}

              {/* Year in Review card */}
              {(yearReview || yearReviewLoading) && (
                <div className="rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-500/8 to-orange-500/6 px-4 py-4 shadow-sm backdrop-blur-md space-y-3">
                  {/* Header row */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-lg" aria-hidden="true">✦</span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-400/80">
                          {t.yearInReview}
                        </p>
                        <p className="text-xs font-semibold text-zinc-100">
                          {fmt(t.yearJourney, { year: yearReview?.year ?? reviewYear() })}
                        </p>
                      </div>
                    </div>
                    {yearReview && (
                      <button
                        type="button"
                        aria-label={yearReviewExpanded ? t.yearCollapseAria : t.yearReadAria}
                        onClick={() => setYearReviewExpanded((v) => !v)}
                        className="shrink-0 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-300 transition hover:bg-amber-500/20"
                      >
                        {yearReviewExpanded ? t.collapse : t.read}
                      </button>
                    )}
                  </div>

                  {/* Stats row */}
                  {yearReview && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-400 border-t border-amber-400/15 pt-3">
                      <span>{fmt(t.yearConversations, { n: yearReview.totalMessages })}</span>
                      <span className="capitalize">{fmtNodes(t.dominantTone, { emotion: <span key="e" className="text-zinc-200">{emotionName(t, yearReview.dominantEmotion)}</span> })}</span>
                      <span>{fmtNodes(t.mostActive, { value: <span key="v" className="text-zinc-200">{monthNameIn(lang, yearReview.peakMonth, t)}</span> })}</span>
                    </div>
                  )}

                  {/* Narrative */}
                  {yearReviewLoading && !yearReview && (
                    <p className="text-[12px] text-zinc-500 animate-pulse">{t.composingYear}</p>
                  )}
                  {yearReview && yearReviewExpanded && (
                    <div className="space-y-3 border-t border-amber-400/15 pt-3">
                      {yearReview.narrative.split("\n\n").filter(Boolean).map((para, i) => (
                        <p key={i} className="text-[13px] leading-relaxed text-zinc-200">
                          {para.trim()}
                        </p>
                      ))}
                      <button
                        type="button"
                        aria-label={t.copyAria}
                        onClick={() => {
                          navigator.clipboard?.writeText(yearReview.narrative).then(() => {
                            setToast({ message: t.copied });
                          });
                        }}
                        className="mt-2 inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-[11px] text-amber-300 transition hover:bg-amber-500/20"
                      >
                        {t.copy}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Mindset Analysis Capsules */}
              {(mindsetPrefs.today || mindsetPrefs.week7 || mindsetPrefs.days30 || mindsetPrefs.allTime) && (
                <div className="space-y-2">
                  <p className="px-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">{t.mindsetTitle}</p>
                  {([
                    { key: "today",   label: "capToday",   icon: "🌅" },
                    { key: "week7",   label: "capWeek7",   icon: "📅" },
                    { key: "days30",  label: "capDays30",  icon: "🗓️" },
                    { key: "allTime", label: "capAllTime", icon: "✦" },
                  ] as { key: keyof MindsetPrefs; label: keyof HistoryText; icon: string }[])
                    .filter(({ key }) => mindsetPrefs[key] && !mindsetDismissedSession.has(key))
                    .map(({ key, label, icon }) => {
                      const analysis = mindsetAnalyses[key];
                      const isExpanded = expandedCapsules[key] ?? false;
                      const dominantEmoji = analysis ? (EMOTION_ICON[analysis.dominant] ?? "💭") : null;
                      return (
                        <div key={key} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 shadow-sm backdrop-blur-md">
                          <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => handleCapsuleToggle(key)}
                            className="flex flex-1 min-w-0 items-center justify-between gap-3 ps-4 py-3 text-start"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="text-base" aria-hidden="true">{icon}</span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-zinc-200">{t[label]}</p>
                                {analysis ? (
                                  <p className="truncate text-[11px] text-zinc-500">
                                    {dominantEmoji} <span className="capitalize">{emotionName(t, analysis.dominant)}</span> · {fmt(analysis.total !== 1 ? t.momentsMany : t.momentsOne, { n: analysis.total })} · {t[analysis.intensityLabel]}
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-zinc-600">{t.noConversationsPeriod}</p>
                                )}
                              </div>
                            </div>
                            <span className={`shrink-0 text-sm text-zinc-400 transition-transform duration-200 me-1 ${isExpanded ? "rotate-180" : ""}`}>▾</span>
                          </button>
                          <div className="relative pe-3">
                            <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === key ? null : key); }} className="text-zinc-400 hover:text-zinc-200 transition p-0.5" aria-label={t.moreOptions}>
                              <MoreVertical className="h-4 w-4" />
                            </button>
                            {openCapsuleMenu === key && (
                              <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                                <button type="button" onClick={() => { const next = { ...mindsetPrefs, [key]: false }; setMindsetPrefs(next); try { localStorage.setItem(MINDSET_PREFS_KEY, JSON.stringify(next)); window.dispatchEvent(new CustomEvent("imotara:mindsetPrefsChanged")); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">{t.dismissForever}</button>
                                <button type="button" onClick={() => { setMindsetDismissedSession(prev => new Set([...prev, key])); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.dismissForNow}</button>
                                <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">{t.cancel}</button>
                              </div>
                            )}
                          </div>
                          </div>

                          {isExpanded && analysis && (
                            <div className="space-y-3 border-t border-white/8 px-4 pb-4 pt-3">
                              {/* Dominant emotion */}
                              <div className="flex items-center gap-3">
                                <span className="text-2xl">{dominantEmoji}</span>
                                <div>
                                  <p className="text-sm font-medium capitalize text-zinc-100">{fmt(t.mostlyX, { emotion: emotionName(t, analysis.dominant) })}</p>
                                  <p className="text-[11px] text-zinc-500">{t.dominantStateHint}</p>
                                </div>
                              </div>
                              {/* Emotion breakdown bars */}
                              <div className="space-y-1.5">
                                {analysis.breakdown.map(([emotion, count]) => {
                                  const pct = Math.round((count / analysis.total) * 100);
                                  return (
                                    <div key={emotion} className="flex items-center gap-2 text-[11px]">
                                      <span className="w-16 shrink-0 capitalize text-zinc-400 truncate">{EMOTION_ICON[emotion] ?? "💭"} {emotionName(t, emotion)}</span>
                                      <div className="flex-1 overflow-hidden rounded-full bg-white/8 h-1.5">
                                        <div className="h-full rounded-full bg-violet-500/60" style={{ width: `${pct}%` }} />
                                      </div>
                                      <span className="w-6 shrink-0 text-end text-zinc-500">{count}</span>
                                    </div>
                                  );
                                })}
                              </div>
                              {/* Footer stats */}
                              <div className="flex items-center gap-2 border-t border-white/8 pt-2 text-[10px] text-zinc-600">
                                <span>{fmt(analysis.total !== 1 ? t.analysedMany : t.analysedOne, { n: analysis.total })}</span>
                                <span>·</span>
                                <span>{fmt(t.avgIntensityX, { label: t[analysis.intensityLabel] })}</span>
                              </div>
                              {/* Psychological insight */}
                              {(() => {
                                const insight = capsuleInsights[key];
                                if (insight === "loading") return (
                                  <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-3 border-t border-white/8">
                                    <div className="h-3 w-3 animate-spin rounded-full border border-violet-400 border-t-transparent" />
                                    <span className="text-[11px] text-zinc-500">{t.generatingInsight}</span>
                                  </div>
                                );
                                if (insight === "error") return (
                                  <p className="text-[11px] text-zinc-600 border-t border-white/8 pt-2">{t.insightError}</p>
                                );
                                if (insight && "need" in insight) return (
                                  <div className="border-t border-white/8 pt-2">
                                    {insight.enough ? (
                                      <button type="button" onClick={() => payForInsight(key as keyof MindsetPrefs)} data-testid="see-insight"
                                        className="rounded-xl border border-violet-500/50 bg-violet-500/10 px-3 py-1.5 text-[12px] font-medium text-violet-200 hover:bg-violet-500/20">
                                        {fmtTok(tokT.seeInsight, { n: insight.need })}
                                      </button>
                                    ) : (
                                      <p className="text-[11px] text-zinc-400">
                                        {fmtTok(tokT.insightShort, { n: insight.need })}{" "}
                                        <a href="/tokens" className="font-semibold text-violet-300 underline">{tokT.buy}</a>
                                      </p>
                                    )}
                                  </div>
                                );
                                if (insight && (insight.analysis || insight.advice)) return (
                                  <div className="space-y-2 border-t border-white/8 pt-3">
                                    <p className="text-[10px] font-semibold uppercase tracking-widest text-violet-400">{t.psychInsight}</p>
                                    {insight.analysis && (
                                      <p className="text-[12px] leading-relaxed text-zinc-300">{insight.analysis}</p>
                                    )}
                                    {insight.advice && (
                                      <div className="rounded-xl bg-violet-500/10 px-3 py-2.5 border border-violet-500/20">
                                        <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-widest text-violet-400">{t.guidance}</p>
                                        <p className="text-[12px] leading-relaxed text-zinc-300">{insight.advice}</p>
                                      </div>
                                    )}
                                  </div>
                                );
                                return null;
                              })()}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}

              {/* Search bar */}
              {showSearch && (
                <div className="animate-fade-in flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-3 py-2 backdrop-blur-sm">
                  <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Escape") { setShowSearch(false); setSearchQuery(""); setDebouncedSearch(""); setSearchResultCount(-1); } }}
                    placeholder={t.searchPlaceholder}
                    className="flex-1 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-600 outline-none"
                  />
                  {searchQuery && searchResultCount >= 0 && (
                    <span className="shrink-0 text-[10px] text-zinc-500">
                      {searchResultCount === 0 ? t.noResults : fmt(searchResultCount !== 1 ? t.resultsMany : t.resultsOne, { n: searchResultCount })}
                    </span>
                  )}
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label={t.clearSearch}
                      onClick={() => { setSearchQuery(""); setDebouncedSearch(""); setSearchResultCount(-1); }}
                      className="text-zinc-500 hover:text-zinc-300 transition"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* On This Day — memory flashback */}
              {!loading && otdShow && (
                <div className="relative">
                  <OnThisDay />
                  <div className="absolute end-3 top-3 z-10">
                    <button
                      type="button"
                      aria-label={t.otdOptions}
                      onClick={() => setOpenCapsuleMenu(openCapsuleMenu === "otd" ? null : "otd")}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/30 text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {openCapsuleMenu === "otd" && (
                      <div className="absolute end-0 top-8 z-50 min-w-[180px] overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-xl im-dropdown-menu">
                        <button type="button" onClick={() => { setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.dismissForNow}</button>
                        <button type="button" onClick={() => { try { localStorage.setItem("imotara.history.otd.show.v1", "0"); } catch {} setOtdShow(false); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.dontShowAgain}</button>
                        <a href="/settings" className="block w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{t.settings}</a>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 7-day dot calendar */}
              {!loading && <SevenDayDots t={t} lang={lang} />}

              {/* #371: one live line while the history loads */}
              {loading && <StatusLine text={historyStatusT.loadingHistory} testId="history-status" />}
              {/* Mood Heatmap — 12-week calendar */}
              {loading ? (
                <SkeletonLoader rows={2} variant="card" />
              ) : (
                <MoodHeatmap />
              )}

              {/* 30-day mood line chart (gated by Settings toggle) */}
              {!loading && moodChartEnabled && <MoodLineChart30 t={t} />}

              {/* Emotion radar chart */}
              {!loading && <EmotionRadarChart />}

              {/* Main history card */}
              {loading ? (
                <SkeletonLoader rows={3} variant="list" />
              ) : !hasHistory ? (
                <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/15 bg-white/5 px-6 py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/40 via-sky-500/40 to-emerald-400/40 text-2xl">
                    <Clock className="h-6 w-6 text-zinc-400" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{t.emptyTitle}</p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {t.emptyBody}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Link
                      href="/chat"
                      className="rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 px-4 py-1.5 text-xs font-medium text-black shadow transition hover:brightness-110"
                    >
                      {t.startChatting}
                    </Link>
                    <Link
                      href="/grow"
                      className="rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10"
                    >
                      {t.reflectToday}
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                  <EmotionHistory searchFilter={debouncedSearch} onResultCount={setSearchResultCount} />
                </div>
              )}

              {/* bottom spacing for breathing room */}
              <div className="h-6" />
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
