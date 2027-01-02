"use client";

import { isInternalAccount, markInternalDevice } from "@/lib/analytics/internalVisitor";
import { afterSignInTarget, openSignIn } from "@/lib/auth/signInOptions";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect, useCallback } from "react";
import ConflictReviewButton from "@/components/imotara/ConflictReviewButton";
import GlobalSearch from "@/components/imotara/GlobalSearch";
import { WhyDifferentInfo } from "@/components/imotara/WhyDifferent";
import { APP_ROUTES } from "@/lib/appRoutes";
import useLicense from "@/hooks/useLicense";
import { prettyTier } from "@/types/license";
import { normaliseTier } from "@/types/license";
import { readShowConnect, SHOW_CONNECT_EVENT, SHOW_CONNECT_KEY } from "@/lib/imotara/connectVisibility";
import { shareCopy, shareImotara } from "@/lib/growth/shareImotara";
import { tallyFunnel } from "@/lib/analytics/visitTallyClient";
import LanguageButton from "@/components/imotara/LanguageButton";
import { useImotaraLang } from "@/lib/lang/imotaraLang";
import { menuStrings, type MenuUi } from "@/lib/imotara/menuStrings";
import { tokensMenuLabel } from "@/lib/imotara/tokenMenuLabel";
import { noticeMenuLabel } from "@/lib/imotara/noticeMenuLabel";
import {
  BookOpen, Briefcase, Building2, CircleHelp, FileText, LifeBuoy, HandHeart, History as HistoryIcon, House, Info, Lock,
  ArrowLeftRight, LogIn, LogOut, Menu, Search, MessageCircle, Newspaper, Clapperboard, Settings as SettingsIcon, Share2, Shield, Smile, Sparkles, Sprout, Users, X, Flower2, BookHeart, Wind, Coins, Megaphone,
  type LucideIcon,
} from "lucide-react";

// #354 (owner 28 Dec 2026, design C): the bar shows ONLY a Chat | Stars switch. Everything else sits in one
// ☰ menu (same menu on computer and phone). The phone-browser bottom bar is gone.
// #363 (owner 31 Dec 2026, menu design A): every word follows the ONE Imotara language (#362) ⇒ menuStrings.
const SWITCH_LINKS: { href: string; key: keyof MenuUi; icon: LucideIcon }[] = [
  { href: "/chat", key: "chat", icon: MessageCircle },
  { href: "/stars", key: "starsShort", icon: Sparkles },
];

// #363 design A: "Explore Imotara" — the big features as picture tiles at the TOP of the ☰ menu, so nobody has
// to search for them. Stars needs its access check, Yoga/Stories their site switches, Connect the person's own
// "Show Connect" switch (#108). Breathing opens the chat's breathing exercise.
const PRIMARY_LINKS: { href: string; key: keyof MenuUi; icon: LucideIcon }[] = [
  { href: "/chat", key: "chat", icon: MessageCircle },
  { href: "/stars", key: "stars", icon: Sparkles },
  // #358 (owner 28 Dec 2026): free — shown only when IMOTARA_YOGA=on (/api/yoga/on)
  { href: "/yoga", key: "yoga", icon: Flower2 },
  // #360 (owner 29 Dec 2026): free — shown only when IMOTARA_STORIES=on (/api/stories/on)
  { href: "/stories", key: "stories", icon: BookHeart },
  { href: "/chat?breathe=1", key: "breathing", icon: Wind },
  { href: "/connect", key: "connect", icon: Users },
];

// The rest of the ☰ menu (#363 design A, owner 31 Dec 2026): Your space · Help & safety · More · legal;
// Admin last and faint. Every page the old menu had is still here. #354: every row has an icon.
type MoreLink = { href: string; label: string; icon: LucideIcon; faint?: boolean } | { share: true; label: string; icon: LucideIcon };
type MoreSection = { heading?: string; items: MoreLink[] };

export function buildMoreSections(opts: { orgHref: string | null; shareLabel: string; m?: MenuUi; tokens?: boolean; notice?: boolean; lang?: string }): MoreSection[] {
  const m = opts.m ?? menuStrings("en");
  return [
    {
      heading: m.yourSpace,
      items: [
        { href: "/", label: m.home, icon: House },
        { href: "/feel", label: m.feel, icon: Smile },
        { href: "/grow", label: m.reflection, icon: Sprout },
        { href: "/history", label: m.history, icon: HistoryIcon },
        // #361 step 24: the token page — only while tokens are switched on (/api/tokens/on). 22 languages (step 25).
        ...(opts.tokens ? [{ href: "/tokens", label: tokensMenuLabel(opts.lang ?? "en"), icon: Coins }] : []),
        ...(opts.orgHref ? [{ href: opts.orgHref, label: m.organisation, icon: Building2 }] : []),
        { href: "/settings", label: m.settings, icon: SettingsIcon },
      ],
    },
    {
      heading: m.helpSafety,
      items: [
        // #361 step 32: "What's changing" — only during the 30-day notice window (until Day 30).
        ...(opts.notice ? [{ href: "/whats-new", label: noticeMenuLabel(opts.lang ?? "en"), icon: Megaphone }] : []),
        { href: "/help", label: m.help, icon: CircleHelp },
        { href: "/tutorial", label: m.tutorial, icon: BookOpen },
        // #344 ③ (WA ESHB 2225): the crisis protocol must be reachable inside the app and on the website.
        { href: "/crisis-protocol", label: m.crisis, icon: LifeBuoy },
      ],
    },
    {
      heading: m.more,
      items: [
        // #196 (owner, 1 Dec 2026): always here — share without being asked
        { share: true, label: opts.shareLabel, icon: Share2 },
        { href: "/connect/register", label: m.join, icon: HandHeart },
        { href: "/about", label: m.about, icon: Info },
        { href: "/blog", label: m.blog, icon: Newspaper },
        // 02 Jan 2027 (owner): every Imotara video, by topic (src/data/videoLibrary.ts)
        { href: "/blog/videos", label: m.videos, icon: Clapperboard },
        { href: "/careers", label: m.careers, icon: Briefcase },
      ],
    },
    {
      items: [
        { href: "/privacy", label: m.privacy, icon: Shield },
        { href: "/terms", label: m.terms, icon: FileText },
        { href: "/admin", label: "Admin", icon: Lock, faint: true },
      ],
    },
  ];
}

// #354 account A (owner 28 Dec 2026, same as the app): a filled letter circle with a small plan tag —
// green ring = Free, gold ring = paid. Short tags only where the word is long (one tier→label map: prettyTier).
export function planTag(tier: unknown): string {
  const t = normaliseTier(tier);
  if (t === "enterprise") return "ORG";
  if (t === "edu") return "EDU";
  return prettyTier(t).toUpperCase();
}
export function accountName(user: { email?: string | null; user_metadata?: Record<string, unknown> | null } | null | undefined): string {
  const m = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const n = [m.full_name, m.name].find((v) => typeof v === "string" && v.trim()) as string | undefined;
  if (n) return n.trim();
  return String(user && user.email ? user.email : "").split("@")[0] || "";
}
export function initialOf(name: string, email?: string | null): string {
  const v = (name || email || "").trim();
  return v ? Array.from(v)[0].toUpperCase() : "";
}
export function providerName(p: unknown): string {
  const v = String(p ?? "").toLowerCase();
  if (v === "google") return "Google";
  if (v === "apple") return "Apple";
  if (v === "azure") return "Microsoft";
  if (v === "linkedin_oidc" || v === "linkedin") return "LinkedIn";
  return "email";
}

function Avatar({ letter, paid, tag, size }: { letter: string; paid: boolean; tag?: string; size: number }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span
        className={`flex h-full w-full items-center justify-center rounded-full bg-[#4f46e5] font-semibold text-white ring-2 ${paid ? "ring-[#fbbf24]" : "ring-[#22c55e]"}`}
        style={{ fontSize: Math.round(size * 0.45) }}
      >
        {letter}
      </span>
      {tag && (
        <span className={`absolute inset-x-0 -bottom-1.5 mx-auto w-fit rounded-full px-1 text-[8px] font-bold leading-[12px] tracking-wide ${paid ? "bg-[#fbbf24] text-zinc-900" : "bg-[#22c55e] text-white"}`}>
          {tag}
        </span>
      )}
    </span>
  );
}

// #354 account A — the card under the letter circle (signed in). Same rows as the app's account card.
type HeaderUser = { email?: string | null; user_metadata?: Record<string, unknown> | null; app_metadata?: { provider?: unknown } | null };
function AccountCard({ user, license, onClose, onSwitch, onSignOut, m }: {
  user: HeaderUser; license: { loading: boolean; tier: string; expiresAt: string | null; tokensExtras?: boolean }; m: MenuUi;
  onClose: () => void; onSwitch: () => void; onSignOut: () => void;
}) {
  return (
<div className="absolute end-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl border border-zinc-200 bg-white/95 p-3 shadow-lg backdrop-blur-xl dark:border-zinc-700/60 dark:bg-zinc-900/95">
      <div className="flex items-center gap-3 px-1 pb-3">
        <Avatar size={44} letter={initialOf(accountName(user), user.email)} paid={!license.loading && license.tier !== "free"} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">{accountName(user)}</p>
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{user.email}</p>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500">{m.signedInWith.replace("{p}", providerName(user.app_metadata?.provider))}</p>
        </div>
      </div>
      {!license.loading && (
        <Link href={license.tier === "free" ? (license.tokensExtras ? "/tokens" : "/upgrade") : "/settings"} onClick={onClose}
          aria-label={`Your plan: ${prettyTier(license.tier)}`}
          className="mb-2 flex items-center gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700/60">
          <span className="text-zinc-500 dark:text-zinc-400">{m.plan}</span>
          <span className={license.tier === "free" ? "font-semibold text-[#22c55e]" : "font-semibold text-[#fbbf24]"}>{prettyTier(license.tier)}</span>
          <span className="ms-auto text-xs text-zinc-500 dark:text-zinc-400">
            {license.tier === "free"
              ? <span className="font-medium text-indigo-600 dark:text-indigo-300">{m.upgrade} ›</span>
              : license.expiresAt ? m.renews.replace("{date}", new Date(license.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })) : ""}
          </span>
        </Link>
      )}
      <Link href="/settings" onClick={onClose} className={`${MENU_ROW_CLASS} ${MENU_ROW_IDLE}`}>
        <MenuIcon icon={SettingsIcon} t={TONE.slate} /><span>{m.settings}</span>
      </Link>
      <button type="button" onClick={() => { onClose(); onSwitch(); }} className={`${MENU_ROW_CLASS} ${MENU_ROW_IDLE}`}>
        <MenuIcon icon={ArrowLeftRight} t={TONE.indigo} /><span>{m.switchAccount}</span>
      </button>
      <button type="button" onClick={() => { onClose(); onSignOut(); }}
        className={`${MENU_ROW_CLASS} text-[#f87171] hover:bg-red-50 dark:hover:bg-white/5`}>
        <MenuIcon icon={LogOut} t={TONE.red} /><span>{m.signOut}</span>
      </button>
    </div>
  );
}

const isOn = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

const MENU_ROW_CLASS = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-sm transition-colors";
const MENU_ROW_ACTIVE = "bg-violet-100 font-semibold text-zinc-900 dark:bg-violet-500/25 dark:text-zinc-50";

// Owner 02 Jan 2027, pick "B: soft tiles + icon chips": every ☰ item has its own colour —
// a soft tinted tile (Explore) or a small tinted icon square (rows). Text stays zinc, so it
// reads the same in light and dark; the selected item adds a strong border / violet row.
type Tone = { tile: string; tileOn: string; chip: string };
const tone = (tile: string, tileOn: string, chip: string): Tone => ({ tile, tileOn, chip });
const TONE = {
  violet: tone("border-violet-300/70 bg-violet-50 hover:bg-violet-100 dark:border-violet-400/25 dark:bg-violet-500/10 dark:hover:bg-violet-500/20", "border-violet-500 bg-violet-100 dark:border-violet-400 dark:bg-violet-500/25", "bg-violet-500/15 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300"),
  amber: tone("border-amber-300/70 bg-amber-50 hover:bg-amber-100 dark:border-amber-400/25 dark:bg-amber-500/10 dark:hover:bg-amber-500/20", "border-amber-500 bg-amber-100 dark:border-amber-400 dark:bg-amber-500/25", "bg-amber-500/15 text-amber-600 dark:bg-amber-400/20 dark:text-amber-300"),
  emerald: tone("border-emerald-300/70 bg-emerald-50 hover:bg-emerald-100 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20", "border-emerald-500 bg-emerald-100 dark:border-emerald-400 dark:bg-emerald-500/25", "bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300"),
  rose: tone("border-rose-300/70 bg-rose-50 hover:bg-rose-100 dark:border-rose-400/25 dark:bg-rose-500/10 dark:hover:bg-rose-500/20", "border-rose-500 bg-rose-100 dark:border-rose-400 dark:bg-rose-500/25", "bg-rose-500/15 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300"),
  sky: tone("border-sky-300/70 bg-sky-50 hover:bg-sky-100 dark:border-sky-400/25 dark:bg-sky-500/10 dark:hover:bg-sky-500/20", "border-sky-500 bg-sky-100 dark:border-sky-400 dark:bg-sky-500/25", "bg-sky-500/15 text-sky-600 dark:bg-sky-400/20 dark:text-sky-300"),
  teal: tone("border-teal-300/70 bg-teal-50 hover:bg-teal-100 dark:border-teal-400/25 dark:bg-teal-500/10 dark:hover:bg-teal-500/20", "border-teal-500 bg-teal-100 dark:border-teal-400 dark:bg-teal-500/25", "bg-teal-500/15 text-teal-600 dark:bg-teal-400/20 dark:text-teal-300"),
  indigo: tone("", "", "bg-indigo-500/15 text-indigo-600 dark:bg-indigo-400/20 dark:text-indigo-300"),
  orange: tone("", "", "bg-orange-500/15 text-orange-600 dark:bg-orange-400/20 dark:text-orange-300"),
  green: tone("", "", "bg-green-500/15 text-green-600 dark:bg-green-400/20 dark:text-green-300"),
  blue: tone("", "", "bg-blue-500/15 text-blue-600 dark:bg-blue-400/20 dark:text-blue-300"),
  yellow: tone("", "", "bg-yellow-500/20 text-yellow-700 dark:bg-yellow-400/20 dark:text-yellow-300"),
  cyan: tone("", "", "bg-cyan-500/15 text-cyan-600 dark:bg-cyan-400/20 dark:text-cyan-300"),
  red: tone("", "", "bg-red-500/15 text-red-600 dark:bg-red-400/20 dark:text-red-300"),
  fuchsia: tone("", "", "bg-fuchsia-500/15 text-fuchsia-600 dark:bg-fuchsia-400/20 dark:text-fuchsia-300"),
  pink: tone("", "", "bg-pink-500/15 text-pink-600 dark:bg-pink-400/20 dark:text-pink-300"),
  purple: tone("", "", "bg-purple-500/15 text-purple-600 dark:bg-purple-400/20 dark:text-purple-300"),
  slate: tone("border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700/60 dark:hover:bg-white/5", "border-violet-500 bg-violet-100 dark:border-violet-400 dark:bg-violet-500/25", "bg-slate-500/15 text-slate-600 dark:bg-slate-400/20 dark:text-slate-300"),
} as const;
const TONE_BY_HREF: Record<string, Tone> = {
  "/chat": TONE.violet, "/stars": TONE.amber, "/yoga": TONE.emerald, "/stories": TONE.rose,
  "/chat?breathe=1": TONE.sky, "/connect": TONE.teal,
  "/": TONE.indigo, "/feel": TONE.orange, "/grow": TONE.green, "/history": TONE.blue,
  "/tokens": TONE.yellow, "/settings": TONE.slate, "/whats-new": TONE.fuchsia,
  "/help": TONE.cyan, "/tutorial": TONE.indigo, "/crisis-protocol": TONE.red,
  "/connect/register": TONE.teal, "/about": TONE.sky, "/blog": TONE.purple, "/blog/videos": TONE.rose,
  "/careers": TONE.amber, "/privacy": TONE.emerald, "/terms": TONE.slate,
};
const toneFor = (href: string): Tone => TONE_BY_HREF[href] ?? TONE.slate;

/** A row's coloured icon: a small tinted square (same size in every row). */
function MenuIcon({ icon: Icon, t }: { icon: LucideIcon; t: Tone }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 rounded-lg p-[3px] ${t.chip}`}>
      <Icon className="h-4 w-4" />
    </span>
  );
}
const MENU_ROW_IDLE = "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/5";
const MENU_ROW_FAINT = "text-xs text-zinc-400 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-white/5";

export default function SiteHeader() {
  const pathname = usePathname();
  const onAppRoute = APP_ROUTES.some((r) => (pathname ?? "") === r || (pathname ?? "").startsWith(`${r}/`));
  const [mounted, setMounted] = useState(false);
  // #354: ONE ☰ menu for computer and phone (button + panel share one ref, so the outside-click
  // check never races the button's own click).
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  // #354 account A: the account card (signed in) — its own button + panel ref, like the ☰ menu.
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const [isMac, setIsMac] = useState(false);
  const [user, setUser] = useState<any>(null);
  // 🔑 Same hook the rest of the app uses, so the header can never disagree
  // with the plan card. It re-reads on auth change, tab focus and after a
  // purchase — see lib/imotara/licenseRefresh.ts.
  const license = useLicense();
  const [orgHref, setOrgHref] = useState<string | null>(null);
  const sbRef = useRef<any>(null);

  // #108 (owner 22 Nov 2026): the Connect tab shows only when the person switched it on in
  // Settings → Appearance. OFF by default. Follows the switch live (same tab + other tabs).
  const [showConnect, setShowConnect] = useState(false);
  useEffect(() => {
    setShowConnect(readShowConnect());
    const onChange = () => setShowConnect(readShowConnect());
    const onStorage = (e: StorageEvent) => { if (e.key === SHOW_CONNECT_KEY) onChange(); };
    window.addEventListener(SHOW_CONNECT_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SHOW_CONNECT_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  // #334: "Stars" in the switch only when this account may see the page (same rule as /stars).
  const [showStars, setShowStars] = useState(false);
  const switchLinks = SWITCH_LINKS.filter((l) => l.href !== "/stars" || showStars);
  const [showYoga, setShowYoga] = useState(false);
  const [showStories, setShowStories] = useState(false);
  const [showTokens, setShowTokens] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const primaryLinks = PRIMARY_LINKS.filter((l) => (l.href !== "/connect" || showConnect) && (l.href !== "/yoga" || showYoga) && (l.href !== "/stories" || showStories) && (l.href !== "/stars" || showStars));
  // #362/#363: the menu speaks the person's one Imotara language and switches the moment it changes.
  const uiLang = useImotaraLang();
  const m = menuStrings(uiLang);

  useEffect(() => {
    setMounted(true);
    setIsMac(/Macintosh|MacIntel|MacPPC|Mac68K/.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    let sub: any;
    (async () => {
      const { createBrowserClient } = await import("@supabase/ssr");
      const sb = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );
      sbRef.current = sb;
      const { data: { session } } = await sb.auth.getSession();
      setUser(session?.user ?? null);
      const { data: { subscription } } = sb.auth.onAuthStateChange((_e: any, s: any) => {
        setUser(s?.user ?? null);
      });
      sub = subscription;
    })();
    return () => { sub?.unsubscribe(); };
  }, []);

  // #297 (owner 21 Dec 2026): a signed-in internal account (team / family) marks this device as ours,
  // so Analytics and our visit tally stop counting it ⇒ lib/analytics/internalVisitor.ts
  useEffect(() => {
    if (isInternalAccount(user)) markInternalDevice();
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/astro/access", { credentials: "same-origin", cache: "no-store" })
      .then((r) => { if (!cancelled) setShowStars(r.ok); })
      .catch(() => { if (!cancelled) setShowStars(false); });
    return () => { cancelled = true; };
  }, [user]);

  // #358: the Yoga row follows the owner's switch (one small public read, cached).
  useEffect(() => {
    let cancelled = false;
    fetch("/api/yoga/on")
      .then((r) => (r.ok ? r.json() : { on: false }))
      .then((j) => { if (!cancelled) setShowYoga(j?.on === true); })
      .catch(() => { if (!cancelled) setShowYoga(false); });
    return () => { cancelled = true; };
  }, []);

  // #360: the Stories row follows the owner's switch the same way.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/stories/on")
      .then((r) => (r.ok ? r.json() : { on: false }))
      .then((j) => { if (!cancelled) setShowStories(j?.on === true); })
      .catch(() => { if (!cancelled) setShowStories(false); });
    return () => { cancelled = true; };
  }, []);

  // #361 step 24: the Tokens row follows the tokens switch the same way.
  useEffect(() => {
    let cancelled = false;
    // #361 step 30: signed in ⇒ ?me=1, so our internal accounts see the row early (IMOTARA_TOKENS=internal).
    fetch(user?.id ? "/api/tokens/on?me=1" : "/api/tokens/on", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { on: false }))
      .then((j) => { if (!cancelled) { setShowTokens(j?.on === true); setShowNotice(j?.notice === true); } })
      .catch(() => { if (!cancelled) { setShowTokens(false); setShowNotice(false); } });
    return () => { cancelled = true; };
  }, [user?.id]);

  // Org-dashboard nav entry — only shown to signed-in org members/admins.
  useEffect(() => {
    if (!user) { setOrgHref(null); return; }
    let cancelled = false;
    fetch("/api/license/status", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((json) => { if (!cancelled) setOrgHref(json?.org?.orgId ? "/org/dashboard" : null); })
      .catch(() => { if (!cancelled) setOrgHref(null); });
    return () => { cancelled = true; };
  }, [user]);

  // 🔴 Mirrors settings/page.tsx's handleSignIn. The header first linked to
  // /login — WRONG: that page is the organisation email+password form ("For
  // organisation accounts set up by an Imotara admin"), not the way ordinary
  // users sign in. Reported 2026-10-01: Settings worked, the header did not.
  //
  // 🔑 `prompt: "select_account"` is NOT optional. Without it Google silently
  // reuses whichever Google account is already active in the browser, signing
  // someone into a completely different Imotara account with no visible choice
  // — a real bug that was fixed once already; do not "tidy" it away.
  const [signingIn, setSigningIn] = useState(false);
  const handleSignIn = useCallback(async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      // #134: one panel for every way in ⇒ components/auth/SignInPanel.tsx
      openSignIn(afterSignInTarget(pathname)); // home + Settings ⇒ chat (owner 20 Dec)
    } finally { setSigningIn(false); }
  }, [signingIn, pathname]);

  const handleSignOut = useCallback(async () => {
    if (sbRef.current) await sbRef.current.auth.signOut();
  }, []);

  // #354: "Switch account" — sign out, then the one sign-in panel (Google asks which account: select_account).
  const switchAccount = useCallback(async () => {
    if (sbRef.current) await sbRef.current.auth.signOut();
    openSignIn(afterSignInTarget(pathname));
  }, [pathname]);

  // Cmd+K / Ctrl+K → search; Escape → close any open overlay
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
        setSearchOpen(false);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Close the ☰ menu when clicking/tapping outside it
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      // #362: the language list opens on top of the page (outside this panel) — tapping it is not "outside"
      if ((e.target as Element | null)?.closest?.("[data-imotara-lang-sheet]")) return;
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [menuOpen]);
  useEffect(() => {
    function outside(e: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    }
    if (accountOpen) {
      document.addEventListener("mousedown", outside);
      return () => document.removeEventListener("mousedown", outside);
    }
  }, [accountOpen]);

  // Close the menus on route change
  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  // #196: the friend's message in the visitor's language when we have it (English otherwise); a toast when the link is copied.
  const [shareToast, setShareToast] = useState<string | null>(null);
  async function shareFromMenu() {
    tallyFunnel("share_menu_click");
    const lang = typeof navigator !== "undefined" ? navigator.language : "en";
    const r = await shareImotara(lang);
    if (r === "copied") { setShareToast(shareCopy(lang).copied); setTimeout(() => setShareToast(null), 3000); }
  }

  const moreSections = buildMoreSections({
    orgHref,
    shareLabel: shareCopy(uiLang).menu,
    m,
    tokens: showTokens,
    notice: showNotice,
    lang: uiLang,
  });

  const close = () => setMenuOpen(false);
  const menuRow = (key: string, href: string, label: string, Icon: LucideIcon, faint?: boolean) => {
    const active = isOn(pathname ?? "", href);
    return (
      <Link key={key} href={href} onClick={close} aria-current={active ? "page" : undefined}
        className={`${MENU_ROW_CLASS} ${active ? MENU_ROW_ACTIVE : faint ? MENU_ROW_FAINT : MENU_ROW_IDLE}`}>
        {faint ? <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" /> : <MenuIcon icon={Icon} t={toneFor(href)} />}
        <span>{label}</span>
        {active && <span aria-hidden className="ms-auto h-4 w-1 shrink-0 rounded-full bg-violet-500 dark:bg-violet-400" />}
      </Link>
    );
  };
  const divider = <div className="my-1 border-t border-zinc-200/70 dark:border-zinc-700/40" />;

  // The ☰ panel — one renderer, one order, computer and phone (owner 21 Dec order kept; #354 icons).
  function renderMenu() {
    return (
      <nav className="flex flex-col gap-0.5" aria-label={m.menu}>
        {/* #362: the language first — one change here changes all of Imotara */}
        <LanguageButton variant="row" className="mb-1" />
        <p className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">{m.explore}</p>
        <div className="grid grid-cols-3 gap-1.5 px-1 pb-1">
          {primaryLinks.map((l) => {
            const active = l.href.startsWith("/chat?") ? false : isOn(pathname ?? "", l.href);
            return (
              <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  // already in the chat: open the breathing exercise there (same page, no navigation)
                  if (l.key === "breathing" && pathname === "/chat") { e.preventDefault(); window.dispatchEvent(new Event("imotara:open-breathing")); }
                  close();
                }}
                className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-[11.5px] leading-tight transition-colors ${active
                  ? `border-2 font-semibold text-zinc-900 dark:text-zinc-50 ${toneFor(l.href).tileOn}`
                  : `border text-zinc-700 dark:text-zinc-200 ${toneFor(l.href).tile}`}`}>
                <span aria-hidden className={`inline-flex rounded-lg p-1 ${toneFor(l.href).chip}`}>
                  <l.icon className="h-5 w-5" />
                </span>
                <span>{m[l.key]}</span>
              </Link>
            );
          })}
        </div>
        {moreSections.map((section, sIdx) => (
          <div key={sIdx}>
            {divider}
            {section.heading && (
              <p className="px-3 pb-0.5 pt-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                {section.heading}
              </p>
            )}
            {section.items.map((item, iIdx) =>
              "share" in item ? (
                <button key={`share-${iIdx}`} type="button"
                  onClick={() => { close(); void shareFromMenu(); }}
                  className={`${MENU_ROW_CLASS} ${MENU_ROW_IDLE}`}>
                  <MenuIcon icon={item.icon} t={TONE.pink} />
                  <span>{item.label}</span>
                </button>
              ) : menuRow(`${sIdx}-${iIdx}-${item.href}`, item.href, item.label, item.icon, item.faint),
            )}
          </div>
        ))}
      </nav>
    );
  }

  return (
    <>
      {searchOpen && <GlobalSearch onClose={() => setSearchOpen(false)} />}
      {shareToast && (
        <div role="status" className="fixed inset-x-0 bottom-6 z-[70] mx-auto w-fit max-w-[90vw] rounded-full bg-zinc-900/90 px-4 py-2 text-sm text-zinc-50 shadow-lg dark:bg-zinc-100 dark:text-zinc-900">
          {shareToast}
        </div>
      )}

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-zinc-900 focus:rounded"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 w-full border-b border-white/12 bg-white/75 bg-[radial-gradient(circle_at_0%_0%,rgba(129,140,248,0.16),transparent_55%),radial-gradient(circle_at_100%_0%,rgba(45,212,191,0.16),transparent_55%)] backdrop-blur-xl transition-colors dark:border-zinc-800/80 dark:bg-black/70">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-6">
          {/* LEFT: Logo / brand */}
          <div className="flex min-w-0 items-center sm:flex-1">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-zinc-900 transition hover:text-zinc-700 dark:text-zinc-50 dark:hover:text-zinc-200"
            aria-label="Imotara home"
          >
            {/* dangerouslySetInnerHTML opts this node out of React hydration entirely,
                so browser extensions that remove <img> tags don't cause warnings. */}
            <span
              suppressHydrationWarning
              dangerouslySetInnerHTML={{ __html:
                '<img src="/android-chrome-192.png" width="28" height="28" alt="Imotara"' +
                ' class="rounded-xl shadow-[0_10px_25px_rgba(15,23,42,0.8)]" decoding="async" />'
              }}
            />
            <span className="hidden md:inline">Imotara</span>
          </Link>
          {/* #214b ③ (owner 21 Dec 2026): ⓘ beside the name → "Why Imotara is different" (all 6 points) */}
          <span className="ms-1.5"><WhyDifferentInfo fixedLang={/^\/(bn|hi|ta)(\/|$)/.exec(pathname ?? "")?.[1]} /></span>
          </div>

          {/* CENTER: #354 design C — the Chat | Stars switch, the only thing in the bar (computer + phone).
              Rendered after hydration only, like the old links (stale SSR cache mismatches). */}
          <nav aria-label="Main navigation" className="flex shrink-0 justify-center">
            {mounted && (
              <div className="inline-flex rounded-full bg-zinc-900/[0.06] p-0.5 ring-1 ring-zinc-900/5 dark:bg-white/[0.07] dark:ring-white/10">
                {switchLinks.map((l) => {
                  const active = isOn(pathname ?? "", l.href);
                  const Icon = l.icon;
                  return (
                    <Link
                      key={l.href}
                      href={l.href}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] transition-colors sm:px-4 sm:text-sm ${
                        active
                          ? "imotara-nav-active im-site-active bg-zinc-900/90 font-medium text-zinc-50 shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
                          : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-50"
                      }`}
                    >
                      <Icon aria-hidden className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      {m[l.key]}
                    </Link>
                  );
                })}
              </div>
            )}
          </nav>

          {/* RIGHT: plan + search + conflicts + ☰ menu */}
          <div className="flex min-w-0 items-center justify-end gap-1.5 sm:flex-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={m.search}
              className="hidden sm:flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-zinc-500 transition hover:bg-white/10 hover:text-zinc-300 dark:border-zinc-700/60"
            >
              <span aria-hidden>🔍</span>
              <span className="hidden sm:inline text-[10px] opacity-60" suppressHydrationWarning>
                {mounted ? (isMac ? "⌘K" : "Ctrl K") : ""}
              </span>
            </button>

            {/* Conflicts — was TopBar's, and the only thing it had that this
                header did not. ConflictReviewButton was already imported here
                and never rendered; it renders on app routes, where a sync
                conflict is something you can actually act on. */}
            {onAppRoute && (
              <div className="hidden sm:block h-7">
                <ConflictReviewButton />
              </div>
            )}

            {/* 🔴 WHICH ACCOUNT IS THIS? Owner, 2026-10-10: show the email the person is signed in with.
                Wide screens: here, beside the letter circle; every screen: the account card + the ☰ menu. */}
            {mounted && user?.email && (
              <span title={user.email} className="hidden lg:inline-block max-w-[160px] truncate text-xs text-zinc-500 dark:text-zinc-400">
                {user.email}
              </span>
            )}

            {/* #354 account A (owner 28 Dec 2026, same as the app). Signed in: letter circle + plan tag; tap ⇒ the
                account card (name, 🔴 the EMAIL — owner 10 Oct: always show which account —, how signed in,
                plan, Settings, Switch account, Sign out). Signed out: "Sign in" (the one sign-in panel).
                🔴 Plan hidden until the licence has loaded (never flash "Free" at a Plus subscriber, 30 Sep). */}
            {mounted && (user ? (
              <div className="relative" ref={accountRef}>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); setAccountOpen((v) => !v); }}
                  aria-label={`Account: ${user.email ?? accountName(user)}`}
                  aria-expanded={accountOpen}
                  title={user.email ?? undefined}
                  className="flex h-9 w-9 items-center justify-center rounded-full"
                >
                  <Avatar size={30} letter={initialOf(accountName(user), user.email)} paid={!license.loading && license.tier !== "free"}
                    tag={license.loading ? undefined : planTag(license.tier)} />
                </button>
                {accountOpen && (
                  <AccountCard user={user} license={license} onClose={() => setAccountOpen(false)}
                    onSwitch={() => void switchAccount()} onSignOut={() => void handleSignOut()} m={m} />
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => { setMenuOpen(false); handleSignIn(); }}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#0369a1] dark:border-[#38bdf8] px-2.5 py-1 text-[13px] font-medium sm:px-3 sm:py-1.5 sm:text-sm text-[#0369a1] transition hover:bg-sky-50 disabled:opacity-60 dark:text-[#38bdf8] dark:hover:bg-white/5"
              >
                <LogIn aria-hidden className="h-4 w-4" />
                {/* Smallest phones (under 360 px): the icon alone, or it runs into the Chat | Stars switch. */}
                <span className="max-[359px]:sr-only">{signingIn ? m.signingIn : m.signIn}</span>
              </button>
            ))}

            {/* ☰ — the one menu (computer + phone). Button and panel share menuRef. */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => { setAccountOpen(false); setMenuOpen((v) => !v); }}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-600 transition hover:bg-white/10 hover:text-zinc-900 dark:border-zinc-700/60 dark:text-zinc-300 dark:hover:text-zinc-50"
              >
                {menuOpen ? <X aria-hidden className="h-4 w-4" /> : <Menu aria-hidden className="h-4 w-4" />}
              </button>

              {menuOpen && (
                <div className="absolute end-0 top-full z-50 mt-2 max-h-[calc(100vh-5rem)] w-[min(17rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-700/60 dark:bg-zinc-900">
                  {/* Sign in / Sign out — menu. First thing in the menu, so nobody has to hunt for it.
                      Behind `mounted` (user is resolved client-side; no SSR guess). Tapping closes the
                      menu first, or it stays open over the page while the sign-in panel opens. */}
                  {mounted && (user ? (
                    <>
                      {user?.email && (
                        <div className="truncate px-3 pb-1 pt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {user.email}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); handleSignOut(); }}
                        aria-label={m.signOut}
                        className={`${MENU_ROW_CLASS} ${MENU_ROW_IDLE}`}
                      >
                        <MenuIcon icon={LogOut} t={TONE.slate} />
                        <span>{m.signOut}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); handleSignIn(); }}
                      disabled={signingIn}
                      aria-label={m.signIn}
                      className={`${MENU_ROW_CLASS} font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-60 dark:text-indigo-300 dark:hover:bg-white/5`}
                    >
                      <MenuIcon icon={LogIn} t={TONE.indigo} />
                      <span>{signingIn ? m.signingIn : m.signIn}</span>
                    </button>
                  ))}
                  {/* #354 (as the app's ☰): the plan, signed in or not (owner 1 Oct: shown in BOTH states). */}
                  {mounted && !license.loading && (
                    <Link href={license.tier === "free" ? (license.tokensExtras ? "/tokens" : "/upgrade") : "/settings"} onClick={close}
                      className={`${MENU_ROW_CLASS} ${MENU_ROW_IDLE}`}>
                      <MenuIcon icon={Sparkles} t={TONE.amber} />
                      <span>{m.plan}: {prettyTier(license.tier)}</span>
                      {license.tier === "free" && <span className="ms-auto text-xs font-medium text-indigo-600 dark:text-indigo-300">{m.upgrade} ›</span>}
                    </Link>
                  )}
                  <button type="button" onClick={() => { close(); setSearchOpen(true); }}
                    className={`sm:hidden ${MENU_ROW_CLASS} ${MENU_ROW_IDLE}`}>
                    <MenuIcon icon={Search} t={TONE.slate} /><span>{m.search}</span>
                  </button>
                  {divider}
                  {renderMenu()}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
