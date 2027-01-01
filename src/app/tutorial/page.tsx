"use client";

import { useState } from "react";
import Link from "next/link";
import useLicense from "@/hooks/useLicense";
import packageJson from "../../../package.json";

// ─── Reusable phone frame ─────────────────────────────────────────────────────

function Phone({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`im-keep-dark relative mx-auto w-[200px] rounded-[28px] border-2 border-zinc-700 bg-zinc-900 shadow-2xl ${className}`} style={{ paddingTop: "28px", paddingBottom: "16px" }}>
      {/* Notch */}
      <div className="absolute top-[10px] left-1/2 -translate-x-1/2 w-16 h-3.5 rounded-full bg-zinc-800 border border-zinc-700" />
      {/* Screen */}
      <div className="overflow-hidden rounded-b-[20px] rounded-t-[4px] bg-zinc-950 mx-1 min-h-[300px]">
        {children}
      </div>
      {/* Home bar */}
      <div className="mt-2 mx-auto w-14 h-1 rounded-full bg-zinc-700" />
    </div>
  );
}

// ─── Category banner illustrations ────────────────────────────────────────────

function BannerStart() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-indigo-900/40 to-violet-900/30 border border-indigo-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-indigo-400 uppercase tracking-widest mb-2">Getting Started</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Download Imotara on iOS, Android, or open it in your browser. Your first conversation takes seconds — no account needed.</p>
        <div className="mt-4 flex gap-2 flex-wrap">
          {["📱 iOS", "🤖 Android", "🌐 Web"].map(p => (
            <span key={p} className="rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs text-indigo-300">{p}</span>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-3 space-y-2">
          <div className="text-center py-3">
            <div className="text-3xl mb-1">💙</div>
            <p className="text-xs font-bold text-zinc-200">Welcome to Imotara</p>
            <p className="text-[9px] text-zinc-500 mt-0.5">Your private companion</p>
          </div>
          <div className="space-y-1.5">
            {["What's your name?", "Choose a relationship", "Select language"].map((s, i) => (
              <div key={s} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${i === 0 ? "bg-indigo-500/20 border border-indigo-400/30" : "bg-zinc-800"}`}>
                <span className={`w-4 h-4 rounded-full text-[9px] flex items-center justify-center font-bold ${i === 0 ? "bg-indigo-500 text-white" : "bg-zinc-700 text-zinc-500"}`}>{i+1}</span>
                <span className="text-[9px] text-zinc-300">{s}</span>
              </div>
            ))}
          </div>
          <button className="w-full rounded-lg bg-indigo-600 py-1.5 text-[9px] font-bold text-white mt-2">Start →</button>
        </div>
      </Phone>
    </div>
  );
}

function BannerChat() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-sky-900/30 to-indigo-900/30 border border-sky-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-sky-400 uppercase tracking-widest mb-2">Chat</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Talk to your companion about anything. Replies stream back word by word. Each message is tagged with emotion and synced to the cloud.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {["💬 Stream replies", "😊 Emotion tags", "🔖 Bookmarks", "🔁 Retry any reply"].map(f => (
            <span key={f} className="text-[11px] text-zinc-400 flex items-center gap-1">✓ {f}</span>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2 space-y-1.5">
          <div className="flex items-center gap-1.5 py-1.5 border-b border-zinc-800 mb-1">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[9px] font-semibold text-zinc-200">Elina</span>
          </div>
          {[
            { from: "bot", text: "Hi! How are you feeling today? 💙" },
            { from: "user", text: "Stressed about work honestly" },
            { from: "bot", text: "That sounds heavy. What's been weighing on you most?" },
          ].map((m, i) => (
            <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`rounded-xl px-2 py-1 text-[9px] max-w-[75%] leading-relaxed ${m.from === "user" ? "bg-indigo-600 text-white" : "bg-zinc-800 text-zinc-200"}`}>
                {m.text}
              </div>
            </div>
          ))}
          <div className="flex items-center gap-1 pt-1">
            <span className="text-[8px] text-zinc-600">😟 Stressed</span>
            <span className="ml-auto text-[8px] text-zinc-700">☁ Synced</span>
          </div>
          <div className="flex gap-1 border-t border-zinc-800 pt-1.5">
            <div className="flex-1 rounded-lg bg-zinc-800 px-2 py-1 text-[9px] text-zinc-600">Type something…</div>
            <button className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-[9px] flex items-center justify-center">➤</button>
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerVoice() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-rose-900/30 to-orange-900/20 border border-rose-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-rose-400 uppercase tracking-widest mb-2">Voice & Audio</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Speak instead of typing — Imotara transcribes your voice in any of 22 languages. Hear replies read aloud in your companion&apos;s voice.</p>
        <div className="mt-4 flex items-end gap-0.5 h-10">
          {[2,4,7,5,9,6,3,8,5,4,7,3,6,8,4,7,5,3,6,8].map((h,i) => (
            <div key={i} className="w-1.5 rounded-full bg-rose-400/60 animate-pulse" style={{ height: `${h*4}px`, animationDelay: `${i*80}ms` }} />
          ))}
          <span className="text-[10px] text-zinc-500 ml-2">Listening…</span>
        </div>
      </div>
      <Phone>
        <div className="p-3 flex flex-col items-center gap-3 py-6">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-rose-500/20 animate-ping" style={{ animationDuration: "2s" }} />
            <div className="w-14 h-14 rounded-full bg-rose-600 flex items-center justify-center text-2xl shadow-lg">🎤</div>
          </div>
          <p className="text-[10px] font-semibold text-zinc-200">Recording…</p>
          <div className="flex items-end gap-0.5 h-6">
            {[3,5,7,4,8,6,4,7,5,3].map((h,i) => (
              <div key={i} className="w-1 rounded-full bg-rose-400/70 animate-pulse" style={{ height: `${h*2}px`, animationDelay: `${i*100}ms` }} />
            ))}
          </div>
          <div className="w-full space-y-1.5 mt-2">
            <div className="flex items-center justify-between rounded-lg bg-zinc-800 px-2 py-1.5">
              <span className="text-[9px] text-zinc-400">🔊 Auto-play replies</span>
              <div className="w-6 h-3.5 rounded-full bg-indigo-600 flex items-center justify-end px-0.5"><div className="w-2.5 h-2.5 rounded-full bg-white" /></div>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-zinc-800 px-2 py-1.5">
              <span className="text-[9px] text-zinc-400">⚡ Cloud transcription</span>
              <div className="w-6 h-3.5 rounded-full bg-indigo-600 flex items-center justify-end px-0.5"><div className="w-2.5 h-2.5 rounded-full bg-white" /></div>
            </div>
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerCompanion() {
  const tones = ["Friend", "Mentor", "Coach", "Elder", "Sibling"];
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-amber-900/30 to-yellow-900/20 border border-amber-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-amber-400 uppercase tracking-widest mb-2">Your Companion</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Name your companion, set a relationship tone, and pick a response style. Every reply adapts to your choices — instantly.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tones.map((t, i) => (
            <span key={t} className={`rounded-full px-2.5 py-0.5 text-[11px] border ${i === 0 ? "bg-amber-500/20 border-amber-400/40 text-amber-300 font-semibold" : "border-white/10 text-zinc-500"}`}>{t}</span>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2 space-y-2">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider pt-1">Your companion</p>
          <div>
            <p className="text-[8px] text-zinc-600 mb-0.5">Name</p>
            <div className="rounded-md bg-zinc-800 border border-amber-500/30 px-2 py-1 text-[9px] text-zinc-200">Elina</div>
          </div>
          <div>
            <p className="text-[8px] text-zinc-600 mb-1">Relationship tone</p>
            <div className="grid grid-cols-2 gap-1">
              {tones.slice(0,4).map((t,i) => (
                <div key={t} className={`rounded-md px-1.5 py-1 text-center text-[8px] border ${i===0 ? "bg-amber-500/20 border-amber-400/30 text-amber-300 font-bold" : "bg-zinc-800 border-zinc-700 text-zinc-500"}`}>{t}</div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[8px] text-zinc-600 mb-1">Response style</p>
            {["Comfort me","Help me reflect","Motivate me"].map((s,i) => (
              <div key={s} className={`rounded-md px-2 py-1 mb-0.5 text-[8px] border ${i===1 ? "bg-sky-500/15 border-sky-400/30 text-sky-300" : "bg-zinc-800 border-zinc-700 text-zinc-500"}`}>{s}</div>
            ))}
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerHistory({ tokensOn = false }: { tokensOn?: boolean }) {
  const items = [
    { emoji: "😟", date: "Today", preview: "Stressed about the presentation…" },
    { emoji: "😊", date: "Yesterday", preview: "Had a really good day overall…" },
    { emoji: "😔", date: "May 27", preview: "Couldn't sleep, kept overthinking…" },
    { emoji: "🙏", date: "May 26", preview: "Feeling grateful for my friends…" },
  ];
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-900/30 to-teal-900/20 border border-emerald-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-emerald-400 uppercase tracking-widest mb-2">History</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Every conversation is saved and tagged with the emotion detected. Browse, search, and continue any past conversation.</p>
        <div className="mt-3 flex gap-3">
          {(tokensOn ? [{ label: "Everyone", val: "Unlimited" }] : [{ label: "Free", val: "7 days" }, { label: "Plus", val: "Unlimited" }]).map(t => (
            <div key={t.label} className="text-center">
              <p className="text-xs font-bold text-zinc-200">{t.val}</p>
              <p className="text-[10px] text-zinc-500">{t.label}</p>
            </div>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">History</p>
          <div className="flex gap-1 mb-2">
            {["Conversations", "Emotion History"].map((t,i) => (
              <span key={t} className={`rounded-full px-2 py-0.5 text-[8px] font-medium ${i===0 ? "bg-indigo-500/20 text-indigo-300" : "text-zinc-600"}`}>{t}</span>
            ))}
          </div>
          <div className="space-y-1">
            {items.map(c => (
              <div key={c.date} className="flex items-center gap-1.5 rounded-lg bg-zinc-800 px-2 py-1.5">
                <span className="text-sm">{c.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[8px] text-zinc-300 truncate">{c.preview}</p>
                  <p className="text-[7px] text-zinc-600">{c.date}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerTrends({ tokensOn = false }: { tokensOn?: boolean }) {
  const emotions = [{ e: "Joy", v: 3, c: "bg-yellow-400" }, { e: "Hopeful", v: 5, c: "bg-emerald-400" }, { e: "Neutral", v: 9, c: "bg-zinc-400" }, { e: "Anxious", v: 6, c: "bg-blue-400" }, { e: "Stressed", v: 4, c: "bg-red-400" }];
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-purple-900/30 to-indigo-900/30 border border-purple-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-purple-400 uppercase tracking-widest mb-2">Trends & Insights</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Radar charts, 7-day mood rows, streak tracking, and monthly growth summaries — visual insight into your emotional patterns.</p>
        <div className="mt-3 space-y-1.5">
          {emotions.map(e => (
            <div key={e.e} className="flex items-center gap-2">
              <span className="text-[10px] text-zinc-400 w-14">{e.e}</span>
              <div className="flex-1 bg-zinc-800 rounded-full h-1.5">
                <div className={`${e.c} h-1.5 rounded-full`} style={{ width: `${e.v * 10}%` }} />
              </div>
              <span className="text-[10px] text-zinc-600">{e.v}x</span>
            </div>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">Trends</p>
          {/* Mini radar using SVG */}
          <svg viewBox="0 0 100 100" className="w-full" style={{ height: "100px" }}>
            <polygon points="50,10 80,30 75,65 50,80 25,65 20,30" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
            <polygon points="50,30 65,40 62,57 50,65 38,57 35,40" fill="rgba(99,102,241,0.3)" stroke="rgba(99,102,241,0.6)" strokeWidth="1" />
            {[{ x: 50, y: 10, l: "Joy" }, { x: 82, y: 28, l: "Hope" }, { x: 77, y: 67, l: "Neutral" }, { x: 50, y: 82, l: "Stress" }, { x: 23, y: 67, l: "Sad" }, { x: 18, y: 28, l: "Fear" }].map(p => (
              <text key={p.l} x={p.x} y={p.y} textAnchor="middle" fontSize="7" fill="rgba(161,161,170,0.8)">{p.l}</text>
            ))}
            <circle cx="50" cy="50" r="2" fill="rgba(99,102,241,0.8)" />
          </svg>
          <div className="flex items-center justify-between mt-1 border-t border-zinc-800 pt-1.5">
            <span className="text-[8px] text-zinc-500">🔥 4 day streak</span>
            <span className="text-[8px] text-indigo-400">{tokensOn ? "★ Insight →" : "★ Plus insight →"}</span>
          </div>
          <div className="mt-1.5 space-y-1">
            {emotions.slice(0,3).map(e => (
              <div key={e.e} className="flex items-center gap-1.5">
                <span className="text-[7px] text-zinc-400 w-10">{e.e}</span>
                <div className="flex-1 bg-zinc-800 rounded-full h-1">
                  <div className={`${e.c} h-1 rounded-full`} style={{ width: `${e.v * 10}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerGrow() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-green-900/30 to-emerald-900/20 border border-green-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-green-400 uppercase tracking-widest mb-2">Grow & Wellbeing</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Future letters, guided breathing, 30-day challenges, mindset capsules, and the collective emotional pulse — tools for deeper growth.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {["📬 Future Letters", "🌬 Breathing", "📅 30-Day Challenge", "🧠 Mindset Capsule"].map(f => (
            <span key={f} className="text-[11px] text-zinc-400 flex items-center gap-1">✓ {f}</span>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2 space-y-2">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">Grow</p>
          <div className="rounded-xl bg-zinc-800 border border-green-500/20 p-2">
            <p className="text-[8px] text-green-400 font-semibold">30-Day Challenge · Day 4/30</p>
            <div className="flex gap-0.5 mt-1.5 flex-wrap">
              {Array.from({ length: 30 }, (_, i) => (
                <div key={i} className={`w-2 h-2 rounded-full ${i < 4 ? "bg-green-400" : "bg-zinc-700"}`} />
              ))}
            </div>
            <p className="text-[8px] text-zinc-400 mt-1.5 italic">&quot;What made you feel alive this week?&quot;</p>
            <button className="mt-1.5 w-full rounded-md bg-green-600/30 border border-green-500/30 py-1 text-[8px] text-green-300">Mark today done ✓</button>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-sky-900/30 border border-sky-400/20 p-2">
            <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
              <div className="absolute inset-0 rounded-full border-2 border-sky-400/30 animate-ping" style={{ animationDuration: "2.5s" }} />
              <span className="text-lg">🌬</span>
            </div>
            <div>
              <p className="text-[8px] font-semibold text-sky-300">Breathing Exercise</p>
              <p className="text-[7px] text-zinc-500">4-7-8 · Rain sound</p>
            </div>
          </div>
          <div className="rounded-xl bg-zinc-800 border border-amber-500/20 p-2">
            <p className="text-[8px] text-amber-400">💌 Future Letter — opens Dec 31</p>
            <p className="text-[7px] text-zinc-500 mt-0.5">Written to yourself on May 29, 2026</p>
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerExperience() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-cyan-900/30 to-sky-900/20 border border-cyan-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-cyan-400 uppercase tracking-widest mb-2">Settings: Experience</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Customise everything — theme colour, font size, notification schedule, typing speed, haptic feedback, and more than a dozen more options.</p>
      </div>
      <Phone>
        <div className="p-2 space-y-1.5">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">Experience</p>
          {[
            { label: "Dark mode", on: true },
            { label: "Auto-play TTS", on: false },
            { label: "Typing indicator", on: true },
            { label: "Streak notifications", on: true },
          ].map(s => (
            <div key={s.label} className="flex items-center justify-between bg-zinc-800 rounded-lg px-2 py-1.5">
              <span className="text-[8px] text-zinc-300">{s.label}</span>
              <div className={`w-6 h-3.5 rounded-full flex items-center px-0.5 ${s.on ? "bg-indigo-600 justify-end" : "bg-zinc-700 justify-start"}`}>
                <div className="w-2.5 h-2.5 rounded-full bg-white" />
              </div>
            </div>
          ))}
          <div className="bg-zinc-800 rounded-lg px-2 py-1.5">
            <p className="text-[7px] text-zinc-500 mb-1">Accent colour</p>
            <div className="flex gap-1">
              {["#6366f1","#0ea5e9","#14b8a6","#f43f5e","#f59e0b","#10b981"].map((c,i) => (
                <div key={c} className={`w-4 h-4 rounded-full border-2 ${i===0?"border-white":"border-transparent"}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div className="bg-zinc-800 rounded-lg px-2 py-1.5">
            <p className="text-[7px] text-zinc-500 mb-1">Font size</p>
            <div className="flex gap-1">
              {["S","M","L"].map((s,i) => (
                <div key={s} className={`flex-1 rounded text-center text-[8px] py-0.5 ${i===1?"bg-indigo-600 text-white":"bg-zinc-700 text-zinc-400"}`}>{s}</div>
              ))}
            </div>
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerPrivacy() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-slate-900/60 to-zinc-900/40 border border-zinc-600/30 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-zinc-400 uppercase tracking-widest mb-2">Privacy & Safety</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Full control over your data — choose what&apos;s analysed, what&apos;s synced, what&apos;s exported, and what&apos;s deleted. No data is ever sold.</p>
        <div className="mt-3 space-y-1">
          {["🔒 Kept on your device; backup off by default", "🚫 No ads, nothing sold", "📤 Export in 3 formats", "🗑 Delete anytime"].map(f => (
            <p key={f} className="text-[11px] text-zinc-400">{f}</p>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2 space-y-1.5">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">Privacy & safety</p>
          {[
            { label: "Store locally only", on: true, icon: "📱" },
            { label: "Account backup", on: false, icon: "☁" },
            { label: "Emotion analysis", on: true, icon: "🧠" },
            { label: "Anonymous data", on: false, icon: "📊" },
          ].map(s => (
            <div key={s.label} className="flex items-center gap-1.5 bg-zinc-800 rounded-lg px-2 py-1.5">
              <span className="text-xs">{s.icon}</span>
              <span className="flex-1 text-[8px] text-zinc-300">{s.label}</span>
              <div className={`w-6 h-3.5 rounded-full flex items-center px-0.5 ${s.on ? "bg-indigo-600 justify-end" : "bg-zinc-700 justify-start"}`}>
                <div className="w-2.5 h-2.5 rounded-full bg-white" />
              </div>
            </div>
          ))}
          <div className="rounded-lg bg-zinc-800 px-2 py-1.5">
            <p className="text-[8px] text-zinc-400">Crisis resources</p>
            <p className="text-[7px] text-zinc-600 mt-0.5">🇮🇳 India · iCall: 9152987821</p>
          </div>
          <div className="flex gap-1">
            <button className="flex-1 rounded-lg bg-indigo-600/20 border border-indigo-400/20 py-1 text-[8px] text-indigo-300">Export</button>
            <button className="flex-1 rounded-lg bg-zinc-800 border border-zinc-700 py-1 text-[8px] text-zinc-400">Back up now</button>
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerAdvanced() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-zinc-900/60 to-neutral-900/40 border border-zinc-700/30 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-zinc-400 uppercase tracking-widest mb-2">Advanced Settings</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Companion memory, history management, network tuning, journal auto-delete, and more — for users who want granular control.</p>
      </div>
      <Phone>
        <div className="p-2 space-y-1.5">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">Advanced</p>
          <div className="bg-zinc-800 rounded-lg px-2 py-1.5">
            <p className="text-[8px] text-zinc-300 mb-1">🧠 Companion memory (8/12)</p>
            <div className="space-y-0.5">
              {["Name: Sam", "Works in tech", "Partner: Alex"].map(m => (
                <div key={m} className="flex items-center justify-between">
                  <span className="text-[7px] text-zinc-400">{m}</span>
                  <span className="text-[7px] text-rose-400">×</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-zinc-800 rounded-lg px-2 py-1.5">
            <p className="text-[8px] text-zinc-300">📆 Auto-delete history</p>
            <div className="flex gap-1 mt-1">
              {["30d","60d","90d","180d"].map((d,i) => (
                <div key={d} className={`flex-1 rounded text-center text-[7px] py-0.5 ${i===2?"bg-indigo-600 text-white":"bg-zinc-700 text-zinc-400"}`}>{d}</div>
              ))}
            </div>
          </div>
          <div className="bg-zinc-800 rounded-lg px-2 py-1.5">
            <p className="text-[8px] text-zinc-300">🌐 API timeout</p>
            <input type="range" className="w-full h-1 mt-1 accent-indigo-500" defaultValue={20} min={10} max={60} readOnly />
            <p className="text-[7px] text-zinc-600 text-right">20s</p>
          </div>
          <p className="text-[7px] text-zinc-600 text-center">v{packageJson.version} · build {(packageJson as any).buildNumber}</p>
        </div>
      </Phone>
    </div>
  );
}

// #361 step 33 (owner OK 01 Jan, mock-up item 3): the chapter once IMOTARA_TOKENS=on.
function BannerTokens() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-violet-900/40 to-indigo-900/30 border border-violet-500/20 p-6">
      <p className="text-xs font-semibold text-violet-400 uppercase tracking-widest mb-2">Tokens</p>
      <p className="text-zinc-200 text-sm leading-relaxed">Free is genuinely free — free full replies every day, and history, export and insights for everyone. Token packs give you more full replies, voices, Stars questions and family calls. Organisations buy seats with shared tokens.</p>
      <p className="text-zinc-500 text-[11px] mt-1">Prices shown in ₹ (India).</p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
        {[["Free","₹0","free replies every day + 60 welcome"],["Token packs","from ₹99","never expire"],["Organisations","seats","+ shared tokens"]].map(([t,p,f]) => (
          <div key={t} className="rounded-lg bg-white/5 border border-white/8 px-2 py-1.5">
            <p className="font-semibold text-zinc-200 text-[10px]">{t}</p>
            <p className="text-indigo-300 text-[10px] font-bold">{p}</p>
            <p className="text-zinc-500 text-[9px]">{f}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function BannerPlans({ tokensOn = false }: { tokensOn?: boolean }) {
  if (tokensOn) return <BannerTokens />;
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-violet-900/40 to-indigo-900/30 border border-violet-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-violet-400 uppercase tracking-widest mb-2">Plans & Upgrade</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Free is genuinely free. Imotara Plus adds the cloud features. Token packs extend your daily limit. Enterprise is available for organisations.</p>
        <p className="text-zinc-500 text-[11px] mt-1">Prices shown in ₹ (India). Your local price appears at checkout.</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          {[["Free","₹0","20 replies/day"],["Plus","₹149/mo","Unlimited + insights"],["Enterprise","Custom","Admin + Teams + SSO"]].map(([t,p,f]) => (
            <div key={t} className="rounded-lg bg-white/5 border border-white/8 px-2 py-1.5">
              <p className="font-semibold text-zinc-200 text-[10px]">{t}</p>
              <p className="text-indigo-300 text-[10px] font-bold">{p}</p>
              <p className="text-zinc-500 text-[9px]">{f}</p>
            </div>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2 space-y-1.5">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">Upgrade Imotara</p>
          <div className="flex gap-1">
            {[["Monthly","active"],["Annual",""]].map(([l,a]) => (
              <div key={l} className={`flex-1 rounded-lg text-center py-1 text-[8px] font-medium ${a?"bg-indigo-600 text-white":"bg-zinc-800 text-zinc-400"}`}>{l}</div>
            ))}
          </div>
          {[
            { name: "Imotara Plus", price: "from ₹149/mo", color: "border-indigo-400/40 bg-indigo-500/10", badge: "Best" },
          ].map(p => (
            <div key={p.name} className={`rounded-xl border p-2 ${p.color}`}>
              <div className="flex justify-between items-center">
                <p className="text-[9px] font-bold text-zinc-200">{p.name}</p>
                {p.badge && <span className="text-[7px] bg-indigo-500 text-white px-1 rounded">{p.badge}</span>}
              </div>
              <p className="text-[9px] font-bold text-indigo-300">{p.price}</p>
              <button className={`mt-1 w-full rounded-md py-0.5 text-[8px] font-semibold ${p.badge ? "bg-indigo-600 text-white" : "bg-zinc-700 text-zinc-300"}`}>Subscribe</button>
            </div>
          ))}
          <div className="rounded-xl border border-violet-400/25 bg-violet-500/8 p-2">
            <p className="text-[8px] text-violet-300 font-semibold">Enterprise — Custom</p>
            <p className="text-[7px] text-zinc-500">SSO · Admin · Data residency</p>
            <button className="mt-1 w-full rounded-md bg-violet-600/30 border border-violet-400/30 py-0.5 text-[8px] text-violet-300">Contact us</button>
          </div>
        </div>
      </Phone>
    </div>
  );
}

function BannerLanguages() {
  const langs = [
    { flag: "🇮🇳", code: "हिं", name: "Hindi" }, { flag: "🇮🇳", code: "বাং", name: "Bengali" },
    { flag: "🇮🇳", code: "தமி", name: "Tamil" }, { flag: "🇮🇳", code: "తెలు", name: "Telugu" },
    { flag: "🌍", code: "Esp", name: "Spanish" }, { flag: "🌍", code: "عرب", name: "Arabic" },
    { flag: "🌍", code: "中文", name: "Chinese" }, { flag: "🌍", code: "日本", name: "Japanese" },
  ];
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-teal-900/30 to-cyan-900/20 border border-teal-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-teal-400 uppercase tracking-widest mb-2">22 Languages</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Chat in Hindi, Tamil, Bengali, Spanish, Arabic, or any of 22 languages. Imotara detects your language automatically — even mid-sentence code-switching.</p>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {langs.map(l => (
            <div key={l.name} className="rounded-lg bg-white/5 border border-white/8 px-1.5 py-1 text-center">
              <p className="text-base">{l.flag}</p>
              <p className="text-[8px] text-zinc-300 font-bold">{l.code}</p>
            </div>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2 space-y-1.5">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">Languages</p>
          <div className="bg-zinc-800 rounded-lg p-2">
            <p className="text-[8px] text-zinc-400 mb-1">Detected language</p>
            <div className="flex items-center gap-2">
              <span className="text-base">🇮🇳</span>
              <div>
                <p className="text-[9px] font-bold text-zinc-200">Hindi</p>
                <p className="text-[7px] text-zinc-500">Auto-detected from Devanagari</p>
              </div>
            </div>
          </div>
          <div className="bg-zinc-800 rounded-lg p-2">
            <p className="text-[7px] text-zinc-500 mb-1">User message</p>
            <p className="text-[8px] text-zinc-200">&quot;मुझे आज बहुत अच्छा लग रहा है&quot;</p>
            <p className="text-[7px] text-zinc-500 mt-1">→ Reply in Hindi with female voice</p>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {langs.slice(0,6).map(l => (
              <div key={l.name} className="rounded-lg bg-zinc-800 text-center p-1">
                <p className="text-sm">{l.flag}</p>
                <p className="text-[7px] text-zinc-400">{l.name}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-[7px] text-zinc-600">+ 16 more languages supported</p>
        </div>
      </Phone>
    </div>
  );
}

function BannerConnect() {
  return (
    <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-900/30 to-teal-900/20 border border-emerald-500/20 p-6 flex gap-6 items-center">
      <div className="flex-1 hidden sm:block">
        <p className="text-xs font-semibold text-emerald-400 uppercase tracking-widest mb-2">Imotara Connect</p>
        <p className="text-zinc-200 text-sm leading-relaxed">Book a live session with a verified peer wellness companion — a real person who listens, not a clinician. Pay per minute. Fully private.</p>
        <div className="mt-3 space-y-2">
          {[
            { icon: "📋", label: "Browse companions" },
            { icon: "💳", label: "Recharge minutes per companion" },
            { icon: "📞", label: "Instant or scheduled session" },
            { icon: "⏱️", label: "Per-minute billing" },
            { icon: "🌐", label: "Auto-translation (opt-in, +10%)" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-2 text-xs text-zinc-300">
              <span>{s.icon}</span><span>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
      <Phone>
        <div className="p-2 space-y-1.5">
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider py-1">Connect</p>
          <div className="bg-zinc-800 rounded-lg p-2 space-y-1">
            <p className="text-[8px] font-bold text-emerald-300">Dr. Priya S. 🟢 Online</p>
            <p className="text-[7px] text-zinc-400">Wellness coach · ₹8/min</p>
            <div className="flex gap-1 mt-1">
              <div className="flex-1 rounded bg-emerald-600/80 text-center text-[7px] font-semibold text-white py-1">Connect now</div>
              <div className="flex-1 rounded bg-white/8 border border-white/10 text-center text-[7px] text-zinc-400 py-1">Schedule</div>
            </div>
          </div>
          <div className="bg-zinc-800 rounded-lg p-2 space-y-0.5">
            <p className="text-[7px] text-zinc-500">Balance with Dr. Priya S.</p>
            <p className="text-[10px] font-bold text-zinc-200">30 min</p>
            <div className="rounded bg-indigo-600/70 text-center text-[7px] font-semibold text-white py-0.5 mt-1">Recharge</div>
          </div>
        </div>
      </Phone>
    </div>
  );
}

// ─── Banner map ───────────────────────────────────────────────────────────────

const BANNERS: Record<string, React.ReactNode> = {
  start:      <BannerStart />,
  chat:       <BannerChat />,
  voice:      <BannerVoice />,
  companion:  <BannerCompanion />,
  history:    <BannerHistory />,
  trends:     <BannerTrends />,
  grow:       <BannerGrow />,
  experience: <BannerExperience />,
  privacy:    <BannerPrivacy />,
  advanced:   <BannerAdvanced />,
  plans:      <BannerPlans />,
  connect:    <BannerConnect />,
  languages:  <BannerLanguages />,
};

// ─── Category tabs ────────────────────────────────────────────────────────────

const CATEGORIES = [
  { id: "start",      icon: "🚀", label: "Getting Started" },
  { id: "chat",       icon: "💬", label: "Chat" },
  { id: "voice",      icon: "🎤", label: "Voice & Audio" },
  { id: "companion",  icon: "🎨", label: "Your Companion" },
  { id: "history",    icon: "📚", label: "History" },
  { id: "trends",     icon: "📊", label: "Trends & Insights" },
  { id: "grow",       icon: "🌱", label: "Grow & Wellbeing" },
  { id: "experience", icon: "⚙️", label: "Settings: Experience" },
  { id: "privacy",    icon: "🔒", label: "Settings: Privacy" },
  { id: "advanced",   icon: "🔧", label: "Settings: Advanced" },
  { id: "plans",      icon: "⭐", label: "Plans & Upgrade" },
  { id: "connect",    icon: "🤝", label: "Imotara Connect" },
  { id: "languages",  icon: "🌐", label: "Languages" },
];

// ─── Feature card data ────────────────────────────────────────────────────────

// "limited" means the feature exists but with restrictions on that tier
type TierValue = boolean | "limited";

// 🔗 THREE tiers, not four. Plus and Pro merged into one paid consumer tier
// (L10) sold as "Imotara Plus"; `pro` was removed from this shape rather than
// left as a dead column that would quietly go stale.
interface TierAvail {
  free:  TierValue | string;   // string for display like "7 days" or "20/day"
  plus:  TierValue | string;   // the merged paid tier — publicly "Imotara Plus"
  ent:   TierValue | string;   // Enterprise covers Family/EDU institutional features
  note?: string;               // extra clarification shown below badges
}

interface Feature {
  icon: string;
  title: string;
  short: string;
  long: string;
  steps: string[];
  tip?: string;
  badge?: string;
  tiers?: TierAvail;            // omit = available on all plans
}

const FEATURES: Record<string, Feature[]> = {

  // ─ Getting Started ─────────────────────────────────────────────────────────
  start: [
    {
      icon: "📲",
      title: "Download & Install",
      short: "Imotara is available on iOS, Android, and as a web app at imotara.com.",
      long: "You can use Imotara on any device without installing anything — just open imotara.com in any browser. For a native experience, download from the App Store (iPhone/iPad) or Google Play Store (Android). All three platforms share the same account and sync your data.",
      steps: [
        "iOS: Open the App Store, search 'Imotara', tap Get.",
        "Android: Open Google Play, search 'Imotara', tap Install.",
        "Web: Visit imotara.com in Chrome, Safari, Firefox, or Edge.",
        "On web, tap 'Add to Home Screen' from your browser menu for a PWA experience.",
      ],
      tip: "A copy of your conversations is also kept in your browser, so they open quickly — even with a weak connection.",
    },
    {
      icon: "📺",
      title: "Imotara on Your TV",
      short: "An app for Android TV and Google TV — talk with the remote, sign in with your phone.",
      long: "From version 1.8.0 Imotara also runs on Android TV and Google TV. The screen shows your chat beside a calm picture with one big Talk button, or — if you prefer — a voice-first screen with just the latest reply in large letters. You can sign in the same ways as on the phone, or with your phone: the TV shows a QR code, you sign in on the phone and approve, and the TV uses the same account and history. The emergency numbers for your country are always on screen.",
      steps: [
        "On the TV, open Google Play, search 'Imotara', and install.",
        "Choose 'Sign in with your phone', scan the QR code (or open imotara.com/tv and type the code), sign in on the phone and tap 'Sign in on my TV'.",
        "Press OK on the remote, speak, and press OK again when you are done.",
        "Settings → TV screen switches between 'Chat + picture' and 'Voice first'.",
      ],
      tip: "No microphone on your remote? Plug in a USB microphone or a webcam with a microphone — or just type.",
      badge: "Android TV · Google TV",
    },
    {
      icon: "👋",
      title: "First Launch",
      short: "Imotara opens straight into the conversation — no setup before your first message.",
      long: "On the web, the home page asks 'How are you feeling right now?' — tap a mood and the chat opens with a first line already written in your language; you only press send. On Android and iPhone (from version 1.6.6), the first open goes from the welcome screen straight to the chat, with one-tap starters in your language. Imotara begins with neutral settings: no name, a neutral companion style, and replies from our secure servers (you can switch to on-device only in Settings). After your first real conversation, the app offers once — on a later open — to set your name and how your companion talks with you (Friend, Mentor, Elder, Coach and more). Skip it and nothing changes; if you already set these in Settings, it never asks.",
      steps: [
        "Open Imotara. On the web, tap a mood on the home page or 'Start talking'.",
        "You land in the chat. Tap a starter or type anything, then press send.",
        "Phone: on a later open, Imotara may offer to personalise — add your name and companion style, or tap 'Skip setup'.",
        "Change your name, companion style or language any time in Settings.",
      ],
      tip: "To see the personalisation setup again: Settings → 'Tips & tours' on the web, or 'Advanced' on the phone → Restart onboarding.",
    },
    {
      icon: "💬",
      title: "Your First Conversation",
      short: "Just type how you're feeling — there's no right way to start.",
      long: "The Chat screen shows quick-start chips like 'I'm feeling low today', 'Something good happened', or 'I just need to vent'. Tap one or type anything in the message box. Your companion will respond within seconds with a warm, thoughtful reply shaped by your persona settings.",
      steps: [
        "Tap the Chat tab (speech bubble icon at the bottom).",
        "Tap one of the feeling chips, or type in the message box.",
        "Press the Send arrow or hit Enter.",
        "Read your companion's reply — it appears word by word in real time.",
        "Reply back naturally — there's no structure or rules.",
      ],
      tip: "Your companion improves over time. The more you talk, the better it understands your patterns.",
    },
    {
      icon: "🔑",
      title: "Creating an Account (Optional)",
      short: "An account is optional — Imotara works fully without one, but an account enables cloud sync.",
      long: "You don't need a Google account to use Imotara. All core features work locally without login. To enable cloud sync, access your history from multiple devices, or make a purchase, tap 'Sign in' — on the website you can use Google or any email address (a one-time code, or a password); the apps offer Google, and Apple on iPhone, with email coming in their next update.",
      steps: [
        "Open Settings (gear icon, bottom right).",
        "Scroll to 'Cloud backup' or tap 'Sign in' when prompted.",
        "Website: choose Continue with Google, Continue with Microsoft, Continue with Apple, Continue with LinkedIn, Email me a code, or Use a password. Apps: Google, or Apple on iPhone.",
        "Finish in the sign-in window — or type the code we email you from imotara.com.",
        "You're signed in — your history begins syncing to the cloud.",
      ],
      tip: "Signing out does not delete the copy of your history on this device.",
    },
    {
      icon: "🆘",
      title: "Get Help Anytime",
      short: "A free Help assistant at imotara.com/help answers questions from our real documentation — no account needed.",
      long: "Stuck on something, or just want to know how a feature works before you try it? The Help assistant at imotara.com/help answers in plain language, grounded only in Imotara's actual support documentation — it won't make things up. No sign-in required, and it's rate-limited to keep it fast and available for everyone.",
      steps: [
        "Go to imotara.com/help, or tap 'Help' in the site footer/nav.",
        "Type your question in plain language — e.g. 'How do I cancel my subscription?'",
        "Read the grounded answer, with the source topics it drew from.",
      ],
      tip: "If the assistant can't find an answer in the docs, it will say so rather than guessing.",
    },
  ],

  // ─ Chat ────────────────────────────────────────────────────────────────────
  chat: [
    {
      icon: "⌨️",
      title: "Sending a Message",
      short: "Type in the message box at the bottom and tap Send — or press Enter on web.",
      long: "The chat input box sits at the bottom of the screen. Type anything — your feelings, a question, a one-word mood, or a long story. Press the arrow button (or Enter on desktop) to send. On mobile, the keyboard appears automatically when you tap the input box.",
      steps: [
        "Tap the message input box at the bottom of the Chat screen.",
        "Type your message — no length limit.",
        "Tap the ➤ send button or press Enter (web).",
        "Your message appears on the right in a blue bubble.",
        "Your companion's reply streams back in real time.",
      ],
    },
    {
      icon: "⚡",
      title: "Quick-Start Feeling Chips",
      short: "Tap an emotion chip to start a conversation instantly without typing.",
      long: "Above the message box, coloured feeling chips let you start with one tap: 'Feeling heavy', 'Need to vent', 'Just thinking out loud', and more. These set an emotional context before the first message, helping your companion respond more accurately.",
      steps: [
        "Look above the message input box for the emotion chips.",
        "Tap a chip that matches how you're feeling right now.",
        "It populates the message box with a starter phrase.",
        "You can edit the text or just send it as-is.",
      ],
      tip: "Chips change based on context — after a few messages, new chips may appear based on the conversation tone.",
    },
    {
      icon: "😊",
      title: "Emotion Tags on Messages",
      short: "Each reply is tagged with a detected emotion — tap to confirm or correct it.",
      long: "Below every companion reply, Imotara shows an emotion chip (e.g., '😟 Anxious', '😊 Hopeful') representing the emotional tone it detected in your message. Tapping it logs that emotion to your history, which feeds into your Trends charts. You can also tap a different chip to correct the detection.",
      steps: [
        "Send a message and receive a reply.",
        "Look below the reply for the small emotion chip.",
        "Tap it to log that emotion to your history.",
        "Or tap 'Change' to select a more accurate emotion from the list.",
        "Logged emotions appear in your Trends tab.",
      ],
    },
    {
      icon: "👆",
      title: "Long-Press the Empty Space",
      short: "Hold any blank part of the chat to open the ⋯ menu without reaching for the top bar.",
      long: "On iPhone and Android, pressing and holding an empty area of the conversation — the background around the bubbles, not a bubble itself — opens the same ⋯ overflow menu that lives in the top bar: Breathing exercise, Unsent letter, and Clear chat. It exists for one-handed use, when the top of the screen is out of comfortable thumb reach. Long-pressing a message bubble still does exactly what it always did, so nothing you already rely on changes.",
      steps: [
        "Open the Chat tab.",
        "Press and hold for a moment on empty space between or beside the message bubbles.",
        "The ⋯ menu opens: Breathing exercise, Unsent letter, Clear chat.",
        "Tap an item, or tap outside the menu to dismiss it.",
      ],
      tip: "Mobile only — on the web app, use the ⋯ button in the top bar.",
      badge: "Mobile only",
    },
    {
      icon: "🔖",
      title: "Bookmarking Messages",
      short: "Long-press any message to bookmark it — find it instantly in History.",
      long: "Any message — yours or your companion's — can be bookmarked for quick access later. Bookmarked messages are flagged in your History and can be filtered to show only bookmarks, making it easy to find important reflections, encouraging words, or key insights.",
      steps: [
        "Long-press (hold) any message bubble.",
        "A context menu appears — tap 'Bookmark'.",
        "A small bookmark icon appears on the message.",
        "To find bookmarks: go to History → tap the filter icon → select Bookmarks.",
      ],
    },
    {
      icon: "😄",
      title: "Reacting to Messages",
      short: "Long-press a message and pick from 20 emoji reactions to express how it made you feel.",
      long: "You can react to any message with an emoji from a set of 20 — organised into four groups: love & warmth (❤️ 🥰 💕 💜 💛), encouragement (🌟 ✨ 🔥 💪 🎉), empathy & support (🫂 🤗 🙏 💙 🤍), and nature & calm (🌸 🌿 🌈 🦋 🕊️). Reactions are personal — only you see them — and help mark messages that resonated with you.",
      steps: [
        "Long-press any message bubble.",
        "Tap 'React' in the context menu.",
        "Choose from the 20 emoji in the picker (or the 10-emoji quick bar on mobile).",
        "The emoji appears below the message.",
        "Long-press again and tap the same emoji to remove it.",
      ],
      tip: "Your companion also reacts to your messages automatically — see 'Companion reactions' in Settings to control this.",
    },
    {
      icon: "💝",
      title: "Companion Reactions",
      short: "Your companion sometimes reacts to your messages with a mood-relevant emoji — a quiet sign it noticed how you feel.",
      long: "About half the time, 1–2 seconds after your companion replies, a small emoji reaction appears on your message — chosen to match the emotion it detected. Sad messages might get 🫂 or 💙. Joyful messages get ❤️ or 🌟. Proud moments get 🔥 or ⭐. The timing and ~50% probability make it feel spontaneous, not robotic. You can disable this in Settings if you prefer a cleaner look.",
      steps: [
        "Send a message and receive a reply.",
        "Wait 1–2 seconds — a small emoji may appear on your message.",
        "The emoji reflects the emotion your companion detected in what you said.",
        "To disable: Settings → Experience → Chat behaviour → Companion reactions (toggle off).",
        "Your own reactions always take priority — if you react first, the companion won't overwrite it.",
      ],
      tip: "The companion reacts to roughly half your messages — not every one — so it feels like a natural gesture rather than an automated response.",
    },
    {
      icon: "📋",
      title: "Copying a Message",
      short: "Long-press any message and tap Copy to copy the text to your clipboard.",
      long: "You can copy any message — your own or your companion's — to share with someone else, save to notes, or use elsewhere. The text is copied without any formatting markers.",
      steps: [
        "Long-press the message you want to copy.",
        "Tap 'Copy' in the context menu.",
        "Paste it anywhere using the standard paste gesture.",
      ],
    },
    {
      icon: "🔁",
      title: "Retry / Regenerate a Reply",
      short: "Long-press a companion reply and tap Retry to get a different response.",
      long: "If a reply doesn't feel right — too short, missed the point, or just not what you needed — you can regenerate it. The companion will craft a fresh response to the same message using a slightly different approach.",
      steps: [
        "Long-press your companion's reply.",
        "Tap 'Retry' or 'Regenerate'.",
        "A new reply is generated and replaces the old one.",
      ],
      tip: "Each retry may take a different angle — useful when you feel the first response didn't land.",
    },
    {
      icon: "🌐",
      title: "Tone Reflection Card",
      short: "After a session, a reflection card summarises the emotional tone of your conversation.",
      long: "After a meaningful conversation, the emotional tone is reflected in your Trends tab — check the mood chart and FeelSection to see what came up. The Trends tab is your reflection space after each session.",
      steps: [
        "Have a multi-message conversation.",
        "Open the Trends tab after your session.",
        "Tap a mood chip in the FeelSection or check your mood chart.",
        "Tap 'Reflect on this →' to open a deeper journaling prompt.",
        "Tap dismiss (×) to close it and continue chatting.",
      ],
    },
    {
      icon: "🏠",
      title: "Starting a New Conversation",
      short: "Tap 'New conversation' in the History tab to start a fresh thread.",
      long: "Each conversation is a separate thread in your history. Starting a new one is like opening a blank page — your companion starts fresh without the context of previous threads, though it still remembers personal facts from your companion memory.",
      steps: [
        "Go to the History tab.",
        "Tap '+ Start new conversation'.",
        "You're taken to the Chat screen, where your companion says hello in your language and asks what's on your mind.",
        "Your previous conversations remain accessible in History.",
      ],
    },
    {
      icon: "☁️",
      title: "Cloud vs On-Device Replies",
      short: "Imotara automatically uses cloud or on-device replies — switching is seamless and invisible.",
      long: "Imotara routes each message to either the cloud (richer, context-aware) or the on-device engine (instant, works offline). Switching is automatic — when your daily cloud quota is reached or you're offline, on-device replies take over without any interruption. By default this switch is completely silent and invisible to keep the experience feeling natural. If you'd like to see which engine is used for each reply, you can enable sync status indicators in Settings.",
      steps: [
        "Just chat normally — routing is automatic.",
        "If you go offline, on-device replies activate seamlessly.",
        "To see which engine was used: Settings → Experience → Chat behaviour → Show sync status (toggle on).",
        "With the toggle on, each reply shows a small icon: a phone (on-device) or cloud (online).",
      ],
      tip: "On-device replies are always unlimited and private on all plans — online replies have richer context but use your daily quota.",
      tiers: { free: "20 enhanced/day", plus: "Unlimited", ent: "Unlimited", note: "On-device replies are always unlimited on all plans." },
    },
    {
      icon: "🔍",
      title: "In-Chat Search",
      short: "Search your current conversation using the search icon in the chat header.",
      long: "Tap the search (🔍) icon in the top-right of the Chat header to search within the current conversation. Type any keyword to jump to matching messages highlighted in the thread. This is for searching the current conversation; searching across all history is in the History tab.",
      steps: [
        "Tap the 🔍 icon in the top-right of the Chat screen.",
        "Type a keyword (emotion, topic, person's name, etc.).",
        "Matching messages are highlighted.",
        "Tap the up/down arrows to jump between results.",
        "Press × or Escape to close search.",
      ],
    },
    {
      icon: "🧠",
      title: "Grief Mode & Unsent Letter",
      short: "Dedicated conversation modes for grief and cathartic expression — accessible from the chat menu.",
      long: "Tap the ··· (more) icon in the chat header to access special conversation modes: Grief & Loss mode adapts your companion to speak more slowly and carefully around themes of loss. Unsent Letter mode lets you write a letter to someone you can't speak to — for closure, not sending.",
      steps: [
        "Tap the ··· icon in the Chat header (top right).",
        "Select 'Grief & Loss mode' or 'Unsent Letter'.",
        "For Grief mode: a banner confirms the mode is active — continue chatting normally.",
        "For Unsent Letter: a dedicated editor opens. Write your letter and tap Done.",
        "Tap the mode banner to exit back to normal chat.",
      ],
      tip: "These modes are session-only — they reset when you close the app or start a new conversation.",
    },
  ],

  // ─ Voice & Audio ───────────────────────────────────────────────────────────
  voice: [
    {
      icon: "🎤",
      title: "Voice Input (Speech to Text)",
      short: "Tap the microphone to speak your message — Imotara transcribes your words.",
      long: "Tap the 🎤 microphone icon beside the message input to start recording. Speak naturally in any language. When you stop, the audio is sent securely to be transcribed and the text appears in the input box, ready to send or edit.",
      steps: [
        "Tap the 🎤 icon to the right of the message input box.",
        "Speak your message — there's no time limit (default max: 60 seconds).",
        "Tap the mic again or wait for silence detection to stop recording.",
        "The transcribed text appears in the message box.",
        "Edit if needed, then tap Send.",
      ],
      tip: "Works in all 22 languages. If you code-switch (mix languages), Whisper usually handles it correctly.",
      tiers: { free: true, plus: true, ent: true },
    },
    {
      icon: "🤲",
      title: "Hands-Free Conversation",
      short: "Speak, listen and reply without touching the screen — the mic reopens itself after each answer.",
      long: "With Hands-free on, a whole conversation runs without a single tap: you speak, Imotara transcribes and sends, the reply is read aloud, and the microphone reopens by itself for your next turn. It's built for the moments when your hands or eyes are busy — walking, cooking, lying down — or when reading a screen is simply too much. A banner at the top of Chat always shows the current state (listening, thinking, speaking, or paused), so you are never left guessing whether it can hear you.",
      steps: [
        "Go to Settings → Experience → Voice input.",
        "Turn on 'Hands-free conversation'.",
        "Return to Chat and tap the microphone once to start the first turn.",
        "Speak, then simply stop — Imotara notices the silence and sends.",
        "Listen to the reply; the microphone reopens on its own for your next turn.",
        "To finish, tap the microphone button — after a turn you ended yourself, Imotara will not reopen it.",
      ],
      tip: "Leaving the app and coming back leaves hands-free PAUSED rather than quietly grabbing the microphone — tap the banner or the mic when you're ready to carry on.",
      badge: "Mobile only",
    },
    {
      icon: "🔇",
      title: "Noise Rejection in Hands-Free",
      short: "Traffic, fans and a television in the next room no longer become words you never said.",
      long: "In hands-free mode Imotara measures the sound it is actually picking up instead of assuming everything it hears is speech. A turn that never rises above the noise floor is dropped after about 10 seconds and never uploaded at all. A turn with steady sound but none of the variation speech has — an engine, a fan, a TV next door — stops after about 20 seconds. Only turns that really look like someone talking run on to the full recording limit. On Android the microphone is opened through the phone's speech-recognition audio path, so the same noise suppression your device's own dictation uses is applied. And the transcription service is separately told to throw away its own low-confidence guesses, so a silent room no longer comes back as an invented sentence.",
      steps: [
        "Nothing to switch on — this applies automatically whenever hands-free is running.",
        "When a turn is discarded, the conversation just waits for you; nothing is sent and nothing is charged.",
        "Ordinary tap-to-record voice input is never filtered this way — what you record is always sent.",
      ],
      tip: "The filter is deliberately generous: when in doubt it lets the audio through, because losing a real sentence is worse than occasionally transcribing a noisy one.",
      badge: "Mobile only",
    },
    {
      icon: "⏱",
      title: "Voice Recording Duration Limit",
      short: "Set how long a single voice recording can run — 30 seconds, 1, 2, or 5 minutes.",
      long: "By default, voice recordings stop at 60 seconds. You can change this in Settings under Experience → Voice input. Shorter limits use less data; longer limits let you speak more freely without interruption. The limit is a ceiling, not a target — recording also stops on its own when you go quiet.",
      steps: [
        "Go to Settings and expand 'Experience'.",
        "Scroll to 'Voice input' → 'Max recording duration'.",
        "Tap one of the four options: 30s, 1 min, 2 min, or 5 min.",
        "Changes take effect immediately on the next recording.",
      ],
      tip: "Just below it, 'Recording quality' (High / Low) trades audio detail against upload size — Low is useful on a slow or metered connection.",
    },
    {
      icon: "🌐",
      title: "Cloud Transcription — and What Turning It Off Does",
      short: "On web you can switch to your browser's own speech recognition. On mobile this switch turns voice input off entirely.",
      long: "By default your recording is sent to Imotara's servers for high-quality transcription. The two platforms differ, and the difference matters: on WEB, turning 'Cloud transcription' off falls back to your browser's built-in speech recognition — less accurate, but the audio never leaves your machine. On MOBILE there is no on-device alternative: the setting is called 'Online transcription' and switching it off disables the microphone altogether, which the setting itself says plainly. Turn it off on a phone only if you intend to stop using voice input.",
      steps: [
        "Web: Settings → Appearance → 'Cloud transcription'. Toggle off for browser-only recognition.",
        "Mobile: Settings → Experience → Voice input → 'Online transcription'.",
        "On mobile, leaving it ON is what keeps the microphone working.",
        "On either platform, ON (the default) uses cloud Whisper transcription.",
      ],
      badge: "Cloud transcription requires internet",
      tip: "Whichever platform you're on, the audio is transcribed and then discarded — the server keeps only a usage count, never the recording. On mobile, the temporary copy on your phone is swept within the hour.",
    },
    {
      icon: "✅",
      title: "Voice Confirmation Before Sending",
      short: "Enable a confirmation step so you can review and edit transcribed text before sending.",
      long: "By default, after transcription the text goes into the input box and you must manually press Send. You can also enable 'Auto-send on transcription' which sends immediately. Or enable 'Confirm before send' which shows a review modal. Both settings exist on web and mobile.",
      steps: [
        "Web: Settings → Appearance → the voice/recording settings. Mobile: Settings → Experience → Voice input.",
        "Find 'Confirm before send'.",
        "Toggle on: after transcription, a modal shows the text for review before sending.",
        "Toggle off (default): text goes into the input box; you send manually.",
      ],
    },
    {
      icon: "🔊",
      title: "Text-to-Speech (Listen to Replies)",
      short: "Tap the speaker icon below any reply to hear it read aloud in your companion's voice.",
      long: "Every companion reply can be played as audio using HD voices — high-quality, natural-sounding voices matched to your companion's gender and language. Plus subscribers can choose specific voices, adjust speed, and set pitch.",
      steps: [
        "Receive a reply from your companion.",
        "Tap the 🔊 speaker icon below the message bubble.",
        "The reply plays in your companion's voice.",
        "Tap again to pause; tap again to resume.",
        "To customize: Settings → Experience → Voice & audio.",
      ],
      tiers: { free: "Basic (device)", plus: "HD voices", ent: "HD voices", note: "Free uses device built-in voice. Plus+ unlocks HD voices, matched to your companion's gender." },
    },
    {
      icon: "▶️",
      title: "Auto-Play TTS",
      short: "Enable Auto-play so every companion reply starts reading aloud automatically.",
      long: "When Auto-play is enabled, Imotara reads each reply aloud as soon as it finishes generating — no tapping required. This creates a more conversational, voice-forward experience. Ideal for hands-free use, accessibility, or when you prefer listening over reading.",
      steps: [
        "Go to Settings → Experience → Voice & audio.",
        "Find 'Auto-play replies'.",
        "Toggle on.",
        "Return to Chat — your companion's next reply will play automatically.",
      ],
    },
    {
      icon: "🎚️",
      title: "TTS Speed & Pitch Control",
      short: "Adjust how fast and how high-pitched your companion's voice sounds.",
      long: "Available with Imotara Plus. In Settings you can set the TTS speaking rate (0.5× slow to 1.5× fast) and pitch adjustment. Lower pitch creates a calmer, deeper voice; higher pitch is lighter and more energetic. These apply to all TTS playback.",
      steps: [
        "Go to Settings → Experience → Voice & audio.",
        "Find 'Speaking rate' slider — drag left to slow down, right to speed up.",
        "Find 'Pitch' slider — drag left for deeper, right for higher.",
        "Tap 'Preview voice' to hear a sample with your settings.",
      ],
      tiers: { free: false, plus: true, ent: true },
      badge: "Plus+ required for customization",
    },
    {
      icon: "🎭",
      title: "TTS Voice Selection",
      short: "Choose from multiple HD voices matched to your language and companion gender.",
      long: "There are several HD voice options per language. Your companion's gender setting determines which voices are shown — female companion shows female voices, male shows male. You can preview each voice before selecting.",
      steps: [
        "Go to Settings → Experience → Voice & audio.",
        "Find 'Voice selection'.",
        "Tap a voice name to hear a preview.",
        "Tap 'Use this voice' to confirm.",
        "All future TTS playback uses the selected voice.",
      ],
      tiers: { free: false, plus: true, ent: true },
      badge: "Plus+ required",
    },
    {
      icon: "🌬",
      title: "Breathing Exercise with Ambient Sound",
      short: "A guided breathing exercise with Rain, Ocean, or Bell sound — accessible from chat.",
      long: "The breathing exercise uses the 4-7-8 technique (inhale 4 sec, hold 7 sec, exhale 8 sec). It runs full-screen with a pulsing visual guide and optional ambient sound. Choose from Rain, Ocean waves, or a Bell. Great for anxiety or to reset mid-conversation.",
      steps: [
        "Tap the + or ··· icon in the Chat header.",
        "Select 'Breathing exercise'.",
        "Choose your ambient sound: Rain, Ocean, or Bell.",
        "Follow the expanding circle — in, hold, out.",
        "Tap 'Done' to return to your conversation.",
      ],
      tip: "You can also change the default breathing pattern in Settings → Experience → Grow & Wellbeing.",
    },
  ],

  // ─ Your Companion ──────────────────────────────────────────────────────────
  companion: [
    {
      icon: "📛",
      title: "Companion Name",
      short: "Give your companion a name — it's used everywhere your companion speaks, including notifications.",
      long: "By default your companion is named 'Imotara'. You can rename it anything — a real name, a nickname, or whatever feels right. The name isn't only used inside replies: the chat header, the companion's own prompts and cards, the unsent-letter and grief spaces, the screen-reader labels on each message, and your daily check-in and 'we miss you' notifications all use the name you chose. Imotara stays the name of the app; your companion is whoever you decide it is.",
      steps: [
        "Web: Settings → Tone & Context Preferences. Mobile: Settings → Your companion.",
        "Turn on the companion settings first if they're off (web: the 'Expected companion tone' switch).",
        "Find the 'Companion name (optional)' field and type the name you want.",
        "Web: press Save at the top-right of the card. Mobile: just tap outside the field — it saves by itself.",
        "The new name appears from the next reply onward, and across the rest of the app immediately.",
      ],
      tip: "If you already have a daily check-in reminder switched on, renaming re-issues it — tomorrow's notification greets you with the new name instead of the old one. One honest limit: the 🔊 voice preview speaks your custom name in English only; in other languages it plays a pre-recorded sample that still says 'Imotara'.",
    },
    {
      icon: "👤",
      title: "Your Name & Profile",
      short: "Tell your companion your name so it can address you personally in replies.",
      long: "Set your name in the Tone & Context settings. The companion uses it naturally in replies (e.g., 'That sounds hard, [Your name]'). You can also set your gender, which subtly affects how the companion addresses you in certain languages.",
      steps: [
        "Go to Settings → Your companion → Tone & Context.",
        "Enter your name in 'Your name' field.",
        "Select your gender tone: Female, Male, Non-binary, Other, or Prefer not to say.",
        "Tap Save.",
      ],
    },
    {
      icon: "🤝",
      title: "Relationship Tone",
      short: "Choose the kind of relationship your companion models — friend, mentor, coach, elder, and more.",
      long: "The relationship tone shapes every reply. 'Friend' gives warm, casual, empathetic responses. 'Mentor' is wise and guiding. 'Elder' is patient and measured. 'Coach' is direct and action-focused. 'Sibling' is relatable. 'Junior buddy' is lighter. 'Parent-like' is nurturing. 'Partner-like' is intimate.",
      steps: [
        "Go to Settings → Your companion → Tone & Context.",
        "Find 'Relationship tone'.",
        "Tap the relationship that feels right for you right now.",
        "Tap Save — your next reply will already feel different.",
      ],
      tip: "You can change this anytime — different days call for different kinds of support.",
    },
    {
      icon: "💡",
      title: "Response Style",
      short: "Tell your companion what kind of response you need — comfort, reflection, motivation, or advice.",
      long: "Five response styles shape how the companion replies: 'Comfort me' focuses on emotional validation. 'Help me reflect' asks thought-provoking questions. 'Motivate me' is encouraging and forward-looking. 'Give advice' offers practical guidance. 'Let Imotara decide' — Imotara chooses based on emotional context.",
      steps: [
        "Go to Settings → Your companion → Tone & Context.",
        "Find 'Response style'.",
        "Select the style that matches what you need.",
        "Tap Save.",
      ],
    },
    {
      icon: "🎂",
      title: "Age Tone",
      short: "Set your age range so your companion adjusts its language and communication style.",
      long: "The companion communicates differently based on age group. 'Teen (13–17)' gets careful, age-sensitive messaging. 'Young adult (18–25)' is energetic and relatable. 'Adult (26–54)' is balanced. 'Senior (55+)' is patient and unhurried. Setting your companion's age range also affects TTS voice selection.",
      steps: [
        "Go to Settings → Your companion → Tone & Context.",
        "Find 'Your age' — select your age bracket.",
        "Find 'Companion age' — select how old you'd like your companion to feel.",
        "Tap Save.",
      ],
    },
    {
      icon: "🚻",
      title: "Companion Gender",
      short: "Choose your companion's gender — affects TTS voice selection and language tone.",
      long: "Setting your companion's gender (Female, Male, Non-binary, Neutral) determines which TTS voice is used when replies are read aloud, and subtly affects how the companion expresses itself in languages with gendered conjugation (Hindi, Bengali, Marathi, etc.).",
      steps: [
        "Go to Settings → Your companion → Tone & Context.",
        "Find 'Companion gender'.",
        "Select: Female, Male, Non-binary, or Prefer not to say.",
        "Tap Save.",
        "Tap 'Preview voice' to hear how the new gender sounds.",
      ],
    },
    {
      icon: "📐",
      title: "Reply Length",
      short: "Control whether replies are brief or detailed — short, medium, or long.",
      long: "You can set a preferred reply length so your companion consistently matches your preference. 'Short' gives concise 2-3 sentence replies — ideal for quick check-ins. 'Medium' is balanced. 'Long' gives detailed, thorough responses — good for deep processing or journaling-style conversations.",
      steps: [
        "Go to Settings → Your companion → Tone & Context.",
        "Find 'Reply length preference'.",
        "Select Short, Medium, or Long.",
        "Tap Save.",
      ],
      tiers: { free: false, plus: true, ent: true },
    },
    {
      icon: "👁",
      title: "Teen Insights Mode",
      short: "A special mode that makes emotion analysis more careful and supportive for younger users.",
      long: "Teen Insights Mode adapts how Imotara processes and responds to emotional content — more careful phrasing, lower thresholds for safety resources, and additional sensitivity around topics like self-worth, peer pressure, and academic stress. Enable it in Settings for any user under 18.",
      steps: [
        "Go to Settings → Your companion.",
        "Find 'Teen Insights Mode'.",
        "Toggle on.",
        "A purple indicator confirms the mode is active.",
      ],
    },
    {
      icon: "🔊",
      title: "Voice Preview",
      short: "Hear a sample of your companion's TTS voice before committing to any setting change.",
      long: "Every time you change the companion name, gender, or language, a 'Preview voice' button appears. Tap it to hear a short sample of how your companion will sound in TTS. This lets you fine-tune before saving.",
      steps: [
        "Go to Settings → Your companion → Tone & Context.",
        "Make any change (name, gender, language).",
        "Tap 'Preview voice' that appears below.",
        "Listen to the sample — adjust if needed.",
        "Tap Save when satisfied.",
      ],
    },
  ],

  // ─ History ─────────────────────────────────────────────────────────────────
  history: [
    {
      icon: "📜",
      title: "Viewing Conversation History",
      short: "The History tab shows all past conversations, organised by date with emotion tags.",
      long: "Open the History tab (clock icon) to see all your conversations. Each entry shows a preview, date, and the dominant emotion icon. Tap any entry to read the full conversation. Your retention period depends on your plan: Free (7 days), Imotara Plus (unlimited).",
      steps: [
        "Tap the History tab (🕐 icon) at the bottom of the screen.",
        "Browse conversations — newest at the top.",
        "Tap any entry to open and read it.",
        "Scroll to the bottom of an open conversation to continue it.",
      ],
      tiers: { free: "7 days", plus: "Unlimited", ent: "Unlimited" },
    },
    {
      icon: "🔍",
      title: "Searching History",
      short: "Search across all your conversations by keyword, emotion, or topic.",
      long: "Tap the search icon in the History tab to search across your entire history. Type any word or phrase — matching messages are highlighted. Plus users can toggle between keyword search and semantic search (meaning-based — finds messages about a topic even if you used different words).",
      steps: [
        "Tap the History tab.",
        "Tap the 🔍 search icon.",
        "Type your search term.",
        "Matching messages appear with highlights.",
        "Toggle 'Semantic' (Plus+) to find meaning-based matches.",
      ],
      tiers: { free: "Keyword only", plus: "Keyword + Semantic", ent: "Keyword + Semantic" },
      badge: "Semantic search on Plus+",
    },
    {
      icon: "😊",
      title: "Emotion History Tab",
      short: "Switch to the Emotion History view to see your mood log organised by emotion type.",
      long: "In the History tab, tap 'Emotion History' to see all logged emotions sorted by type. This view lets you quickly filter to all times you felt 'Anxious', 'Joyful', or any other emotion — useful for identifying patterns.",
      steps: [
        "Open the History tab.",
        "Tap the 'Emotion History' pill at the top.",
        "Browse emotions chronologically.",
        "Tap an emotion type to filter.",
      ],
    },
    {
      icon: "🗑️",
      title: "Deleting a Conversation",
      short: "Swipe left (mobile) or click the trash icon to permanently delete a conversation.",
      long: "You can delete any individual conversation from the History tab. Once deleted, it's removed from your local storage immediately. If cloud sync is enabled, the deletion is also propagated to the server on the next sync.",
      steps: [
        "Open the History tab.",
        "Swipe left on a conversation (mobile) to reveal the Delete button.",
        "On web: hover over the conversation and click the trash icon.",
        "Confirm deletion in the prompt.",
      ],
      tip: "Deleted conversations cannot be recovered — they're gone from both local and cloud storage.",
    },
    {
      icon: "🔀",
      title: "Sync Status (Optional Indicator)",
      short: "Sync status indicators are hidden by default — enable them in Settings if you want to see them.",
      long: "By default, Imotara syncs your history quietly in the background without showing any indicators — keeping the experience clean and private-feeling. If you want to see when your history last synced, you can enable the 'Show sync status' toggle in Settings. Once on, a small bar appears at the top of History showing the last sync time, and each message shows a sync chip.",
      steps: [
        "Go to Settings → Experience → Chat behaviour.",
        "Toggle on 'Show reply source'.",
        "Open the History tab — a backup status bar now appears at the top.",
        "To trigger a manual backup: Settings → Privacy & safety → Remote history backup → Back up now.",
      ],
      tip: "Keeping reply source hidden (the default) makes the app feel more personal and less like a technical tool.",
    },
    {
      icon: "🔗",
      title: "Emotion Trends Link",
      short: "Tap 'Emotion trends' at the bottom of the History tab to jump to your full charts.",
      long: "At the bottom of the History tab, a card labeled 'Emotion trends — Radar chart · 30-day line · mood heatmap' links directly to the Trends screen. Tap it to see a full visual breakdown of your emotional patterns.",
      steps: [
        "Open the History tab.",
        "Scroll to the bottom.",
        "Tap the 'Emotion trends' card.",
        "You're taken to the Trends tab.",
      ],
    },
  ],

  // ─ Trends & Insights ───────────────────────────────────────────────────────
  trends: [
    {
      icon: "🫀",
      title: "Mood Check-In Chips",
      short: "Tap an emotion chip at the top of Trends to log a quick mood without starting a full conversation.",
      long: "The Trends tab opens with a row of emotion chips: Joy, Hopeful, Grateful, Sad, Stressed, Angry, Confused, Neutral. Tap one to instantly log that mood to your history — it counts as a check-in and keeps your streak alive, even on days when you don't feel like chatting.",
      steps: [
        "Open the Trends tab (📊 bar chart icon).",
        "Tap the emotion chip that matches how you feel right now.",
        "The emotion is logged with the current timestamp.",
        "Your streak counter updates.",
      ],
    },
    {
      icon: "🕸",
      title: "Emotion Radar Chart",
      short: "A 6-axis radar chart showing how your emotions spread across joy, sadness, stress, and more this week.",
      long: "The Emotion Radar shows Joy, Hopeful, Confused, Angry, Stressed, Sad, and Neutral as axes of a hexagon. The larger a segment, the more times that emotion appeared in your conversations this week. An evenly distributed chart means a varied emotional week; a spike in one area signals a dominant mood.",
      steps: [
        "Open the Trends tab.",
        "Scroll to the 'Emotion Radar' section.",
        "Look at which emotions have the largest segments.",
        "Hover (web) or tap (mobile) an axis to see the count for that emotion.",
      ],
      tiers: { free: "Preview", plus: true, ent: true, note: "Free plans see a preview of these charts with an upgrade prompt \u2014 the data is not withheld." },
      badge: "Plus unlocks weekly comparison",
    },
    {
      icon: "📅",
      title: "7-Day Mood Row",
      short: "A row of emoji dots showing your dominant emotion for each of the last 7 days.",
      long: "Below the radar, a row shows one emoji dot per day for the last 7 days. Each dot represents the dominant emotion logged that day. Gaps mean no check-in that day. This gives a quick visual scan of your week's emotional pattern.",
      steps: [
        "Open the Trends tab.",
        "Find the '7-Day Mood' section.",
        "Read each dot left to right (oldest to today).",
        "Tap a dot to see the emotion label.",
      ],
    },
    {
      icon: "🔥",
      title: "Streak Tracking",
      short: "Your streak counts consecutive days you checked in — with Imotara or via a quick chip tap.",
      long: "A streak day is any day you either send a message in Chat or tap a mood chip in Trends. The streak counter shows your current consecutive days and best streak. A missed day resets the streak. You'll get a notification warning if you're at risk of losing your streak.",
      steps: [
        "Open the Trends tab.",
        "Your streak counter is shown near the top ('X days in a row').",
        "Maintain it by checking in daily — either chat or tap a mood chip.",
        "Streak notifications: Settings → Experience → Notifications → Streak reminder.",
      ],
    },
    {
      icon: "📋",
      title: "Weekly Report",
      short: "An auto-generated narrative summary of your emotional week appears every Monday.",
      long: "The Weekly Report is a short paragraph generated by summarising the emotional themes of your week — what you felt, patterns it noticed, and a gentle observation. It appears in the Trends tab and (if enabled) as a push notification.",
      steps: [
        "Open the Trends tab on or after Monday.",
        "Find the 'Weekly Report' section.",
        "Read the narrative summary.",
        "Tap 'Reflect on this' to journal about the week.",
      ],
      tiers: { free: "Preview", plus: true, ent: true, note: "Free plans see a preview of these charts with an upgrade prompt \u2014 the data is not withheld." },
      badge: "Plus for the full weekly digest",
    },
    {
      icon: "📈",
      title: "30-Day Mood Trend",
      short: "A line chart of your daily emotional intensity over the past 30 days — see your emotional arc at a glance.",
      long: "The 30-day trend graph plots your emotional intensity day-by-day over the past month. An upward trend means increasing positive emotions; downward means increasing difficult ones. Look for recurring patterns (e.g., mood dips every weekend) that might reveal triggers.",
      steps: [
        "Open the Trends tab.",
        "Scroll to the '30-Day Mood Trend' chart.",
        "Hover/tap any point to see the date and emotion.",
        "Look for patterns — recurring dips or peaks.",
      ],
      tiers: { free: "Preview", plus: true, ent: true, note: "Free plans see a preview of these charts with an upgrade prompt \u2014 the data is not withheld." },
      badge: "Imotara Plus",
    },
    {
      icon: "📆",
      title: "30-Day Reflection Challenge",
      short: "A month-long daily reflection challenge with a daily prompt — tap 'Mark today done' to track progress.",
      long: "In the Grow tab (or Trends on mobile), the 30-Day Challenge gives you a daily journaling prompt. Complete 30 consecutive days to finish the challenge. A progress grid shows your dots — filled for completed days, empty for missed ones. Tap 'Restart' to begin again at any time.",
      steps: [
        "Open the Grow tab (web) or scroll in Trends (mobile).",
        "Find the '30-Day Challenge' card.",
        "Read today's prompt (e.g., 'Write about one thing that made you feel alive this week').",
        "Reflect on the prompt — either in Chat or privately.",
        "Tap 'Mark today done' to record your completion.",
      ],
    },
    {
      icon: "💌",
      title: "Companion Letter (Imotara Plus)",
      short: "Once a month, your companion writes you a personal letter reflecting on your emotional journey.",
      long: "Available with Imotara Plus. At the end of each calendar month, Imotara generates a personal letter from your companion — written in first person, referencing specific things you talked about, and offering a gentle reflection on the month's emotional arc. Find it in Trends.",
      steps: [
        "Upgrade to Imotara Plus from Settings → Plan & support.",
        "Enable cloud sync (required for letter generation).",
        "Wait until the end of the calendar month.",
        "Open Trends → scroll to 'Companion Letter'.",
        "Read your monthly letter.",
      ],
      tiers: { free: false, plus: true, ent: true },
      badge: "Imotara Plus",
    },
    {
      icon: "🌱",
      title: "Growth Arc Narrative (Imotara Plus)",
      short: "A long-term emotional narrative that tracks how you evolve across multiple months.",
      long: "The Growth Arc is Imotara's deepest insight feature — an ongoing narrative that reads your emotional history across months and tells the story of your emotional evolution. It notices when patterns shift (e.g., loneliness replaced by connection), when you've grown, and what emotional themes keep recurring.",
      steps: [
        "Upgrade to Imotara Plus.",
        "Enable cloud sync.",
        "After 1-2 months of conversations, open Trends.",
        "Scroll to 'Growth Arc'.",
        "Read the narrative — it updates monthly.",
      ],
      tiers: { free: false, plus: true, ent: true },
      badge: "Imotara Plus",
    },
  ],

  // ─ Grow & Wellbeing ────────────────────────────────────────────────────────
  grow: [
    {
      icon: "🌿",
      title: "The Grow Page",
      short: "A dedicated space for reflection, journaling, emotional challenges, and growth modules.",
      long: "The Grow page (web) or Trends tab (mobile) contains all long-form reflection and growth features. Here you'll find the 30-day challenge, future letters, collective pulse, reflection prompts, and mindset capsule. It's designed for users who want to go deeper than daily chat.",
      steps: [
        "Click 'Grow' in the top navigation (web) or scroll within Trends (mobile).",
        "Browse the available modules.",
        "Tap any card to open that feature.",
      ],
    },
    {
      icon: "📬",
      title: "Future Letters",
      short: "Write a letter to your future self — it locks until the date you choose, then unlocks for reading.",
      long: "Future Letters are a journaling tool with a time-lock. Write a letter to yourself — hopes, fears, goals, a snapshot of where you are right now — then set a date (1 month, 6 months, a year from now). On that date, the letter unlocks and you can read what past-you wrote.",
      steps: [
        "Open Grow (web) or Trends → Future Letters (mobile).",
        "Tap '+ Write a letter'.",
        "Write your letter — address it to your future self.",
        "Set a lock date (when you want to read it).",
        "Tap 'Seal & lock'.",
        "On the unlock date, open Future Letters and read.",
      ],
    },
    {
      icon: "📡",
      title: "Collective Pulse",
      short: "An anonymised real-time pulse of how thousands of Imotara users are feeling right now.",
      long: "The Collective Pulse is an anonymised, aggregated signal showing the emotional state of Imotara users globally. No personal data is shared — it's purely numerical percentages (e.g., '34% feeling hopeful right now'). Use it as a reminder that you're not alone in whatever you're feeling.",
      steps: [
        "Open the Grow page (web) or Chat header → Collective Pulse (mobile).",
        "Read the live percentages.",
        "The data updates periodically throughout the day.",
      ],
    },
    {
      icon: "🧠",
      title: "Mindset Capsule",
      short: "An Weekly emotional capsule — your top themes, patterns, and a personalised insight.",
      long: "The Mindset Capsule analyses your recent conversations and generates a weekly insight: what emotional topics you discussed most, any patterns or contradictions it noticed, and one personalised reflection to sit with. Find it in Grow → Mindset Analysis.",
      steps: [
        "Open Grow → Mindset Analysis, or Settings → expand 'Mindset Analysis'.",
        "View your current capsule — it updates weekly.",
        "Toggle which time periods to include: Today, Last 7 days, Last 30 days, All time.",
        "Tap 'Generate' to refresh the capsule.",
      ],
    },
    {
      icon: "✉️",
      title: "Unsent Letter (Shadow Voice)",
      short: "Write a letter to someone you can't or won't speak to — for cathartic release, not sending.",
      long: "The Unsent Letter mode lets you pour out everything you'd say to someone — a parent, ex, estranged friend, or even yourself — without sending it. The act of writing it down is cathartic. The letter is stored privately and can be deleted anytime.",
      steps: [
        "In Chat, tap ··· (more) → 'Unsent Letter'.",
        "Type the recipient's name (optional).",
        "Write everything you want to say.",
        "Tap 'Done' — the letter is saved privately.",
        "To find it again: History → filter by Unsent Letters.",
      ],
    },
    {
      icon: "🌍",
      title: "Family Emotional Snapshot",
      short: "Generate a shareable emotional snapshot of your week to share with family members.",
      long: "The Family Snapshot creates a privacy-safe visual summary of your emotional week — showing trends and general mood without exposing conversation content. Share the link with a trusted family member so they understand how you've been feeling without needing to ask.",
      steps: [
        "Go to Settings → expand 'Family Snapshot'.",
        "Tap 'Generate snapshot'.",
        "A unique link is created.",
        "Share the link with the family member of your choice.",
        "They see an anonymised mood summary — no conversation text.",
      ],
    },
    {
      icon: "🧘",
      title: "Breathing Patterns",
      short: "Choose from several breathing techniques — 4-7-8, box breathing, and more.",
      long: "The breathing exercise supports multiple techniques. 4-7-8 (inhale 4, hold 7, exhale 8) is good for anxiety. Box breathing (4-4-4-4) is for focus and calm. You can set a default pattern in Settings so it opens to your preferred technique every time.",
      steps: [
        "Go to Settings → Experience → Grow & Wellbeing.",
        "Find 'Default breathing pattern'.",
        "Choose: 4-7-8, Box breathing, or Equal breathing.",
        "This becomes the default when you open the breathing exercise.",
      ],
    },
  ],

  // ─ Settings: Experience ────────────────────────────────────────────────────
  experience: [
    {
      icon: "🔔",
      title: "Browser Notifications",
      short: "Enable push notifications to receive daily check-in reminders and weekly digests.",
      long: "On web, Imotara can send you browser push notifications for daily reminders, streak warnings, and weekly emotional summaries. You must grant permission when prompted. If you accidentally blocked them, re-enable in your browser's site settings. On mobile the equivalent lives in Settings → Experience → 'Daily check-in reminder', with its own time, sound and badge controls — and the reminder greets you in your companion's name, not the app's.",
      steps: [
        "Go to Settings → Experience.",
        "Web: find 'Browser notifications' and tap 'Enable notifications'. Mobile: turn on 'Daily check-in reminder'.",
        "Allow the permission prompt when it appears.",
        "Set your preferred reminder time (mobile uses hour and minute steppers; minutes step by 15).",
        "Optional on mobile: turn on 'Play sound' and 'Show badge', and set 'Nudge if silent for' (3 days unless you change it).",
      ],
      tip: "Switching the reminder off turns everything off — including any 'we miss you' nudge already waiting in the queue. Pausing reminders pauses that nudge too, and it never asks for notification permission on its own. If a reminder can't be set, Imotara tells you what actually went wrong rather than blaming permissions.",
    },
    {
      icon: "💭",
      title: "Typing Indicator Speed",
      short: "Control how fast your companion appears to 'type' — affects the streaming animation speed.",
      long: "The typing indicator shows your companion appearing to type before the reply arrives. You can set the speed: Fast (minimal delay), Normal (natural feel), Slow (more deliberate, calmer). This changes the pacing of the conversation feel, not the actual reply generation speed.",
      steps: [
        "Go to Settings → Experience → Chat behaviour.",
        "Find 'Typing indicator speed'.",
        "Select Fast, Normal, or Slow.",
      ],
    },
    {
      icon: "😄",
      title: "Reaction Display",
      short: "Toggle whether emoji reactions appear on messages in your chat thread.",
      long: "If you've added emoji reactions to messages, this setting controls whether they're shown inline on the bubble or hidden. Turn off to keep the chat thread clean; turn on to see your emotional annotations at a glance.",
      steps: [
        "Go to Settings → Experience → Chat behaviour.",
        "Find 'Show message reactions'.",
        "Toggle on or off.",
      ],
    },
    {
      icon: "💝",
      title: "Companion Reactions (Setting)",
      short: "Enable or disable your companion's automatic emoji reactions to your messages.",
      long: "This toggle controls whether your companion auto-reacts to your messages with mood-relevant emoji. Enabled by default. Turn off if you prefer a completely clean chat with no companion-placed reactions. Your own manual reactions are always unaffected.",
      steps: [
        "Go to Settings → Experience → Chat behaviour (mobile) or Settings → Experience (web).",
        "Find 'Companion reactions'.",
        "Toggle off to disable companion auto-reactions.",
        "Toggle on (default) to re-enable.",
      ],
    },
    {
      icon: "🫧",
      title: "Bubble Style",
      short: "Choose between rounded or compact message bubble styles.",
      long: "Switch between two chat bubble styles: Rounded (the default, soft and friendly) or Compact (tighter layout with less padding, shows more text per screen). Compact is useful on smaller screens or for users who prefer a denser view.",
      steps: [
        "Go to Settings → Experience → Chat behaviour.",
        "Find 'Bubble style'.",
        "Select Rounded or Compact.",
      ],
    },
    {
      icon: "🎨",
      title: "Accent Color",
      short: "Change the app's accent colour — Twilight (default), Indigo, Teal, Rose, Amber, or Emerald.",
      long: "Imotara's UI accent colour appears on buttons, active links, chips, and highlights. Choose the colour that feels most calming or personal to you. Twilight is a multi-colour gradient; the others are solid single-colour accents.",
      steps: [
        "Go to Settings → Experience → Appearance.",
        "Find 'Accent colour'.",
        "Tap a colour swatch to preview it.",
        "The UI updates instantly.",
      ],
    },
    {
      icon: "🌗",
      title: "Light / Dark / System Theme",
      short: "Switch between dark mode, light mode, or follow your device's system setting.",
      long: "Imotara defaults to dark mode. Switch to light mode for daytime use, or set it to 'System' to automatically match your device's dark/light setting. The theme applies immediately with no restart required.",
      steps: [
        "Go to Settings → Experience → Appearance.",
        "Find 'Theme'.",
        "Select Dark, Light, or System.",
      ],
    },
    {
      icon: "🔤",
      title: "Font Size",
      short: "Make text larger or smaller across the entire app — Small, Medium (default), or Large.",
      long: "Font size affects all text in the app — chat messages, settings labels, history entries. Large font is useful for accessibility or small-screen readability. Small font shows more content per screen.",
      steps: [
        "Go to Settings → Experience → Appearance.",
        "Find 'Font size'.",
        "Select Small, Medium, or Large.",
        "Changes apply instantly.",
      ],
    },
    {
      icon: "📊",
      title: "Mindset Analysis Preferences",
      short: "Choose which time windows feed into your Mindset Capsule analysis.",
      long: "The Mindset Analysis can look at different time windows: Today, Last 7 days, Last 30 days, and All time. Toggle each on or off to control what data Imotara summarises when generating your capsule. If you want a fresh weekly snapshot only, turn off 'All time'.",
      steps: [
        "Go to Settings → Experience → Mindset Analysis.",
        "Toggle each time window: Today, 7 days, 30 days, All time.",
        "The next time you generate a capsule, only toggled windows are used.",
      ],
    },
    {
      icon: "📖",
      title: "Grow Cadence Controls",
      short: "Set how often your companion sends letters and how the arc updates.",
      long: "Available with Imotara Plus. Control the frequency of companion letters and the arc narrative update cycle — 7, 14, 30, or 60 days for each, set independently. More frequent updates mean shorter, more focused reflections; less frequent means broader, deeper summaries.",
      steps: [
        "Go to Settings → Experience → Chat behaviour.",
        "Find 'Companion letter cadence'.",
        "Select 7, 14, 30, or 60 days.",
        "Find 'Growth arc cadence' — also 7, 14, 30, or 60 days.",
      ],
      tiers: { free: false, plus: true, ent: true },
      badge: "Imotara Plus required",
    },
    {
      icon: "🔎",
      title: "Search Mode",
      short: "Toggle between keyword search and semantic (meaning-based) search in History.",
      long: "Keyword search finds exact word matches. Semantic search (Plus+) finds conceptually similar results — searching 'feeling alone' might surface entries about loneliness even if that word wasn't used. Toggle the mode in Settings or directly in the History search bar.",
      steps: [
        "Go to Settings → Experience → Chat behaviour.",
        "Find 'Search mode'.",
        "Select Keyword or Semantic.",
      ],
      tiers: { free: "Keyword only", plus: "Keyword + Semantic", ent: "Keyword + Semantic" },
      badge: "Semantic search on Plus+",
    },
    {
      icon: "📳",
      title: "Haptic Feedback (Web)",
      short: "Control haptic vibration intensity on supported devices — Off, Light, or Strong.",
      long: "On devices that support haptic feedback through the browser (primarily mobile browsers), Imotara vibrates subtly on message send and certain interactions. Choose Light for a gentle tap, Strong for more noticeable feedback, or Off to disable entirely.",
      steps: [
        "Go to Settings → Experience → Chat behaviour.",
        "Find 'Haptic feedback'.",
        "Select Off, Light, or Strong.",
      ],
    },
    {
      icon: "🔄",
      title: "Show Sync Status",
      short: "Show or hide the 'Synced' badges and sync indicators on messages — hidden by default.",
      long: "By default, Imotara keeps all sync indicators invisible so the app feels like a private companion rather than a data tool. Enabling this shows a sync status bar at the top of History and small chips on each message indicating whether it's been backed up to the cloud. Turn it on only if you want to actively monitor sync activity.",
      steps: [
        "Go to Settings → Experience → Chat behaviour (mobile) or Settings → Experience (web).",
        "Find 'Show reply source'.",
        "Toggle on to see small icons on each message showing whether the reply came from online or on-device mode.",
        "Toggle off (default) for a clean, indicator-free experience.",
      ],
      tip: "Keeping this off (the default) makes Imotara feel more personal — replies just appear naturally without technical indicators.",
    },
  ],

  // ─ Settings: Privacy ───────────────────────────────────────────────────────
  privacy: [
    {
      icon: "✉️",
      title: "Emails from Imotara",
      short: "Account emails always arrive; updates and offers only if you asked for them — and stop the moment you say so.",
      long: "Imotara sends two kinds of email. Essential messages — password resets, sign-in links, changes to the terms — are part of having an account and cannot be switched off, because you need them. Updates and offers are different: we only send those to people who asked, and we check the address really belongs to you before we ever write again. We never buy or scrape address lists. Every update email carries a one-click unsubscribe link, and it takes effect immediately, including for anything already queued to go out.",
      steps: [
        "To start receiving updates: go to imotara.com/updates, enter your address and tick the consent box.",
        "We then send one email asking you to confirm the address. Nothing else follows until you press that link — so if someone types your address by mistake, just ignore it.",
        "To stop: open any update email and use the Unsubscribe link at the bottom — or the unsubscribe button your email app shows beside our name.",
        "You do not need to sign in, reply, or give a reason, and it applies to anything already on its way.",
        "If a link is broken across two lines by your email program, write to social@imotara.com and we will remove you by hand.",
        "Unsubscribing from updates does not close your account or stop essential messages.",
      ],
    },
    {
      icon: "🔬",
      title: "Analysis Consent",
      short: "Grant or revoke permission for Imotara to analyse your messages for emotional content.",
      long: "Emotion analysis — detecting whether you feel sad, anxious, joyful, etc. — runs only if you've given consent. Without consent, the companion still responds but doesn't log emotion tags or build your Trends history. You can grant or revoke this anytime.",
      steps: [
        "Go to Settings → Privacy & safety.",
        "Find 'Emotion analysis'.",
        "Toggle 'Allow analysis' on or off.",
        "If turned off, you can still manually log emotions from the Trends chip row.",
      ],
    },
    {
      icon: "☁️",
      title: "Cloud Analysis Mode",
      short: "Choose whether analysis runs locally (on device) or via the cloud API.",
      long: "Local analysis uses keyword matching on your device — fast, private, no data leaves your phone, but less nuanced. Cloud analysis sends your message to Imotara's API for more accurate emotion detection. Choose based on your privacy preference.",
      steps: [
        "Go to Settings → Privacy & safety.",
        "Find 'Analysis mode'.",
        "Select Auto (cloud when online, local when offline), Cloud only, or Local only.",
      ],
    },
    {
      icon: "🚨",
      title: "Safety & Crisis Resources",
      short: "View and configure the crisis resources your companion uses when distress is detected.",
      long: "When Imotara detects signs of serious distress (suicidal ideation, self-harm), it shows a crisis card with local emergency numbers. In Settings, you can configure your country to ensure the correct helplines are shown. You can also manually view and test the crisis resources.",
      steps: [
        "Go to Settings → Privacy & safety → Safety & crisis resources.",
        "Set your country from the dropdown.",
        "Review the emergency numbers shown for your region.",
        "Tap any number to test the tel: link.",
      ],
    },
    {
      icon: "🔒",
      title: "Share My Individual Wellbeing Trends",
      short: "If your plan comes from an organisation, one switch controls whether your admin sees your own mood trends.",
      long: "Only appears if your Imotara is paid for by an organisation — an employer, NGO or school. Nobody there can ever read your conversations; that never changes and there is no setting that unlocks it. This switch controls one thing: whether your admin sees YOUR mood trends alongside other members'. It is on by default on an organisation licence, and you can turn it off at any time without telling anyone. Turn it off and your admin sees nothing specific to you — but you are still counted in the organisation's overall figures, so switching it off never makes you look absent. In organisations with fewer than 10 active members, no individual breakdown is shown at all.",
      steps: [
        "Go to Settings → Data & privacy.",
        "Find 'Share my individual wellbeing trends'.",
        "Switch it off if you would rather not be shown individually.",
        "Your conversations stay private either way, and your activity still counts towards your organisation's totals.",
      ],
      tiers: { free: false, plus: true, ent: true, note: "Organisation members only — it does not exist on a personal account." },
      badge: "Organisation members",
    },
    {
      icon: "📤",
      title: "Export Data",
      short: "Download all your conversations and emotion history as JSON, CSV, or PDF.",
      long: "Export your full data anytime from Settings. JSON is machine-readable and complete. CSV works in spreadsheets. PDF is human-readable. The export includes all messages, timestamps, emotion tags, and intensity levels — but not payment information.",
      steps: [
        "Go to Settings → Privacy & safety → Export data.",
        "Choose format: JSON, CSV, or PDF.",
        "Tap 'Export'.",
        "The file downloads to your device.",
      ],
      tiers: { free: false, plus: true, ent: true, note: "Also unavailable on Family tier (shared-device privacy boundary)." },
      badge: "Plus+ required",
    },
    {
      icon: "🔄",
      title: "Cloud Backup",
      short: "Off by default — switch it on to copy your chats to Imotara's secure cloud.",
      long: "Your chat history stays on your device unless you switch cloud backup on (free for everyone who is signed in). On the web: Settings → Cloud backup → 'Back up my chats to Imotara's cloud'. With it on, new chats are backed up and 'Back up now' syncs with your other devices; switch it off and new chats stay only on this device. Signing out switches it off.",
      steps: [
        "Sign in first (Google, Apple, or your email).",
        "Go to Settings → Privacy & safety → Remote history backup.",
        "Tap 'Back up now'.",
        "A message confirms the result: 'Backup complete' or 'Everything already saved'.",
      ],
    },
    {
      icon: "🔗",
      title: "Link Devices (Cross-Device Access)",
      short: "Connect multiple devices to the same history using a Chat Link Key.",
      long: "In addition to account-based sync, Imotara supports a Chat Link Key — a secret code that lets two devices share the same history bucket without requiring a Google account on both. Useful for accessing history from a shared computer.",
      steps: [
        "Go to Settings → Privacy & safety.",
        "Find 'Chat Link Key'.",
        "Copy the key from your primary device.",
        "On the second device, paste the key into the same field.",
        "Both devices now share the same history bucket.",
      ],
    },
    {
      icon: "🧹",
      title: "Clear Local History",
      short: "Delete all conversation history stored on this device — cloud history is unaffected.",
      long: "If you want a fresh start on a specific device without affecting your cloud backup, use 'Clear local history'. This removes all messages from local storage on this device only. The next sync will pull cloud history back if sync is enabled.",
      steps: [
        "Go to Settings → Privacy & safety.",
        "Find 'Clear local history'.",
        "Tap the button and confirm.",
        "All local messages are deleted.",
        "Cloud history is unaffected.",
      ],
    },
    {
      icon: "💥",
      title: "Delete All Cloud Data",
      short: "Permanently remove all your data from Imotara's servers — cannot be undone.",
      long: "This deletes everything associated with your account from Imotara's cloud: conversations, emotion history, memories, profile. Your local device data is not affected. This is permanent and cannot be undone — use with care.",
      steps: [
        "Go to Settings → expand 'Data & privacy'.",
        "Find 'Delete all cloud data'.",
        "Read the warning carefully.",
        "Tap 'Delete' and confirm.",
        "All server-side data for your account is permanently removed.",
      ],
    },
    {
      icon: "🗑️",
      title: "Delete Account",
      short: "Permanently delete your Imotara account and all associated data.",
      long: "Account deletion removes everything: your Google-linked account, all cloud data, purchases, and profile. Local data on each device must be cleared separately. This action is irreversible — subscriptions are not automatically cancelled, so cancel from your App Store / Play Store settings first.",
      steps: [
        "Cancel any active subscriptions first (App Store / Play Store settings).",
        "Go to Settings → expand 'Delete account'.",
        "Read the warning.",
        "Tap 'Delete account' and confirm.",
        "You're signed out and your account is queued for deletion.",
      ],
    },
    {
      icon: "🧒",
      title: "Child-safe Mode",
      short: "Applies strict content filters — removes adult themes, violence, and scary content from all replies.",
      long: "Child-safe mode tells Imotara to apply additional content filters across all responses — avoiding mature themes, graphic content, violence, and age-inappropriate topics. It's designed for families sharing an account with children. Enable it in Settings → Your companion → Tone & Context Preferences → Child-safe Mode. Requires Family, EDU, or Enterprise plan.",
      steps: [
        "Go to Settings → Your companion → Tone & Context Preferences.",
        "Scroll to 'Child-safe Mode'.",
        "Toggle it on.",
        "All Imotara replies now use age-appropriate content filtering.",
      ],
      tiers: { free: false, plus: false, ent: true, note: "Requires Family, EDU, or Enterprise plan." },
      badge: "Family/EDU/Enterprise",
    },
  ],

  // ─ Settings: Advanced ──────────────────────────────────────────────────────
  advanced: [
    {
      icon: "🧩",
      title: "Companion Insights (Fingerprint)",
      short: "A visual 'emotional fingerprint' showing how your conversation patterns differ from day to day.",
      long: "The Companion Insights panel shows an abstract visualisation of your emotional fingerprint — how your pattern of expressed emotions looks at a glance. Toggle 'Show fingerprint' to include or hide this visualisation in your Trends view.",
      steps: [
        "Go to Settings → expand 'Companion insights'.",
        "Toggle 'Show fingerprint' on.",
        "Open Trends — look for the fingerprint visualisation.",
      ],
    },
    {
      icon: "🧠",
      title: "Companion Memory",
      short: "Imotara silently remembers personal facts you mention — name, job, relationships, events.",
      long: "As you chat, Imotara's memory engine detects personal facts: your name (if different from your profile name), your job, key relationships (partner, friends, family), and significant life events. These are stored privately and used to personalise future replies to make replies feel more personal.",
      steps: [
        "Companion memory is automatic — just chat naturally.",
        "To see what's stored: Settings → expand 'Companion memory'.",
        "Review the list of remembered facts.",
        "Tap the trash icon next to any fact to delete it.",
        "Toggle 'Companion memory capture' off to stop new facts being remembered.",
      ],
    },
    {
      icon: "📏",
      title: "Memory Item Limit",
      short: "Set how many personal facts your companion can remember — from 5 to 20 items.",
      long: "By default, Imotara stores up to 12 memory items. You can increase this to 20 for richer personalization, or reduce to 5 for a lighter footprint. When the limit is reached, the oldest items are replaced by newer ones.",
      steps: [
        "Go to Settings → expand 'Companion memory'.",
        "Find 'Max memory items'.",
        "Drag the slider or enter a number: 5 to 20.",
      ],
    },
    {
      icon: "📆",
      title: "History Management (Auto-Delete)",
      short: "Set automatic deletion of old conversations after a set number of days.",
      long: "You can configure Imotara to automatically delete conversations older than a certain number of days — 30, 60, 90, or 180 days. This helps manage storage without manually cleaning up. Note: auto-delete applies to both local and cloud history.",
      steps: [
        "Go to Settings → expand 'History management'.",
        "Find 'Auto-delete old conversations'.",
        "Set the threshold: 30, 60, 90, or 180 days.",
        "Toggle the setting on.",
        "Conversations older than the threshold are deleted on the next cleanup.",
      ],
    },
    {
      icon: "📓",
      title: "Journal Auto-Delete",
      short: "Set automatic deletion of reflection journal entries after a set period.",
      long: "If you use the Reflect/Journal feature, you can auto-delete entries after a set time. This is useful if you journal for cathartic release but don't want entries accumulating indefinitely.",
      steps: [
        "Go to Settings → expand 'History management'.",
        "Find 'Journal auto-delete'.",
        "Set the period: 7, 14, 30, or 90 days.",
      ],
    },
    {
      icon: "📡",
      title: "Network Settings",
      short: "Configure API timeout, retry behaviour, and offline detection thresholds.",
      long: "Advanced users can tweak network settings: API timeout (how long Imotara waits before falling back to on-device replies — default 20 seconds), retry count, and the offline detection interval. Only change these if you're on a slow or unreliable connection.",
      steps: [
        "Go to Settings → expand 'Network'.",
        "Find 'API timeout' — drag slider to set (10s–60s).",
        "Find 'Offline detection interval'.",
        "Tap 'Reset to defaults' to restore original values.",
      ],
    },
    {
      icon: "🎯",
      title: "Tips & Tours Reset",
      short: "Reset the discovery tips that appear the first time you visit each screen.",
      long: "First-visit tips are small informational banners that appear when you first use a feature. If you dismissed them too quickly, you can reset them here to see them again. You can also reset the welcome tip that appears on your first Chat session.",
      steps: [
        "Go to Settings → expand 'Tips & tours' (web) or 'Advanced' (phone).",
        "Tap 'Reset discovery cards' to see feature tips again.",
        "Tap 'Reset welcome tip' to see the first-chat greeting again.",
      ],
    },
    {
      icon: "🔄",
      title: "Restart Onboarding",
      short: "Open the personalisation setup again — your history and other settings are not affected.",
      long: "If you want to set your companion up again (a new name or a different companion style), restarting onboarding shows the setup on your next open. It doesn't delete any history, and skipping it keeps the style you already have. It never changes whether replies come from our servers or stay on-device — that stays exactly as you set it in Settings.",
      steps: [
        "Go to Settings → expand 'Tips & tours' (web) or 'Advanced' (phone).",
        "Tap 'Restart onboarding'.",
        "Confirm in the prompt.",
        "The setup opens the next time you open Imotara.",
      ],
    },
    {
      icon: "🔍",
      title: "Settings Search",
      short: "Describe what you're looking for and Imotara finds the right setting instantly.",
      long: "The Settings page has hundreds of options across many sections. Instead of scrolling through all of them, just type what you need in the search bar at the top — in plain language, in any of the 22 supported languages. For simple queries (like 'dark mode' or 'companion name') the result appears instantly without any network connection. For more descriptive queries (like 'I want Imotara to read messages aloud' or 'मुझे भाषा बदलनी है'), the smart search finds the exact setting and automatically opens the right section for you.",
      steps: [
        "Go to Settings.",
        "Type in the search bar at the top — describe what you want to change.",
        "Tap a result — the correct section opens and scrolls into view automatically.",
        "Works in all 22 languages: English, Hindi, Bengali, Tamil, Arabic, Chinese, Japanese, and more.",
      ],
      tip: "You can describe settings in everyday language — 'make text bigger', 'stop reading messages aloud', 'change companion name' all work.",
    },
    {
      icon: "📱",
      title: "App Version & Build Info",
      short: "See which version and build number of Imotara you're running.",
      long: "The current version and build number appear in the footer at the bottom of any page on the web app (not specific to Settings). This is useful when reporting bugs or checking if you're on the latest release.",
      steps: [
        "Scroll to the bottom of any page.",
        "The version and build (e.g., v1.4.0 (140)) are displayed in the footer.",
      ],
    },
  ],

  // ─ Plans & Upgrade ─────────────────────────────────────────────────────────
  plans: [
    {
      icon: "🆓",
      title: "Free Plan",
      short: "Fully functional — 20 enhanced replies per day, 7-day history, unlimited on-device replies.",
      long: "The Free plan gives you the core Imotara experience: 20 enhanced replies per day (reset at midnight), unlimited on-device replies, 7-day history backup, streak tracking, mood check-ins, daily reminders, basic TTS, and full privacy controls. You never need to pay to use Imotara.",
      steps: [
        "No action needed — you start on the Free plan automatically.",
        "When you hit the daily limit, on-device replies take over.",
        "Local replies are unlimited and work offline.",
        "Your history is accessible for 7 days on Free.",
      ],
      tip: "The daily limit resets at midnight in your local timezone — not 24 hours from first use.",
      tiers: { free: true, plus: false, ent: false, note: "This section describes what the Free plan includes." },
    },
    {
      icon: "☁️",
      title: "Imotara Plus (₹149/mo or ₹1,299/yr in India — your local price is shown at checkout)",
      short: "One paid plan with everything: unlimited replies and history, insights, advanced voice, search, export, companion letter and growth arc.",
      long: "Imotara Plus is the single paid plan. It removes the daily reply limit and keeps your history for as long as you want it, and it adds data export (JSON/CSV/PDF), advanced TTS (voice selection, speed and pitch), semantic history search, reply cadence controls, a custom notification schedule, session duration stats, emotion trends charts, conversation insights, weekly emotional summaries and digest notifications, the monthly companion letter, and the long-term growth arc narrative. There is no second paid tier to choose between — everything is included.",
      steps: [
        "Go to Settings → Plan & support → View plans & upgrade.",
        "Select Imotara Plus.",
        "Toggle Monthly / Annual (Annual saves ~27%).",
        "Complete payment in the secure checkout (web/Android) or as an App Store purchase (iOS).",
        "Features unlock immediately.",
      ],
      tip: "If you subscribed before the plans merged you keep your original price, and you get the full feature set at it — nothing to do.",
      tiers: { free: false, plus: true, ent: false, note: "This section describes the Imotara Plus plan." },
    },
    {
      icon: "🪙",
      title: "Token Packs (One-Time Purchase)",
      short: "Buy extra reply credits that never expire — use them on top of your daily limit.",
      long: "Token packs are one-time purchases that give you extra cloud replies beyond your daily limit. They never expire and carry over indefinitely. Useful for days when you need to talk more than your plan allows. Available to all tiers including Free.",
      steps: [
        "Go to Settings → Plan & support → View plans.",
        "Scroll to 'Top up with message credits'.",
        "Choose a pack: 100, 250, 600 or 1800 credits. Prices vary by country — the exact amount is shown before you pay.",
        "Complete payment.",
        "Credits are added to your account immediately.",
      ],
    },
    {
      icon: "👨‍👩‍👧‍👦",
      title: "Family Plan",
      short: "Shared family account with multi-profile support, child-safe mode, and unlimited history.",
      long: "The Family plan lets up to 6 family members share one subscription. Each member gets their own profile with separate companion settings and conversation history. Child-safe mode can be enabled per-profile to filter content for younger users. All profiles share unlimited history and cloud sync.",
      steps: [
        "Go to Settings → Plan & support → View plans & upgrade.",
        "Select the Family plan.",
        "Complete payment — on the web this goes through our secure checkout; in the iOS and Android apps it is an in-app purchase through the App Store or Google Play.",
        "Once active, go to Settings → Family Profiles to create profiles for each family member.",
        "Enable Child-safe Mode for any profile that belongs to a younger user.",
      ],
      tiers: { free: false, plus: false, ent: true, note: "Family plan is a sub-tier of Enterprise. Contact info@imotara.com for pricing." },
    },
    {
      icon: "🏢",
      title: "Enterprise, EDU & NGO Plans",
      short: "Self-serve seat-based pricing for companies, NGOs, and schools — ₹1,999/seat/yr (Company/Govt), ₹999 (EDU), ₹799 (NGO).",
      long: "Organisation plans are seat-based (annual) with self-serve checkout. Pricing: ₹1,999/seat/yr for Companies and Government, ₹999/seat/yr for Educational institutions (50% off), and ₹799/seat/yr for NGOs/NPOs (60% off). Packages start at 10 seats (Starter), 50 seats (Team), 100 seats (Department), or 500 seats (Enterprise). Custom seat counts are available on request. All org plans include an admin dashboard at imotara.com/org/dashboard, member management, bulk CSV import, engagement analytics, audit logs, invoice & receipts, and priority support. Enterprise adds custom branding, API access, SSO/SAML, and sub-teams.",
      steps: [
        "Visit imotara.com/pricing/corporate to see seat options and pricing.",
        "Select your organisation type (Company, NGO, Educational, Government).",
        "Choose a seat package: 10, 50, 100, 500, or Custom.",
        "Pay in the secure checkout (UPI, cards, netbanking) — organisation created within 24 hours.",
        "Or apply via the form at imotara.com/org/new for custom requirements.",
        "Once active, access your org dashboard and invite members via email or CSV.",
        "NGOs/EDU: the discount is applied automatically at checkout — no code needed.",
      ],
      tiers: { free: false, plus: false, ent: true, note: "NGO 60% off · EDU 50% off · self-serve at imotara.com/pricing/corporate" },
    },
    {
      icon: "🔄",
      title: "Restoring Purchases (iOS)",
      short: "If your subscription disappeared after reinstalling, use Restore Purchases to relink it.",
      long: "On iOS, subscriptions are tied to your Apple ID. If you reinstall the app or sign in on a new device, tap 'Restore previous purchases' in the upgrade sheet to relink your subscription. This syncs your Apple IAP history with your Imotara account.",
      steps: [
        "Open the upgrade sheet (Settings → Plan & support → View plans).",
        "Scroll to the bottom.",
        "Tap 'Restore previous purchases'.",
        "Wait for the restore to complete.",
        "Your subscription status updates.",
      ],
    },
    {
      icon: "💸",
      title: "Supporting Imotara (Donations)",
      short: "Optional one-time donations to support development — five preset amounts, priced for your country and shown before you pay.",
      long: "If you love Imotara and want to support its development without a subscription, donations are available in Settings. They're entirely optional and never change your plan or features. On the web and Android they go through our secure checkout; on iOS they go through the App Store. Donations appear in your 'Your Donations' history.",
      steps: [
        "Go to Settings → Plan & support → Support Imotara.",
        "Choose a preset amount.",
        "Complete payment in the secure checkout (UPI, cards, netbanking).",
        "A thank-you note appears in your Donations history.",
      ],
    },
  ],

  // ─ Imotara Connect ────────────────────────────────────────────────────────
  connect: [
    {
      icon: "🤝",
      title: "What is Imotara Connect?",
      short: "Book live sessions with verified peer wellness companions — real people who listen, not clinicians.",
      long: "Imotara Connect is a human layer inside the app. You can browse verified peer wellness companions — people offering support from lived experience, in roles like friend, elder sibling or wellness companion — and book instant or scheduled sessions with them — by text chat, audio call or video call. Connect is peer support and is not clinical care: companions are not therapists, counsellors or doctors. Sessions are billed per minute from your prepaid balance with that specific companion. All sessions are private and confidential.",
      steps: [
        "Connect is off by default. Switch it on in Settings → Appearance → Show Connect (web) or Settings → Advanced → Show Connect (app), then open the Connect tab — or go straight to imotara.com/connect.",
        "Browse companions — filter by availability, language, or specialty.",
        "Tap a companion card to see their profile, rate, and reviews.",
        "Tap 'Connect now' for an instant session or 'Schedule' to book a future slot.",
        "If you don't have enough balance with that companion yet, you'll be prompted to recharge before the session starts.",
      ],
    },
    {
      icon: "📞",
      title: "Audio & Video Calls",
      short: "Talk to a companion by voice or face to face — never recorded.",
      long: "Companions who offer calls show 'Start an audio call' and 'Start a video call' on their card. A call minute costs the companion's own rate for that kind of call plus a small calling-service charge — both shown before you pay. The minutes you buy with a companion work for chat and calls alike; a call minute simply uses a little more of them. Calls are never recorded. Calls work on the website now and inside the phone app from the next app update.",
      steps: [
        "Tap 'Start an audio call' or 'Start a video call' on a companion's card — or choose Session Mode → Audio / Video when starting.",
        "Check the price line ('Call included …') and add minutes if needed.",
        "When the companion accepts, allow the microphone (and the camera for video).",
        "Use 'Turn camera off' / 'Turn camera on' any time during a video call.",
        "'Leave' keeps the session open — tap 'Join again' to come back. End the session to stop billing.",
      ],
      tip: "If the screen says the camera or microphone could not be used, allow them in your browser (the camera/lock icon in the address bar) or phone settings, then tap 'Join again'.",
    },
    {
      icon: "📝",
      title: "Session Notes",
      short: "An optional written summary after a session — only if you both say yes.",
      long: "During a chat, audio or video session you can turn on session notes. They are made only if both you and your companion say yes. In a call, the words you speak become text for the summary while you talk — the sound itself is never kept. After the session, each of you gets a short summary in your own language. Only the two of you can see it, inside Imotara; it is never emailed and Imotara's team cannot read it. Notes have a small cost, shown before you say yes, taken from the same balance — and nothing is charged if nothing was written.",
      steps: [
        "In the session, tap 'Yes, turn on' under Session notes.",
        "Wait for the companion to say yes too ('You said yes · waiting for …').",
        "After the session, the summary appears in about a minute.",
        "Open 'Show transcript' to see everything that was said and written.",
        "Tap 'Delete' to remove your notes at any time.",
      ],
      tip: "The summary is written automatically — please check it before you rely on it.",
    },
    {
      icon: "💳",
      title: "Connect Wallet",
      short: "Prepaid minutes with each companion — recharge when booking, pay per minute.",
      long: "There's no single wallet to pre-load — you recharge minutes directly with the specific companion you want to talk to. When you tap 'Talk Now' and don't have enough balance with them, you'll be prompted to add minutes at their rate, paid in the secure checkout (UPI, card, or netbanking). That balance is only usable with that one companion. Once recharged, the per-minute rate is deducted automatically every 60 seconds during the session; if your balance runs low, you get a warning and the session ends gracefully when it hits zero. The Wallet tab shows a breakdown of your balance with every companion you've recharged.",
      steps: [
        "Tap 'Talk Now' on a companion, or open their profile and pick 'Schedule'.",
        "If your balance with them is too low, a recharge prompt opens automatically.",
        "Choose how many minutes to add, at their per-minute rate.",
        "Complete payment in the secure checkout.",
        "Your balance with that companion updates immediately, and the session begins.",
      ],
      tip: "Recharge before a session starts — mid-session recharges are supported but may cause a brief pause.",
    },
    {
      icon: "⏱️",
      title: "Per-Minute Billing",
      short: "You pay only for the time you use — billing stops the moment you end the session.",
      long: "Each companion sets their own rate per minute (e.g. ₹5/min, ₹12/min). The clock starts when the companion accepts your request. Every 60 seconds, the rate is deducted from your balance with that companion. You see a live timer and remaining balance during the session. End it anytime — you're billed to the nearest minute.",
      steps: [
        "Your per-minute rate is shown on the companion card before you connect.",
        "The session timer starts when the companion accepts.",
        "Watch the balance countdown in the session view.",
        "Tap 'End session' when you're done.",
        "A session summary with total time and cost is shown.",
      ],
    },
    {
      icon: "📋",
      title: "Instant vs Scheduled Sessions",
      short: "Connect now for an immediate session, or schedule a slot in advance.",
      long: "Instant sessions connect you to an online companion right away — the companion has 60 seconds to accept before the request expires. Scheduled sessions let you pick a date and time in advance. The companion confirms availability and you both get a reminder before the session starts.",
      steps: [
        "Instant: tap 'Connect now' on any online companion.",
        "Wait for the companion to accept (up to 60 seconds).",
        "Scheduled: tap 'Schedule' and pick your preferred date and time.",
        "You'll get a notification reminder before a scheduled session.",
      ],
    },
    {
      icon: "🌐",
      title: "Multilingual Sessions (Auto-Translation)",
      short: "Talk to a companion who speaks a different language — auto-translation bridges the gap.",
      long: "If you and your companion speak different languages, you can opt in to session-level auto-translation at booking. Every message is translated server-side before delivery — you see the translated text as the primary message, with the original shown below it. Translation adds a small 1–3 second delay per message and a +10% per-minute surcharge. Machine translation is used — emotional nuance may occasionally be lost. Both instant and scheduled sessions support this. Once it's set up for a session, either person can also turn it on or off mid-session from the chat header — reversibly, any number of times, with a confirmation showing the new rate first.",
      steps: [
        "When booking, your language is pre-filled from your Imotara profile.",
        "The companion's preferred language is shown alongside yours.",
        "If the languages differ, an 'Enable Translation' option appears.",
        "Check the box (scheduled) or tap 'Yes, enable' (instant) to opt in.",
        "A blue banner confirms translation is active during the session.",
        "Each message bubble shows the translated text first, original below.",
        "Mid-session, tap the translate toggle in the chat header to turn it on/off.",
        "Confirm the rate change — it applies from the next billing minute, not retroactively.",
        "Messages already sent keep showing their translation even after you turn it off.",
      ],
      tip: "Translation is entirely optional — if you prefer English-only, simply skip the opt-in. Same-language sessions have zero overhead. Changed your mind mid-session? Either person can toggle it on or off from the chat header at any time.",
    },
    {
      icon: "💰",
      title: "Wallet Dormancy & Terms",
      short: "If you have an older balance from before top-ups were retired, it stays protected for 2+ years.",
      long: "Imotara's old shared wallet — the one you could top up directly — has been retired; you now recharge minutes per companion instead. If you still have a leftover balance from before that change, it's protected: it stays active for 2 full years from your last activity, you get 6 email reminders before any dormancy, and after 2 years it enters 'dormant' status — but your balance is preserved and never erased. You have an additional 1-year grace period to request a full refund of any remaining balance. The Wallet Terms & Policy covers all these rules in detail.",
      steps: [
        "Any pre-existing balance stays active for 2 years from your last activity.",
        "Imotara sends 6 reminder emails before dormancy.",
        "After 2 years of no activity, it enters dormant status.",
        "In dormant status, your balance is preserved — never zeroed.",
        "Request a refund within 1 year of dormancy from Connect → Wallet → Refund balance.",
        "Read the full policy: Connect → Wallet → 'Full Wallet Terms & Policy →'.",
      ],
    },
    {
      icon: "🧑‍💼",
      title: "Becoming a Companion",
      short: "Apply to become a verified Imotara Connect companion — set your own rate and hours.",
      long: "People with lived experience can apply to become Imotara Connect companions. You'll need to provide verification documents, a photo, and a short bio, and choose which kinds of session you offer — chat, voice-only audio, face-to-face video — each with its own per-minute price. Applications are reviewed manually. Once approved, you set your availability and specialties. Earnings accumulate in your companion wallet and can be withdrawn. If your profile was removed or not approved before, you can apply again with the same account.",
      steps: [
        "Go to Connect → scroll to 'Join as a companion'.",
        "Fill in your display name, bio, photo, documents, the session types you offer, and your rates (audio and video need a chat price of 1 or more).",
        "Submit your application.",
        "You'll hear back within 2–3 business days.",
        "Once approved, go live by toggling your availability to 'Online'.",
      ],
    },
  ],

  // ─ Languages ───────────────────────────────────────────────────────────────
  languages: [
    {
      icon: "🌐",
      title: "Supported Languages (22 Total)",
      short: "Imotara supports 12 Indian and 10 international languages — detected automatically.",
      long: "Indian languages: English, Hindi, Marathi, Bengali, Tamil, Telugu, Gujarati, Punjabi, Kannada, Malayalam, Odia, Urdu. International: Spanish, French, German, Portuguese, Russian, Arabic, Chinese (Mandarin), Japanese, Hebrew, Indonesian. All are supported in chat, TTS, and on-device replies.",
      steps: [
        "Just start chatting in your language — detection is automatic.",
        "Indian scripts (Devanagari, Bengali, Tamil, etc.) are detected instantly.",
        "Latin-script languages (es, fr, de, etc.) are detected from keyword patterns.",
        "To pin a language: Settings → Your companion → Tone & Context → Language.",
      ],
    },
    {
      icon: "🔤",
      title: "Automatic Language Detection",
      short: "Imotara detects your language from the script and keywords in each message — no manual switching.",
      long: "Detection works in layers: first checks Unicode script range (Devanagari → Hindi/Marathi, Bengali script → Bengali, Tamil → Tamil, Arabic → Arabic/Urdu, CJK → Chinese, Hebrew → Hebrew, Cyrillic → Russian), then keyword patterns for romanised text, then falls back to your preferred language setting.",
      steps: [
        "Just type in your language.",
        "If detection is wrong, type 'reply in Tamil' or your preferred language to override.",
        "Or set a preferred language in Settings to always use it.",
      ],
      tip: "Type 'मराठीत बोल' (speak in Marathi) or 'reply in Bengali' mid-conversation to switch instantly.",
    },
    {
      icon: "🔀",
      title: "Code-Switching (Mixing Languages)",
      short: "Mix Hindi and English, Tamil and English, or any languages in the same message — Imotara handles it.",
      long: "Code-switching — where you mix two languages in the same sentence — is very common in multilingual communities. Imotara understands code-switched text and responds in kind, typically matching the primary language of the message.",
      steps: [
        "Just write naturally — mixing languages is fine.",
        "Example: 'aaj ka din bahut tiring tha, I couldn't focus at all'.",
        "Imotara detects the primary language (Hindi here) and responds in Hindi-English mix.",
      ],
    },
    {
      icon: "🎤",
      title: "Language-Matched TTS Voices",
      short: "When you chat in Tamil, you hear a Tamil voice. Arabic chat → Arabic voice. Automatic.",
      long: "TTS voices are matched to the language detected in your conversation. Each of the 22 languages has dedicated HD voices available in male and female variants. The voice selection matches your companion's gender setting.",
      steps: [
        "Set your companion gender in Settings (female → female voice, male → male voice).",
        "Chat in any language.",
        "Tap the speaker icon on a reply.",
        "You'll hear the reply in a voice matched to that language.",
      ],
      tiers: { free: "Basic (device voice)", plus: "HD voices", ent: "HD voices", note: "Free uses device built-in voice. Plus+ unlocks language-matched HD voices." },
    },
    {
      icon: "📖",
      title: "Romanised Language Support",
      short: "Type Hindi, Bengali, or other Indic languages in Latin script — Imotara still understands.",
      long: "Many users type Indic languages using Latin characters (romanisation) — e.g., 'main bahut thaka hua hoon' instead of Devanagari. Imotara uses keyword frequency and two-hit threshold detection to identify romanised Indic languages and respond correctly.",
      steps: [
        "Type in romanised form: 'mujhe bahut anxious lag raha hai' (Hindi).",
        "Imotara detects Hindi from keywords like 'mujhe', 'lag raha'.",
        "Response comes in Hindi (Devanagari or romanised, matching your input).",
      ],
      tip: "Set your preferred language in Settings to help Imotara handle short or ambiguous romanised messages.",
    },
    {
      icon: "💬",
      title: "UI Language vs Chat Language",
      short: "The app UI is in English — but your chat responses can be in any of 22 languages.",
      long: "Currently, Imotara's UI (buttons, labels, settings text) is in English only. However, your companion's replies, TTS voices, and emotion detection all work in all 22 languages. A full UI localisation is planned for future versions.",
      steps: [
        "The app UI will always show in English.",
        "Your companion's replies will be in your detected or preferred language.",
        "To change the companion's reply language: Settings → Tone & Context → Preferred language.",
      ],
    },
  ],
};

// ─── Tier availability badge strip ───────────────────────────────────────────

const TIER_DEFS = [
  { key: "free",  label: "Free",  color: "bg-zinc-500/20 text-zinc-300 border-zinc-500/30" },
  { key: "plus",  label: "Plus",  color: "bg-indigo-500/20 text-indigo-300 border-indigo-400/30" },
  { key: "ent",   label: "Ent",   color: "bg-violet-500/20 text-violet-300 border-violet-400/30" },
] as const;

function TierBadges({ tiers }: { tiers?: TierAvail }) {
  if (!tiers) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
        ✓ All plans
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 flex-wrap">
      {TIER_DEFS.map(({ key, label, color }) => {
        const val = tiers[key as "free" | "plus" | "ent"];
        const included  = val === true;
        const limited   = val === "limited";
        const excluded  = val === false;
        const custom    = typeof val === "string" && val !== "limited";
        return (
          <span
            key={key}
            title={custom ? String(val) : undefined}
            className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-opacity ${
              excluded ? "opacity-30 bg-zinc-800 border-zinc-700 text-zinc-500" :
              limited  ? `${color} opacity-70` :
              custom   ? `${color}` :
                         `${color}`
            }`}
          >
            {excluded ? "✗" : limited ? "~" : included ? "✓" : "★"} {label}
            {custom && !excluded && (
              <span className="opacity-70 ml-0.5 truncate max-w-[60px]" style={{ fontSize: "9px" }}>
                {String(val).length > 8 ? String(val).slice(0,7)+"…" : String(val)}
              </span>
            )}
          </span>
        );
      })}
      {tiers.note && (
        <span className="text-[10px] text-zinc-500 italic">{tiers.note}</span>
      )}
    </span>
  );
}

// ─── Expandable feature card ──────────────────────────────────────────────────

function FeatureCard({ feature, index }: { feature: Feature; index: number }) {
  const [open, setOpen] = useState(false);
  const hasRestriction = feature.tiers &&
    (feature.tiers.free === false || typeof feature.tiers.free === "string" ||
     feature.tiers.plus === false || feature.tiers.ent === false);

  return (
    <div className={`rounded-2xl border overflow-hidden ${hasRestriction ? "border-white/10" : "border-white/8"} bg-white/[0.025]`}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left px-5 py-4 flex items-start gap-4 hover:bg-white/[0.03] transition-colors"
      >
        <span className="text-xl mt-0.5 shrink-0">{feature.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <h3 className="text-sm font-semibold text-zinc-100">{feature.title}</h3>
          </div>
          {/* Tier badges — always visible on the collapsed card */}
          <div className="mb-1.5">
            <TierBadges tiers={feature.tiers} />
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">{feature.short}</p>
        </div>
        <span className="text-zinc-600 text-sm mt-0.5 shrink-0">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="px-5 pb-5 border-t border-white/5 space-y-4 pt-4">
          {/* Overview */}
          <p className="text-sm text-zinc-300 leading-7">{feature.long}</p>

          {/* Steps */}
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500 mb-2">Step by step</p>
            <div className="space-y-2">
              {feature.steps.map((step, i) => (
                <div key={i} className="flex gap-3 items-start">
                  <span className="w-5 h-5 rounded-full bg-indigo-500/20 border border-indigo-400/25 text-indigo-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-sm text-zinc-400 leading-relaxed">{step}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Tip */}
          {feature.tip && (
            <div className="flex gap-2.5 rounded-xl bg-amber-500/8 border border-amber-400/20 px-4 py-3">
              <span className="text-base shrink-0">💡</span>
              <p className="text-xs text-amber-200/80 leading-relaxed">{feature.tip}</p>
            </div>
          )}

          {/* Tier detail table when there's a restriction */}
          {feature.tiers && (
            <div className="rounded-xl border border-white/8 bg-white/[0.02] overflow-hidden">
              <div className="px-4 py-2 border-b border-white/5">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Plan availability</p>
              </div>
              <div className="grid grid-cols-4 divide-x divide-white/5">
                {TIER_DEFS.map(({ key, label, color }) => {
                  const val = feature.tiers![key as "free" | "plus" | "ent"];
                  const excluded = val === false;
                  const custom   = typeof val === "string" && val !== "limited";
                  return (
                    <div key={key} className={`px-3 py-3 text-center ${excluded ? "opacity-40" : ""}`}>
                      <span className={`text-[10px] font-semibold rounded-full border px-1.5 py-0.5 ${excluded ? "bg-zinc-800 border-zinc-700 text-zinc-500" : color}`}>
                        {label}
                      </span>
                      <p className="text-[10px] mt-1.5 text-zinc-400 leading-tight">
                        {excluded ? "Not included" :
                         val === "limited" ? "Limited" :
                         custom ? String(val) :
                         "✓ Included"}
                      </p>
                    </div>
                  );
                })}
              </div>
              {feature.tiers.note && (
                <div className="px-4 py-2 border-t border-white/5">
                  <p className="text-[10px] text-zinc-500 italic">{feature.tiers.note}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

// #361 step 33 (owner OK 01 Jan): with tokens on, the former Plus extras are free for everyone (plan
// step 19). The chapter shows tokens, and "Plus required" badges / tier strips / upgrade steps go.
const TOKEN_PLAN_CARDS: Feature[] = [
  {
    icon: "🆓",
    title: "Free",
    short: "Free full replies every day, 60 welcome tokens for a new account, unlimited on-device replies — and history, export and insights for everyone.",
    long: "Everyone gets free full replies every day (they reset at midnight India time), and a new account gets 60 welcome tokens once. After your free replies, replies made on your device are free and unlimited, and crisis help is always free. History, search, export, trends and insights, voice settings, companion letters and the growth arc are free for everyone.",
    steps: [
      "No action needed — everything free is on from the start.",
      "The quiet line under the chat box shows how many free replies are left today.",
      "After your free replies, on-device replies take over, or a reply uses tokens if you have them.",
    ],
    tip: "The free replies reset at midnight India time (IST) — not 24 hours from first use.",
  },
  {
    icon: "🪙",
    title: "Token packs (₹99 / ₹249 / ₹599 / ₹1,799 in India)",
    short: "100, 250, 600 or 1,800 tokens. Bought only when you choose; no subscription; tokens never expire.",
    long: "Tokens pay for full replies after your free ones, story and yoga voices, Stars questions, readings for someone else, mindset insights and family calls. Free tokens are used first, then bought ones. Packs never renew and tokens never expire.",
    steps: [
      "Open ☰ → Tokens (or tap Buy in the line under the chat box).",
      "Choose a pack. The exact price is shown before you pay.",
      "Pay on the web, or through Google Play / the App Store in the app.",
      "Tokens are added to your balance straight away; the Tokens page also lists what was used (never what was said).",
    ],
  },
];

const stripPlus = (x: string) => x
  .replace(/Available with Imotara Plus\.\s*/g, "")
  .replace(/\s*\((?:Imotara )?Plus\+?\)/g, "")
  .replace(/\bPlus (?:subscribers|users) can\b/g, "You can");

function featuresForTokens(id: string, list: Feature[]): Feature[] {
  if (id === "plans") {
    const rest = list.filter((f) => !/^(Free Plan|Imotara Plus|Token Packs)/.test(f.title));
    return [...TOKEN_PLAN_CARDS, ...rest];
  }
  return list.map((f) => ({
    ...f,
    title: stripPlus(f.title),
    short: stripPlus(f.short),
    long: stripPlus(f.long),
    steps: f.steps.filter((st) => !/Upgrade to Imotara Plus/.test(st)).map(stripPlus),
    tip: f.tip ? stripPlus(f.tip) : f.tip,
    badge: f.badge && /Plus/.test(f.badge) ? undefined : f.badge,
    // a Plus-only or Free-limited feature is now for everyone; Enterprise-only features keep their strip
    tiers: f.tiers && f.tiers.plus ? undefined : f.tiers,
  }));
}

export default function TutorialPage() {
  const [activeTab, setActiveTab] = useState("start");
  const currentCat = CATEGORIES.find((c) => c.id === activeTab)!;
  const tokensOn = useLicense().tokensExtras;
  const features = tokensOn ? featuresForTokens(activeTab, FEATURES[activeTab] ?? []) : (FEATURES[activeTab] ?? []);
  const countOf = (id: string) => (tokensOn ? featuresForTokens(id, FEATURES[id] ?? []) : (FEATURES[id] ?? [])).length;
  const totalFeatures = Object.keys(FEATURES).reduce((sum, id) => sum + countOf(id), 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14 sm:px-6">

      {/* Hero */}
      <div className="mb-10 text-center">
        <Link href="/chat" className="mb-5 inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition">
          ← Back to chat
        </Link>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300 uppercase tracking-wider mb-4">
          📘 Complete Tutorial
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-100 sm:text-4xl">
          Every Imotara feature,<br className="hidden sm:block" /> explained from scratch
        </h1>
        <p className="mt-3 max-w-2xl mx-auto text-sm text-zinc-400 leading-7">
          {totalFeatures} features across {CATEGORIES.length} categories — each with a quick summary, a full explanation, and step-by-step instructions. Tap any feature to expand it.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-6 text-center">
          {[
            { label: "Features covered", value: String(totalFeatures) },
            { label: "Settings explained", value: "30+" },
            { label: "Languages supported", value: "22" },
          ].map((s) => (
            <div key={s.label}>
              <p className="text-xl font-bold text-zinc-100">{s.value}</p>
              <p className="text-xs text-zinc-500">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Category tabs — scrollable horizontally on mobile */}
      <div className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveTab(cat.id)}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors shrink-0 border ${
                activeTab === cat.id
                  ? "bg-indigo-500/20 border-indigo-400/30 text-indigo-200"
                  : "bg-white/5 border-white/8 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
              }`}
            >
              <span>{tokensOn && cat.id === "plans" ? "🪙" : cat.icon}</span>
              <span>{tokensOn && cat.id === "plans" ? "Tokens" : cat.label}</span>
              <span className="ml-1 text-[10px] opacity-60">
                {countOf(cat.id)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Category banner illustration */}
      {BANNERS[activeTab] && (
        <div className="mb-6">
          {tokensOn && activeTab === "plans" ? <BannerTokens /> : tokensOn && activeTab === "history" ? <BannerHistory tokensOn /> : tokensOn && activeTab === "trends" ? <BannerTrends tokensOn /> : BANNERS[activeTab]}
        </div>
      )}

      {/* Category header */}
      <div className="mb-4 flex items-center gap-3">
        <span className="text-2xl">{tokensOn && currentCat.id === "plans" ? "🪙" : currentCat.icon}</span>
        <div>
          <h2 className="text-lg font-bold text-zinc-100">{tokensOn && currentCat.id === "plans" ? "Tokens" : currentCat.label}</h2>
          <p className="text-xs text-zinc-500">{features.length} features — tap any card to expand full details</p>
        </div>
      </div>

      {/* Feature cards */}
      <div className="space-y-3">
        {features.map((f, i) => (
          <FeatureCard key={f.title} feature={f} index={i} />
        ))}
      </div>

      {/* Bottom nav between sections */}
      <div className="mt-8 flex justify-between gap-3">
        {(() => {
          const idx = CATEGORIES.findIndex((c) => c.id === activeTab);
          const prev = CATEGORIES[idx - 1];
          const next = CATEGORIES[idx + 1];
          return (
            <>
              {prev ? (
                <button
                  onClick={() => setActiveTab(prev.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-400 hover:bg-white/10 hover:text-zinc-200 transition"
                >
                  ← {prev.icon} {prev.label}
                </button>
              ) : <span />}
              {next ? (
                <button
                  onClick={() => setActiveTab(next.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-400 hover:bg-white/10 hover:text-zinc-200 transition"
                >
                  {next.icon} {next.label} →
                </button>
              ) : (
                <Link
                  href="/chat"
                  className="flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-4 py-2 text-xs text-indigo-300 hover:bg-indigo-500/25 transition"
                >
                  Open chat →
                </Link>
              )}
            </>
          );
        })()}
      </div>

      {/* Footer CTA */}
      <div className="mt-10 rounded-3xl border border-indigo-400/20 bg-indigo-500/8 p-8 text-center">
        <p className="text-2xl mb-3">💙</p>
        <h3 className="text-lg font-bold text-zinc-100 mb-2">Ready to begin?</h3>
        <p className="text-zinc-400 text-sm mb-5 max-w-sm mx-auto">
          Imotara is always here — no appointments, no waiting. Just open Chat and say whatever&apos;s on your mind.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/chat" className="rounded-xl bg-indigo-600 hover:bg-indigo-500 transition px-5 py-2.5 text-sm font-semibold text-white">
            Open chat →
          </Link>
          <Link href={tokensOn ? "/tokens" : "/upgrade"} className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 transition px-5 py-2.5 text-sm font-semibold text-zinc-300">
            {tokensOn ? "Tokens" : "View plans"}
          </Link>
          <Link href="/guide" className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 transition px-5 py-2.5 text-sm font-semibold text-zinc-300">
            Quick start guide
          </Link>
        </div>
      </div>
    </div>
  );
}
