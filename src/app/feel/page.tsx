// src/app/feel/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Toast, { type ToastType } from "@/components/imotara/Toast";
import { hapticTap, hapticSuccess } from "@/lib/imotara/haptic";
import { usePageText, fmt, fmtNodes, timeAgoIn } from "@/lib/lang/pageText";
import FEEL_EN from "@/lib/lang/pageText/feel/en.json";
import LanguageButton from "@/components/imotara/LanguageButton";

const HISTORY_KEY = "imotara:history:v1";

const MOODS = [
  { emoji: "😊", label: "joyful",    emotion: "joy",      bg: "from-amber-400/20 to-amber-500/10",    border: "border-amber-400/40",    text: "text-amber-200" },
  { emoji: "😌", label: "calm",      emotion: "neutral",  bg: "from-emerald-400/20 to-emerald-500/10", border: "border-emerald-400/40",  text: "text-emerald-200" },
  { emoji: "😔", label: "sad",       emotion: "sad",      bg: "from-sky-400/20 to-sky-500/10",        border: "border-sky-400/40",      text: "text-sky-200" },
  { emoji: "😟", label: "anxious",   emotion: "anxious",  bg: "from-violet-400/20 to-violet-500/10",  border: "border-violet-400/40",   text: "text-violet-200" },
  { emoji: "😰", label: "stressed",  emotion: "stressed", bg: "from-orange-400/20 to-orange-500/10",  border: "border-orange-400/40",   text: "text-orange-200" },
  { emoji: "😤", label: "angry",     emotion: "angry",    bg: "from-rose-400/20 to-rose-500/10",      border: "border-rose-400/40",     text: "text-rose-200" },
  { emoji: "🌧️", label: "lonely",   emotion: "lonely",   bg: "from-indigo-400/20 to-indigo-500/10",  border: "border-indigo-400/40",   text: "text-indigo-200" },
  { emoji: "😮", label: "surprised", emotion: "surprise", bg: "from-fuchsia-400/20 to-fuchsia-500/10",border: "border-fuchsia-400/40",  text: "text-fuchsia-200" },
] as const;

type MoodEmotion = typeof MOODS[number]["emotion"];

type CheckIn = {
  id: string;
  emotion: MoodEmotion;
  note: string;
  createdAt: number;
};

function loadCheckIns(): CheckIn[] {
  try {
    const raw = localStorage.getItem("imotara.feelcheckins.v1");
    if (!raw) return [];
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p : [];
  } catch { return []; }
}

function saveCheckIns(list: CheckIn[]) {
  try { localStorage.setItem("imotara.feelcheckins.v1", JSON.stringify(list)); } catch { /* ignore */ }
}

function logToHistory(c: CheckIn) {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const all: any[] = raw ? JSON.parse(raw) : [];
    all.unshift({
      id: c.id,
      emotion: c.emotion,
      message: c.note || `Quick check-in: feeling ${c.emotion}`,
      intensity: 0.5,
      source: "local",
      entryKind: "checkin",
      createdAt: c.createdAt,
      updatedAt: c.createdAt,
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}

export default function FeelPage() {
  const [mounted, setMounted] = useState(false);
  const [checkins, setCheckins] = useState<CheckIn[]>([]);
  const [selected, setSelected] = useState<MoodEmotion | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type?: ToastType } | null>(null);
  // #362: every word follows the one Imotara language (labels in MOODS are keys into feel/<lang>.json)
  const { t, lang } = usePageText("feel", FEEL_EN);

  useEffect(() => {
    setCheckins(loadCheckIns());
    setMounted(true);
  }, []);

  function pick(emotion: MoodEmotion) {
    hapticTap();
    setSelected(emotion);
  }

  function save() {
    if (!selected) return;
    setSaving(true);
    hapticSuccess();
    const checkin: CheckIn = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      emotion: selected,
      note: note.trim(),
      createdAt: Date.now(),
    };
    const updated = [checkin, ...checkins];
    setCheckins(updated);
    saveCheckIns(updated);
    logToHistory(checkin);
    setSelected(null);
    setNote("");
    setSaving(false);
    setToast({ message: t.logged });
  }

  const selectedMood = MOODS.find((m) => m.emotion === selected);

  const streak = (() => {
    if (!checkins.length) return 0;
    const days = new Set(checkins.map((c) => new Date(c.createdAt).toDateString()));
    let n = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      if (days.has(d.toDateString())) n++;
      else if (i > 0) break;
    }
    return n;
  })();

  return (
    <>
      {toast && <Toast message={toast.message} type={toast.type} duration={5000} onDismiss={() => setToast(null)} />}

      <div className="mx-auto w-full max-w-7xl px-3 pt-3 sm:px-4">
      </div>

      <main className="mx-auto max-w-lg space-y-5 px-4 py-6 sm:px-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold text-zinc-100">{t.title}</h1>
              <LanguageButton />
            </div>
            <p className="text-[11px] text-zinc-500">
              {new Date().toLocaleDateString(lang, { weekday: "long", month: "long", day: "numeric" })}
            </p>
          </div>
          {streak >= 1 && (
            <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
              {fmt(streak === 1 ? t.streakOne : t.streakMany, { n: streak })}
            </div>
          )}
        </div>

        {/* Mood grid */}
        <div className="grid grid-cols-4 gap-2">
          {MOODS.map((m) => (
            <button
              key={m.emotion}
              type="button"
              onClick={() => pick(m.emotion)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-center transition duration-150 hover:scale-105 active:scale-95 ${
                selected === m.emotion
                  ? `bg-gradient-to-br ${m.bg} ${m.border} ${m.text} shadow-lg scale-105`
                  : "border-white/10 bg-white/5 text-zinc-400 hover:border-white/20 hover:bg-white/8"
              }`}
            >
              <span className="text-2xl leading-none" aria-hidden>{m.emoji}</span>
              <span className="text-[10px] font-medium leading-tight">{t[m.label]}</span>
            </button>
          ))}
        </div>

        {/* Note + save */}
        {selected && (
          <div className="animate-fade-in space-y-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-4 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{selectedMood?.emoji}</span>
              <div>
                <p className="text-sm font-medium text-zinc-100">{selectedMood ? fmt(t.feelingX, { mood: t[selectedMood.label] }) : null}</p>
                <p className="text-[11px] text-zinc-500">{t.addNote}</p>
              </div>
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder={t.notePlaceholder}
              className="w-full resize-none rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-white/25"
            />
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => { setSelected(null); setNote(""); }} className="text-xs text-zinc-500 hover:text-zinc-300 transition">
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="im-cta-bg rounded-full px-5 py-2 text-sm font-medium text-black shadow transition hover:brightness-110 disabled:opacity-50"
              >
                {saving ? t.saving : t.logCheckIn}
              </button>
            </div>
          </div>
        )}

        {/* Recent check-ins */}
        {mounted && checkins.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">{t.recent}</p>
            <ul className="space-y-1.5">
              {checkins.slice(0, 7).map((c) => {
                const mood = MOODS.find((m) => m.emotion === c.emotion);
                return (
                  <li key={c.id} className="flex items-start gap-3 rounded-xl border border-white/8 bg-white/5 px-3 py-2.5">
                    <span className="mt-0.5 text-lg leading-none">{mood?.emoji ?? "💭"}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-medium ${mood?.text ?? "text-zinc-300"}`}>
                          {mood ? t[mood.label] : c.emotion}
                        </span>
                        <span className="shrink-0 text-[10px] text-zinc-600">{timeAgoIn(lang, c.createdAt)}</span>
                      </div>
                      {c.note && (
                        <p className="mt-0.5 truncate text-[11px] leading-snug text-zinc-500">{c.note}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Empty state */}
        {mounted && checkins.length === 0 && !selected && (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
            <p className="text-sm text-zinc-400">{t.emptyFirst}</p>
            <p className="mt-1 text-[11px] text-zinc-600">
              {fmtNodes(t.emptyMore, {
                chat: <Link key="c" href="/chat" className="underline decoration-indigo-400/60 hover:text-indigo-300">{t.chat}</Link>,
                grow: <Link key="g" href="/grow" className="underline decoration-indigo-400/60 hover:text-indigo-300">{t.grow}</Link>,
              })}
            </p>
          </div>
        )}
      </main>
    </>
  );
}
