// src/components/imotara/OnThisDay.tsx
"use client";

import { useEffect, useState } from "react";
import { fmt } from "@/lib/lang/pageText";
import { useHistoryText, emotionName } from "@/components/imotara/historyText";

const EMOJI: Record<string, string> = {
  joy: "😊", happy: "😊", happiness: "😊",
  sad: "😔", sadness: "😔", lonely: "🌧️",
  angry: "😤", anger: "😤",
  stressed: "😰", stress: "😰",
  anxious: "😟", anxiety: "😟", fear: "😟",
  neutral: "😐", surprise: "😮",
};

type OTDEntry = {
  emotion: string;
  message: string;
  createdAt: number;
  daysAgo: number;
};

function loadOnThisDay(): OTDEntry | null {
  try {
    const raw = localStorage.getItem("imotara:history:v1");
    if (!raw) return null;
    const all = JSON.parse(raw) as any[];
    if (!Array.isArray(all)) return null;

    const now = new Date();
    const todayMonth = now.getMonth();
    const todayDay = now.getDate();
    const nowMs = now.getTime();

    const candidates: OTDEntry[] = [];

    for (const r of all) {
      if (r.deleted || !r.emotion || r.emotion === "neutral") continue;
      const d = new Date(r.createdAt ?? 0);
      if (d.getMonth() === todayMonth && d.getDate() === todayDay) {
        const daysAgo = Math.round((nowMs - r.createdAt) / 86_400_000);
        if (daysAgo >= 7) {
          candidates.push({
            emotion: r.emotion,
            message: (r.message ?? "").slice(0, 140),
            createdAt: r.createdAt,
            daysAgo,
          });
        }
      }
    }

    if (!candidates.length) return null;

    // Return the most recent one that's at least a week old
    candidates.sort((a, b) => b.createdAt - a.createdAt);
    return candidates[0];
  } catch {
    return null;
  }
}

// #362: "2 years ago" in the person's language (the browser knows all 22)
function formatTimeAgo(daysAgo: number, lang: string): string {
  const [n, unit]: [number, Intl.RelativeTimeFormatUnit] =
    daysAgo >= 365 ? [Math.floor(daysAgo / 365), "year"]
    : daysAgo >= 30 ? [Math.floor(daysAgo / 30), "month"]
    : daysAgo >= 7 ? [Math.floor(daysAgo / 7), "week"]
    : [daysAgo, "day"];
  try {
    return new Intl.RelativeTimeFormat(lang, { numeric: "always" }).format(-n, unit);
  } catch {
    return `${n} ${unit}${n !== 1 ? "s" : ""} ago`;
  }
}

export default function OnThisDay() {
  const [entry, setEntry] = useState<OTDEntry | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const { t, lang } = useHistoryText();

  useEffect(() => {
    setEntry(loadOnThisDay());
  }, []);

  if (!entry || dismissed) return null;

  const emoji = EMOJI[(entry.emotion ?? "").toLowerCase()] ?? "💭";
  const timeAgo = formatTimeAgo(entry.daysAgo, lang);

  return (
    <div className="animate-fade-in relative rounded-2xl border border-amber-400/20 bg-amber-500/8 px-4 py-3 shadow-sm backdrop-blur-md">
      {/* dismiss */}
      <button
        type="button"
        aria-label={t.dismissMemory}
        onClick={() => setDismissed(true)}
        className="absolute right-3 top-3 text-zinc-500 hover:text-zinc-300 transition text-xs leading-none"
      >
        ✕
      </button>

      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-amber-400/80">
        {fmt(t.onThisDay, { ago: timeAgo })}
      </p>

      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-xl leading-none" aria-hidden="true">{emoji}</span>
        <div className="min-w-0">
          <p className="text-xs font-medium capitalize text-zinc-200">
            {fmt(t.feelingX, { emotion: emotionName(t, entry.emotion) })}
          </p>
          {entry.message && (
            <p className="mt-0.5 truncate text-[11px] text-zinc-400 italic">
              &ldquo;{entry.message}{entry.message.length >= 140 ? "…" : ""}&rdquo;
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
