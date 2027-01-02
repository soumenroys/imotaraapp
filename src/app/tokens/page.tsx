"use client";

// src/app/tokens/page.tsx — #361 step 24 (1 Jan 2027): the token page, design A as approved on 31 Dec and
// redrawn with the settled numbers on 1 Jan (mock-up screens 9, 10, 11, 12).
//   balance card · 4 packs · under-18 parent tick (website, only for someone who said they are under 18)
//   · rupee price (+ a rough US$ guide outside India) · the same payment window as /upgrade
//   · "+N tokens added" · history (what was used — never what was said).
// Switch off (production today) ⇒ a short "not yet" note, nothing read per person.
// Words in the one Imotara language (22 languages, step 25) via pageText/tokens.

import StatusLine, { useStatusText } from "@/components/imotara/StatusLine";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { openSignIn } from "@/lib/auth/signInOptions";
import { getImotaraProfile } from "@/lib/imotara/profile";
import { isMinorAge } from "@/lib/imotara/minorLimits";
import { payForProduct } from "@/lib/imotara/webCheckout";
import { packPrice, packPriceGuide, tokenLineWhen, tokenReasonLabel } from "@/lib/imotara/tokenLabels";
import { PRODUCT_CATALOG } from "@/lib/imotara/pricing";
import { fmt } from "@/lib/lang/pageText";
import { useTokenText } from "@/lib/imotara/tokenText";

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
  const { t, lang } = useTokenText();
  const num = (n: number) => n.toLocaleString("en-IN");
  const [status, setStatus] = useState<Status | null>(null);
  const statusT = useStatusText(); // #371 live line while the balance loads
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
  // A price of 0 (admin) must never divide by zero ⇒ at least 1.
  const chatReply = Math.max(1, status?.prices?.chatReply ?? 6);
  const starsQuestion = Math.max(1, status?.prices?.starsQuestion ?? 18);
  const videoMinute = Math.max(1, status?.prices?.familyVideoPerMinute ?? 3);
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
    const out = await payForProduct({ productId: pack.id, description: `${num(pack.tokens)} tokens`, accessToken: token });
    setBusy(false);
    if (out.kind === "sign_in") {
      try { sessionStorage.setItem(PENDING_KEY, pack.id); } catch { /* private mode */ }
      openSignIn("/tokens");
      return;
    }
    if (out.kind === "closed") { setNote(t.windowClosed); return; }
    if (out.kind === "failed") { setNote(lang === "en" ? out.message : t.payFailed); return; }
    const s = await load();
    const now = s?.balances?.total ?? null;
    setAdded({ tokens: pack.tokens, balance: now ?? (out.confirmed ? before + pack.tokens : null) });
    if (!out.confirmed) setNote(t.paidPending);
  }

  // ── switch off / loading ──
  if (status && !status.enabled) {
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-14 text-zinc-50">
        <Link href="/chat" className="text-xs text-zinc-500 hover:text-zinc-300">{t.backToChat}</Link>
        <h1 className="mt-6 text-2xl font-bold">{t.title}</h1>
        <p className="mt-3 text-sm text-zinc-400">{t.notYet}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 text-zinc-50 sm:px-6">
      <Link href="/chat" className="text-xs text-zinc-500 hover:text-zinc-300">{t.backToChat}</Link>

      {added ? (
        <section className="mt-6 rounded-2xl border border-white/10 bg-zinc-900/60 p-8 text-center" aria-live="polite">
          <div className="text-3xl" aria-hidden>✨</div>
          <h1 className="mt-2 text-3xl font-extrabold">{fmt(t.added, { n: num(added.tokens) })}</h1>
          {added.balance != null && <p className="mt-2 text-sm text-zinc-400">{fmt(t.balanceNow, { n: num(added.balance) })}</p>}
          <Link href="/chat" className="mt-4 inline-block rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500">
            {t.backToTalking}
          </Link>
          {note && <p className="mt-3 text-xs text-zinc-400">{note}</p>}
        </section>
      ) : (
        <>
          {/* Balance */}
          <section className="mt-6 rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
            <p className="text-sm text-zinc-400">{t.yourBalance}</p>
            <p className="mt-1 text-4xl font-extrabold" data-testid="token-total">
              {status === null ? "…" : status.signedIn && !status.guest ? fmt(t.nTokens, { n: num(total ?? 0) }) : "—"}
            </p>
            {status === null && <StatusLine text={statusT.loadingTokens} className="mt-2" testId="tokens-status" />}
            <p className="mt-1 text-sm text-zinc-400">
              {status === null
                ? ""
                : !status.signedIn || status.guest
                  ? fmt(t.signInForWelcome, { w: status.prices?.welcomeTokens ?? 60, f: status.prices?.freeRepliesPerDay ?? 6 })
                  : status.unlimitedToday
                    ? t.noLimitToday
                    : status.freeRepliesLeft != null && status.dailyFreeReplies != null
                      ? fmt(t.freeTodayLeft, { left: status.freeRepliesLeft, total: status.dailyFreeReplies, p: chatReply })
                      : fmt(t.afterFree, { p: chatReply })}
            </p>
          </section>

          {/* Packs */}
          <section className="mt-4" aria-label={t.packsLabel}>
            <h2 className="mb-2 text-sm font-semibold text-zinc-300">{t.packGets}</h2>
            <div className="grid grid-cols-2 gap-3" role="radiogroup">
              {packs.map((p) => {
                const paise = paiseOf(p);
                const guide = packPriceGuide(paise, region, t);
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
                    <span className="block text-xl font-bold">{num(p.tokens)}</span>
                    <span className="block text-sm text-zinc-300">{packPrice(paise)}</span>
                    {guide && <span className="block text-[11px] text-zinc-500">{guide}</span>}
                    {/* #379 (owner 02 Jan 2027, pick "Open /tokens to all"): what the pack gets you, from the live prices. */}
                    <span className="mt-1.5 block text-[11px] leading-snug text-zinc-400" data-testid="pack-gets">
                      {fmt(t.packReplies, { n: num(Math.floor(p.tokens / chatReply)) })}
                      <br />{fmt(t.packStars, { n: num(Math.floor(p.tokens / starsQuestion)) })}
                      <br />{fmt(t.packVideo, { n: num(Math.floor(p.tokens / videoMinute)) })}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-zinc-500">{t.packMix}</p>

            {minor && (
              <label className="mt-3 flex items-start gap-2 text-sm text-zinc-300">
                <input type="checkbox" className="mt-1" checked={guardianOk} onChange={(e) => setGuardianOk(e.target.checked)} />
                <span>{t.under18}</span>
              </label>
            )}

            <button
              type="button"
              onClick={buy}
              disabled={!pack || busy || (minor && !guardianOk)}
              className="mt-4 w-full rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? t.opening : status?.guest || status?.signedIn === false ? t.signInToBuy : pack ? fmt(t.buyPack, { n: num(pack.tokens), price: packPrice(paiseOf(pack)) }) : t.buy}
            </button>
            {note && <p className="mt-2 text-sm text-amber-300" role="status">{note}</p>}
            <p className="mt-3 text-xs text-zinc-500">
              {region && region !== "IN" ? t.chargedAbroad : t.charged}{" "}
              <a href="#what-tokens-pay-for" className="underline hover:text-zinc-300">{t.whatFor}</a>
            </p>
          </section>

          {/* History */}
          {status?.signedIn && !status.guest && (
            <section className="mt-8" aria-label={t.history}>
              <h2 className="text-sm font-semibold text-zinc-300">{t.history}</h2>
              <p className="text-xs text-zinc-500">{t.historyNote}</p>
              <ul className="mt-2 divide-y divide-white/5 rounded-xl border border-white/10 bg-zinc-900/60">
                {historyFailed && <li className="px-4 py-3 text-sm text-zinc-400">{t.historyFailed}</li>}
                {!historyFailed && lines === null && <li className="px-4 py-3 text-sm text-zinc-500">…</li>}
                {!historyFailed && lines?.length === 0 && <li className="px-4 py-3 text-sm text-zinc-400">{t.nothingYet}</li>}
                {lines?.map((l, i) => (
                  <li key={`${l.at}-${i}`} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <span className="text-zinc-300">{tokenLineWhen(l.at, undefined, t, lang)} · {tokenReasonLabel(l.reason, l.pack, t)}</span>
                    <span className={l.delta < 0 ? "font-semibold text-rose-300" : "font-semibold text-emerald-300"}>
                      {l.delta > 0 ? `+${num(l.delta)}` : `−${num(Math.abs(l.delta))}`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* What tokens pay for */}
          <section id="what-tokens-pay-for" className="mt-8 rounded-2xl border border-white/10 bg-zinc-900/40 p-5 text-sm text-zinc-300">
            <h2 className="font-semibold text-zinc-100">{t.whatFor}</h2>
            <ul className="mt-2 space-y-1">
              <li>{fmt(t.payChat, { n: chatReply })}</li>
              <li>{fmt(t.payStars, { q: status?.prices?.starsQuestion ?? 18, r: status?.prices?.starsOtherReading ?? 6 })}</li>
              <li>{fmt(t.payMindset, { n: status?.prices?.mindsetInsight ?? 18 })}</li>
              <li>{fmt(t.payVoice, { s: status?.prices?.storyVoice ?? 8, y: status?.prices?.yogaVoice ?? 5 })}</li>
              <li>{fmt(t.payFamily, { c: status?.prices?.familyChatPerMinute ?? 1, a: status?.prices?.familyAudioPerMinute ?? 2, v: status?.prices?.familyVideoPerMinute ?? 3 })}</li>
              {/* #379: the last two costs the page did not show yet. */}
              <li>{fmt(t.payNotes, { n: status?.prices?.connectNotesPer30Min ?? 25 })}</li>
              <li>{fmt(t.payTranslate, { n: status?.prices?.translationPerMinute ?? 1 })}</li>
            </ul>
            <p className="mt-2 text-xs text-zinc-500">{t.connectRupees}</p>
          </section>

          {/* #379: what stays free, as a list anyone can read before signing in. */}
          <section id="always-free" className="mt-4 rounded-2xl border border-white/10 bg-zinc-900/40 p-5 text-sm text-zinc-300">
            <h2 className="font-semibold text-zinc-100">{t.freeTitle}</h2>
            <p className="mt-1 text-zinc-400">{t.alwaysFree}</p>
            <ul className="mt-2 list-disc space-y-1 ps-5">
              <li>{fmt(t.free1, { f: status?.prices?.freeRepliesPerDay ?? 6, w: status?.prices?.welcomeTokens ?? 60 })}</li>
              <li>{t.free2}</li>
              <li>{t.free3}</li>
              <li>{t.free4}</li>
              <li>{t.free5}</li>
              <li>{t.free6}</li>
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
