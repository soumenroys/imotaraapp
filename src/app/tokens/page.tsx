"use client";

// src/app/tokens/page.tsx — #361 step 24 (1 Jan 2027): the token page, design A as approved on 31 Dec and
// redrawn with the settled numbers on 1 Jan (mock-up screens 9, 10, 11, 12).
//   balance card · 4 packs · under-18 parent tick (website, only for someone who said they are under 18)
//   · rupee price (+ a rough US$ guide outside India) · the same payment window as /upgrade
//   · "+N tokens added" · history (what was used — never what was said).
// Switch off (production today) ⇒ a short "not yet" note, nothing read per person.
// English here; the 22-language texts come in step 25.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { openSignIn } from "@/lib/auth/signInOptions";
import { getImotaraProfile } from "@/lib/imotara/profile";
import { isMinorAge } from "@/lib/imotara/minorLimits";
import { payForProduct } from "@/lib/imotara/webCheckout";
import { packPrice, packPriceGuide, tokenLineWhen, tokenReasonLabel } from "@/lib/imotara/tokenLabels";
import { PRODUCT_CATALOG } from "@/lib/imotara/pricing";

const paiseOf = (p: { id: string; inr: number }) =>
  (PRODUCT_CATALOG as Record<string, { paise?: number }>)[p.id]?.paise ?? p.inr * 100;

type Pack = { id: string; tokens: number; inr: number };
type Status = {
  ok: boolean;
  enabled: boolean;
  prices?: Record<string, number>;
  packs?: Pack[];
  signedIn?: boolean;
  guest?: boolean;
  paid?: boolean;
  unlimitedToday?: boolean;
  freeRepliesLeft?: number | null;
  dailyFreeReplies?: number | null;
  balances?: { total: number } | null;
};
type Line = { at: string; delta: number; kind: string; reason: string; pack: string | null };

const PENDING_KEY = "imotara_pending_token_pack";

async function accessToken(): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const { createBrowserClient } = await import("@supabase/ssr");
  const { data } = await createBrowserClient(url, key).auth.getSession();
  return data.session?.access_token ?? null;
}

function browserRegion(): string | null {
  try {
    const loc = new Intl.Locale(navigator.language || "");
    return (loc.maximize().region ?? null) as string | null;
  } catch {
    return null;
  }
}

export default function TokensPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [chosen, setChosen] = useState<string>("tokens_v2_250");
  const [minor, setMinor] = useState(false);
  const [guardianOk, setGuardianOk] = useState(false);
  const [region, setRegion] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [added, setAdded] = useState<{ tokens: number; balance: number | null } | null>(null);

  const load = useCallback(async () => {
    const s = await fetch("/api/tokens/status", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json() as Promise<Status>)
      .catch(() => null);
    setStatus(s ?? { ok: false, enabled: false });
    if (s?.enabled && s.signedIn && !s.guest) {
      const h = await fetch("/api/tokens/history?limit=30", { credentials: "same-origin", cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (h?.ok) { setLines(h.lines as Line[]); setHistoryFailed(false); } else setHistoryFailed(true);
    }
    return s;
  }, []);

  useEffect(() => {
    setMinor(isMinorAge(getImotaraProfile()?.user?.ageRange));
    setRegion(browserRegion());
    void load().then((s) => {
      // Back from sign-in with a pack chosen ⇒ keep the choice (the person taps Buy again — no surprise payment).
      try {
        const p = sessionStorage.getItem(PENDING_KEY);
        if (p && s?.signedIn) { setChosen(p); sessionStorage.removeItem(PENDING_KEY); }
      } catch { /* private mode */ }
    });
  }, [load]);

  const packs = status?.packs ?? [];
  const pack = packs.find((p) => p.id === chosen) ?? packs[1] ?? packs[0];
  const chatReply = status?.prices?.chatReply ?? 6;
  const total = status?.balances?.total ?? null;

  async function buy() {
    if (!pack || busy) return;
    if (minor && !guardianOk) return;
    setNote(null);
    const token = await accessToken();
    if (!token || !status?.signedIn || status.guest) {
      try { sessionStorage.setItem(PENDING_KEY, pack.id); } catch { /* private mode */ }
      openSignIn("/tokens");
      return;
    }
    setBusy(true);
    const before = total ?? 0;
    const out = await payForProduct({ productId: pack.id, description: `${pack.tokens.toLocaleString("en-IN")} tokens`, accessToken: token });
    setBusy(false);
    if (out.kind === "sign_in") {
      try { sessionStorage.setItem(PENDING_KEY, pack.id); } catch { /* private mode */ }
      openSignIn("/tokens");
      return;
    }
    if (out.kind === "closed") { setNote("Payment window closed. No money was taken."); return; }
    if (out.kind === "failed") { setNote(out.message); return; }
    const s = await load();
    const now = s?.balances?.total ?? null;
    setAdded({ tokens: pack.tokens, balance: now ?? (out.confirmed ? before + pack.tokens : null) });
    if (!out.confirmed) setNote("Payment received. If the tokens don't show yet, they will within a minute.");
  }

  // ── switch off / loading ──
  if (status && !status.enabled) {
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-14 text-zinc-50">
        <Link href="/chat" className="text-xs text-zinc-500 hover:text-zinc-300">← Back to chat</Link>
        <h1 className="mt-6 text-2xl font-bold">Tokens</h1>
        <p className="mt-3 text-sm text-zinc-400">Tokens are not in use yet. Nothing changes for you today.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 text-zinc-50 sm:px-6">
      <Link href="/chat" className="text-xs text-zinc-500 hover:text-zinc-300">← Back to chat</Link>

      {added ? (
        <section className="mt-6 rounded-2xl border border-white/10 bg-zinc-900/60 p-8 text-center" aria-live="polite">
          <div className="text-3xl" aria-hidden>✨</div>
          <h1 className="mt-2 text-3xl font-extrabold">+{added.tokens.toLocaleString("en-IN")} tokens added</h1>
          {added.balance != null && <p className="mt-2 text-sm text-zinc-400">Balance now {added.balance.toLocaleString("en-IN")} tokens</p>}
          <Link href="/chat" className="mt-4 inline-block rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500">
            Back to talking
          </Link>
          {note && <p className="mt-3 text-xs text-zinc-400">{note}</p>}
        </section>
      ) : (
        <>
          {/* Balance */}
          <section className="mt-6 rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
            <p className="text-sm text-zinc-400">Your balance</p>
            <p className="mt-1 text-4xl font-extrabold" data-testid="token-total">
              {status === null ? "…" : status.signedIn && !status.guest ? `${(total ?? 0).toLocaleString("en-IN")} tokens` : "—"}
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              {status === null
                ? ""
                : !status.signedIn || status.guest
                  ? `Sign in to get ${status.prices?.welcomeTokens ?? 60} welcome tokens — you keep your ${status.prices?.freeRepliesPerDay ?? 6} free replies a day either way.`
                  : status.unlimitedToday
                    ? "Your replies have no daily limit today."
                    : status.freeRepliesLeft != null && status.dailyFreeReplies != null
                      ? `Free today: ${status.freeRepliesLeft} of ${status.dailyFreeReplies} left · a reply after that uses ${chatReply}`
                      : `A reply after your free ones uses ${chatReply}`}
            </p>
          </section>

          {/* Packs */}
          <section className="mt-4" aria-label="Token packs">
            <div className="grid grid-cols-2 gap-3" role="radiogroup">
              {packs.map((p) => {
                const paise = paiseOf(p);
                const guide = packPriceGuide(paise, region);
                const on = pack?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setChosen(p.id)}
                    className={`rounded-xl border px-3 py-3 text-center transition ${on ? "border-violet-500 bg-violet-500/10" : "border-white/10 bg-zinc-900/60 hover:border-white/25"}`}
                  >
                    <span className="block text-xl font-bold">{p.tokens.toLocaleString("en-IN")}</span>
                    <span className="block text-sm text-zinc-300">{packPrice(paise)}</span>
                    {guide && <span className="block text-[11px] text-zinc-500">{guide}</span>}
                  </button>
                );
              })}
            </div>

            {minor && (
              <label className="mt-3 flex items-start gap-2 text-sm text-zinc-300">
                <input type="checkbox" className="mt-1" checked={guardianOk} onChange={(e) => setGuardianOk(e.target.checked)} />
                <span>I am under 18 and a parent or guardian agrees</span>
              </label>
            )}

            <button
              type="button"
              onClick={buy}
              disabled={!pack || busy || (minor && !guardianOk)}
              className="mt-4 w-full rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Opening…" : status?.guest || status?.signedIn === false ? "Sign in to buy" : pack ? `Buy ${pack.tokens.toLocaleString("en-IN")} tokens · ${packPrice(paiseOf(pack))}` : "Buy"}
            </button>
            {note && <p className="mt-2 text-sm text-amber-300" role="status">{note}</p>}
            <p className="mt-3 text-xs text-zinc-500">
              Charged in Indian rupees{region && region !== "IN" ? " (cards from any country work; the US$ figure is a rough guide)" : ""}.{" "}
              <a href="#what-tokens-pay-for" className="underline hover:text-zinc-300">What tokens pay for</a>
            </p>
          </section>

          {/* History */}
          {status?.signedIn && !status.guest && (
            <section className="mt-8" aria-label="History">
              <h2 className="text-sm font-semibold text-zinc-300">History</h2>
              <p className="text-xs text-zinc-500">What was used — never what was said.</p>
              <ul className="mt-2 divide-y divide-white/5 rounded-xl border border-white/10 bg-zinc-900/60">
                {historyFailed && <li className="px-4 py-3 text-sm text-zinc-400">History could not load. Please try again later.</li>}
                {!historyFailed && lines === null && <li className="px-4 py-3 text-sm text-zinc-500">…</li>}
                {!historyFailed && lines?.length === 0 && <li className="px-4 py-3 text-sm text-zinc-400">Nothing yet.</li>}
                {lines?.map((l, i) => (
                  <li key={`${l.at}-${i}`} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <span className="text-zinc-300">{tokenLineWhen(l.at)} · {tokenReasonLabel(l.reason, l.pack)}</span>
                    <span className={l.delta < 0 ? "font-semibold text-rose-300" : "font-semibold text-emerald-300"}>
                      {l.delta > 0 ? `+${l.delta.toLocaleString("en-IN")}` : `−${Math.abs(l.delta).toLocaleString("en-IN")}`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* What tokens pay for */}
          <section id="what-tokens-pay-for" className="mt-8 rounded-2xl border border-white/10 bg-zinc-900/40 p-5 text-sm text-zinc-300">
            <h2 className="font-semibold text-zinc-100">What tokens pay for</h2>
            <ul className="mt-2 space-y-1">
              <li>Chat reply after your free ones · {chatReply}</li>
              <li>Stars question · {status?.prices?.starsQuestion ?? 18} · reading for someone else · {status?.prices?.starsOtherReading ?? 6}</li>
              <li>Mindset insight · {status?.prices?.mindsetInsight ?? 18}</li>
              <li>Story voice · {status?.prices?.storyVoice ?? 8} · guided yoga voice · {status?.prices?.yogaVoice ?? 5}</li>
              <li>Family calls · {status?.prices?.familyChatPerMinute ?? 1} / {status?.prices?.familyAudioPerMinute ?? 2} / {status?.prices?.familyVideoPerMinute ?? 3} a minute (chat / audio / video)</li>
            </ul>
            <p className="mt-3 text-zinc-400">
              Always a free way to talk: replies made on your phone and crisis help are always free. Reading stories and yoga steps, and your own chart&apos;s readings, stay free.
            </p>
          </section>
        </>
      )}
    </main>
  );
}
