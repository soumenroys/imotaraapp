"use client";

import { pilotWindow, pilotNote, PILOT_DAYS } from "@/lib/imotara/orgPilot";
import Image from "next/image";
import { adminFetchOpts } from "@/lib/imotara/adminFetch";
import BroadcastSection from "@/components/admin/BroadcastSection";
import TodoSection from "@/components/admin/TodoSection";
import Link from "next/link";
import { useState, useEffect, useCallback, useTransition } from "react";
import { TIER_ORDER, byTier, type LicenseTier, type LicenseStatusCode } from "@/types/license";
import EyeIcon from "@/components/imotara/EyeIcon";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface Comment {
  id: string;
  slug: string;
  name: string;
  message: string;
  approved: boolean;
  created_at: string;
}
type CommentTab = "pending" | "approved" | "all";

// 🔗 Was a private fourth copy of the same union. Single-sourced with the API
// and the guard, so a status added in one place cannot be missed in another.
type LicenseStatus = LicenseStatusCode;

interface UserLicense {
  user_id: string;
  email: string;
  user_created_at: string;
  tier: LicenseTier | null;
  status: LicenseStatus | null;
  expires_at: string | null;
  token_balance: number | null;
  source: string | null;
  license_notes: string | null;
  license_created_at: string | null;
  license_updated_at: string | null;
  banned_at?: string | null;
  // admin_v5 (task #86) — absent until docs/sql/admin_v5_users_activity.sql is run.
  message_count?: number | null;
  // admin_v7 (27 Nov 2026) — cloud replies received; absent until docs/sql/admin_v7_replies_and_guests.sql is run.
  reply_count?: number | null;
  last_active_at?: string | null;
  platform?: string | null;
  // #139 — the person's payments (absent = never paid: free / grandfathered / manual).
  payment?: PaymentSummary;
}

interface UserDetail {
  id: string;
  email: string | null;
  emailVerified: boolean;
  lastSignInAt: string | null;
  provider: string | null;
  providers: string[];
  createdAt: string;
}

interface PaymentRecord {
  payment_id: string;
  product_id: string;
  tier: string;
  amount_paise: number;
  currency: string;
  granted_at: string;
}

interface HistoryEntry {
  id: string;
  admin_label: string;
  user_id: string;
  user_email: string;
  action: string;
  old_tier: string | null;
  new_tier: string | null;
  old_status: string | null;
  new_status: string | null;
  old_expires_at: string | null;
  new_expires_at: string | null;
  old_token_balance: number | null;
  new_token_balance: number | null;
  notes: string | null;
  created_at: string;
}

interface DetailResponse {
  user: UserDetail | null;
  license: Record<string, unknown> | null;
  history: HistoryEntry[];
  payments: PaymentRecord[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

import { AdminShell, SignOutButton, Tile, type NavKey } from "@/app/admin/_components/ui";
import { PageTutorial } from "@/app/admin/_components/PageTutorial";
import { CronHealth } from "@/app/admin/_components/CronHealth";
import { ServiceHealth } from "@/app/admin/_components/ServiceHealth";
import { PaymentsRenewals } from "@/app/admin/_components/PaymentsRenewals";
import { TokenPrices } from "@/app/admin/_components/TokenPrices";
import { ADMIN_TUTORIALS } from "@/app/admin/_components/adminTutorials";
import { MESSAGE_RANGES, formatIST, type GuestMode } from "@/lib/admin/userListFilters";
import { formatMoney, type PaymentSummary } from "@/lib/admin/paymentsSummary";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import type { RegistrationHistory } from "@/lib/connect/registrationHistory";
import FamilyElders from "./_components/FamilyElders";
import ConnectRefunds from "./_components/ConnectRefunds";
import LicenceEditor from "./_components/LicenceEditor";

const SESSION_KEY = "imotara_admin_token";

// adminFetchOpts now lives in @/lib/imotara/adminFetch so components in
// other files share one auth rule. Imported at the top of this file.

function timeAgo(iso: string | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days < 30
    ? `${days}d ago`
    : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// #44 (27 Nov 2026): a payment is shown in ITS currency — Apple records the buyer's own
// currency now, and Play records "XXX" (not reported) instead of a false "USD".
function fmtMoney(minor: number, currency: string): string {
  if (!minor || currency === "XXX") return "—";
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

function tierBadge(tier: string | null) {
  // One paid consumer tier; it keeps the indigo the paid tier always had.
  if (tier === "plus" || tier === "pro") return "text-indigo-300 bg-indigo-500/15 ring-1 ring-indigo-500/20";
  if (tier === "family")      return "text-violet-300 bg-violet-500/15 ring-1 ring-violet-500/20";
  if (tier === "edu")         return "text-teal-300 bg-teal-500/15 ring-1 ring-teal-500/20";
  if (tier === "enterprise")  return "text-orange-300 bg-orange-500/15 ring-1 ring-orange-500/20";
  return "text-zinc-400 bg-zinc-500/10 ring-1 ring-zinc-500/20";
}

function statusBadge(status: string | null) {
  if (status === "valid")   return "text-emerald-300 bg-emerald-500/15 ring-1 ring-emerald-500/20";
  if (status === "trial")   return "text-amber-300 bg-amber-500/15 ring-1 ring-amber-500/20";
  if (status === "invalid" || status === "expired")
    return "text-rose-300 bg-rose-500/15 ring-1 ring-rose-500/20";
  return "text-zinc-400 bg-zinc-500/10 ring-1 ring-zinc-500/20";
}

function actionColor(action: string) {
  if (action === "assign")       return "text-emerald-300";
  if (action === "extend")       return "text-sky-300";
  if (action === "withdraw")     return "text-rose-300";
  if (action === "tier_change")  return "text-indigo-300";
  if (action === "token_adjust") return "text-amber-300";
  return "text-zinc-500";
}

function providerLabel(p: string | null) {
  if (!p) return "—";
  return p.charAt(0).toUpperCase() + p.slice(1);
}

// ─────────────────────────────────────────────────────────────────────────────
// Eye icon (inline SVG — no extra dep)
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// LoginGate
// ─────────────────────────────────────────────────────────────────────────────

function LoginGate({ onAuth }: { onAuth: (token: string) => void }) {

  // Email + password mode
  const [email, setEmail]         = useState("");
  const [emailPwd, setEmailPwd]   = useState("");
  const [showEmailPwd, setShowEmailPwd] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailPending, startEmailTransition] = useTransition();

  /**
   * 🔑 THE SECOND-FACTOR CHALLENGE. Set when the password was right but the
   * account has 2FA on — the session exists and is useless until a code
   * arrives, so the panel must not be shown behind this.
   */
  const [challenge, setChallenge]   = useState<{ label: string } | null>(null);
  const [twoFaCode, setTwoFaCode]   = useState("");
  const [twoFaError, setTwoFaError] = useState("");
  const [twoFaPending, startTwoFa]  = useTransition();

  // Forgot password mode
  const [showForgot, setShowForgot]       = useState(false);
  const [forgotEmail, setForgotEmail]     = useState("");
  const [forgotMsg, setForgotMsg]         = useState("");
  const [forgotPending, startForgotTrans] = useTransition();

  // Password reset mode (when ?reset_token= is in URL)
  const [resetToken]                       = useState(() => typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("reset_token") : null);
  const [resetAdminName, setResetAdminName] = useState("");
  const [newPwd, setNewPwd]                = useState("");
  const [newPwd2, setNewPwd2]              = useState("");
  const [resetMsg, setResetMsg]            = useState("");
  const [resetPending, startResetTrans]    = useTransition();

  // Validate reset token on mount
  useEffect(() => {
    if (!resetToken) return;
    fetch(`/api/admin/auth/reset-password?token=${resetToken}`)
      .then((r) => r.json())
      .then((j) => { if (j.valid) setResetAdminName(j.name ?? ""); else setResetMsg(j.error ?? "Invalid link."); })
      .catch(() => setResetMsg("Could not validate reset link."));
  }, [resetToken]);

  function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    startForgotTrans(async () => {
      const r = await fetch("/api/admin/auth/forgot-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const j = await r.json().catch(() => ({}));
      setForgotMsg(j.message ?? "Request sent.");
    });
  }

  function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (newPwd !== newPwd2) { setResetMsg("Passwords do not match."); return; }
    startResetTrans(async () => {
      const r = await fetch("/api/admin/auth/reset-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken, password: newPwd }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setResetMsg("Password updated! Redirecting to login…");
        setTimeout(() => { window.location.href = "/admin"; }, 2000);
      } else {
        setResetMsg(j.error ?? "Reset failed.");
      }
    });
  }

  function handleTwoFa(e: React.FormEvent) {
    e.preventDefault();
    startTwoFa(async () => {
      const r = await fetch("/api/admin/auth/2fa/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: twoFaCode.trim() }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { setTwoFaError(j.error ?? "That code was not accepted."); return; }
      const label = challenge?.label ?? "admin";
      sessionStorage.setItem(SESSION_KEY, `session:${label}`);
      onAuth(`session:${label}`);
    });
  }

  function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    startEmailTransition(async () => {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password: emailPwd }),
      });
      if (res.ok) {
        const j = await res.json();
        const label = j.admin?.name ?? email;
        // ⛔ The password was right and the panel still does not open. The
        // session cookie is set but marked unverified, and every admin route
        // refuses it until the code below is accepted.
        if (j.requires2fa) { setChallenge({ label }); return; }
        // Use email as the "token" so existing code still works for display
        sessionStorage.setItem(SESSION_KEY, `session:${label}`);
        onAuth(`session:${label}`);
      } else {
        const j = await res.json().catch(() => ({}));
        setEmailError(j.error ?? "Invalid email or password");
      }
    });
  }


  const inputCls = "w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-4 pr-10 text-sm text-zinc-200 placeholder-zinc-600 outline-none transition focus:border-indigo-500/40";

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-10">
      <div className="flex w-full max-w-4xl flex-col gap-5 lg:flex-row lg:items-stretch lg:gap-6">

        {/* ── LEFT: Login card ─────────────────────────────────────────────── */}
        <div className="w-full lg:w-80 shrink-0 flex flex-col rounded-2xl border border-white/10 bg-white/5 px-6 py-8 backdrop-blur-xl gap-6">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-black/30 shadow-lg ring-1 ring-white/10">
            <Image src="/android-chrome-192.png" width={48} height={48} alt="Imotara" className="rounded-xl" priority />
          </div>
          <h1 className="mt-3 text-base font-semibold text-zinc-100">Imotara Admin</h1>
          <p className="mt-0.5 text-xs text-zinc-500">Super-admin panel</p>
        </div>

        {/* 🔴 THE "Secret key" TAB IS GONE — removed 2026-10-16.
            It signed you in with ADMIN_SECRET: one static shared secret, 194
            days old, present in BOTH Production and Preview, standing in for a
            real super-admin. It reached /admin/users/[userId]/recovery-link,
            which mints a magic link that signs the caller in AS ANY USER.

            ⛔ The tab had already stopped working when ADMIN_SECRET_DISABLED=true
            was set, so leaving it would have been a login box that silently
            always fails — the same shape as the crisis-country setting that was
            written and never read.

            🔑 Removed in CODE first, so the removal survives any env change.
            ⛔ THEN THE KEY ITSELF WAS DELETED from Vercel (Production + Preview)
            on 16 Oct 2026 and the project redeployed — because the kill switch
            tests `ADMIN_SECRET_DISABLED === "true"`, and a value of `1`, `True`
            or `yes` would have left the fallback wide open while the dashboard
            looked correct. With the variable absent, all three auth helpers
            fail closed regardless of how the flag is spelled.

            Break-glass is therefore no longer "flip a flag": it is git revert +
            mint a NEW secret + redeploy, which is a deliberate reviewable act.
            The way in is email + password, and there are two active owner
            accounts with working e-mail reset.

            🔴 THIS COMMENT USED TO SAY "email + password WITH 2FA" AND THAT IS
            NOT WHAT HAPPENS. Enrolment is real and complete: Super Admins has
            a working setup / verify / disable flow with backup codes, and
            /api/admin/auth/2fa/verify even carries a login-challenge branch
            keyed on a loginToken.

            ⛔ THE LOGIN ROUTE HAS NO 2FA STEP AT ALL. It checks the password,
            the lockout and the attempt log, and signs you in — it never reads
            whether 2FA is enabled and never mints the loginToken that verify's
            challenge branch waits for. So an admin can scan the QR code, store
            their backup codes, see "2FA enabled", and still be signed in by
            email and password alone. Half a control that announces itself is
            worse than none, because it is believed.

            ⚠️ NOT WIRED UP HERE. Enforcement is a change to the only way into
            this panel; getting it wrong locks every admin out at once, and it
            wants somebody watching the first sign-in afterwards. It is written
            down instead — here, and on the Admins screen where somebody is
            about to trust it. */}

        {/* Password reset flow — shown when ?reset_token= is in URL */}
        {resetToken && (
          <div className="space-y-3">
            {resetAdminName && <p className="text-sm text-zinc-300">Hi <strong>{resetAdminName}</strong> — set a new password.</p>}
            {resetMsg && <p className={`text-xs ${resetMsg.includes("updated") ? "text-emerald-400" : "text-rose-400"}`}>{resetMsg}</p>}
            {resetAdminName && !resetMsg.includes("updated") && (
              <form onSubmit={handleReset} className="space-y-3">
                <input type="password" placeholder="New password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required minLength={12} className={inputCls} />
                <input type="password" placeholder="Confirm password" value={newPwd2} onChange={(e) => setNewPwd2(e.target.value)} required minLength={12} className={inputCls} />
                <PasswordStrength password={newPwd} />
                <button type="submit" disabled={resetPending} className="w-full rounded-xl bg-indigo-600/80 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-60">
                  {resetPending ? "Updating…" : "Set new password"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* \u2460 The second factor, when the account has one */}
        {!resetToken && challenge && (
          <form onSubmit={handleTwoFa} className="space-y-3">
            <p className="text-sm text-zinc-300">
              Hi <strong>{challenge.label}</strong> — enter the code from your authenticator app.
            </p>
            <input
              inputMode="text"
              autoComplete="one-time-code"
              aria-label="Two-step verification code"
              placeholder="123456, or a backup code"
              value={twoFaCode}
              onChange={(e) => { setTwoFaCode(e.target.value); setTwoFaError(""); }}
              autoFocus
              required
              className={inputCls}
            />
            {twoFaError && (
              <p className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{twoFaError}</p>
            )}
            <button type="submit" disabled={twoFaPending}
              className="w-full rounded-xl bg-indigo-600/80 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-60">
              {twoFaPending ? "Checking…" : "Verify"}
            </button>
            <p className="text-center text-[11px] leading-relaxed text-zinc-500">
              Lost your phone? Use one of the backup codes you saved when you set this up.
              Each one works once.
            </p>
            <button type="button"
              onClick={() => { setChallenge(null); setTwoFaCode(""); setTwoFaError(""); setEmailPwd(""); }}
              className="w-full text-center text-xs text-zinc-500 transition hover:text-zinc-300">
              \u2190 Start again
            </button>
          </form>
        )}

        {/* Email + password login */}
        {!resetToken && !showForgot && !challenge && (
          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <input type="email" aria-label="Admin email" placeholder="admin@imotara.com" value={email} onChange={(e) => { setEmail(e.target.value); setEmailError(""); }} autoFocus required className={inputCls} />
            <div className="relative">
              <input type={showEmailPwd ? "text" : "password"} aria-label="Password" placeholder="Password" value={emailPwd} onChange={(e) => { setEmailPwd(e.target.value); setEmailError(""); }} required className={inputCls} />
              <button type="button" onClick={() => setShowEmailPwd((v) => !v)} aria-label={showEmailPwd ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"><EyeIcon open={showEmailPwd} /></button>
            </div>
            {emailError && <p className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{emailError}</p>}
            <button type="submit" disabled={emailPending} className="w-full rounded-xl bg-indigo-600/80 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-60">
              {emailPending ? "Signing in…" : "Sign in"}
            </button>
            <button type="button" onClick={() => { setShowForgot(true); setForgotEmail(email); }} className="w-full text-center text-[11px] text-zinc-500 hover:text-indigo-400 transition">
              Forgot password?
            </button>
            {/* ⚠️ "First time? Run POST /api/admin/auth/seed" used to sit here,
                shown to every visitor on every load. That endpoint refuses with
                409 the moment super_admins has a single row, and it has had two
                owner accounts for months — so the instruction could not succeed,
                and all it did was name an auth endpoint to whoever opened the
                page. The real answer for somebody who cannot get in is the
                reset flow, which is already offered above. */}
            <p className="text-center text-[11px] text-zinc-600">
              This is Imotara&apos;s own internal panel — not for org accounts.
              Org member or admin? <Link href="/login?redirect=/org/dashboard" className="text-indigo-400 hover:text-indigo-300 underline">Sign in here instead</Link>.
            </p>
          </form>
        )}

        {/* Forgot password flow */}
        {!resetToken && showForgot && (
          <div className="space-y-3">
            <p className="text-sm text-zinc-300">Enter your admin email — we&apos;ll send a reset link (expires in 15 min).</p>
            {forgotMsg ? (
              <div className="space-y-3">
                <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{forgotMsg}</p>
                <button onClick={() => { setShowForgot(false); setForgotMsg(""); }} className="w-full text-center text-xs text-zinc-500 hover:text-zinc-300 transition">← Back to sign in</button>
              </div>
            ) : (
              <form onSubmit={handleForgot} className="space-y-3">
                <input type="email" placeholder="Your admin email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} required autoFocus className={inputCls} />
                <button type="submit" disabled={forgotPending} className="w-full rounded-xl bg-indigo-600/80 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-60">
                  {forgotPending ? "Sending…" : "Send reset link"}
                </button>
                <button type="button" onClick={() => setShowForgot(false)} className="w-full text-center text-xs text-zinc-500 hover:text-zinc-300 transition">← Back to sign in</button>
              </form>
            )}
          </div>
        )}

        {/* Legacy secret key login */}
        {/* ⛔ The secret-key form was HERE and is deliberately gone.
            Nothing could reach it once the tab was removed, and an unreachable
            login form is exactly the dead code this repo has been caught by
            before — it reads as a working path to whoever finds it next. */}

        {/* ⚠️ Was "Set ADMIN_SECRET in .env.local" — advice that would now send
            someone chasing a key that is switched off and no longer has a login
            box. Locked-out admins need the reset flow, not an env var. */}
        <p className="mt-auto text-center text-[10px] text-zinc-600">
          Locked out? Use <span className="text-zinc-400">Forgot password?</span> above.
        </p>
        </div>
        {/* ── RIGHT: Guide panel ───────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col rounded-2xl border border-indigo-400/25 bg-gradient-to-br from-indigo-500/10 via-sky-500/5 to-transparent p-5 backdrop-blur-xl">
          {/* Header */}
          <div className="flex items-center gap-3 mb-4 pb-4 border-b border-indigo-400/15 shrink-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-xl">
              📋
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-100">Admin &amp; Licensing Guide</p>
              <p className="text-xs text-zinc-400 mt-0.5">Step-by-step tutorials — open before you begin</p>
            </div>
          </div>

          {/* Guide links — 2×2 grid, each card stretches to fill equal height */}
          <div className="grid flex-1 grid-cols-2 gap-3">
            {[
              { href: "/admin/guide?s=policy",    icon: "🏷️", label: "Licensing Policy",  desc: "Tiers, pricing, priority chain, payment gateways" },
              { href: "/admin/guide?s=superadmin", icon: "👑", label: "Super-Admin Guide", desc: "Login, create orgs, issue pools, manage admins" },
              { href: "/admin/guide?s=orgadmin",   icon: "🏢", label: "Org Admin Guide",   desc: "Invite members, assign licenses, analytics" },
              // ⚠️ Added when the social guide was: the guide grew a fifth
              // section and this list kept four, so the one screen nobody
              // knows how to use was the one with no card pointing at it.
              { href: "/admin/guide?s=social",     icon: "📅", label: "Social Posting",    desc: "Schedules, the word check, pictures and video" },
              { href: "/admin/guide?s=faq",        icon: "❓", label: "FAQ",               desc: "Activate pending orgs, fix tier issues & more" },
            ].map(({ href, icon, label, desc }) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer"
                className="flex flex-col gap-2 rounded-xl border border-white/8 bg-white/4 px-4 py-4 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 group">
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{icon}</span>
                  <svg className="h-3.5 w-3.5 text-zinc-700 group-hover:text-indigo-400 transition" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </div>
                <p className="text-sm font-semibold text-zinc-200 group-hover:text-white transition">{label}</p>
                <p className="text-[11px] text-zinc-500 leading-relaxed">{desc}</p>
              </a>
            ))}
          </div>

          {/* Footer hint */}
          <p className="mt-4 shrink-0 text-center text-[10px] text-zinc-600">
            All guides open in a new tab · No login required to read
          </p>
        </div>

      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CommentCard (unchanged)
// ─────────────────────────────────────────────────────────────────────────────

function CommentCard({
  comment,
  token,
  onApproved,
  onDeleted,
}: {
  comment: Comment;
  token: string;
  onApproved: (id: string) => void;
  onDeleted: (id: string) => void;
}) {
  const [approving, setApproving] = useState(false);
  const [deleting,  setDeleting]  = useState(false);

  async function approve() {
    setApproving(true);
    const res = await fetch(`/api/admin/comments/${comment.id}`, adminFetchOpts(token, { method: "PATCH" }));
    if (res.ok) onApproved(comment.id);
    else setApproving(false);
  }

  async function remove() {
    if (!confirm(`Delete comment by "${comment.name}"?`)) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/comments/${comment.id}`, adminFetchOpts(token, { method: "DELETE" }));
    if (res.ok) onDeleted(comment.id);
    else setDeleting(false);
  }

  return (
    <div className={`rounded-2xl border px-5 py-4 backdrop-blur-md transition ${
      comment.approved ? "border-emerald-500/20 bg-emerald-500/5" : "border-white/10 bg-white/5"
    }`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-sky-500 text-[11px] font-bold text-white">
              {comment.name.charAt(0).toUpperCase()}
            </span>
            <span className="text-sm font-medium text-zinc-200">{comment.name}</span>
            {comment.approved && (
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400 ring-1 ring-emerald-500/20">
                Approved
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <a href={`/blog/${comment.slug}`} target="_blank" rel="noopener noreferrer"
               className="text-[10px] text-indigo-400 transition hover:text-indigo-300">
              /blog/{comment.slug}
            </a>
            <span className="text-[10px] text-zinc-600">{timeAgo(comment.created_at)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!comment.approved && (
            <button onClick={approve} disabled={approving}
              className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-40">
              {approving ? "Approving…" : "Approve"}
            </button>
          )}
          <button onClick={remove} disabled={deleting}
            className="flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40">
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 text-zinc-300">{comment.message}</p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// UserLicenseRow — enhanced with auth info, payment history, token delta
// ─────────────────────────────────────────────────────────────────────────────

function UserLicenseRow({
  user,
  token,
  myRole,
  onUpdated,
}: {
  user: UserLicense;
  token: string;
  myRole: string | null;
  onUpdated: () => void;
}) {
  const [expanded, setExpanded]       = useState(false);
  const [detail, setDetail]           = useState<DetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [form, setForm] = useState({
    tier:         (user.tier   ?? "free") as LicenseTier,
    status:       (user.status ?? "valid") as LicenseStatus,
    expiresAt:    user.expires_at ? user.expires_at.slice(0, 10) : "",
    tokenBalance: user.token_balance ?? 0,
    notes:        user.license_notes ?? "",
  });

  const [saving, setSaving]         = useState(false);
  const [savedMsg, setSavedMsg]     = useState("");
  const [tokenDeltaInput, setTokenDeltaInput] = useState("");
  const [isBanned, setIsBanned]     = useState<boolean>(!!user.banned_at);
  const [banReason, setBanReason]   = useState("");
  const [banLoading, setBanLoading] = useState(false);

  // Account recovery — see recovery-link route for the full design rationale.
  const [recoveryLink, setRecoveryLink]       = useState<string | null>(null);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryErr, setRecoveryErr]         = useState("");
  const [recoveryCopied, setRecoveryCopied]   = useState(false);

  // Collapsible sub-sections
  const [showPayments, setShowPayments] = useState(false);
  const [showHistory,  setShowHistory]  = useState(false);

  // Fetch detail when expanded
  useEffect(() => {
    if (!expanded || detail) return;
    setDetailLoading(true);
    fetch(`/api/admin/licenses/${user.user_id}`, adminFetchOpts(token))
      .then((r) => r.json())
      .then((d: DetailResponse) => setDetail(d))
      .catch(() => {})
      .finally(() => setDetailLoading(false));
  }, [expanded, detail, user.user_id, token]);

  // Patch the license
  async function persist(overrides?: Partial<typeof form> & { tokenDelta?: number }) {
    const payload = { ...form, ...overrides };
    setSaving(true);
    setSavedMsg("");
    const body: Record<string, unknown> = {
      userEmail: user.email,
      tier:     payload.tier,
      status:   payload.status,
      expiresAt: payload.expiresAt ? new Date(payload.expiresAt).toISOString() : null,
      notes:    payload.notes || null,
    };
    if (overrides?.tokenDelta !== undefined) {
      body.tokenDelta = overrides.tokenDelta;
    } else {
      body.tokenBalance = Number(payload.tokenBalance);
    }
    const res = await fetch(`/api/admin/licenses/${user.user_id}`, adminFetchOpts(token, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }));
    setSaving(false);
    if (res.ok) {
      const data = await res.json();
      if (data.historySaved === false) {
        // #44: the change is saved but its history entry is not — say so, and keep it on screen.
        setSavedMsg(`✓ Saved (${data.action}) — ⚠️ but the history entry could not be written`);
      } else {
        setSavedMsg(`✓ Saved (${data.action})`);
        setTimeout(() => setSavedMsg(""), 3000);
      }
      // Refresh detail
      setDetail(null);
      onUpdated();
    } else {
      const err = await res.json().catch(() => ({}));
      setSavedMsg(`Error: ${err.error ?? "unknown"}`);
    }
  }

  function quickExtend(days: number) {
    const base    = form.expiresAt ? new Date(form.expiresAt) : new Date();
    const newExpMs = Math.max(base.getTime(), Date.now()) + days * 86_400_000;
    const updated  = { ...form, expiresAt: new Date(newExpMs).toISOString().slice(0, 10), status: "valid" as LicenseStatus };
    setForm(updated);
    persist(updated);
  }

  function withdraw() {
    if (!confirm(`Withdraw license for ${user.email}?\nThis sets status to "invalid".`)) return;
    const updated = { ...form, status: "invalid" as LicenseStatus };
    setForm(updated);
    persist(updated);
  }

  function resetToFree() {
    if (!confirm(`Reset ${user.email} to free tier with no expiry?`)) return;
    const updated: typeof form = { tier: "free", status: "valid", expiresAt: "", tokenBalance: 0, notes: form.notes };
    setForm(updated);
    persist(updated);
  }

  async function toggleBan() {
    if (!isBanned && !banReason.trim()) { setSavedMsg("Enter a ban reason first"); return; }
    if (!confirm(isBanned ? `Unban ${user.email}?` : `Ban ${user.email}? They will lose access immediately.`)) return;
    setBanLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${user.user_id}/ban`, {
        method: isBanned ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: isBanned ? undefined : JSON.stringify({ reason: banReason.trim() }),
      });
      const d = await res.json();
      if (d.ok) { setIsBanned(!isBanned); setBanReason(""); setSavedMsg(isBanned ? "✓ Unbanned" : "✓ Banned"); }
      else setSavedMsg(`Error: ${d.error ?? "unknown"}`);
    } catch { setSavedMsg("Network error"); }
    finally { setBanLoading(false); setTimeout(() => setSavedMsg(""), 3000); }
  }

  async function generateRecoveryLink() {
    if (!confirm(`Generate a sign-in link for ${user.email}?\n\nOnly do this once you're satisfied this request is genuinely from the account owner — this link signs in as them directly.`)) return;
    setRecoveryLoading(true); setRecoveryErr(""); setRecoveryLink(null);
    try {
      const res = await fetch(`/api/admin/users/${user.user_id}/recovery-link`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.ok) setRecoveryLink(d.actionLink);
      else setRecoveryErr(d.error ?? "Failed to generate link");
    } catch { setRecoveryErr("Network error"); }
    finally { setRecoveryLoading(false); }
  }

  // Permanent account deletion — owner only. Separate, standalone action:
  // does NOT touch org deletion or its members (see §10.6 vs §10.9 in
  // Admin-Guide-Super-Admin.md) — this deletes one specific person's entire
  // Imotara account (chat history, memories, licenses, org membership).
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState("");
  const [deletingAccount, setDeletingAccount]        = useState(false);
  const [deleteErr, setDeleteErr]                    = useState("");
  const [deleted, setDeleted]                        = useState(false);

  async function deleteAccount() {
    if (deleteConfirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) return;
    if (!confirm(`Permanently delete ${user.email}'s entire Imotara account — chat history, memories, licenses, everything? This cannot be undone.`)) return;
    setDeletingAccount(true); setDeleteErr("");
    try {
      const res = await fetch(`/api/admin/users/${user.user_id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirmEmail: deleteConfirmEmail.trim() }),
      });
      const d = await res.json();
      if (d.ok) { setDeleted(true); setTimeout(onUpdated, 1200); }
      else setDeleteErr(d.error ?? "Failed to delete account");
    } catch { setDeleteErr("Network error"); }
    finally { setDeletingAccount(false); }
  }

  function copyRecoveryLink() {
    if (!recoveryLink) return;
    navigator.clipboard.writeText(recoveryLink).then(() => {
      setRecoveryCopied(true);
      setTimeout(() => setRecoveryCopied(false), 2000);
    }).catch(() => {});
  }

  function addTokenDelta() {
    const delta = parseInt(tokenDeltaInput);
    if (isNaN(delta) || delta === 0) return;
    setTokenDeltaInput("");
    persist({ tokenDelta: delta });
    // Optimistic update to displayed balance
    setForm((f) => ({ ...f, tokenBalance: Math.max(0, f.tokenBalance + delta) }));
  }

  const isExpired = form.expiresAt && new Date(form.expiresAt) < new Date();
  const authUser  = detail?.user ?? null;

  return (
    <div className={`rounded-2xl border backdrop-blur-md transition ${
      expanded ? "border-indigo-500/30 bg-indigo-500/[0.04]" : "border-white/10 bg-white/5"
    }`}>
      {/* ── Summary row ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-200">{user.email}</p>
          <p className="mt-0.5 text-[10px] text-zinc-600">
            Joined {fmtDate(user.user_created_at)}
            {user.license_updated_at && ` · License updated ${timeAgo(user.license_updated_at)}`}
          </p>
          {user.message_count !== undefined && (
            <p className="mt-0.5 text-[10px] text-zinc-500">
              {/* v7 (owner, 27 Nov 2026): backup is off by default, so saved messages read 0 for most
                  people who really chat — the reply count is the honest activity number. */}
              {user.reply_count !== undefined && user.reply_count !== null
                ? `${user.reply_count} repl${user.reply_count === 1 ? "y" : "ies"} · ${user.message_count ?? 0} saved message${user.message_count === 1 ? "" : "s"}`
                : `${user.message_count ?? 0} message${user.message_count === 1 ? "" : "s"}`}
              {` · Last active ${formatIST(user.last_active_at) ?? "never"}`}
              {user.platform && ` · ${PLATFORM_LABEL[user.platform] ?? user.platform}`}
            </p>
          )}
          {/* #139 (owner, 14 Nov 2026): what the customer paid, in their currency, and when (latest). */}
          <p className="mt-0.5 text-[10px] text-zinc-500" data-testid="license-payment">
            {user.payment ? (
              <>
                <span className="text-emerald-400/90">Amount paid {formatMoney(user.payment.lastAmountMinor, user.payment.lastCurrency)}</span>
                {` · Payment date ${fmtDate(user.payment.lastPaidAt)}`}
                {user.payment.count > 1 &&
                  ` · ${user.payment.count} payments${user.payment.totalMinor != null ? `, total ${formatMoney(user.payment.totalMinor, user.payment.lastCurrency)}` : ""}`}
              </>
            ) : (
              "Amount paid — · Payment date —"
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${tierBadge(user.tier)}`}>
            {user.tier ?? "no license"}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadge(user.status)}`}>
            {user.status ?? "—"}
          </span>
          {user.expires_at && (
            <span className={`text-[10px] ${isExpired ? "text-rose-400" : "text-zinc-500"}`}>
              {isExpired ? "Expired" : "Exp"} {fmtDate(user.expires_at)}
            </span>
          )}
          {(user.token_balance ?? 0) > 0 && (
            <span className="text-[10px] text-amber-400">{user.token_balance} tokens</span>
          )}
          {isBanned && (
            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-400">⛔ Banned</span>
          )}
          <button
            onClick={() => setExpanded((v) => !v)}
            className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-zinc-400 transition hover:text-zinc-200"
          >
            {expanded ? "Close ✕" : "Edit →"}
          </button>
        </div>
      </div>

      {/* ── Expanded panel ── */}
      {expanded && (
        <div className="border-t border-white/8 px-5 py-4 space-y-5">

          {/* Auth info strip */}
          {detailLoading ? (
            <div className="h-5 w-64 animate-pulse rounded bg-white/5" />
          ) : authUser && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
              <span className="text-[10px] text-zinc-500">
                <span className="mr-1 text-zinc-600">Provider</span>
                <span className="font-medium text-zinc-300">{providerLabel(authUser.provider)}</span>
              </span>
              <span className="text-zinc-700">·</span>
              <span className="text-[10px] text-zinc-500">
                <span className="mr-1 text-zinc-600">Last sign-in</span>
                <span className="font-medium text-zinc-300">{timeAgo(authUser.lastSignInAt)}</span>
              </span>
              <span className="text-zinc-700">·</span>
              <span className={`text-[10px] font-medium ${authUser.emailVerified ? "text-emerald-400" : "text-amber-400"}`}>
                {authUser.emailVerified ? "✓ Email verified" : "⚠ Email unverified"}
              </span>
            </div>
          )}

          {/* ── Tier quick-set ── */}
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">Plan tier</p>
            <div className="flex flex-wrap gap-2">
              {TIER_ORDER.map((t) => (
                <button key={t} type="button"
                  onClick={() => setForm((f) => ({ ...f, tier: t }))}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase transition ${
                    form.tier === t ? tierBadge(t) : "border-white/10 text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* ── Quick actions ── */}
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">Duration</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => quickExtend(31)}
                className="rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-[11px] text-sky-300 transition hover:bg-sky-500/20">
                +1 month
              </button>
              <button type="button" onClick={() => quickExtend(90)}
                className="rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-[11px] text-sky-300 transition hover:bg-sky-500/20">
                +3 months
              </button>
              <button type="button" onClick={() => quickExtend(366)}
                className="rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-[11px] text-sky-300 transition hover:bg-sky-500/20">
                +1 year
              </button>
              <button type="button" onClick={withdraw}
                className="rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-[11px] text-rose-300 transition hover:bg-rose-500/20">
                Withdraw
              </button>
              <button type="button" onClick={resetToFree}
                className="rounded-full border border-zinc-500/25 bg-zinc-500/10 px-3 py-1 text-[11px] text-zinc-400 transition hover:bg-zinc-500/20">
                Reset to free
              </button>
            </div>
          </div>

          {/* ── License fields ── */}
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">License details</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[10px] text-zinc-500">Status</label>
                <select value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as LicenseStatus })}
                  className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/40">
                  {(["valid", "trial", "expired", "invalid"] as LicenseStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-zinc-500">Expires at</label>
                <input type="date" value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/40" />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-zinc-500">Token balance (set)</label>
                <input type="number" min={0} value={form.tokenBalance}
                  onChange={(e) => setForm({ ...form, tokenBalance: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                  className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/40" />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-zinc-500">Notes (internal)</label>
                <input value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="promo, refund…"
                  className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/40" />
              </div>
            </div>
          </div>

          {/* ── Token top-up (delta mode) ── */}
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-600">
              Add / remove tokens
              <span className="ml-2 normal-case tracking-normal text-zinc-600 font-normal">
                (current: {form.tokenBalance})
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {[100, 250, 600, 1800].map((n) => (
                <button key={n} type="button"
                  onClick={() => { persist({ tokenDelta: n }); setForm((f) => ({ ...f, tokenBalance: f.tokenBalance + n })); }}
                  className="rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-[11px] text-amber-300 transition hover:bg-amber-500/20">
                  +{n}
                </button>
              ))}
              <span className="text-zinc-700">|</span>
              <input
                type="number"
                value={tokenDeltaInput}
                onChange={(e) => setTokenDeltaInput(e.target.value)}
                placeholder="±custom"
                className="w-20 rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-amber-500/40"
              />
              <button type="button" onClick={addTokenDelta}
                disabled={!tokenDeltaInput || isNaN(parseInt(tokenDeltaInput))}
                className="rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-[11px] text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40">
                Apply
              </button>
            </div>
          </div>

          {/* ── Save row ── */}
          <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-3">
            {savedMsg && (
              <span className={`text-[11px] ${savedMsg.startsWith("✓") ? "text-emerald-400" : "text-rose-400"}`}>
                {savedMsg}
              </span>
            )}
            <button type="button" onClick={() => persist()} disabled={saving}
              className="ml-auto rounded-full bg-indigo-500/80 px-5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-40">
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>

          {/* ── Payment history (collapsible) ── */}
          <div className="border-t border-white/8 pt-3">
            <button type="button"
              onClick={() => setShowPayments((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-zinc-500 hover:text-zinc-300 transition">
              <span>💳 Payment history ({detail?.payments?.length ?? "…"})</span>
              <span>{showPayments ? "▲" : "▼"}</span>
            </button>
            {showPayments && (
              <div className="mt-2">
                {!detail?.payments?.length ? (
                  <p className="text-[11px] text-zinc-600 py-2">No payment records.</p>
                ) : (
                  <table className="w-full text-xs mt-1">
                    <thead>
                      <tr className="text-left text-[10px] uppercase tracking-widest text-zinc-600">
                        <th className="py-1.5 pr-3">Date</th>
                        <th className="py-1.5 pr-3">Product</th>
                        <th className="py-1.5 pr-3">Tier</th>
                        <th className="py-1.5">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.payments.map((p) => (
                        <tr key={p.payment_id} className="border-t border-white/5">
                          <td className="py-1.5 pr-3 text-zinc-500 whitespace-nowrap">{fmtDate(p.granted_at)}</td>
                          <td className="py-1.5 pr-3 text-zinc-300">{p.product_id}</td>
                          <td className="py-1.5 pr-3">
                            <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${tierBadge(p.tier)}`}>
                              {p.tier}
                            </span>
                          </td>
                          <td className="py-1.5 text-zinc-400">{fmtMoney(p.amount_paise ?? 0, p.currency || "INR")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {/* ── Admin action history (collapsible) ── */}
          <div className="border-t border-white/8 pt-3">
            <button type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-zinc-500 hover:text-zinc-300 transition">
              <span>🔑 Admin history ({detail?.history?.length ?? "…"})</span>
              <span>{showHistory ? "▲" : "▼"}</span>
            </button>
            {showHistory && (
              <div className="mt-2">
                {!detail?.history?.length ? (
                  <p className="text-[11px] text-zinc-600 py-2">No admin actions yet.</p>
                ) : (
                  <table className="w-full text-xs mt-1">
                    <thead>
                      <tr className="text-left text-[10px] uppercase tracking-widest text-zinc-600">
                        <th className="py-1.5 pr-3">When</th>
                        <th className="py-1.5 pr-3">Action</th>
                        <th className="py-1.5">Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.history.map((h) => (
                        <tr key={h.id} className="border-t border-white/5">
                          <td className="py-1.5 pr-3 text-zinc-500 whitespace-nowrap">{timeAgo(h.created_at)}</td>
                          <td className={`py-1.5 pr-3 font-semibold ${actionColor(h.action)}`}>{h.action}</td>
                          <td className="py-1.5 text-zinc-500">
                            {h.old_tier !== h.new_tier && <span className="mr-2">{h.old_tier ?? "—"} → {h.new_tier}</span>}
                            {h.old_expires_at !== h.new_expires_at && <span className="mr-2 text-zinc-600">exp {fmtDate(h.new_expires_at)}</span>}
                            {h.old_token_balance !== h.new_token_balance && (
                              <span className="text-amber-600/70">tokens {h.old_token_balance ?? 0}→{h.new_token_balance ?? 0}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {/* ── Ban / Unban ── */}
          <div className="border-t border-white/8 pt-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-rose-500/70">Account Ban</p>
            {isBanned ? (
              <div className="flex items-center gap-3">
                <span className="text-xs text-rose-300">This account is banned.</span>
                <button
                  onClick={toggleBan}
                  disabled={banLoading}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-40"
                >{banLoading ? "…" : "Unban user"}</button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Ban reason (required)…"
                  className="flex-1 rounded-lg border border-white/10 bg-black/20 px-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-rose-500/50"
                />
                <button
                  onClick={toggleBan}
                  disabled={banLoading || !banReason.trim()}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                >{banLoading ? "…" : "⛔ Ban user"}</button>
              </div>
            )}
          </div>

          {/* ── Account recovery ── */}
          <div className="border-t border-white/8 pt-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-amber-500/70">Account Recovery</p>
            <p className="mb-2 text-[10px] text-zinc-600">
              For when someone has permanently lost access to the Google/Apple account their sign-in is tied to (there is no separate Imotara password to reset).
              Generates a one-time sign-in link — nothing is sent automatically. Verify the request is genuinely from {user.email} before delivering it.
            </p>
            {recoveryLink ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2">
                  <code className="flex-1 truncate text-[10px] text-zinc-300">{recoveryLink}</code>
                  <button onClick={copyRecoveryLink} className="shrink-0 text-[10px] text-indigo-400 hover:text-indigo-300 transition">
                    {recoveryCopied ? "✓ Copied" : "Copy"}
                  </button>
                </div>
                <p className="text-[10px] text-zinc-600">Expires in ~1 hour. Deliver manually — do not paste into any automated email/message tool.</p>
              </div>
            ) : (
              <button
                onClick={generateRecoveryLink}
                disabled={recoveryLoading}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40"
              >{recoveryLoading ? "…" : "Generate sign-in link"}</button>
            )}
            {recoveryErr && <p className="mt-1.5 text-[10px] text-rose-400">{recoveryErr}</p>}
          </div>

          {/* ── Danger zone: permanent account deletion (owner only) ── */}
          {myRole === "owner" && (
            <div className="border-t border-rose-500/20 pt-4">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-rose-500/70">Danger zone — owner only</p>
              {deleted ? (
                <p className="text-[11px] text-emerald-400">✓ Account deleted.</p>
              ) : (
                <>
                  <p className="mb-2 text-[10px] text-zinc-600">
                    Permanently deletes {user.email}&apos;s entire Imotara account — chat history, memories, licenses, and org membership (releasing any active org seat first). Independent of org deletion; this cannot be undone.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={deleteConfirmEmail}
                      onChange={(e) => setDeleteConfirmEmail(e.target.value)}
                      placeholder={`Type "${user.email}" to confirm`}
                      className="w-64 rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-rose-500/40"
                    />
                    <button
                      onClick={deleteAccount}
                      disabled={deletingAccount || deleteConfirmEmail.trim().toLowerCase() !== user.email.toLowerCase()}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                    >
                      {deletingAccount ? "Deleting…" : "Permanently delete account"}
                    </button>
                  </div>
                  {deleteErr && <p className="mt-1.5 text-[10px] text-rose-400">{deleteErr}</p>}
                </>
              )}
            </div>
          )}

        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// HistoryTable — global history tab
// ─────────────────────────────────────────────────────────────────────────────

function HistoryTable({ rows }: { rows: HistoryEntry[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
        <p className="text-2xl">📋</p>
        <p className="mt-2 text-sm text-zinc-500">No admin actions recorded yet.</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/8 bg-white/5">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-white/8 text-left text-[10px] uppercase tracking-widest text-zinc-600">
            <th className="px-4 py-2.5 whitespace-nowrap">When</th>
            <th className="px-4 py-2.5">User</th>
            <th className="px-4 py-2.5">Action</th>
            <th className="px-4 py-2.5">Change</th>
            <th className="px-4 py-2.5">Notes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((h) => (
            <tr key={h.id} className="border-b border-white/5 transition hover:bg-white/[0.03]">
              <td className="whitespace-nowrap px-4 py-2.5 text-zinc-500">{timeAgo(h.created_at)}</td>
              <td className="px-4 py-2.5 text-zinc-300">{h.user_email}</td>
              <td className={`px-4 py-2.5 font-semibold ${actionColor(h.action)}`}>{h.action}</td>
              <td className="px-4 py-2.5 text-zinc-500">
                {h.old_tier !== h.new_tier && <span className="mr-1">{h.old_tier ?? "—"} → {h.new_tier}</span>}
                {h.old_status !== h.new_status && <span className="mr-1 text-zinc-600">({h.old_status} → {h.new_status})</span>}
                {h.old_expires_at !== h.new_expires_at && <span className="mr-1 text-zinc-600">exp {fmtDate(h.new_expires_at)}</span>}
                {h.old_token_balance !== h.new_token_balance && (
                  <span className="text-amber-600/70">tokens {h.old_token_balance ?? 0}→{h.new_token_balance ?? 0}</span>
                )}
              </td>
              <td className="px-4 py-2.5 text-zinc-600">{h.notes ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
// OrgMembersPanel — embedded inside org edit panel
// ─────────────────────────────────────────────────────────────────────────────

function OrgMembersPanel({ orgId, token }: { orgId: string; token: string }) {
  interface OM { userId: string; email: string; role: string; joinedAt: string; override_tier?: string | null }
  const [members, setMembers]   = useState<OM[]>([]);
  const [orgTier, setOrgTier]   = useState("enterprise");
  const [loaded, setLoaded]     = useState(false);
  const [show, setShow]         = useState(false);
  const [working, setWorking]   = useState<string | null>(null);
  const [addEmail, setAddEmail] = useState("");
  const [addRole, setAddRole]   = useState("member");
  const [adding, setAdding]     = useState(false);
  const [addErr, setAddErr]     = useState("");
  const [addOk, setAddOk]       = useState("");
  const [resendMsg, setResendMsg] = useState<Record<string, string>>({});
  // Off = existing behavior (attach role to an already-existing Imotara account).
  // On  = create_and_invite: creates the account if needed and emails a
  // credentialed invite link (Option A — link only, never a password).
  const [createInvite, setCreateInvite] = useState(false);

  async function load() {
    if (loaded) return;
    const r = await fetch(`/api/admin/organizations/${orgId}`, adminFetchOpts(token));
    if (r.ok) {
      const j = await r.json();
      setMembers(j.members ?? []);
      setOrgTier(j.org?.tier ?? "enterprise");
      setLoaded(true);
    }
  }

  async function patch(userId: string, body: object) {
    setWorking(userId);
    await fetch(`/api/admin/organizations/${orgId}/members`, adminFetchOpts(token, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...body }),
    }));
    setWorking(null);
  }

  async function changeRole(userId: string, role: string) {
    await patch(userId, { role });
    setMembers((p) => p.map((m) => m.userId === userId ? { ...m, role } : m));
  }

  async function changeTier(userId: string, overrideTier: string | null) {
    await patch(userId, { overrideTier });
    setMembers((p) => p.map((m) => m.userId === userId ? { ...m, override_tier: overrideTier } : m));
  }

  async function suspendAccess(userId: string, suspend: boolean) {
    if (suspend && !confirm("Suspend this account's access to Imotara? They won't be able to sign in or refresh their session. This can be reversed.")) return;
    await patch(userId, { suspendAccess: suspend });
  }

  async function resendPasswordLink(userId: string, email: string) {
    if (!confirm(`Send a fresh password-set link to ${email}?`)) return;
    setWorking(userId);
    setResendMsg((p) => ({ ...p, [userId]: "" }));
    try {
      const res = await fetch(`/api/admin/organizations/${orgId}/members`, adminFetchOpts(token, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, action: "resend_password_link" }),
      }));
      const j = await res.json();
      setResendMsg((p) => ({ ...p, [userId]: res.ok ? "Link emailed ✓" : (j.error ?? "Failed to send.") }));
    } finally {
      setWorking(null);
    }
  }

  async function removeMember(userId: string) {
    if (!confirm("Remove this member? Their license will be revoked.")) return;
    setWorking(userId);
    await fetch(`/api/admin/organizations/${orgId}/members?userId=${userId}`, adminFetchOpts(token, { method: "DELETE" }));
    setWorking(null);
    setMembers((p) => p.filter((m) => m.userId !== userId));
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true); setAddErr(""); setAddOk("");
    try {
      const res = await fetch(`/api/admin/organizations/${orgId}/members`, adminFetchOpts(token, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: addEmail,
          role:  addRole,
          ...(createInvite ? { action: "create_and_invite" } : {}),
        }),
      }));
      const j = await res.json();
      if (!res.ok) { setAddErr(j.error ?? "Failed to add member."); return; }
      // Upsert, not append — re-inviting/re-adding the same user (e.g. a
      // password-reset re-send) returns the same userId, and blindly
      // appending produced duplicate React keys for the same member.
      setMembers((p) => [
        ...p.filter((m) => m.userId !== j.userId),
        { userId: j.userId, email: j.email, role: j.role, joinedAt: new Date().toISOString() },
      ]);
      if (createInvite) {
        setAddOk(j.accountExisted
          ? "Existing account added — password-set link emailed to them."
          : "New account created — invite link emailed to them.");
      }
      setAddEmail(""); setAddRole("member");
    } finally { setAdding(false); }
  }

  // Derived — this list used to omit "family", so Family could not be set here.
  const TIERS: readonly string[] = TIER_ORDER;

  return (
    <div className="border-t border-white/8 pt-3">
      <button onClick={async () => { setShow((v) => !v); if (!show && !loaded) await load(); }} className="text-xs text-indigo-400 hover:text-indigo-300 transition">
        {show ? "▲ Hide members" : "▼ Manage members + licenses"}
      </button>
      {show && (
        <div className="mt-3 space-y-1.5">
          <form onSubmit={addMember} className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/8 bg-white/3 px-2 py-2">
            <input required type="email" value={addEmail} onChange={(e) => setAddEmail(e.target.value)}
              placeholder={createInvite ? "New user's email — creates account + emails invite…" : "Add existing user by email…"}
              disabled={adding}
              className="min-w-[160px] flex-1 rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-[11px] text-zinc-200 outline-none" />
            <select value={addRole} onChange={(e) => setAddRole(e.target.value)} disabled={adding}
              className="rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-[10px] text-zinc-300 outline-none">
              <option value="member">member</option>
              <option value="admin">admin</option>
              <option value="owner">owner</option>
            </select>
            <button type="submit" disabled={adding}
              className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[10px] text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-40">
              {adding ? "…" : createInvite ? "+ Create & Invite" : "+ Add"}
            </button>
            <label className="flex w-full items-center gap-1.5 text-[10px] text-zinc-400">
              <input type="checkbox" checked={createInvite} onChange={(e) => setCreateInvite(e.target.checked)} disabled={adding} />
              Create new account + email a password-set invite (for people who don&apos;t have an Imotara account yet)
            </label>
            {addErr && <p className="w-full text-[10px] text-rose-400">{addErr}</p>}
            {addOk && <p className="w-full text-[10px] text-emerald-400">{addOk}</p>}
          </form>
          {members.length === 0 && loaded && <p className="text-xs text-zinc-500">No members yet.</p>}
          {members.map((m) => (
            <div key={m.userId} className="rounded-xl border border-white/8 bg-white/3 px-3 py-2 space-y-1">
              <div className="flex items-center gap-2">
                <p className="text-xs text-zinc-200 truncate flex-1">{m.email}</p>
                {/* Role */}
                <select value={m.role} disabled={working === m.userId}
                  onChange={(e) => changeRole(m.userId, e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-[10px] text-zinc-300 outline-none">
                  <option value="owner">owner</option>
                  <option value="admin">admin</option>
                  <option value="member">member</option>
                </select>
                <button onClick={() => removeMember(m.userId)} disabled={working === m.userId}
                  className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-2 py-1 text-[10px] text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-40">
                  {working === m.userId ? "…" : "Remove"}
                </button>
              </div>
              {/* Per-member license tier override */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-zinc-600">License tier:</span>
                <select value={m.override_tier ?? "__org__"} disabled={working === m.userId}
                  onChange={(e) => changeTier(m.userId, e.target.value === "__org__" ? null : e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/20 px-2 py-0.5 text-[10px] text-zinc-300 outline-none">
                  <option value="__org__">Org default ({orgTier})</option>
                  {TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                {m.override_tier && <span className="text-[9px] text-amber-400">override active</span>}
              </div>
              {/* Account access — Supabase ban, not an instant session kill (see route comment) */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-zinc-600">Account access:</span>
                <button onClick={() => suspendAccess(m.userId, true)} disabled={working === m.userId}
                  className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40">
                  Suspend
                </button>
                <button onClick={() => suspendAccess(m.userId, false)} disabled={working === m.userId}
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-zinc-300 transition hover:bg-white/10 disabled:opacity-40">
                  Restore
                </button>
                <span className="text-[10px] text-zinc-700">·</span>
                <button onClick={() => resendPasswordLink(m.userId, m.email)} disabled={working === m.userId}
                  className="rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-2 py-0.5 text-[10px] text-indigo-300 transition hover:bg-indigo-500/20 disabled:opacity-40">
                  {working === m.userId ? "…" : "Resend password link"}
                </button>
                {resendMsg[m.userId] && (
                  <span className={`text-[10px] ${resendMsg[m.userId].includes("✓") ? "text-emerald-400" : "text-rose-400"}`}>
                    {resendMsg[m.userId]}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OrgAnalyticsPanel — super-admin aggregate-only usage view (WAU, avg session
// length, check-in rate). Deliberately no individual-member data — mirrors
// the same aggregate-only privacy line the org-admin-facing analytics tab
// already holds. Previously superadmin had zero usage visibility into any
// org anywhere in /admin.
// ─────────────────────────────────────────────────────────────────────────────

function OrgAnalyticsPanel({ orgId, token }: { orgId: string; token: string }) {
  interface Summary { totalEvents: number; uniqueDays: number; avgWAU: number; avgSessionMins: number }
  const [summary, setSummary] = useState<Summary | null>(null);
  const [days, setDays]       = useState(30);
  const [loading, setLoading] = useState(false);
  const [show, setShow]       = useState(false);

  async function load(d: number) {
    setLoading(true);
    const r = await fetch(`/api/admin/organizations/${orgId}/analytics?days=${d}`, adminFetchOpts(token));
    if (r.ok) setSummary((await r.json()).summary ?? null);
    setLoading(false);
  }

  return (
    <div className="border-t border-white/8 pt-3">
      <button onClick={async () => { setShow((v) => !v); if (!show) await load(days); }} className="text-xs text-indigo-400 hover:text-indigo-300 transition">
        {show ? "▲ Hide usage stats" : "▼ View aggregate usage stats"}
      </button>
      {show && (
        <div className="mt-3 space-y-2">
          <div className="flex gap-1.5">
            {[30, 90, 180].map((d) => (
              <button key={d} onClick={() => { setDays(d); void load(d); }}
                className={`rounded-lg border px-2.5 py-1 text-[10px] transition ${days === d ? "border-indigo-400/40 bg-indigo-500/15 text-indigo-300" : "border-white/10 bg-white/5 text-zinc-400 hover:text-zinc-200"}`}>
                {d}d
              </button>
            ))}
          </div>
          {loading ? (
            <div className="h-14 animate-pulse rounded-xl bg-white/5" />
          ) : summary ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Avg weekly active", value: summary.avgWAU },
                { label: "Avg session (min)",  value: summary.avgSessionMins },
                { label: "Active days",        value: summary.uniqueDays },
                { label: "Total events",       value: summary.totalEvents },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-xl border border-white/8 bg-white/3 px-3 py-2">
                  <p className="text-[10px] text-zinc-500">{label}</p>
                  <p className="text-sm font-semibold text-zinc-100">{value}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">No usage data yet.</p>
          )}
          <p className="text-[10px] text-zinc-600">Aggregate only — same privacy line as the org&apos;s own analytics tab. No individual member data.</p>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OrgAuditLogPanel — super-admin read-only view of an org's audit log.
// Previously only the org's own admins could see this (/org/dashboard/audit);
// superadmin had no equivalent view of NGO admin activity anywhere in /admin.
// ─────────────────────────────────────────────────────────────────────────────

function OrgAuditLogPanel({ orgId, token }: { orgId: string; token: string }) {
  interface AuditEntry {
    id: string; action: string; actor_email: string | null; actor_role: string | null;
    target_email: string | null; changes: Record<string, unknown> | null; notes: string | null; created_at: string;
  }
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loaded, setLoaded]   = useState(false);
  const [show, setShow]       = useState(false);

  async function load() {
    if (loaded) return;
    const r = await fetch(`/api/admin/organizations/${orgId}/audit?limit=25`, adminFetchOpts(token));
    if (r.ok) {
      const j = await r.json();
      setEntries(j.entries ?? []);
      setLoaded(true);
    }
  }

  return (
    <div className="border-t border-white/8 pt-3">
      <button onClick={async () => { setShow((v) => !v); if (!show && !loaded) await load(); }} className="text-xs text-indigo-400 hover:text-indigo-300 transition">
        {show ? "▲ Hide audit log" : "▼ View audit log"}
      </button>
      {show && (
        <div className="mt-3 space-y-1.5">
          {entries.length === 0 && loaded && <p className="text-xs text-zinc-500">No activity logged yet.</p>}
          {entries.map((e) => (
            <div key={e.id} className="rounded-xl border border-white/8 bg-white/3 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-200">{e.action.replace(/_/g, " ")}</span>
                <span className="text-[10px] text-zinc-600">{new Date(e.created_at).toLocaleString()}</span>
              </div>
              <p className="mt-0.5 text-[10px] text-zinc-500">
                {e.actor_email ?? "system"}{e.actor_role ? ` (${e.actor_role})` : ""}
                {e.target_email ? ` → ${e.target_email}` : ""}
              </p>
              {e.notes && <p className="mt-0.5 text-[10px] text-zinc-600">{e.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OrgVerificationPanel — super-admin reviews NGO/EDU verification submissions.
// Previously verification_status could only ever reach "pending_review" —
// nothing anywhere could set it to "approved"/"rejected". This closes that gap.
// ─────────────────────────────────────────────────────────────────────────────

function OrgVerificationPanel({ orgId, token }: { orgId: string; token: string }) {
  interface VerificationInfo {
    status:      string;
    docUrl:      string | null;
    docType:     string | null;
    note:        string | null;
    submittedAt: string | null;
    reviewedAt:  string | null;
    reviewNote:  string | null;
  }
  const [info, setInfo]         = useState<VerificationInfo | null>(null);
  const [loaded, setLoaded]     = useState(false);
  const [show, setShow]         = useState(false);
  const [working, setWorking]   = useState(false);
  const [reviewNote, setReviewNote] = useState("");

  async function load() {
    if (loaded) return;
    const r = await fetch(`/api/admin/organizations/${orgId}`, adminFetchOpts(token));
    if (r.ok) {
      const j = await r.json();
      const settings = (j.org?.org_settings ?? {}) as Record<string, unknown>;
      setInfo({
        status:      (settings.verification_status as string) ?? "unverified",
        docUrl:      (settings.verification_doc_url as string) ?? null,
        docType:     (settings.verification_doc_type as string) ?? null,
        note:        (settings.verification_note as string) ?? null,
        submittedAt: (settings.verification_submitted_at as string) ?? null,
        reviewedAt:  (settings.verification_reviewed_at as string) ?? null,
        reviewNote:  (settings.verification_review_note as string) ?? null,
      });
      setLoaded(true);
    }
  }

  async function decide(decision: "approved" | "rejected") {
    setWorking(true);
    try {
      const res = await fetch(`/api/admin/organizations/${orgId}`, adminFetchOpts(token, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verification_decision: decision, verification_review_note: reviewNote.trim() || null }),
      }));
      if (res.ok) {
        setInfo((p) => p ? { ...p, status: decision === "approved" ? "verified" : "rejected", reviewedAt: new Date().toISOString(), reviewNote: reviewNote.trim() || null } : p);
        setReviewNote("");
      }
    } finally { setWorking(false); }
  }

  const statusColors: Record<string, string> = {
    unverified:     "text-zinc-400 bg-zinc-500/10",
    pending_review: "text-amber-300 bg-amber-500/10",
    verified:       "text-emerald-300 bg-emerald-500/10",
    rejected:       "text-rose-400 bg-rose-500/10",
  };

  return (
    <div className="border-t border-white/8 pt-3">
      <button onClick={async () => { setShow((v) => !v); if (!show && !loaded) await load(); }} className="text-xs text-indigo-400 hover:text-indigo-300 transition">
        {show ? "▲ Hide verification" : "▼ NGO/EDU verification review"}
      </button>
      {show && info && (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusColors[info.status] ?? statusColors.unverified}`}>
              {info.status.replace("_", " ")}
            </span>
            {info.submittedAt && <span className="text-[10px] text-zinc-500">submitted {fmtDate(info.submittedAt)}</span>}
          </div>
          {info.docUrl ? (
            <a href={info.docUrl} target="_blank" rel="noopener noreferrer" className="block text-xs text-indigo-400 hover:text-indigo-300 truncate">
              📄 {info.docType ?? "verification document"} →
            </a>
          ) : (
            <p className="text-xs text-zinc-500">No document submitted yet.</p>
          )}
          {info.note && <p className="text-xs text-zinc-400">Org note: {info.note}</p>}
          {info.reviewedAt && (
            <p className="text-[10px] text-zinc-500">
              Reviewed {fmtDate(info.reviewedAt)}{info.reviewNote ? ` — ${info.reviewNote}` : ""}
            </p>
          )}
          {info.docUrl && info.status !== "verified" && info.status !== "rejected" && (
            <div className="space-y-1.5">
              <input value={reviewNote} onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Optional note (sent to the org owner)"
                className="w-full rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs text-zinc-200 outline-none" />
              <div className="flex gap-2">
                <button onClick={() => decide("approved")} disabled={working}
                  className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[10px] text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-40">
                  {working ? "…" : "✓ Approve"}
                </button>
                <button onClick={() => decide("rejected")} disabled={working}
                  className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-1 text-[10px] text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-40">
                  {working ? "…" : "✕ Reject"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OrgSsoPanel — company single sign-on (12 Nov 2026). The org saves its IdP metadata + domains
// (org dashboard ⇒ Settings); here Imotara's owner switches it ON or OFF. ⛔ Before activating,
// confirm the organisation really owns every domain listed — SSO takes over sign-in for it.
// ⇒ api/admin/organizations/[orgId]/sso · lib/auth/companySso.ts
function OrgSsoPanel({ orgId, token }: { orgId: string; token: string }) {
  const [saml, setSaml] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg]   = useState("");
  const [confirmOwn, setConfirmOwn] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/organizations/${orgId}`, adminFetchOpts(token));
    const j = await r.json().catch(() => ({}));
    const settings = (j.org?.org_settings ?? {}) as Record<string, unknown>;
    setSaml((settings.saml ?? null) as Record<string, unknown> | null);
  }, [orgId, token]);
  useEffect(() => { void load(); }, [load]);

  async function act(method: "POST" | "DELETE") {
    setBusy(true); setMsg("");
    const r = await fetch(`/api/admin/organizations/${orgId}/sso`, adminFetchOpts(token, { method }));
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? (method === "POST" ? "Single sign-on is ON for these domains." : "Single sign-on is OFF.") : (j.error ?? "Failed."));
    setConfirmOwn(false);
    void load();
  }

  if (!saml) return null;
  const domains = Array.isArray(saml.domains) ? (saml.domains as string[]) : [];
  const status = String(saml.status ?? "—");
  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3 space-y-2">
      <p className="text-xs font-medium text-zinc-300">Single sign-on (SAML) — <span className={status === "active" ? "text-emerald-300" : status === "pending" ? "text-amber-300" : "text-zinc-400"}>{status}</span></p>
      <p className="text-[11px] text-zinc-400">Domains: {domains.join(", ") || "—"}</p>
      <p className="truncate text-[11px] text-zinc-500">Metadata: {(saml.metadata_url as string) || (saml.metadata_xml ? "XML pasted" : "—")}</p>
      {status !== "active" && (
        <label className="flex items-start gap-2 text-[11px] text-zinc-300">
          <input type="checkbox" checked={confirmOwn} onChange={(e) => setConfirmOwn(e.target.checked)} className="mt-0.5" />
          I have checked that this organisation owns {domains.length === 1 ? "this domain" : "all these domains"} (e.g. their website / an email from that domain).
        </label>
      )}
      <div className="flex gap-2">
        {status !== "active" && (
          <button disabled={busy || !confirmOwn || domains.length === 0} onClick={() => void act("POST")} className="rounded-lg bg-emerald-600/80 px-3 py-1.5 text-xs text-white disabled:opacity-40">
            {busy ? "Working…" : "Activate SSO"}
          </button>
        )}
        {(status === "active" || !!saml.provider_id) && (
          <button disabled={busy} onClick={() => void act("DELETE")} className="rounded-lg border border-rose-400/40 px-3 py-1.5 text-xs text-rose-300 disabled:opacity-40">
            Turn off SSO
          </button>
        )}
      </div>
      {msg && <p className="text-[11px] text-zinc-300">{msg}</p>}
    </div>
  );
}

// OrgInvoicesPanel — #132 F (12 Nov 2026): hand-written invoices for an org that pays by
// bank transfer / UPI (a pilot becoming paid). ⇒ lib/imotara/manualInvoice.ts
// ─────────────────────────────────────────────────────────────────────────────

function OrgInvoicesPanel({ orgId, token }: { orgId: string; token: string }) {
  interface Inv { id:string; invoice_number:string; description:string; amount_paise:number; status:string; payment_gateway:string; issued_at:string }
  const [list, setList]       = useState<Inv[]>([]);
  const [show, setShow]       = useState(false);
  const [loaded, setLoaded]   = useState(false);
  const [saving, setSaving]   = useState(false);
  const [desc, setDesc]       = useState("Imotara organisation licence");
  const [amount, setAmount]   = useState("");
  const [pStart, setPStart]   = useState("");
  const [pEnd, setPEnd]       = useState("");
  const [paid, setPaid]       = useState(false);
  const [ref, setRef]         = useState("");
  const [msg, setMsg]         = useState("");
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payRef, setPayRef]     = useState("");

  async function load() {
    const r = await fetch(`/api/admin/organizations/${orgId}/invoices`, adminFetchOpts(token));
    if (r.ok) { setList((await r.json()).invoices ?? []); setLoaded(true); }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setMsg("");
    const r = await fetch(`/api/admin/organizations/${orgId}/invoices`, adminFetchOpts(token, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: desc, amount_inr: Number(amount), status: paid ? "paid" : "due", reference: ref || undefined, period_start: pStart || undefined, period_end: pEnd || undefined }),
    }));
    setSaving(false);
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setList((l) => [j.invoice, ...l]); setMsg(`✓ ${j.invoice.invoice_number} issued to the org owner (they see it in Settings → Invoices)`); setAmount(""); setRef(""); }
    else setMsg(j.error ?? "Failed");
  }

  async function markPaid(id: string) {
    const reference = payRef.trim();
    if (!reference) { setMsg("Enter the bank / UPI reference first."); return; }
    const r = await fetch(`/api/admin/organizations/${orgId}/invoices`, adminFetchOpts(token, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invoiceId: id, reference }),
    }));
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setList((l) => l.map((x) => x.id === id ? j.invoice : x)); setPayingId(null); setPayRef(""); } else setMsg(j.error ?? "Failed");
  }

  async function view(id: string) {
    const r = await fetch(`/api/admin/organizations/${orgId}/invoices?view=${id}`, adminFetchOpts(token));
    if (!r.ok) { setMsg("Could not open the invoice."); return; }
    const url = URL.createObjectURL(new Blob([await r.text()], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
  }

  const inCls = "rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs text-zinc-100 outline-none";

  return (
    <div className="border-t border-white/8 pt-3 mt-2">
      <button onClick={async () => { setShow((v) => !v); if (!show && !loaded) await load(); }} className="text-xs text-sky-400 hover:text-sky-300 transition">
        {show ? "▲ Hide invoices" : "▼ Invoices (bank transfer / UPI)"}
      </button>
      {show && (
        <div className="mt-3 space-y-3">
          <form onSubmit={create} className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-3 space-y-2">
            <p className="text-xs font-medium text-sky-300">Write an invoice for this organisation</p>
            <div className="flex flex-wrap gap-2">
              <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What it is for" className={`${inCls} flex-1 min-w-[12rem]`} />
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="₹ amount" className={`${inCls} w-28`} />
              <input type="date" value={pStart} onChange={(e) => setPStart(e.target.value)} title="Period from" className={inCls} />
              <input type="date" value={pEnd} onChange={(e) => setPEnd(e.target.value)} title="Period to" className={inCls} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-zinc-300"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> Already paid</label>
              {paid && <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Bank / UPI reference" className={`${inCls} flex-1`} />}
              <button type="submit" disabled={saving} className="rounded-lg bg-sky-500/70 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50">{saving ? "Saving…" : "Issue invoice"}</button>
            </div>
            <p className="text-[10px] text-zinc-500">No GST is added — M/S IMOTARA is not GST-registered. Issued to the org owner.</p>
          </form>
          {msg && <p className="text-xs text-zinc-300">{msg}</p>}
          {loaded && list.length === 0 && <p className="text-xs text-zinc-500">No invoices for this organisation yet.</p>}
          {list.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/8 px-3 py-2 text-xs">
              <span className="text-zinc-200">{i.invoice_number} · {i.description}</span>
              <span className="text-zinc-400">₹{(i.amount_paise / 100).toLocaleString("en-IN")} · {fmtDate(i.issued_at)}</span>
              <span className={i.status === "paid" ? "text-emerald-400" : i.status === "due" ? "text-amber-400" : "text-zinc-400"}>{i.status}</span>
              <span className="flex gap-2">
                <button onClick={() => void view(i.id)} className="text-sky-400 hover:underline">View</button>
                {i.status === "due" && i.payment_gateway === "manual" && payingId !== i.id && <button onClick={() => { setPayingId(i.id); setPayRef(""); }} className="text-emerald-400 hover:underline">Mark paid</button>}
              </span>
              {payingId === i.id && (
                <span className="flex w-full gap-2">
                  <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="Bank / UPI reference" className={`${inCls} flex-1`} />
                  <button onClick={() => void markPaid(i.id)} className="rounded-lg bg-emerald-500/70 px-3 py-1 text-xs text-white">Save as paid</button>
                  <button onClick={() => setPayingId(null)} className="text-xs text-zinc-400">Cancel</button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OrgPoolsPanel — super-admin issues license pools to an org
// ─────────────────────────────────────────────────────────────────────────────

function OrgPoolsPanel({ orgId, token }: { orgId: string; token: string }) {
  interface Pool { id:string; tier:string; quantity_total:number; quantity_used:number; label:string|null; expires_at:string|null; active:boolean }
  const [pools, setPools]   = useState<Pool[]>([]);
  const [show, setShow]     = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tier, setTier]     = useState("plus");
  const [qty, setQty]       = useState("10");
  const [label, setLabel]   = useState("");
  const [exp, setExp]       = useState("");
  const [notes, setNotes]   = useState("");
  const [msg, setMsg]       = useState("");

  async function load() {
    if (loaded) return;
    const r = await fetch(`/api/admin/organizations/${orgId}/pools`, adminFetchOpts(token));
    if (r.ok) { setPools((await r.json()).pools ?? []); setLoaded(true); }
  }

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setMsg("");
    const r = await fetch(`/api/admin/organizations/${orgId}/pools`, adminFetchOpts(token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tier, quantity: Number(qty), label: label||undefined, expires_at: exp||undefined, notes: notes||undefined }),
    }));
    setSaving(false);
    if (r.ok) {
      const j = await r.json();
      setPools((p) => [j.pool, ...p]);
      setMsg(`✓ Issued ${qty} ${tier} licenses`);
      setQty("10"); setLabel(""); setExp(""); setNotes("");
    } else {
      setMsg((await r.json().catch(()=>({}))).error ?? "Failed");
    }
  }

  async function handleToggle(poolId: string, active: boolean) {
    await fetch(`/api/admin/organizations/${orgId}/pools?poolId=${poolId}`, adminFetchOpts(token, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    }));
    setPools((p) => p.map((x) => x.id === poolId ? { ...x, active } : x));
  }

  const inCls = "rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs text-zinc-100 outline-none";

  return (
    <div className="border-t border-white/8 pt-3 mt-2">
      <button onClick={async () => { setShow((v) => !v); if (!show && !loaded) await load(); }} className="text-xs text-amber-400 hover:text-amber-300 transition">
        {show ? "▲ Hide license pools" : "▼ Manage license pools"}
      </button>
      {show && (
        <div className="mt-3 space-y-3">
          {/* Issue form */}
          <form onSubmit={handleIssue} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 space-y-2">
            <p className="text-xs font-medium text-amber-300">Issue license pool to this org</p>
            <div className="flex flex-wrap gap-2">
              <select value={tier} onChange={(e) => setTier(e.target.value)} className={inCls}>
                {TIER_ORDER.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className={`${inCls} w-20`} />
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (optional)" className={`${inCls} flex-1`} />
              <input type="date" value={exp} onChange={(e) => setExp(e.target.value)} className={inCls} />
            </div>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal notes (optional)" className={`${inCls} w-full`} />
            {msg && <p className={`text-[11px] ${msg.startsWith("✓") ? "text-emerald-400" : "text-rose-400"}`}>{msg}</p>}
            <button type="submit" disabled={saving} className="rounded-lg bg-amber-500/80 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-amber-500 disabled:opacity-50">
              {saving ? "Issuing…" : "Issue pool"}
            </button>
          </form>

          {/* Pool list */}
          {pools.length === 0 && loaded && <p className="text-xs text-zinc-500">No license pools yet.</p>}
          {pools.map((p) => (
            <div key={p.id} className={`flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 px-3 py-2 ${!p.active ? "opacity-50" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-zinc-200 capitalize">{p.tier} · {p.quantity_used}/{p.quantity_total} assigned</p>
                <p className="text-[10px] text-zinc-500">{p.label ?? "No label"}{p.expires_at ? ` · exp ${fmtDate(p.expires_at)}` : ""}</p>
              </div>
              <div className="flex-shrink-0">
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/8">
                  <div className="h-full bg-amber-400/70 rounded-full" style={{ width: `${Math.round(p.quantity_used/Math.max(p.quantity_total,1)*100)}%` }} />
                </div>
              </div>
              <button onClick={() => handleToggle(p.id, !p.active)} className="text-[10px] text-zinc-500 hover:text-zinc-300 transition shrink-0">
                {p.active ? "Deactivate" : "Activate"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OrganizationsSection
// ─────────────────────────────────────────────────────────────────────────────

interface OrgRow {
  orgId: string; name: string; slug: string; billingType: string;
  tier: string; status: string; seatsPurchased: number; seatsUsed: number;
  ownerEmail: string | null; expiresAt: string | null; createdAt: string; memberCount: number;
  familySeats?: boolean;
}

const BILLING_COLORS: Record<string, string> = {
  commercial: "text-indigo-300 bg-indigo-500/15",
  ngo:        "text-emerald-300 bg-emerald-500/15",
  edu:        "text-teal-300 bg-teal-500/15",
  govt:       "text-amber-300 bg-amber-500/15",
};

const STATUS_COLORS: Record<string, string> = {
  active:    "text-emerald-300 bg-emerald-500/15",
  pending:   "text-amber-300 bg-amber-500/15",
  suspended: "text-rose-300 bg-rose-500/15",
  cancelled: "text-zinc-400 bg-zinc-500/10",
};

function OrgBadge({ label, colors }: { label: string; colors: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-white/10 ${colors}`}>{label}</span>;
}

function OrganizationsSection({ token, myRole }: { token: string; myRole: string | null }) {
  const [orgs, setOrgs]               = useState<OrgRow[]>([]);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState("");
  const [createWarning, setCreateWarning] = useState("");
  const [search, setSearch]           = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [expandedId, setExpandedId]   = useState<string | null>(null);
  const [showCreate, setShowCreate]   = useState(false);
  const [saving, setSaving]           = useState(false);

  // Edit state for the expanded org
  const [editFields, setEditFields] = useState<Record<string, string>>({});

  // Create form state
  const [createForm, setCreateForm] = useState({
    name: "", slug: "", billing_type: "commercial", tier: "enterprise",
    status: "pending", seats_purchased: "10", expires_at: "", notes: "", owner_email: "",
  });

  const fetchOrgs = useCallback(async (q: string, s: string) => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ limit: "30" });
      if (q) params.set("search", q);
      if (s) params.set("status", s);
      const res = await fetch(`/api/admin/organizations?${params}`, adminFetchOpts(token));
      if (!res.ok) { setError("Failed to load organizations."); return; }
      setOrgs((await res.json()).orgs ?? []);
    } catch { setError("Network error."); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { void fetchOrgs(search, statusFilter); }, [fetchOrgs, search, statusFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setCreateWarning("");
    try {
      const res = await fetch("/api/admin/organizations", {
        method: "POST", headers: { "Content-Type": "application/json", ...(token.startsWith("session:") ? {} : { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify({ ...createForm, seats_purchased: Number(createForm.seats_purchased), expires_at: createForm.expires_at || null }),
      });
      const j = await res.json();
      if (!res.ok) { setError(j.error ?? "Create failed."); return; }
      if (j.ownerProvisioned === false) {
        setCreateWarning(
          `Org created, but "${createForm.owner_email}" wasn't fully provisioned as owner yet (${j.ownerProvisionError ?? "unknown error"}). ` +
          `This usually means the org is still "pending" with no seats — activate it, then use "Add member by email" or "Resend password link" on this org to finish setting them up.`
        );
      }
      setShowCreate(false);
      setCreateForm({ name: "", slug: "", billing_type: "commercial", tier: "enterprise", status: "pending", seats_purchased: "10", expires_at: "", notes: "", owner_email: "" });
      void fetchOrgs(search, statusFilter);
    } finally { setSaving(false); }
  }

  async function handleSave(orgId: string) {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      Object.entries(editFields).forEach(([k, v]) => {
        payload[k] = k === "seats_purchased" ? Number(v) : (v === "" ? null : v);
      });
      const res = await fetch(`/api/admin/organizations/${orgId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", ...(token.startsWith("session:") ? {} : { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify(payload),
      });
      if (!res.ok) { setError((await res.json()).error ?? "Save failed."); return; }
      void fetchOrgs(search, statusFilter);
      setExpandedId(null); setEditFields({});
    } finally { setSaving(false); }
  }

  const inputCls = "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50";
  const labelCls = "block text-[11px] text-zinc-400 mb-1";

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={(e) => { e.preventDefault(); setSearch(searchInput); }} className="flex flex-1 gap-2">
          <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, slug, or owner email…"
            className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-indigo-400/50" />
          <button type="submit" className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-300 transition hover:bg-white/10">Search</button>
          {searchInput && (
            <button type="button" onClick={() => { setSearch(""); setSearchInput(""); }}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-500 transition hover:text-zinc-300">✕</button>
          )}
        </form>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-300 outline-none">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button onClick={() => setShowCreate((v) => !v)}
          className="rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-4 py-2 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/25">
          {showCreate ? "✕ Cancel" : "+ New Org"}
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-indigo-400/20 bg-indigo-500/5 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-indigo-200">Create Organization</p>
            {/* #132 F: one click fills a free 30-day pilot — active now, ends by itself ⇒ lib/imotara/orgPilot.ts */}
            <button type="button"
              onClick={() => { const w = pilotWindow(); setCreateForm((p) => ({ ...p, billing_type: "ngo", status: "active", expires_at: w.end, notes: p.notes ? `${pilotNote(w)}\n${p.notes}` : pilotNote(w) })); }}
              className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20">
              Free {PILOT_DAYS}-day pilot
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {[
              { key: "name",        label: "Name *",        placeholder: "Acme Corp" },
              { key: "slug",        label: "Slug *",        placeholder: "acme-corp" },
              { key: "owner_email", label: "Owner email",   placeholder: "admin@acme.com" },
            ].map(({ key, label, placeholder }) => (
              <label key={key}>
                <span className={labelCls}>{label}</span>
                <input required={key === "name" || key === "slug"} value={(createForm as Record<string,string>)[key]}
                  onChange={(e) => setCreateForm((p) => ({ ...p, [key]: e.target.value }))}
                  placeholder={placeholder} className={inputCls} />
              </label>
            ))}
            <label>
              <span className={labelCls}>Type</span>
              <select value={createForm.billing_type} onChange={(e) => setCreateForm((p) => ({ ...p, billing_type: e.target.value }))} className={inputCls}>
                {["commercial","ngo","edu","govt"].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label>
              <span className={labelCls}>Tier</span>
              <select value={createForm.tier} onChange={(e) => setCreateForm((p) => ({ ...p, tier: e.target.value }))} className={inputCls}>
                {["plus","edu","enterprise"].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label>
              <span className={labelCls}>Status</span>
              <select value={createForm.status} onChange={(e) => setCreateForm((p) => ({ ...p, status: e.target.value }))} className={inputCls}>
                {["pending","active"].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label>
              <span className={labelCls}>Seats</span>
              <input type="number" min={1} value={createForm.seats_purchased}
                onChange={(e) => setCreateForm((p) => ({ ...p, seats_purchased: e.target.value }))} className={inputCls} />
            </label>
            <label>
              <span className={labelCls}>Expires at</span>
              <input type="date" value={createForm.expires_at}
                onChange={(e) => setCreateForm((p) => ({ ...p, expires_at: e.target.value }))} className={inputCls} />
            </label>
          </div>
          <label>
            <span className={labelCls}>Internal notes</span>
            <textarea rows={2} value={createForm.notes}
              onChange={(e) => setCreateForm((p) => ({ ...p, notes: e.target.value }))}
              className={`${inputCls} resize-none`} placeholder="Billing contact, discount reason, etc." />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={saving}
              className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
              {saving ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-sm text-rose-400">{error}</p>}
      {createWarning && <p className="text-sm text-amber-400">⚠️ {createWarning}</p>}

      {/* Org list */}
      {loading ? (
        <div className="space-y-3">{[1,2,3].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-white/5" />)}</div>
      ) : orgs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
          <p className="text-2xl">🏢</p>
          <p className="mt-2 text-sm text-zinc-500">No organizations yet. Create one above.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {orgs.map((org) => {
            const isOpen = expandedId === org.orgId;
            return (
              <div key={org.orgId} className="rounded-2xl border border-white/8 bg-white/5 overflow-hidden">
                {/* Summary row */}
                <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-100">{org.name}</p>
                    <p className="text-[11px] text-zinc-500">{org.slug} · {org.ownerEmail ?? "no owner"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <OrgBadge label={org.billingType} colors={BILLING_COLORS[org.billingType] ?? "text-zinc-400 bg-zinc-500/10"} />
                    <OrgBadge label={org.tier}        colors={tierBadge(org.tier)} />
                    <OrgBadge label={org.status}      colors={STATUS_COLORS[org.status] ?? "text-zinc-400 bg-zinc-500/10"} />
                    <span className="text-[11px] text-zinc-500">{org.seatsUsed}/{org.seatsPurchased} seats · {org.memberCount} members</span>
                    {org.expiresAt && <span className="text-[11px] text-zinc-500">exp {fmtDate(org.expiresAt)}</span>}
                  </div>
                  <button onClick={() => {
                    setExpandedId(isOpen ? null : org.orgId);
                    setEditFields({
                      name: org.name, billing_type: org.billingType, tier: org.tier,
                      status: org.status, seats_purchased: String(org.seatsPurchased),
                      expires_at: org.expiresAt ? org.expiresAt.split("T")[0] : "",
                      notes: "",
                      family_seats: org.familySeats ? "on" : "off",
                    });
                  }} className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-400 transition hover:text-zinc-200">
                    {isOpen ? "Close" : "Edit"}
                  </button>
                </div>

                {/* Edit panel */}
                {isOpen && (
                  <div className="border-t border-white/8 px-4 py-4 space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {[
                        { key: "name",            label: "Name",    type: "text" },
                        { key: "seats_purchased", label: "Seats",   type: "number" },
                        { key: "expires_at",      label: "Expires", type: "date" },
                      ].map(({ key, label, type }) => (
                        <label key={key}>
                          <span className={labelCls}>{label}</span>
                          <input type={type} value={editFields[key] ?? ""}
                            onChange={(e) => setEditFields((p) => ({ ...p, [key]: e.target.value }))}
                            className={inputCls} />
                        </label>
                      ))}
                      {[
                        { key: "billing_type", label: "Type",   opts: ["commercial","ngo","edu","govt"] },
                        { key: "tier",         label: "Tier",   opts: ["plus","edu","enterprise"] },
                        { key: "status",       label: "Status", opts: ["pending","active","suspended","cancelled"] },
                        // #309 ⑦ old-age homes only: a resident's linked relative takes a seat and the home sees the name.
                        { key: "family_seats", label: "Family of residents take a seat (old-age homes)", opts: ["off","on"] },
                      ].map(({ key, label, opts }) => (
                        <label key={key}>
                          <span className={labelCls}>{label}</span>
                          <select value={editFields[key] ?? ""}
                            onChange={(e) => setEditFields((p) => ({ ...p, [key]: e.target.value }))}
                            className={inputCls}>
                            {opts.map((v) => <option key={v} value={v}>{v}</option>)}
                          </select>
                        </label>
                      ))}
                    </div>
                    <label>
                      <span className={labelCls}>Internal notes</span>
                      <textarea rows={2} value={editFields.notes ?? ""}
                        onChange={(e) => setEditFields((p) => ({ ...p, notes: e.target.value }))}
                        className={`${inputCls} resize-none`} placeholder="Add a note…" />
                    </label>
                    <div className="flex gap-2">
                      <button onClick={() => handleSave(org.orgId)} disabled={saving}
                        className="rounded-xl bg-indigo-500/80 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
                        {saving ? "Saving…" : "Save changes"}
                      </button>
                      <button onClick={() => { setExpandedId(null); setEditFields({}); }}
                        className="rounded-xl border border-white/10 px-4 py-1.5 text-xs text-zinc-400 transition hover:text-zinc-200">
                        Cancel
                      </button>
                    </div>
                    {/* Member management */}
                    <OrgMembersPanel orgId={org.orgId} token={token} />
                    {/* License pool issuance */}
                    <OrgPoolsPanel orgId={org.orgId} token={token} />
                    <OrgInvoicesPanel orgId={org.orgId} token={token} />
                    <OrgSsoPanel orgId={org.orgId} token={token} />
                    {/* NGO/EDU verification review */}
                    <OrgVerificationPanel orgId={org.orgId} token={token} />
                    {/* Aggregate usage stats (read-only, no individual data) */}
                    <OrgAnalyticsPanel orgId={org.orgId} token={token} />
                    {/* Audit log (read-only) */}
                    <OrgAuditLogPanel orgId={org.orgId} token={token} />
                    {/* Delete org — Imotara owner role only */}
                    {myRole === "owner" && (
                      <OrgDangerZonePanel
                        orgId={org.orgId} orgName={org.name} token={token}
                        onDeleted={() => { setExpandedId(null); void fetchOrgs(search, statusFilter); }}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OrgDangerZonePanel — Imotara owner role only, permanently delete an org
// ─────────────────────────────────────────────────────────────────────────────

function OrgDangerZonePanel({
  orgId, orgName, token, onDeleted,
}: { orgId: string; orgName: string; token: string; onDeleted: () => void }) {
  const [confirmName, setConfirmName] = useState("");
  const [deleting, setDeleting]       = useState(false);
  const [error, setError]             = useState("");

  async function handleDelete() {
    if (!confirm(`Permanently delete "${orgName}"? This cannot be undone.`)) return;
    setDeleting(true); setError("");
    try {
      const res = await fetch(`/api/admin/organizations/${orgId}`, adminFetchOpts(token, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName }),
      }));
      const j = await res.json();
      if (!res.ok) { setError(j.error ?? "Delete failed."); return; }
      onDeleted();
    } finally { setDeleting(false); }
  }

  return (
    <div className="border-t border-rose-500/20 pt-3">
      <p className="text-xs font-semibold text-rose-300">Danger zone — owner only</p>
      <p className="mt-1 text-[11px] text-zinc-500">
        Permanently deletes this org: all members, license pools, API keys, invites, cohorts, and audit history. Member licenses reset to free. This cannot be undone.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input value={confirmName} onChange={(e) => setConfirmName(e.target.value)}
          placeholder={`Type "${orgName}" to confirm`}
          className="rounded-xl border border-rose-500/20 bg-black/20 px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-rose-500/50" />
        <button onClick={handleDelete} disabled={deleting || confirmName !== orgName}
          className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-40">
          {deleting ? "Deleting…" : "Permanently delete organisation"}
        </button>
      </div>
      {error && <p className="mt-1.5 text-[11px] text-rose-400">{error}</p>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SuperAdminsSection
// ─────────────────────────────────────────────────────────────────────────────

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "12+ chars",   ok: password.length >= 12 },
    { label: "Uppercase",   ok: /[A-Z]/.test(password) },
    { label: "Number",      ok: /[0-9]/.test(password) },
    { label: "Special (!@#…)", ok: /[!@#$%^&*()\-_=+]/.test(password) },
  ];
  if (!password) return null;
  return (
    <div className="flex flex-wrap gap-1.5 mt-1">
      {checks.map((c) => (
        <span key={c.label} className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${c.ok ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-400"}`}>
          {c.ok ? "✓" : "✗"} {c.label}
        </span>
      ))}
    </div>
  );
}

function SuperAdminsSection({ token }: { token: string }) {
  interface SuperAdmin {
    id: string; email: string; name: string; role: string; active: boolean;
    last_login_at: string | null; created_at: string;
    failed_attempts?: number; locked_until?: string | null;
    totp_enabled?: boolean;
  }
  interface Session { id: string; ip_address: string|null; user_agent: string|null; created_at: string; expires_at: string; isCurrent: boolean }

  const [admins, setAdmins]       = useState<SuperAdmin[]>([]);
  const [sessions, setSessions]   = useState<Session[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState("");
  const [saving, setSaving]       = useState(false);
  const [newEmail, setNewEmail]   = useState("");
  const [newName, setNewName]     = useState("");
  const [newPwd, setNewPwd]       = useState("");
  const [newRole, setNewRole]     = useState("admin");
  const [msg, setMsg]             = useState("");
  const [showSessions, setShowSessions] = useState(false);
  const [revokingSession, setRevokingSession] = useState<string|null>(null);

  // 2FA state
  const [show2FA, setShow2FA]             = useState(false);
  const [twoFASecret, setTwoFASecret]     = useState("");
  const [twoFAQR, setTwoFAQR]             = useState("");
  const [twoFACode, setTwoFACode]         = useState("");
  const [twoFALoading, setTwoFALoading]   = useState(false);
  const [twoFAMsg, setTwoFAMsg]           = useState("");
  const [twoFAErr, setTwoFAErr]           = useState("");
  const [backupCodes, setBackupCodes]     = useState<string[]>([]);
  const [disableCode, setDisableCode]     = useState("");
  const [myAdmin, setMyAdmin]             = useState<SuperAdmin | null>(null);

  // Legacy key status
  // 🔴 ALWAYS FALSE SINCE 16 Oct 2026 — ADMIN_SECRET was deleted from Vercel
  // and all three auth helpers fail closed without it, so no token can now be
  // anything but a session. Kept as a guard, not as a feature: if a future
  // change ever revives a non-session token, the banner says so instead of
  // quietly reassuring the operator.
  const legacyKeyActive = !token.startsWith("session:");

  // Declared before fetchAdmins, which calls it.
  async function refreshMyAdmin() {
    const r = await fetch("/api/admin/auth/me", { credentials: "same-origin" });
    if (r.ok) {
      const d = await r.json();
      if (d.admin) setMyAdmin(d.admin as SuperAdmin);
    }
  }

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/super-admins", adminFetchOpts(token));
      if (!r.ok) { setError("Not authorized or no super-admin accounts yet."); return; }
      const list: SuperAdmin[] = (await r.json()).admins ?? [];
      setAdmins(list);
      void refreshMyAdmin();
    } catch { setError("Network error."); }
    finally { setLoading(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const fetchSessions = useCallback(async () => {
    const r = await fetch("/api/admin/auth/sessions", adminFetchOpts(token));
    if (r.ok) setSessions((await r.json()).sessions ?? []);
  }, [token]);

  useEffect(() => { void fetchAdmins(); }, [fetchAdmins]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setMsg(""); setError("");
    const r = await fetch("/api/admin/super-admins", adminFetchOpts(token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newEmail, name: newName, password: newPwd, role: newRole }),
    }));
    const j = await r.json();
    setSaving(false);
    if (!r.ok) { setError(j.error ?? "Failed"); return; }
    setMsg(`✓ ${j.admin.name} added as ${j.admin.role}`);
    setNewEmail(""); setNewName(""); setNewPwd(""); setNewRole("admin");
    void fetchAdmins();
  }

  async function handleResetPwd(id: string, name: string) {
    const pwd = prompt(`New password for ${name}\n\nRequirements: 12+ chars, uppercase, number, special char (!@#$%^&*)`);
    if (!pwd) return;
    const r = await fetch(`/api/admin/super-admins/${id}`, adminFetchOpts(token, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pwd }),
    }));
    const j = await r.json();
    if (r.ok) { alert("Password updated successfully."); }
    else { alert(`Failed: ${j.error ?? "Unknown error"}`); }
  }

  async function handleUnlock(id: string, name: string) {
    if (!confirm(`Unlock ${name}'s account?`)) return;
    const r = await fetch(`/api/admin/super-admins/${id}/unlock`, adminFetchOpts(token, { method: "POST" }));
    if (r.ok) { setMsg(`✓ ${name}'s account unlocked`); void fetchAdmins(); }
  }

  async function handleDeactivate(id: string) {
    if (!confirm("Deactivate this admin? They will lose all access immediately.")) return;
    const r = await fetch(`/api/admin/super-admins/${id}`, adminFetchOpts(token, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: false }),
    }));
    if (r.ok) void fetchAdmins(); else alert("Failed to deactivate.");
  }

  async function handleActivate(id: string, name: string) {
    if (!confirm(`Reactivate ${name}'s account? They will regain access immediately.`)) return;
    const r = await fetch(`/api/admin/super-admins/${id}`, adminFetchOpts(token, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: true }),
    }));
    if (r.ok) void fetchAdmins(); else alert("Failed to reactivate.");
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Permanently delete ${name}'s admin account? This cannot be undone. (Their login/action history is kept separately and is not affected.)`)) return;
    const r = await fetch(`/api/admin/super-admins/${id}`, adminFetchOpts(token, { method: "DELETE" }));
    if (r.ok) void fetchAdmins(); else alert("Failed to delete.");
  }

  async function handleRevokeSession(sessionId: string, isCurrent: boolean) {
    if (isCurrent && !confirm("Revoking your current session will sign you out. Continue?")) return;
    setRevokingSession(sessionId);
    await fetch(`/api/admin/auth/sessions?sessionId=${sessionId}`, adminFetchOpts(token, { method: "DELETE" }));
    setRevokingSession(null);
    if (isCurrent) { window.location.reload(); }
    else { void fetchSessions(); }
  }

  async function handleRevokeAllOther() {
    if (!confirm("Revoke all other sessions? Only your current session will remain.")) return;
    await fetch("/api/admin/auth/sessions?all=true", adminFetchOpts(token, { method: "DELETE" }));
    void fetchSessions();
    setMsg("✓ All other sessions revoked");
  }

  async function handle2FASetup() {
    setTwoFALoading(true); setTwoFAErr(""); setTwoFAMsg(""); setBackupCodes([]);
    const r = await fetch("/api/admin/auth/2fa/setup", adminFetchOpts(token, { method: "POST" }));
    const j = await r.json();
    setTwoFALoading(false);
    if (!r.ok) { setTwoFAErr(j.error ?? "Setup failed"); return; }
    setTwoFASecret(j.secret); setTwoFAQR(j.qrDataUrl); setTwoFACode("");
  }

  async function handle2FAVerify() {
    setTwoFALoading(true); setTwoFAErr(""); setTwoFAMsg("");
    const r = await fetch("/api/admin/auth/2fa/verify", adminFetchOpts(token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: twoFACode }),
    }));
    const j = await r.json();
    setTwoFALoading(false);
    if (!r.ok) { setTwoFAErr(j.error ?? "Verification failed"); return; }
    if (j.backupCodes) setBackupCodes(j.backupCodes);
    setTwoFAMsg("✓ 2FA enabled! Save your backup codes below.");
    setTwoFAQR(""); setTwoFASecret(""); setTwoFACode("");
    void fetchAdmins();
  }

  async function handle2FADisable() {
    if (!disableCode || !/^\d{6}$/.test(disableCode)) { setTwoFAErr("Enter your 6-digit code to disable 2FA"); return; }
    if (!confirm("Disable 2FA on your account?")) return;
    setTwoFALoading(true); setTwoFAErr(""); setTwoFAMsg("");
    const r = await fetch("/api/admin/auth/2fa/disable", adminFetchOpts(token, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: disableCode }),
    }));
    const j = await r.json();
    setTwoFALoading(false);
    if (!r.ok) { setTwoFAErr(j.error ?? "Failed to disable 2FA"); return; }
    setTwoFAMsg("2FA disabled."); setDisableCode(""); setBackupCodes([]);
    void fetchAdmins();
  }

  const inputCls = "rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50";

  return (
    <div className="space-y-6">

      {/* Security status banner */}
      <div className={`rounded-2xl border px-4 py-3 text-xs space-y-1 ${legacyKeyActive ? "border-amber-500/25 bg-amber-500/8" : "border-emerald-500/25 bg-emerald-500/8"}`}>
        <p className="font-semibold text-zinc-300">Security status</p>
        <p className={legacyKeyActive ? "text-amber-300" : "text-emerald-300"}>
          {legacyKeyActive
            ? "⚠ You are logged in via legacy secret key. That path no longer exists — sign out and sign in with email and password."
            : "✓ Logged in via secure email/password session. There is no secret-key fallback: ADMIN_SECRET was deleted from Vercel on 16 Oct 2026, so email/password is the only way in."}
        </p>
        <p className="text-zinc-500">Password policy: 12+ chars · 1 uppercase · 1 number · 1 special character. Accounts lock for 15 minutes after 5 failed attempts.</p>
      </div>

      {/* Add new admin */}
      <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
        <p className="text-sm font-medium text-zinc-300">Add super-admin</p>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full name" className={`${inputCls} w-full`} />
            <input required type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email" className={`${inputCls} w-full`} />
            <div className="sm:col-span-2">
              <input required type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)}
                placeholder="Password (12+ chars, uppercase, number, special)" className={`${inputCls} w-full`} />
              <PasswordStrength password={newPwd} />
            </div>
            <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className={`${inputCls} w-full`}>
              <option value="admin">Admin — full access</option>
              <option value="owner">Owner — full access + manage admins</option>
              <option value="connect_reviewer">Connect Reviewer — review Connect applications only</option>
            </select>
          </div>
          {error && <p className="text-xs text-rose-400">{error}</p>}
          {msg   && <p className="text-xs text-emerald-400">{msg}</p>}
          <button type="submit" disabled={saving} className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
            {saving ? "Adding…" : "Add admin"}
          </button>
        </form>
      </div>

      {/* Admin list */}
      {loading ? (
        <div className="space-y-2">{[1,2].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-white/5" />)}</div>
      ) : admins.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-5 py-8 text-center">
          <p className="text-2xl">👑</p>
          <p className="mt-2 text-sm text-zinc-500">No super-admins yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {admins.map((a) => {
            const isLocked = a.locked_until && new Date(a.locked_until) > new Date();
            return (
              <div key={a.id} className={`rounded-2xl border border-white/8 bg-white/4 px-4 py-3 ${!a.active ? "opacity-50" : ""}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-zinc-100">{a.name}</p>
                    <p className="text-[11px] text-zinc-500">{a.email} · last login: {a.last_login_at ? timeAgo(a.last_login_at) : "never"}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                    a.role === "owner"            ? "bg-amber-500/15 text-amber-300" :
                    a.role === "connect_reviewer" ? "bg-teal-500/15 text-teal-300" :
                                                   "bg-indigo-500/15 text-indigo-300"
                  }`}>{a.role === "connect_reviewer" ? "connect reviewer" : a.role}</span>
                  {isLocked && <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-medium text-rose-300">🔒 Locked</span>}
                  {!a.active && <span className="text-[11px] text-zinc-600">inactive</span>}
                  {a.active && (
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => handleResetPwd(a.id, a.name)} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-white/10">Reset pwd</button>
                      {isLocked && <button onClick={() => handleUnlock(a.id, a.name)} className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300 transition hover:bg-amber-500/20">Unlock</button>}
                      <button onClick={() => handleDeactivate(a.id)} className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-400 transition hover:bg-rose-500/20">Deactivate</button>
                    </div>
                  )}
                  {!a.active && (
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => handleActivate(a.id, a.name)} className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300 transition hover:bg-amber-500/20">Activate</button>
                      <button onClick={() => handleDelete(a.id, a.name)} className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-400 transition hover:bg-rose-500/20">Delete</button>
                    </div>
                  )}
                </div>
                {(a.failed_attempts ?? 0) > 0 && !isLocked && (
                  <p className="mt-1 text-[10px] text-amber-400">{a.failed_attempts} failed login attempt{a.failed_attempts !== 1 ? "s" : ""} — locks after {5 - (a.failed_attempts ?? 0)} more</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Session management */}
      <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-zinc-300">My active sessions</p>
          <button onClick={async () => { setShowSessions((v) => !v); if (!showSessions) await fetchSessions(); }}
            className="text-xs text-indigo-400 hover:text-indigo-300 transition">
            {showSessions ? "Hide" : "View sessions"}
          </button>
        </div>
        {showSessions && (
          <>
            <button onClick={handleRevokeAllOther} className="text-xs text-rose-400 hover:text-rose-300 transition">Revoke all other sessions</button>
            <div className="space-y-1.5">
              {sessions.map((s) => (
                <div key={s.id} className={`flex items-start justify-between rounded-xl border px-3 py-2 ${s.isCurrent ? "border-indigo-400/30 bg-indigo-500/8" : "border-white/8 bg-white/3"}`}>
                  <div className="min-w-0 text-[11px] text-zinc-400 space-y-0.5">
                    <p className="font-medium text-zinc-200">{s.isCurrent ? "Current session" : "Session"}</p>
                    <p>IP: {s.ip_address ?? "unknown"}</p>
                    <p className="truncate max-w-[180px] sm:max-w-[320px]">{s.user_agent ? s.user_agent.slice(0, 60) + (s.user_agent.length > 60 ? "…" : "") : "unknown"}</p>
                    <p>Created: {timeAgo(s.created_at)} · Expires: {new Date(s.expires_at).toLocaleTimeString()}</p>
                  </div>
                  <button onClick={() => handleRevokeSession(s.id, s.isCurrent)} disabled={revokingSession === s.id}
                    className={`ml-2 shrink-0 rounded-lg border px-2 py-1 text-[11px] transition disabled:opacity-40 ${s.isCurrent ? "border-amber-500/20 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20" : "border-rose-500/20 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"}`}>
                    {revokingSession === s.id ? "…" : s.isCurrent ? "Sign out" : "Revoke"}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 2FA management */}
      <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-zinc-300">Two-factor authentication (2FA)</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              {myAdmin?.totp_enabled
                ? "On. Sign-in asks for a code from your authenticator app."
                : "Off. Your password is the only thing guarding this panel."}
            </p>
          </div>
          <button onClick={() => { setShow2FA((v) => !v); setTwoFAMsg(""); setTwoFAErr(""); }}
            className="text-xs text-indigo-400 hover:text-indigo-300 transition">
            {show2FA ? "Hide" : "Manage"}
          </button>
        </div>

        {/* 🔴 SAID OUT LOUD, WHERE SOMEBODY IS ABOUT TO TRUST IT. The enrolment
            flow below is complete and works: it stores a secret, verifies a
            code and issues backup codes. The LOGIN ROUTE NEVER ASKS FOR ANY OF
            IT — it checks the password and signs you in. The status line above
            used to read "✓ 2FA is enabled on your account", which is a claim
            about how sign-in behaves, and it was not true.

            ⛔ Half a security control that announces itself is worse than none,
            because somebody picks a weaker password on the strength of it. */}
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-[11px] leading-relaxed text-emerald-200">
          ✅ <strong>Sign-in asks for a code.</strong> With this on, your password alone will not open
          the panel — you will be asked for the six digits from your authenticator, or one of your
          backup codes. ⛔ Each backup code works once, so keep the list somewhere you can reach
          without this phone.
        </p>

        {show2FA && (
          <div className="space-y-4">
            {twoFAErr && <p className="text-xs text-rose-400">{twoFAErr}</p>}
            {twoFAMsg && <p className="text-xs text-emerald-400">{twoFAMsg}</p>}

            {/* Setup flow */}
            {!myAdmin?.totp_enabled && (
              <div className="space-y-3">
                {!twoFAQR ? (
                  <button onClick={handle2FASetup} disabled={twoFALoading}
                    className="rounded-xl bg-indigo-500/80 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
                    {twoFALoading ? "Generating…" : "Set up 2FA"}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[11px] text-zinc-400">Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.):</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={twoFAQR} alt="2FA QR Code" className="w-40 h-40 rounded-xl border border-white/10 bg-white p-1" />
                    <p className="text-[11px] text-zinc-400">Or enter this secret manually:</p>
                    <code className="block rounded-xl bg-black/30 px-3 py-2 text-xs font-mono text-zinc-300 tracking-widest break-all">{twoFASecret}</code>
                    <div className="flex gap-2 items-center">
                      <input
                        value={twoFACode} onChange={(e) => setTwoFACode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="Enter 6-digit code"
                        className={`${inputCls} w-40 font-mono tracking-widest`}
                        maxLength={6}
                      />
                      <button onClick={handle2FAVerify} disabled={twoFALoading || twoFACode.length !== 6}
                        className="rounded-xl bg-emerald-500/80 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50">
                        {twoFALoading ? "Verifying…" : "Verify & enable"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Backup codes after setup */}
            {backupCodes.length > 0 && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 px-4 py-3 space-y-2">
                <p className="text-xs font-semibold text-amber-300">Save these backup codes — they won&apos;t be shown again:</p>
                <div className="grid grid-cols-2 gap-1">
                  {backupCodes.map((c) => (
                    <code key={c} className="rounded-lg bg-black/30 px-2 py-1 text-xs font-mono text-zinc-300 text-center tracking-widest">{c}</code>
                  ))}
                </div>
                <button onClick={() => navigator.clipboard.writeText(backupCodes.join("\n"))}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 transition">Copy all</button>
              </div>
            )}

            {/* Disable flow */}
            {myAdmin?.totp_enabled && (
              <div className="space-y-2">
                <p className="text-[11px] text-zinc-400">Enter your current 6-digit code to disable 2FA:</p>
                <div className="flex gap-2 items-center">
                  <input
                    value={disableCode} onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit code"
                    className={`${inputCls} w-40 font-mono tracking-widest`}
                    maxLength={6}
                  />
                  <button onClick={handle2FADisable} disabled={twoFALoading || disableCode.length !== 6}
                    className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-2 text-sm text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-50">
                    {twoFALoading ? "Disabling…" : "Disable 2FA"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// StatsSection — aggregate licensing dashboard
// ─────────────────────────────────────────────────────────────────────────────

function StatsSection({ token }: { token: string }) {
  interface Stats {
    orgs:         { total:number; active:number; pending:number; suspended:number };
    members:      { total:number; admins:number; users:number };
    pools:        { totalPools:number; activePools:number; totalIssued:number; totalAssigned:number; totalAvailable:number; byTier:Record<string,{issued:number;assigned:number}> };
    orgBreakdown: { orgId:string; name:string; billingType:string; tier:string; status:string; seatsPurchased:number; seatsUsed:number; memberCount:number; poolLicenses:{issued:number;assigned:number;available:number} }[];
    superAdmins:  { total:number; owners:number; admins:number; inactive:number };
    recentAudit:  { action:string; org_id:string; created_at:string; actor_role:string }[];
  }
  const [stats, setStats]     = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  useEffect(() => {
    fetch("/api/admin/dashboard", adminFetchOpts(token))
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(setStats)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [token]);

  const TIER_COLOR: Record<LicenseTier,string> = { free:"text-zinc-400", plus:"text-indigo-300", family:"text-violet-300", edu:"text-teal-300", enterprise:"text-orange-300" };

  if (loading) return <div className="space-y-3">{[1,2,3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white/5" />)}</div>;
  if (error)   return <p className="text-sm text-rose-400">{error}</p>;
  if (!stats)  return null;

  return (
    <div className="space-y-6">

      {/* \u26a0\ufe0f Each tile goes where its number can be acted on. Three of the four
          are about organisations; the fourth is about people, which lives on
          Activity. A tile that leads nowhere would stay a plain div. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([
          { label: "Total orgs",        value: stats.orgs.total,         sub: `${stats.orgs.active} active`,        tone: "indigo"  as const, href: "/admin?section=organizations", goesTo: "Open organisations" },
          { label: "Total members",     value: stats.members.total,      sub: `${stats.members.admins} admins`,     tone: "sky"     as const, href: "/admin?section=organizations", goesTo: "See who they are" },
          { label: "Pool licenses",     value: stats.pools.totalIssued,  sub: `${stats.pools.totalAvailable} free`, tone: "emerald" as const, href: "/admin?section=licenses",      goesTo: "Open licences" },
          { label: "Assigned licenses", value: stats.pools.totalAssigned,sub: `${stats.pools.activePools} pools`,   tone: "amber"   as const, href: "/admin?section=licenses",      goesTo: "Open licences" },
        ]).map((t) => (
          <Tile key={t.label} label={t.label} value={t.value} sub={t.sub} tone={t.tone} href={t.href} goesTo={t.goesTo} />
        ))}
      </div>

      {/* License pool breakdown by tier */}
      {Object.keys(stats.pools.byTier).length > 0 && (
        <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4 space-y-3">
          <p className="text-sm font-medium text-zinc-300">Pool licenses by tier (all orgs)</p>
          {Object.entries(stats.pools.byTier).map(([tier, data]) => {
            const pct = data.issued > 0 ? Math.round(data.assigned / data.issued * 100) : 0;
            return (
              <div key={tier}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className={`font-medium capitalize ${byTier(TIER_COLOR, tier, "text-zinc-300")}`}>{tier}</span>
                  <span className="text-zinc-500">{data.assigned} / {data.issued} assigned ({data.issued - data.assigned} free)</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/8">
                  <div className={`h-full rounded-full ${pct >= 90 ? "bg-rose-500" : "bg-indigo-400"}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Per-org breakdown table */}
      <div className="overflow-x-auto rounded-2xl border border-white/8">
        <p className="border-b border-white/8 px-5 py-3 text-sm font-medium text-zinc-300">Per-organisation breakdown</p>
        <table className="w-full text-xs">
          <thead className="border-b border-white/8 bg-white/4 text-zinc-500">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Organisation</th>
              <th className="px-4 py-2.5 text-left font-medium">Type / Tier</th>
              <th className="px-4 py-2.5 text-right font-medium">Seats</th>
              <th className="px-4 py-2.5 text-right font-medium hidden sm:table-cell">Members</th>
              <th className="px-4 py-2.5 text-right font-medium hidden md:table-cell">Pool issued</th>
              <th className="px-4 py-2.5 text-right font-medium hidden md:table-cell">Pool free</th>
            </tr>
          </thead>
          <tbody>
            {stats.orgBreakdown.map((org) => (
              <tr key={org.orgId} className="border-b border-white/5 hover:bg-white/3">
                <td className="px-4 py-2.5">
                  <p className="text-zinc-200 font-medium truncate max-w-[140px]">{org.name}</p>
                  <p className="text-[10px] text-zinc-600">{org.status}</p>
                </td>
                <td className="px-4 py-2.5">
                  <span className="capitalize text-zinc-400">{org.billingType}</span>
                  <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium capitalize ${byTier(TIER_COLOR, org.tier, "text-zinc-400")} bg-white/8`}>{org.tier}</span>
                </td>
                <td className="px-4 py-2.5 text-right text-zinc-300">{org.seatsUsed}/{org.seatsPurchased}</td>
                <td className="px-4 py-2.5 text-right text-zinc-400 hidden sm:table-cell">{org.memberCount}</td>
                <td className="px-4 py-2.5 text-right text-zinc-400 hidden md:table-cell">{org.poolLicenses.issued}</td>
                <td className={`px-4 py-2.5 text-right font-medium hidden md:table-cell ${org.poolLicenses.available === 0 && org.poolLicenses.issued > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                  {org.poolLicenses.available}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* \u26a0\ufe0f On the Dashboard because this is operational health, not a fact
          about users. It is the first thing worth knowing is wrong. */}
      <CronHealth />

      {/* Super-admins + recent audit */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4 space-y-2">
          {/* \u26a0\ufe0f Four counts about people whose access is managed one tab away,
              with nothing joining the two. Heading is the link \u2014 four rows of
              two words each do not each need to become a control. */}
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-medium text-zinc-300">Super-admins</p>
            <a href="/admin?section=superadmins" className="text-[11px] text-indigo-400 hover:text-indigo-300">Manage →</a>
          </div>
          {[
            { label: "Total",    value: stats.superAdmins.total,    color: "text-zinc-200" },
            { label: "Owners",  value: stats.superAdmins.owners,   color: "text-amber-300" },
            { label: "Admins",  value: stats.superAdmins.admins,   color: "text-indigo-300" },
            { label: "Inactive",value: stats.superAdmins.inactive, color: "text-zinc-500" },
          ].map((r) => (
            <div key={r.label} className="flex justify-between text-xs">
              <span className="text-zinc-500">{r.label}</span>
              <span className={`font-semibold ${r.color}`}>{r.value}</span>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4 space-y-2">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-medium text-zinc-300">Recent activity</p>
            <a href="/admin?section=organizations" className="text-[11px] text-indigo-400 hover:text-indigo-300">Organisations →</a>
          </div>
          {stats.recentAudit.slice(0, 6).map((a, i) => (
            <div key={i} className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">{a.action.replace(/_/g," ")}</span>
              <span className="text-zinc-600">{timeAgo(a.created_at)}</span>
            </div>
          ))}
          {stats.recentAudit.length === 0 && <p className="text-xs text-zinc-600">No recent activity.</p>}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// LicensesSection
// ─────────────────────────────────────────────────────────────────────────────

type UserFilterState = {
  tier: string; status: string; platform: string; activeDays: string;
  joinedFrom: string; joinedTo: string; sort: string;
  msgMin: string; msgMax: string; // #136 — number of messages, inclusive
};
const NO_FILTERS: UserFilterState = { tier: "", status: "", platform: "", activeDays: "", joinedFrom: "", joinedTo: "", sort: "", msgMin: "", msgMax: "" };
// #136 (owner, 12 Nov 2026): ready-made message ranges; "custom" shows two number boxes.
const MESSAGE_RANGE_OPTIONS = MESSAGE_RANGES.map((r) => ({
  key: r.key, label: r.label, min: String(r.min), max: r.max === null ? "" : String(r.max),
}));
function messageRangeKey(f: Pick<UserFilterState, "msgMin" | "msgMax">, custom: boolean): string {
  if (custom) return "custom";
  if (!f.msgMin && !f.msgMax) return "";
  return MESSAGE_RANGE_OPTIONS.find((o) => o.min === f.msgMin && o.max === f.msgMax)?.key ?? "custom";
}
const PLATFORM_LABEL: Record<string, string> = { web: "Web", android: "Android", ios: "iPhone" };
const SORT_LABEL: Record<string, string> = {
  "": "most recently updated", updated: "most recently updated",
  last_active: "most recently active", messages: "most messages", joined: "newest first",
};
const USER_FILTER_SELECTS: { key: Exclude<keyof UserFilterState, "joinedFrom" | "joinedTo" | "msgMin" | "msgMax">; label: string; options: [string, string][] }[] = [
  { key: "tier", label: "Plan", options: [["", "Any plan"], ["free", "Free"], ["plus", "Plus"], ["family", "Family"], ["none", "No licence"]] },
  { key: "status", label: "Status", options: [["", "Any status"], ["trial", "Trial"], ["valid", "Valid"], ["cancelling", "Cancelling"], ["expired", "Expired"], ["invalid", "Withdrawn"]] },
  { key: "platform", label: "Platform", options: [["", "Any platform"], ["web", "Web"], ["android", "Android"], ["ios", "iPhone"], ["unknown", "Not known"]] },
  { key: "activeDays", label: "Last active", options: [["", "Any time"], ["1", "Last 24 hours"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["0", "Never"]] },
  { key: "sort", label: "Sort by", options: [["", "Recently updated"], ["last_active", "Last active"], ["messages", "Most messages"], ["joined", "Newest"]] },
];

function LicensesSection({ token, myRole }: { token: string; myRole: string | null }) {
  type LicTab = "users" | "history";
  const [licTab, setLicTab]           = useState<LicTab>("users");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch]           = useState("");
  const [users, setUsers]             = useState<UserLicense[]>([]);
  const [page, setPage]               = useState(0);
  const [total, setTotal]             = useState<number | null>(null);
  // Guests are hidden by default: the mobile app signs people in anonymously,
  // so auth.users fills with rows that carry no email and cannot be licensed.
  // Leaving them in means the page you are looking at is mostly noise.
  // v7 (owner, 27 Nov 2026): a middle choice — guests who chatted at least once.
  const [guestMode, setGuestMode]     = useState<GuestMode>("none");
  // #352 (owner 27 Dec 2026): our own test + team accounts are hidden unless this is ticked.
  const [showTest, setShowTest]       = useState(false);
  const [testHidden, setTestHidden]   = useState(false);
  const [summary, setSummary]         = useState<{ real: number; neverReplied: number; test: number } | null>(null);
  const [repliesUnavailable, setRepliesUnavailable] = useState(false);
  const [filterUnavailable, setFilterUnavailable] = useState(false);
  // Task #86: plan / status / platform / last-active / joined-date filters and
  // a sort. Every value is re-checked on the server (lib/admin/userListFilters).
  const [filters, setFilters] = useState<UserFilterState>(NO_FILTERS);
  const [activityUnavailable, setActivityUnavailable] = useState(false);
  const [messageFilterUnavailable, setMessageFilterUnavailable] = useState(false);
  const [customMsgRange, setCustomMsgRange] = useState(false);
  const setFilter = (k: keyof UserFilterState, v: string) => setFilters((f) => ({ ...f, [k]: v }));
  const filtersOn = (Object.keys(NO_FILTERS) as (keyof UserFilterState)[]).some((k) => filters[k] !== NO_FILTERS[k]);
  const PAGE_SIZE = 20;
  const [history, setHistory]         = useState<HistoryEntry[]>([]);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState("");

  const fetchUsers = useCallback(async (q: string, p: number, g: GuestMode, f: UserFilterState, t: boolean) => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), page: String(p) });
      if (q) params.set("search", q);
      if (t) params.set("showTest", "1");
      params.set("guests", g);
      if (g !== "all") params.set("excludeAnonymous", "1");
      for (const [k, v] of Object.entries(f)) if (v) params.set(k, v);
      const res = await fetch(`/api/admin/licenses?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { setError("Failed to load users."); return; }
      const json = await res.json();
      setUsers(json.users ?? []);
      setTotal(typeof json.total === "number" ? json.total : null);
      setFilterUnavailable(!!json.filterUnavailable);
      setActivityUnavailable(!!json.activityUnavailable);
      setMessageFilterUnavailable(!!json.messageFilterUnavailable);
      setRepliesUnavailable(!!json.repliesUnavailable);
      setTestHidden(json.testHidden === true);
    } catch { setError("Network error."); }
    finally { setLoading(false); }
  }, [token]);

  const fetchHistory = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/admin/licenses/history?limit=100", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { setError("Failed to load history."); return; }
      setHistory((await res.json()).history ?? []);
    } catch { setError("Network error."); }
    finally { setLoading(false); }
  }, [token]);

  // Any change to what is being asked for puts you back on the first page —
  // otherwise narrowing a search while on page 4 lands on an empty screen that
  // looks like "no results".
  useEffect(() => { setPage(0); }, [search, guestMode, licTab, filters, showTest]);

  useEffect(() => {
    if (licTab === "users") fetchUsers(search, page, guestMode, filters, showTest);
    else fetchHistory();
  }, [licTab, search, page, guestMode, filters, showTest, fetchUsers, fetchHistory]);

  // #352: the three honest numbers (counts only), once per visit to the Users tab.
  useEffect(() => {
    if (licTab !== "users") return;
    let gone = false;
    fetch("/api/admin/users/summary", adminFetchOpts(token))
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (!gone && j?.ok) setSummary({ real: j.real, neverReplied: j.neverReplied, test: j.test }); })
      .catch(() => { /* cards stay hidden */ });
    return () => { gone = true; };
  }, [licTab, token]);

  return (
    <div>
      {/* Sub-tabs */}
      <div className="mb-5 flex gap-1 rounded-xl border border-white/8 bg-white/5 p-1">
        {([
          { key: "users" as LicTab,   label: "User Licenses"  },
          { key: "history" as LicTab, label: "Action History" },
        ]).map((t) => (
          <button key={t.key} onClick={() => setLicTab(t.key)}
            className={`flex flex-1 items-center justify-center rounded-lg px-3 py-2 text-xs transition ${
              licTab === t.key ? "bg-white/10 font-medium text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="mb-4 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-2 text-xs text-rose-400">
          {error}
        </p>
      )}

      {licTab === "users" ? (
        <>
          {/* Search */}
          <form onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); }}
            className="mb-4 flex gap-2">
            <input value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by email…"
              className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-zinc-200 placeholder-zinc-600 outline-none transition focus:border-indigo-500/40" />
            <button type="submit"
              className="rounded-xl bg-indigo-500/80 px-5 py-2.5 text-xs font-medium text-white transition hover:bg-indigo-500">
              Search
            </button>
            {search && (
              <button type="button"
                onClick={() => { setSearch(""); setSearchInput(""); }}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-zinc-500 transition hover:text-zinc-300">
                Clear
              </button>
            )}
          </form>

          {/* Guest accounts. Anonymous sign-in is the mobile app's default, so
              these rows grow without bound and cannot be licensed — hidden by
              default, but never silently: the toggle says which way it is. */}
          {summary && (
            <div data-testid="user-summary" className="mb-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5">
                <p className="text-xl font-semibold text-emerald-300">{summary.real.toLocaleString("en-IN")}</p>
                <p className="text-[11px] text-zinc-400">Real people who got at least 1 reply</p>
              </div>
              <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5">
                <p className="text-xl font-semibold text-zinc-50">{summary.neverReplied.toLocaleString("en-IN")}</p>
                <p className="text-[11px] text-zinc-400">Accounts that never got a reply (app opens, empty guests)</p>
              </div>
              <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5">
                <p className="text-xl font-semibold text-zinc-50">{summary.test.toLocaleString("en-IN")}</p>
                <p className="text-[11px] text-zinc-400">Our own test &amp; team accounts</p>
              </div>
            </div>
          )}
          <div className="mb-4 flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-zinc-500">
              Guest accounts
              <select value={guestMode} onChange={(e) => setGuestMode(e.target.value as GuestMode)}
                className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 outline-none focus:border-indigo-500/40">
                <option value="none">Hidden</option>
                <option value="chatted" disabled={repliesUnavailable}>Only guests who chatted</option>
                <option value="all">All (incl. app opens that never chatted)</option>
              </select>
            </label>
            {filterUnavailable && (
              <span className="text-[10px] text-amber-500/80">
                Guest filter needs the admin_v4 migration — showing everyone
              </span>
            )}
            <label className="flex items-center gap-1.5 text-xs text-zinc-500">
              <input type="checkbox" data-testid="show-test" checked={showTest} onChange={(e) => setShowTest(e.target.checked)} />
              Show our test accounts
            </label>
          </div>

          {/* Filters + sort (task #86). Times are India time (IST). */}
          <div className="mb-4 rounded-xl border border-white/8 bg-white/[0.03] p-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {USER_FILTER_SELECTS.map((sel) => (
                <label key={sel.key} className="flex flex-col gap-1 text-[10px] text-zinc-500">
                  {sel.label}
                  <select value={filters[sel.key]} disabled={activityUnavailable}
                    onChange={(e) => setFilter(sel.key, e.target.value)}
                    className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/40 disabled:opacity-40">
                    {sel.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
              ))}
              <label className="flex flex-col gap-1 text-[10px] text-zinc-500">
                Messages
                <select value={messageRangeKey(filters, customMsgRange)} disabled={activityUnavailable}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "custom") { setCustomMsgRange(true); return; }
                    setCustomMsgRange(false);
                    const o = MESSAGE_RANGE_OPTIONS.find((x) => x.key === v);
                    setFilters((f) => ({ ...f, msgMin: o?.min ?? "", msgMax: o?.max ?? "" }));
                  }}
                  className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/40 disabled:opacity-40">
                  <option value="">Any number</option>
                  {MESSAGE_RANGE_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                  <option value="custom">Custom range…</option>
                </select>
              </label>
              {messageRangeKey(filters, customMsgRange) === "custom" && (
                <div className="flex items-end gap-1">
                  <label className="flex flex-1 flex-col gap-1 text-[10px] text-zinc-500">
                    From
                    <input type="number" min={0} inputMode="numeric" value={filters.msgMin} disabled={activityUnavailable}
                      onChange={(e) => setFilter("msgMin", e.target.value.replace(/\D/g, ""))}
                      className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 outline-none disabled:opacity-40" />
                  </label>
                  <label className="flex flex-1 flex-col gap-1 text-[10px] text-zinc-500">
                    To
                    <input type="number" min={0} inputMode="numeric" value={filters.msgMax} placeholder="no limit" disabled={activityUnavailable}
                      onChange={(e) => setFilter("msgMax", e.target.value.replace(/\D/g, ""))}
                      className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 outline-none disabled:opacity-40" />
                  </label>
                </div>
              )}
              <label className="flex flex-col gap-1 text-[10px] text-zinc-500">
                Joined from
                <input type="date" value={filters.joinedFrom} disabled={activityUnavailable}
                  onChange={(e) => setFilter("joinedFrom", e.target.value)}
                  className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 outline-none [color-scheme:dark] disabled:opacity-40" />
              </label>
              <label className="flex flex-col gap-1 text-[10px] text-zinc-500">
                Joined to
                <input type="date" value={filters.joinedTo} disabled={activityUnavailable}
                  onChange={(e) => setFilter("joinedTo", e.target.value)}
                  className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 outline-none [color-scheme:dark] disabled:opacity-40" />
              </label>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] text-zinc-600">
                {activityUnavailable
                  ? "Filters, message counts and last active need the admin_v5 query — run docs/sql/admin_v5_users_activity.sql in Supabase."
                  : repliesUnavailable
                    ? "Last active is India time (IST). Message counts include only chats saved to the account — chats kept only on a phone are not counted. Reply counts need docs/sql/admin_v7_replies_and_guests.sql."
                    : "Last active is India time (IST). Replies = answers the person received (counted even when backup is off). Saved messages = chats backed up to the account. The Messages filter uses whichever is higher."}
              </span>
              {messageFilterUnavailable && (
                <span className="text-[10px] text-amber-500/80">
                  The message filter needs the admin_v6 query — run docs/sql/admin_v6_message_filter.sql in Supabase. Showing everyone for now.
                </span>
              )}
              {filtersOn && (
                <button type="button" onClick={() => { setFilters(NO_FILTERS); setCustomMsgRange(false); }}
                  className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-[10px] text-zinc-400 hover:text-zinc-200">
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-white/5" />)}
            </div>
          ) : users.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
              <p className="text-2xl">🔍</p>
              <p className="mt-2 text-sm text-zinc-500">
                {search ? `No users found for "${search}"` : "Search by email, or browse recent below."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {users.map((u) => (
                <UserLicenseRow key={u.user_id} user={u} token={token} myRole={myRole}
                  onUpdated={() => fetchUsers(search, page, guestMode, filters, showTest)} />
              ))}
              {/* Pager. `total` comes from count(*) OVER () and is absent on
                  the pre-migration fallback path, so "Next" falls back to
                  "did this page come back full?". */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button type="button" disabled={page === 0 || loading}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-400 transition enabled:hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-30">
                  ← Previous
                </button>

                <p className="text-center text-[10px] text-zinc-600">
                  {total !== null
                    ? `${total === 0 ? 0 : page * PAGE_SIZE + 1}–${page * PAGE_SIZE + users.length} of ${total}`
                    : `${users.length} on this page`}
                  {search ? ` for "${search}"` : ""}
                  {` · ${SORT_LABEL[activityUnavailable ? "" : filters.sort] ?? "most recently updated"}`}
                  {filtersOn && !activityUnavailable ? " · filtered" : ""}
                  {guestMode === "none" && !filterUnavailable ? " · guests hidden" : ""}
                  {guestMode === "chatted" && !filterUnavailable ? " · only guests who chatted" : ""}
                  {testHidden ? " · test accounts hidden" : ""}
                </p>

                <button type="button"
                  disabled={loading || (total !== null
                    ? (page + 1) * PAGE_SIZE >= total
                    : users.length < PAGE_SIZE)}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-400 transition enabled:hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-30">
                  Next →
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        loading
          ? <div className="space-y-2">{[1,2,3,4,5].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-white/5" />)}</div>
          : <HistoryTable rows={history} />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
// Connect helpers
// ─────────────────────────────────────────────────────────────────────────────

function ARow({ label, value, link }: { label: string; value: string; link?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-[11px] text-zinc-500">{label}</span>
      {link
        ? <a href={value} target="_blank" rel="noreferrer" className="truncate max-w-[220px] text-right text-[11px] text-violet-400 underline underline-offset-2 hover:text-violet-300">{value}</a>
        : <span className="text-right text-[11px] text-zinc-300 break-all">{value || "—"}</span>
      }
    </div>
  );
}
function hasMinLetters(s: string, min = 2): boolean {
  return (s.match(/[a-zA-Z]/g) ?? []).length >= min;
}
function maskEnd(s: string): string {
  if (!s || s.length <= 4) return s;
  return "*".repeat(s.length - 4) + s.slice(-4);
}
function maskEmail(s: string): string {
  const [local, domain] = s.split("@");
  if (!domain) return maskEnd(s);
  return `${local.slice(0, 2)}***@${domain}`;
}
const LANG_NAMES: Record<string, string> = {
  en:"English", hi:"Hindi", bn:"Bengali", mr:"Marathi", ta:"Tamil",
  te:"Telugu", gu:"Gujarati", pa:"Punjabi", kn:"Kannada", ml:"Malayalam",
  ur:"Urdu", ar:"Arabic", es:"Spanish", fr:"French", de:"German", pt:"Portuguese",
};

// ConnectSection
// ─────────────────────────────────────────────────────────────────────────────

type ConnectTab = "pending" | "all" | "family" | "payouts" | "sessions";
const CONNECT_TABS = ["pending", "all", "family", "payouts", "sessions"] as const;

interface ConnectConsultant {
  id: string; display_name: string; legal_name?: string | null; gender: string | null; status: string;
  /** #310: role + doctor licence / optional registration (present while the doctor switch is on). */
  role_category?: string | null; medical_system?: string | null; qualification?: string | null;
  licence_number?: string | null; licensing_authority?: string | null; licence_country?: string | null;
  photo_url: string | null;
  rate_per_min: number; currency_code: string; is_online: boolean;
  rating_avg: number; sessions_completed: number; bio: string | null;
  expertise_tags: string[] | null; languages: string[] | null;
  availability_note: string | null; availability_windows: unknown[] | null;
  contact_email: string | null; contact_phone: string | null;
  website_url: string | null; social_links: string[] | null;
  payout_info: Record<string, string> | null;
  digital_signature: string | null;
  rejection_reason?: string | null; approval_note?: string | null;
  platform_fee_percent?: number | null;
  /** #281: audio/video fee % (only while calls are switched on). */
  call_fee_percent?: number | null;
  /** #281: what the companion chose at registration, and their prices. */
  session_types?: string[] | null;
  rate_per_min_audio?: number | null;
  rate_per_min_video?: number | null;
  created_at: string; email?: string | null;
  /** #305: earlier sign-ups of the same person — shown at approval. */
  registration_history?: RegistrationHistory | null;
}

interface EarningsConsultant extends ConnectConsultant {
  earned_amount: number; pending_payout: number; earned_currency: string;
}
interface PayoutRecord {
  id: string; consultant_user_id: string; amount: number; currency_code: string;
  payout_method: string | null; status: string; admin_note: string | null;
  created_at: string; processed_at: string | null;
}
interface ActiveSession {
  id: string; type: string; status: string; started_at: string | null; ended_at: string | null;
  minutes_used: number; amount_charged: number; currency_code: string; rate_per_min: number;
  created_at: string;
  connect_consultants: { display_name: string; photo_url: string | null } | null;
}

function ConnectSection({ token }: { token: string }) {
  // 🔑 Deep link from the To do page: /admin?section=connect&tab=payouts.
  const [ctab, setCtab]             = useState<ConnectTab>(() => {
    const t = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("tab");
    return (CONNECT_TABS as readonly string[]).includes(t ?? "") ? (t as ConnectTab) : "pending";
  });
  const [consultants, setConsultants] = useState<ConnectConsultant[]>([]);
  const [earnings, setEarnings]     = useState<EarningsConsultant[]>([]);
  const [payouts, setPayouts]       = useState<PayoutRecord[]>([]);
  const [sessions, setSessions]     = useState<ActiveSession[]>([]);
  const [loading, setLoading]       = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionReason, setActionReason]   = useState<Record<string, string>>({});
  const [detailsOpen, setDetailsOpen]     = useState<Record<string, boolean>>({});
  const [error, setError]           = useState("");
  const [docsOpen, setDocsOpen]     = useState<Record<string, boolean>>({});
  const [docsData, setDocsData]     = useState<Record<string, Record<string, { url: string; name: string } | null>>>({});
  const [docsLoading, setDocsLoading] = useState<Record<string, boolean>>({});
  const [payoutUpdating, setPayoutUpdating] = useState<string | null>(null);
  // #261: platform fee % per counsellor (admin only; never shown to them or users).
  const [feePct, setFeePct]         = useState<Record<string, string>>({});
  const [feeSaving, setFeeSaving]   = useState<string | null>(null);
  const [feeSaved, setFeeSaved]     = useState<Record<string, boolean>>({});

  function feeValue(c: ConnectConsultant): string {
    return feePct[c.id] ?? String(c.platform_fee_percent ?? 20);
  }
  function feeValid(v: string): boolean {
    if (v.trim() === "") return false;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 30;
  }

  // #281: audio/video fee (0–35 %, default 25 %), same rules as the chat fee.
  const [callFeePct, setCallFeePct] = useState<Record<string, string>>({});
  function callFeeValue(c: ConnectConsultant): string {
    return callFeePct[c.id] ?? String(c.call_fee_percent ?? 25);
  }
  function callFeeValid(v: string): boolean {
    if (v.trim() === "") return false;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 35;
  }
  async function saveCallFee(c: ConnectConsultant) {
    const v = callFeeValue(c);
    if (!callFeeValid(v)) { setError("Audio/video fee must be a number from 0 to 35."); return; }
    setFeeSaving(c.id); setError("");
    try {
      const res = await fetch(`/api/admin/connect/${c.id}/fee`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ call_fee_percent: Number(v) }),
      });
      const d = await res.json().catch(() => null);
      if (d?.ok) {
        setConsultants((prev) => prev.map((x) => x.id === c.id ? { ...x, call_fee_percent: d.call_fee_percent } : x));
        setCallFeePct((p) => { const n = { ...p }; delete n[c.id]; return n; });
        setFeeSaved((p) => ({ ...p, [c.id]: true }));
        setTimeout(() => setFeeSaved((p) => ({ ...p, [c.id]: false })), 2500);
      } else { setError(d?.error ?? "Could not save the audio/video fee."); }
    } catch { setError("Network error."); }
    finally { setFeeSaving(null); }
  }

  async function saveFee(c: ConnectConsultant) {
    const v = feeValue(c);
    if (!feeValid(v)) { setError("Platform fee must be a number from 0 to 30."); return; }
    setFeeSaving(c.id); setError("");
    try {
      const res = await fetch(`/api/admin/connect/${c.id}/fee`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ platform_fee_percent: Number(v) }),
      });
      const d = await res.json().catch(() => null);
      if (d?.ok) {
        setConsultants((prev) => prev.map((x) => x.id === c.id ? { ...x, platform_fee_percent: d.platform_fee_percent } : x));
        setFeePct((p) => { const n = { ...p }; delete n[c.id]; return n; });
        setFeeSaved((p) => ({ ...p, [c.id]: true }));
        setTimeout(() => setFeeSaved((p) => ({ ...p, [c.id]: false })), 2500);
      } else { setError(d?.error ?? "Could not save the platform fee."); }
    } catch { setError("Network error."); }
    finally { setFeeSaving(null); }
  }

  const fetchConsultants = useCallback(async (tab: ConnectTab) => {
    setLoading(true); setError("");
    try {
      if (tab === "payouts") {
        const res = await fetch("/api/admin/connect/earnings", { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) { setError("Failed to load earnings."); return; }
        const d = await res.json();
        setEarnings(d.consultants ?? []);
        setPayouts(d.payouts ?? []);
      } else if (tab === "family") {
        // #309: the Family panel loads its own list.
      } else if (tab === "sessions") {
        const res = await fetch("/api/admin/connect/active-sessions", { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) { setError("Failed to load sessions."); return; }
        const d = await res.json();
        setSessions(d.sessions ?? []);
      } else {
        const path = tab === "pending" ? "/api/admin/connect/pending" : "/api/admin/connect/consultants";
        const res = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) { setError("Failed to load."); return; }
        const d = await res.json();
        setConsultants(d.consultants ?? []);
      }
    } catch { setError("Network error."); }
    finally { setLoading(false); }
  }, [token]);

  async function updatePayoutStatus(id: string, status: string, note?: string) {
    setPayoutUpdating(id);
    try {
      const res = await fetch(`/api/admin/connect/payouts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, admin_note: note }),
      });
      const d = await res.json();
      if (d.ok) {
        setPayouts((prev) => prev.map((p) => p.id === id ? { ...p, status, admin_note: note ?? p.admin_note } : p));
      } else { setError(d.error ?? "Update failed"); }
    } catch { setError("Network error."); }
    finally { setPayoutUpdating(null); }
  }

  useEffect(() => { fetchConsultants(ctab); }, [ctab, fetchConsultants]);

  async function handleAction(id: string, action: "approve" | "reject" | "suspend" | "reinstate") {
    const reason = actionReason[id]?.trim() ?? "";
    if (!hasMinLetters(reason)) { setError("Please enter a reason with at least 2 letters before taking action."); return; }
    if (action === "approve") {
      const c = consultants.find((x) => x.id === id);
      if (c && !feeValid(feeValue(c))) { setError("Platform fee must be a number from 0 to 30 before approving."); return; }
    }
    setActionLoading(id);
    try {
      const isAdminAction = action === "suspend" || action === "reinstate";
      const url = isAdminAction
        ? "/api/admin/connect/consultants"
        : `/api/admin/connect/${id}/approve`;

      const body = isAdminAction
        ? { id, action, reason }
        : {
            action: action === "approve" ? "approve" : "reject",
            reason,
            approval_note: action === "approve" ? reason : null,
            ...(action === "approve" ? { platform_fee_percent: Number(feePct[id] ?? consultants.find((x) => x.id === id)?.platform_fee_percent ?? 20) } : {}),
            ...(action === "approve" && callsEnabled() ? { call_fee_percent: Number(callFeePct[id] ?? consultants.find((x) => x.id === id)?.call_fee_percent ?? 25) } : {}),
          };

      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (d.ok) { fetchConsultants(ctab); }
      else { setError(d.error ?? "Action failed"); }
    } catch { setError("Network error."); }
    finally { setActionLoading(null); }
  }

  async function handleDelete(id: string, name: string) {
    const reason = actionReason[id]?.trim() ?? "";
    if (!hasMinLetters(reason)) { setError("Please enter a reason with at least 2 letters before deleting."); return; }
    // ⚠️ IT IS NOT PERMANENT AND IT CAN BE UNDONE. The endpoint behind this
    // sets status = 'deleted' and keeps the row, so session and earnings
    // history survive for accounting — which is the whole reason it is a soft
    // delete. Saying "cannot be undone" made a reversible, correct action read
    // as the scariest button on the screen, and an admin who believes that
    // leaves obvious junk in the public marketplace rather than risk it.
    if (!confirm(
      `Remove "${name}" from Connect?\n\n` +
      `They stop appearing in the marketplace immediately. Their session and ` +
      `earnings history is kept, and this can be reversed.`,
    )) return;
    setActionLoading(id);
    try {
      const res = await fetch(`/api/admin/connect/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.ok) { setConsultants(prev => prev.filter(c => c.id !== id)); }
      else { setError(d.error ?? "Delete failed"); }
    } catch { setError("Network error."); }
    finally { setActionLoading(null); }
  }

  async function loadDocs(id: string) {
    if (docsData[id]) { setDocsOpen(p => ({ ...p, [id]: !p[id] })); return; }
    setDocsOpen(p => ({ ...p, [id]: true }));
    setDocsLoading(p => ({ ...p, [id]: true }));
    try {
      const res = await fetch(`/api/admin/connect/${id}/docs`, { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      if (d.ok) setDocsData(p => ({ ...p, [id]: d.docs ?? {} }));
    } catch { /* silent */ }
    finally { setDocsLoading(p => ({ ...p, [id]: false })); }
  }

  const STATUS_COLORS: Record<string, string> = {
    pending:   "bg-amber-500/20 text-amber-300",
    approved:  "bg-emerald-500/20 text-emerald-400",
    rejected:  "bg-rose-500/20 text-rose-300",
    suspended: "bg-orange-500/20 text-orange-300",
  };

  return (
    <div>
      <div className="mb-5 flex gap-1 rounded-xl border border-white/8 bg-white/5 p-1 overflow-x-auto">
        {([
          ["pending",  "Pending"],
          ["all",      "All Companions"],
          ["family",   "👪 Family"],
          ["payouts",  "💰 Earnings & Payouts"],
          ["sessions", "📡 Session Monitor"],
        ] as const).map(([key, label]) => (
          <button key={key} onClick={() => setCtab(key)}
            className={`flex flex-1 items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-xs transition ${
              ctab === key ? "bg-white/10 font-medium text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
            }`}>
            {label}
          </button>
        ))}
      </div>

      {error && <p className="mb-4 text-xs text-rose-400">{error}</p>}

      {ctab === "family" && <FamilyElders token={token} />}
      {ctab === "family" && <ConnectRefunds token={token} />}

      {/* ── Earnings & Payouts Tab ── */}
      {ctab === "payouts" && !loading && (
        <div className="space-y-6">
          {/* Consultant earnings table */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Consultant Earnings</p>
            {earnings.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-500">No approved consultants yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/8 text-left">
                      {["Consultant", "Sessions", "Total Earned", "Pending Payout", "Status"].map((h) => (
                        <th key={h} className="px-3 py-2 text-zinc-500 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {earnings.map((c) => (
                      <tr key={c.id} className="border-b border-white/5 hover:bg-white/3 transition">
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-zinc-200">{c.display_name}</p>
                          <p className="text-zinc-600">{c.currency_code}/min · ★{c.rating_avg?.toFixed(1) ?? "—"}</p>
                        </td>
                        <td className="px-3 py-2.5 text-zinc-300">{c.sessions_completed}</td>
                        <td className="px-3 py-2.5 text-emerald-400 font-medium">{c.earned_currency} {c.earned_amount.toFixed(2)}</td>
                        <td className="px-3 py-2.5">
                          {c.pending_payout > 0
                            ? <span className="text-amber-400 font-medium">{c.earned_currency} {c.pending_payout.toFixed(2)}</span>
                            : <span className="text-zinc-600">—</span>}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            c.status === "approved" ? "bg-emerald-500/20 text-emerald-400" : "bg-orange-500/20 text-orange-300"
                          }`}>{c.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Payout requests */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Payout Requests</p>
            {payouts.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-500">No payout requests yet.</p>
            ) : (
              <div className="space-y-2">
                {payouts.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/3 px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-zinc-200">{p.currency_code} {Number(p.amount).toFixed(2)}</p>
                      <p className="text-[11px] text-zinc-500">{p.payout_method?.toUpperCase() ?? "—"} · {new Date(p.created_at).toLocaleDateString()}</p>
                      {p.admin_note && <p className="text-[11px] text-zinc-600 italic">Note: {p.admin_note}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        p.status === "completed" ? "bg-emerald-500/20 text-emerald-400" :
                        p.status === "processing" ? "bg-blue-500/20 text-blue-300" :
                        p.status === "failed" ? "bg-rose-500/20 text-rose-300" :
                        "bg-amber-500/20 text-amber-300"
                      }`}>{p.status}</span>
                      {p.status === "pending" && (
                        <button
                          onClick={() => updatePayoutStatus(p.id, "processing")}
                          disabled={payoutUpdating === p.id}
                          className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-[11px] text-blue-300 transition hover:bg-blue-500/20 disabled:opacity-40"
                        >{payoutUpdating === p.id ? "…" : "Mark Processing"}</button>
                      )}
                      {p.status === "processing" && (
                        <button
                          onClick={() => updatePayoutStatus(p.id, "completed")}
                          disabled={payoutUpdating === p.id}
                          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-40"
                        >{payoutUpdating === p.id ? "…" : "✓ Mark Paid"}</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Session Monitor Tab ── */}
      {ctab === "sessions" && !loading && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Live &amp; Recent Sessions</p>
            <button onClick={() => fetchConsultants("sessions")} className="text-xs text-indigo-400 hover:text-indigo-300 transition">↻ Refresh</button>
          </div>
          {sessions.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">No active sessions right now.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-left">
                    {["Companion", "Type", "Status", "Started", "Duration", "Charged"].map((h) => (
                      <th key={h} className="px-3 py-2 text-zinc-500 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id} className="border-b border-white/5 hover:bg-white/3 transition">
                      <td className="px-3 py-2.5 font-medium text-zinc-200">
                        {s.connect_consultants?.display_name ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-400">{s.type}</td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          s.status === "active" ? "bg-emerald-500/20 text-emerald-400" :
                          s.status === "pending" ? "bg-amber-500/20 text-amber-300" :
                          "bg-zinc-500/20 text-zinc-400"
                        }`}>{s.status}</span>
                      </td>
                      <td className="px-3 py-2.5 text-zinc-500">
                        {s.started_at ? new Date(s.started_at).toLocaleTimeString() : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-300">{s.minutes_used > 0 ? `${s.minutes_used} min` : "—"}</td>
                      <td className="px-3 py-2.5 text-zinc-300">
                        {s.amount_charged > 0 ? `${s.currency_code} ${Number(s.amount_charged).toFixed(2)}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10"><span className="text-zinc-500 text-sm">Loading…</span></div>
      ) : (ctab === "pending" || ctab === "all") && consultants.length === 0 ? (
        <p className="py-10 text-center text-sm text-zinc-500">
          {ctab === "pending" ? "No pending applications." : "No consultants found."}
        </p>
      ) : (ctab === "pending" || ctab === "all") && (
        <div className="space-y-3">
          {consultants.map((c) => (
            <div key={c.id} className="imotara-glass-card rounded-xl p-4 space-y-3">

              {/* ── Header ── */}
              <div className="flex items-start gap-3">
                {c.photo_url
                  ? <img src={c.photo_url} alt={c.display_name} className="h-11 w-11 shrink-0 rounded-full object-cover border border-white/10" /> // eslint-disable-line @next/next/no-img-element
                  : <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-lg">👤</div>
                }
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-zinc-100">{c.display_name}</p>
                    {c.legal_name && c.legal_name !== c.display_name && (
                      <span className="text-xs text-zinc-400" title="Full name as on the ID — admin only, never shown to users">(ID: {c.legal_name})</span>
                    )}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${STATUS_COLORS[c.status] ?? "bg-zinc-700/40 text-zinc-400"}`}>
                      {c.status}
                    </span>
                    {c.is_online && <span className="text-[10px] text-emerald-400">● Online</span>}
                    {(c.registration_history?.previous.length ?? 0) > 0 && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300">🔁 Signed up again</span>
                    )}
                    {(c.registration_history?.sameContact.length ?? 0) > 0 && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300">⚠️ Same contact as another account</span>
                    )}
                  </div>
                  {c.email && <p className="text-[11px] text-zinc-500">{c.email}</p>}
                  {/* #310: role, and the doctor's licence — check it on the council's own register before approving. */}
                  {c.role_category === "doctor" ? (
                    <div className="mt-1 rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-200">
                      <p className="font-semibold">🩺 Doctor · {c.medical_system ?? "—"} · licence country {c.licence_country ?? "—"}</p>
                      <p>{c.qualification ?? "—"}</p>
                      <p>Registration no. {c.licence_number ?? "—"} · {c.licensing_authority ?? "—"}</p>
                      <p className="text-sky-300/80">Before approving: look this number up on the council/board&apos;s own register and match the name to the ID{c.legal_name ? ` (${c.legal_name})` : ""}.</p>
                    </div>
                  ) : (c.qualification || c.licence_number) ? (
                    <p className="text-[11px] text-zinc-400">
                      Background (optional): {c.qualification ?? ""}{c.licence_number ? ` · Reg. ${c.licence_number} · ${c.licensing_authority ?? ""} · ${c.licence_country ?? ""}` : ""}
                    </p>
                  ) : null}
                  {/* #332 D2a: edit licence details / make a doctor (server applies the sign-up rules). */}
                  <LicenceEditor c={c} token={token} />
                  {/* Own line for what the companion offers (22 Dec polish: only prices showed it). */}
                  <p className="text-[11px] text-zinc-400">
                    Offers: {(c.session_types?.length ? c.session_types : ["chat"]).map((t) => ({ chat: "Chat", audio: "Audio call", video: "Video call" } as Record<string, string>)[t] ?? t).join(" · ")}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Chat {c.rate_per_min} {c.currency_code}/min
                    {(c.session_types ?? []).includes("audio") && ` · Audio ${c.rate_per_min_audio ?? "— no price"}${c.rate_per_min_audio != null ? ` ${c.currency_code}/min` : ""}`}
                    {(c.session_types ?? []).includes("video") && ` · Video ${c.rate_per_min_video ?? "— no price"}${c.rate_per_min_video != null ? ` ${c.currency_code}/min` : ""}`}
                    {c.sessions_completed > 0 && ` · ${c.sessions_completed} ${c.sessions_completed === 1 ? "session" : "sessions"}`}
                    {c.rating_avg > 0 && ` · ★ ${c.rating_avg}`}
                  </p>
                </div>
                <p className="shrink-0 text-[10px] text-zinc-600">{new Date(c.created_at).toLocaleDateString()}</p>
              </div>

              {/* ── #305: earlier sign-ups of this person ── */}
              {c.registration_history && (
                <div className="space-y-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">
                  {c.registration_history.previous.length > 0 && (
                    <>
                      <p className="font-medium">🔁 Signed up before on this account — {c.registration_history.previous.length} earlier {c.registration_history.previous.length === 1 ? "entry" : "entries"}:</p>
                      <ul className="space-y-0.5 pl-3">
                        {c.registration_history.previous.map((p) => (
                          <li key={p.id}>
                            {new Date(p.created_at).toLocaleDateString()} as “{p.display_name ?? "—"}” — <span className="font-medium">{p.status}</span>
                            {p.ended_at && ` on ${new Date(p.ended_at).toLocaleDateString()}`}
                            {p.reason && ` · reason: ${p.reason}`}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {c.registration_history.sameContact.length > 0 && (
                    <>
                      <p className="font-medium">⚠️ Same contact on another account — {c.registration_history.sameContact.length}:</p>
                      <ul className="space-y-0.5 pl-3">
                        {c.registration_history.sameContact.map((p) => (
                          <li key={p.id}>
                            {new Date(p.created_at).toLocaleDateString()} as “{p.display_name ?? "—"}” — <span className="font-medium">{p.status}</span>
                            {p.ended_at && ` on ${new Date(p.ended_at).toLocaleDateString()}`} · same {p.match.join(" + ")}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}

              {/* ── Full Application toggle ── */}
              <button
                onClick={() => setDetailsOpen(p => ({ ...p, [c.id]: !p[c.id] }))}
                className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-400 transition hover:text-zinc-200"
              >
                <span>📋 Full Application Details</span>
                <span>{detailsOpen[c.id] ? "▲" : "▼"}</span>
              </button>

              {detailsOpen[c.id] && (
                <div className="rounded-xl border border-white/8 bg-white/3 p-4 space-y-4 text-xs">
                  {/* Personal */}
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Personal</p>
                    <div className="space-y-1.5">
                      <ARow label="Gender"        value={c.gender ?? "—"} />
                      <ARow label="Contact Email"  value={c.contact_email ?? "—"} />
                      <ARow label="Contact Phone"  value={c.contact_phone ?? "—"} />
                      {c.website_url && <ARow label="Website" value={c.website_url} link />}
                      {c.social_links && c.social_links.length > 0 && (
                        <div className="flex items-start justify-between gap-3">
                          <span className="shrink-0 text-zinc-500">Social Links</span>
                          <div className="text-right space-y-0.5">
                            {c.social_links.map((l, i) => (
                              <a key={i} href={l} target="_blank" rel="noreferrer" className="block truncate max-w-[220px] text-violet-400 underline underline-offset-2 hover:text-violet-300">{l}</a>
                            ))}
                          </div>
                        </div>
                      )}
                      <ARow label="Expertise" value={c.expertise_tags?.join(", ") ?? "—"} />
                      <ARow label="Languages" value={c.languages?.map(code => LANG_NAMES[code] ?? code).join(", ") ?? "—"} />
                    </div>
                  </div>

                  {/* Bio */}
                  {c.bio && (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Bio</p>
                      <p className="text-zinc-300 leading-relaxed">{c.bio}</p>
                    </div>
                  )}

                  {/* Availability */}
                  {c.availability_note && (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Availability</p>
                      <p className="text-zinc-400 leading-relaxed whitespace-pre-wrap">{c.availability_note}</p>
                    </div>
                  )}

                  {/* Payout */}
                  {c.payout_info && (
                    <div>
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Payout Method</p>
                      <div className="space-y-1.5">
                        <ARow label="Method" value={c.payout_info.method ?? "—"} />
                        {c.payout_info.upi_id        && <ARow label="UPI ID"           value={maskEnd(c.payout_info.upi_id)} />}
                        {c.payout_info.paypal_email   && <ARow label="PayPal Email"     value={maskEmail(c.payout_info.paypal_email)} />}
                        {c.payout_info.account_holder && <ARow label="Account Holder"   value={c.payout_info.account_holder} />}
                        {c.payout_info.bank_name      && <ARow label="Bank"             value={c.payout_info.bank_name} />}
                        {c.payout_info.account_number && <ARow label="Account Number"   value={maskEnd(c.payout_info.account_number)} />}
                        {c.payout_info.ifsc_code      && <ARow label="IFSC"             value={c.payout_info.ifsc_code} />}
                        {c.payout_info.swift_code     && <ARow label="SWIFT"            value={c.payout_info.swift_code} />}
                        {c.payout_info.iban           && <ARow label="IBAN"             value={maskEnd(c.payout_info.iban)} />}
                      </div>
                    </div>
                  )}

                  {/* Digital Signature */}
                  {c.digital_signature && (
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Digital Signature</p>
                      <p className="italic text-violet-300" style={{ fontFamily: "'Georgia', serif" }}>{c.digital_signature}</p>
                    </div>
                  )}

                  {/* Prior decision notes */}
                  {c.rejection_reason && <ARow label="Rejection Reason" value={c.rejection_reason} />}
                  {c.approval_note    && <ARow label="Approval Note"    value={c.approval_note} />}
                </div>
              )}

              {/* ── Documents ── */}
              <div>
                <button onClick={() => loadDocs(c.id)}
                  className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-400 transition hover:text-zinc-200">
                  <span>{docsLoading[c.id] ? "Loading…" : "📄 View Documents"}</span>
                  <span>{docsLoading[c.id] ? "" : docsOpen[c.id] ? "▲" : "▼"}</span>
                </button>
                {docsOpen[c.id] && docsData[c.id] && (
                  <div className="mt-2 space-y-1.5 rounded-lg border border-white/8 bg-white/3 p-3">
                    {Object.keys(docsData[c.id]).length === 0
                      ? <p className="text-[11px] text-zinc-600">No documents uploaded.</p>
                      : Object.entries(docsData[c.id]).map(([dtype, doc]) => (
                          <div key={dtype} className="flex items-center justify-between gap-2">
                            <span className="text-[11px] capitalize text-zinc-500">{dtype.replace(/_/g," ")}</span>
                            {doc
                              ? <a href={doc.url} target="_blank" rel="noreferrer"
                                  className="truncate max-w-[200px] text-[11px] text-violet-400 underline underline-offset-2 hover:text-violet-300">{doc.name}</a>
                              : <span className="text-[11px] text-rose-400">Not uploaded</span>}
                          </div>
                        ))
                    }
                  </div>
                )}
              </div>

              {/* ── Actions: single reason field + buttons ── */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/3 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                  Admin Action
                </p>

                {/* Previous note — shown read-only when one exists */}
                {(c.status === "approved" && c.approval_note) && (
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 space-y-0.5">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-500">Previous note (at approval)</p>
                    <p className="text-xs text-zinc-400 leading-relaxed">{c.approval_note}</p>
                  </div>
                )}
                {(c.status === "suspended" && c.rejection_reason) && (
                  <div className="rounded-lg border border-orange-500/20 bg-orange-500/5 px-3 py-2 space-y-0.5">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-orange-400">Previous note (at suspension)</p>
                    <p className="text-xs text-zinc-400 leading-relaxed">{c.rejection_reason}</p>
                  </div>
                )}
                {(c.status === "rejected" && c.rejection_reason) && (
                  <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 space-y-0.5">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-rose-400">Previous note (at rejection)</p>
                    <p className="text-xs text-zinc-400 leading-relaxed">{c.rejection_reason}</p>
                  </div>
                )}

                {/* #261: platform fee — admin only, never shown to the companion or users */}
                {c.status !== "deleted" && c.status !== "rejected" && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-500/20 bg-violet-500/5 px-3 py-2">
                    <label htmlFor={`fee-${c.id}`} className="text-xs text-zinc-300">
                      Platform fee
                    </label>
                    <input
                      id={`fee-${c.id}`}
                      type="number"
                      min={0}
                      max={30}
                      step={1}
                      inputMode="numeric"
                      value={feeValue(c)}
                      onChange={(e) => setFeePct((p) => ({ ...p, [c.id]: e.target.value }))}
                      className={`w-16 rounded-md border bg-black/30 px-2 py-1 text-xs text-zinc-100 outline-none focus:border-violet-500 ${feeValid(feeValue(c)) ? "border-white/10" : "border-rose-500/60"}`}
                    />
                    <span className="text-xs text-zinc-400">%</span>
                    {c.status !== "pending" && (
                      <button
                        onClick={() => saveFee(c)}
                        disabled={feeSaving === c.id || !feeValid(feeValue(c)) || feePct[c.id] === undefined}
                        className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-40"
                      >
                        {feeSaving === c.id ? "…" : feeSaved[c.id] ? "Saved ✓" : "Save fee"}
                      </button>
                    )}
                    <span className="w-full text-[10px] leading-snug text-zinc-500">
                      {c.status === "pending"
                        ? "0–30 % (10–30 % once tokens start), default 20 %. Saved when you approve. Only admins see this."
                        : "0–30 %. A change applies to new sessions only. Only admins see this."}
                    </span>
                    {/* #281: audio/video fee — only while calls are switched on */}
                    {callsEnabled() && (
                      <>
                        <label htmlFor={`callfee-${c.id}`} className="text-xs text-zinc-300">Audio/video fee</label>
                        <input
                          id={`callfee-${c.id}`}
                          type="number"
                          min={0}
                          max={35}
                          step={1}
                          inputMode="numeric"
                          value={callFeeValue(c)}
                          onChange={(e) => setCallFeePct((p) => ({ ...p, [c.id]: e.target.value }))}
                          className={`w-16 rounded-md border bg-black/30 px-2 py-1 text-xs text-zinc-100 outline-none focus:border-violet-500 ${callFeeValid(callFeeValue(c)) ? "border-white/10" : "border-rose-500/60"}`}
                        />
                        <span className="text-xs text-zinc-400">%</span>
                        {c.status !== "pending" && (
                          <button
                            onClick={() => saveCallFee(c)}
                            disabled={feeSaving === c.id || !callFeeValid(callFeeValue(c)) || callFeePct[c.id] === undefined}
                            className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-40"
                          >
                            {feeSaving === c.id ? "…" : "Save"}
                          </button>
                        )}
                        <span className="w-full text-[10px] leading-snug text-zinc-500">
                          Audio/video: 0–35 %, default 25 %, on the companion&apos;s call price only (the call charge is all Imotara&apos;s).
                        </span>
                      </>
                    )}
                  </div>
                )}

                <textarea
                  rows={2}
                  placeholder={
                    c.status === "pending"
                      ? "Reason / note — required for Approve, Reject, and Delete"
                      : "Fresh reason — required for this action (shown separately from previous note)"
                  }
                  value={actionReason[c.id] ?? ""}
                  onChange={(e) => setActionReason((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  className="w-full resize-none rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-violet-500"
                />
                <div className="flex gap-2">
                  {c.status === "pending" && (<>
                    <button
                      onClick={() => handleAction(c.id, "approve")}
                      disabled={actionLoading === c.id || !hasMinLetters(actionReason[c.id] ?? "")}
                      className="flex-1 rounded-lg bg-emerald-600/80 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-40"
                    >
                      {actionLoading === c.id ? "…" : "✓ Approve"}
                    </button>
                    <button
                      onClick={() => handleAction(c.id, "reject")}
                      disabled={actionLoading === c.id || !hasMinLetters(actionReason[c.id] ?? "")}
                      className="flex-1 rounded-lg bg-rose-700/80 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-40"
                    >
                      {actionLoading === c.id ? "…" : "✗ Reject"}
                    </button>
                  </>)}
                  {c.status === "approved" && (
                    <button
                      onClick={() => handleAction(c.id, "suspend")}
                      disabled={actionLoading === c.id || !hasMinLetters(actionReason[c.id] ?? "")}
                      className="flex-1 rounded-lg border border-orange-500/30 bg-orange-500/10 py-2 text-xs font-medium text-orange-300 transition hover:bg-orange-500/20 disabled:opacity-40"
                    >
                      {actionLoading === c.id ? "…" : "Suspend"}
                    </button>
                  )}
                  {c.status === "suspended" && (
                    <button
                      onClick={() => handleAction(c.id, "reinstate")}
                      disabled={actionLoading === c.id || !hasMinLetters(actionReason[c.id] ?? "")}
                      className="flex-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-2 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-40"
                    >
                      {actionLoading === c.id ? "…" : "Reinstate"}
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(c.id, c.display_name)}
                    disabled={actionLoading === c.id || !hasMinLetters(actionReason[c.id] ?? "")}
                    className="rounded-lg border border-rose-500/25 bg-rose-500/8 px-3 py-2 text-xs font-medium text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-40"
                  >
                    {actionLoading === c.id ? "…" : "🗑 Delete"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main AdminPage
// ─────────────────────────────────────────────────────────────────────────────

type Section = "todo" | "comments" | "licenses" | "organizations" | "superadmins" | "stats" | "connect" | "broadcast" | "services";

/**
 * ⚠️ The heading for each one, as a lookup rather than the six-deep nested
 * ternary this used to be inline in the header. A section added without a
 * title is a compile error instead of the word "Dashboard".
 */
const SECTION_TITLES: Record<Section, string> = {
  todo:          "To do",
  comments:      "Blog Comments",
  licenses:      "License Management",
  organizations: "Organisations",
  connect:       "Connect",
  superadmins:   "Super Admins",
  broadcast:     "Broadcast",
  stats:         "Dashboard",
  services:      "Services",
};

const SECTION_KEYS = Object.keys(SECTION_TITLES) as Section[];
/** ⚠️ A reviewer opened from a To do link (?section=connect) stays there; only a section they cannot see sends them to To do (review, 24 Oct). */
const REVIEWER_SECTIONS: Section[] = ["todo", "comments", "connect"];

function isSection(v: string | null): v is Section {
  return v !== null && (SECTION_KEYS as string[]).includes(v);
}

export default function AdminPage() {
  const [token, setToken]     = useState<string | null>(null);
  const [myRole, setMyRole]   = useState<string | null>(null);
  // 🔑 Opens on To do (owner, 24 Oct 2026: "one main page where admin can login and
  // see his/her immediate action points") — every role, reviewers included.
  const [section, setSection] = useState<Section>("todo");
  // ⚠️ Starts true so a signed-in admin never sees the login card flash past
  // while we ask the server whether this tab is already authenticated.
  const [checking, setChecking] = useState(true);

  const [tab, setTab]           = useState<CommentTab>("pending");
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingC, setLoadingC] = useState(false);
  const [counts, setCounts]     = useState({ pending: 0, approved: 0, all: 0 });

  /**
   * 🔴 THE PANEL ASKED FOR A PASSWORD IT ALREADY HAD.
   *
   * The sign-in marker lives in sessionStorage, which is PER TAB. The session
   * itself is an httpOnly cookie good for eight hours. So opening /admin in a
   * second tab — or reopening it after closing the first — showed the login
   * form to somebody who was still signed in, while /admin/social,
   * /admin/analytics and /admin/crisis-events all worked in that same tab,
   * because they ask the server instead of the tab.
   *
   * ⚠️ Found by opening the panel in a fresh tab during an end-to-end pass.
   * /api/admin/auth/me returned 200 while the login card was on screen.
   *
   * ⇒ Ask the server when the tab has nothing. The cookie is the authority on
   * whether somebody is signed in; sessionStorage was only ever a cache of
   * that answer, and a cache miss is not a sign-out.
   */
  useEffect(() => {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) { setToken(saved); setChecking(false); return; }

    let cancelled = false;
    fetch("/api/admin/auth/me", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        const who = d?.admin;
        if (who) {
          const restored = `session:${who.name ?? who.email ?? "admin"}`;
          sessionStorage.setItem(SESSION_KEY, restored);
          setToken(restored);
          if (who.role) {
            setMyRole(who.role);
            if (who.role === "connect_reviewer") setSection((cur) => (REVIEWER_SECTIONS.includes(cur) ? cur : "todo"));
          }
        }
      })
      .catch(() => {})
      // ⛔ Whatever happened, stop holding the screen. A failed check must
      // land on the login form, never on a spinner that never resolves.
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, []);

  /**
   * 🔑 THE SECTION IS IN THE URL, which is what makes the rest of the panel
   * able to point at it. Activity, Crisis and Social are their own pages, so
   * their nav has to LINK back to a section of this one rather than set state
   * in it — and a tile saying "12 organisations" has somewhere to send you.
   *
   * ⚠️ replaceState, not push: switching tabs is not navigation, and filling
   * somebody's Back button with seven tab changes makes Back useless for
   * leaving the panel.
   */
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("section");
    if (isSection(wanted)) setSection(wanted);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("section") === section) return;
    url.searchParams.set("section", section);
    window.history.replaceState(null, "", url);
  }, [section]);

  // ⚠️ The data-theme / data-fontsize override that used to sit here has moved
  // to src/app/admin/layout.tsx, which applies it to EVERY admin route. Three
  // pages had their own copy and five social screens had none.

  // Fetch logged-in admin's role and restrict view for connect_reviewer
  useEffect(() => {
    if (!token) return;
    fetch("/api/admin/auth/me", { credentials: "same-origin" })
      .then(r => r.json())
      .then(d => {
        const role = d.admin?.role as string | undefined;
        if (role) {
          setMyRole(role);
          if (role === "connect_reviewer") setSection((cur) => (REVIEWER_SECTIONS.includes(cur) ? cur : "todo"));
        }
      })
      .catch(() => {});
  }, [token]);

  /**
   * 🔴 THE COUNTS AND THE LIST COME FROM THE SAME TWO REQUESTS.
   *
   * ⛔ This used to run alongside `fetchComments(tab)`, and the default tab is
   * "pending" — so `?status=pending` was requested TWICE, concurrently, on
   * every single load. Measured in the network panel, not guessed.
   *
   * 🔑 And `?status=all` is only pending + approved (the route applies no
   * filter for it), so the "All" tab needs no third round trip either: it is
   * the two lists concatenated, which is also instant.
   */
  const fetchCommentsAndCounts = useCallback(async (status: CommentTab, tok: string) => {
    setLoadingC(true);
    try {
      const headers = { Authorization: `Bearer ${tok}` };
      const [pRes, aRes] = await Promise.all([
        fetch("/api/admin/comments?status=pending", { headers }),
        fetch("/api/admin/comments?status=approved", { headers }),
      ]);
      if (pRes.status === 401 || aRes.status === 401) {
        setToken(null);
        sessionStorage.removeItem(SESSION_KEY);
        return;
      }
      const [pData, aData] = await Promise.all([pRes.json(), aRes.json()]);
      const pending = (pData.comments ?? []) as Comment[];
      const approved = (aData.comments ?? []) as Comment[];
      setCounts({ pending: pending.length, approved: approved.length, all: pending.length + approved.length });
      setComments(status === "pending" ? pending : status === "approved" ? approved : [...pending, ...approved]);
    } finally {
      setLoadingC(false);
    }
  }, []);

  useEffect(() => {
    if (!token || section !== "comments") return;
    void fetchCommentsAndCounts(tab, token);
  }, [token, section, tab, fetchCommentsAndCounts]);

  if (checking) {
    return (
      <main className="mx-auto w-full max-w-5xl px-3 py-6 sm:px-6 sm:py-10">
        <div className="h-9 w-48 animate-pulse rounded-xl bg-white/5" />
        <div className="mt-6 h-12 animate-pulse rounded-xl bg-white/5" />
        <div className="mt-6 space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/5" />)}
        </div>
      </main>
    );
  }

  if (!token) return <LoginGate onAuth={(t) => setToken(t)} />;

  const COMMENT_TABS: { key: CommentTab; label: string; count: number }[] = [
    { key: "pending",  label: "Pending Review", count: counts.pending  },
    { key: "approved", label: "Approved",        count: counts.approved },
    { key: "all",      label: "All",             count: counts.all      },
  ];

  const signOut = async () => {
    if (token?.startsWith("session:")) {
      await fetch("/api/admin/auth/logout", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
    }
    sessionStorage.removeItem(SESSION_KEY);
    setToken(null);
  };

  return (
    <AdminShell
      title={SECTION_TITLES[section]}
      current={section}
      role={myRole}
      onSelect={(key: NavKey) => setSection(key as Section)}
      actions={<SignOutButton onSignOut={() => void signOut()} />}
    >
      <PageTutorial id={`admin-${section}`} {...ADMIN_TUTORIALS[section]} />
      {/* 🔑 Where a To do deep link lands ⇒ _components/scrollToTarget. */}
      <div id="admin-section-body" className="scroll-mt-4" />

      {/* Comments section */}
      {section === "comments" && (
        <>
          {/* \u26a0\ufe0f Each tile now SELECTS the list it counts. They were three plain
              divs: the reader was told "7 pending" and then had to find the
              tab that showed them. */}
          <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
            {([
              { key: "pending"  as CommentTab, label: "Pending",  value: counts.pending,  tone: "amber"   as const },
              { key: "approved" as CommentTab, label: "Approved", value: counts.approved, tone: "emerald" as const },
              { key: "all"      as CommentTab, label: "Total",    value: counts.all,      tone: "indigo"  as const },
            ]).map((t) => (
              <Tile key={t.label} label={t.label} value={t.value} tone={t.tone}
                goesTo={tab === t.key ? undefined : "Show these"}
                onClick={() => setTab(t.key)} />
            ))}
          </div>

          <div className="mb-5 flex gap-1 rounded-xl border border-white/8 bg-white/5 p-1">
            {COMMENT_TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs transition ${
                  tab === t.key ? "bg-white/10 font-medium text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                }`}>
                {t.label}
                {t.count > 0 && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                    tab === t.key ? "bg-indigo-500/30 text-indigo-300" : "bg-white/8 text-zinc-500"
                  }`}>{t.count}</span>
                )}
              </button>
            ))}
          </div>

          {loadingC ? (
            <div className="space-y-3">{[1,2,3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/5" />)}</div>
          ) : comments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
              <p className="text-2xl">{tab === "pending" ? "✅" : tab === "approved" ? "💬" : "📭"}</p>
              <p className="mt-2 text-sm text-zinc-500">
                {tab === "pending" ? "No comments pending." : tab === "approved" ? "No approved comments." : "No comments yet."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {comments.map((c) => (
                <CommentCard key={c.id} comment={c} token={token}
                  onApproved={(id) => {
                    setComments((prev) => prev.map((x) => x.id === id ? { ...x, approved: true } : x));
                    setCounts((prev) => ({ ...prev, pending: prev.pending - 1, approved: prev.approved + 1 }));
                    if (tab === "pending") setComments((prev) => prev.filter((x) => x.id !== id));
                  }}
                  onDeleted={(id) => {
                    setComments((prev) => prev.filter((x) => x.id !== id));
                    setCounts((prev) => {
                      const wasApproved = comments.find((x) => x.id === id)?.approved ?? false;
                      return { ...prev, pending: wasApproved ? prev.pending : prev.pending - 1, approved: wasApproved ? prev.approved - 1 : prev.approved, all: prev.all - 1 };
                    });
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      {section === "licenses"      && <><LicensesSection      token={token} myRole={myRole} /><div className="mt-6"><TokenPrices /></div></>}
      {section === "organizations" && <OrganizationsSection token={token} myRole={myRole} />}
      {section === "connect"       && <ConnectSection       token={token} />}
      {section === "superadmins"   && <SuperAdminsSection   token={token} />}
      {section === "broadcast"     && <BroadcastSection     token={token} />}
      {section === "todo"          && <TodoSection          token={token} />}
      {section === "stats"         && <StatsSection         token={token} />}
      {section === "services"      && <><ServiceHealth /><div className="mt-6"><PaymentsRenewals /></div></>}
    </AdminShell>
  );
}
