"use client";
// #335 (owner 26 Dec 2026, approved mock-up 4): on the Connect home and after a session ends — never inside a
// live call — "Between sessions, Imotara is here any time" and (only for people Your stars is open to) "Your stars".
import { useEffect, useState } from "react";
import { getImotaraProfile } from "@/lib/imotara/profile";
import { existingGuestChatToken } from "@/lib/imotara/guestChatIdentity";
import { nextStepStrings } from "@/lib/imotara/nextStepStrings";

export default function ConnectCrossCards({ className = "" }: { className?: string }) {
  const [lang, setLang] = useState("en");
  const [stars, setStars] = useState(false);
  useEffect(() => {
    setLang(getImotaraProfile()?.user?.preferredLang ?? "en");
    void (async () => {
      try {
        // #352: never make a guest identity just because this page opened (peek only).
        const guest = await existingGuestChatToken();
        const r = await fetch("/api/astro/access", { headers: guest ? { "x-imotara-guest-token": guest } : {} });
        setStars(r.ok);
      } catch { /* stays hidden */ }
    })();
  }, []);
  const s = nextStepStrings(lang);
  return (
    <div data-testid="connect-crosscards" className={`grid gap-3 sm:grid-cols-2 ${className}`}>
      <a href="/chat" className="block rounded-2xl border border-violet-400/40 bg-violet-500/10 p-4 text-left hover:bg-violet-500/15">
        <p className="text-sm font-semibold text-zinc-100">💬 {s.imoTitle}</p>
        <p className="mt-1 text-xs text-zinc-400">{s.imoBody}</p>
        <span className="mt-3 inline-block rounded-full bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white">{s.imoBtn}</span>
      </a>
      {stars && (
        <a href="/stars" data-testid="connect-stars" className="block rounded-2xl border border-amber-300/40 bg-amber-400/10 p-4 text-left hover:bg-amber-400/15">
          <p className="text-sm font-semibold text-zinc-100">✨ {s.starsTitle}</p>
          <p className="mt-1 text-xs text-zinc-400">{s.starsBody}</p>
          <span className="mt-3 inline-block rounded-full bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-900">{s.starsBtn}</span>
        </a>
      )}
    </div>
  );
}
