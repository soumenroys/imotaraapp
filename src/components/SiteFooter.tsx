import Link from "next/link";
import Image from "next/image";
import packageJson from "../../package.json";
import { BUSINESS } from "@/lib/imotara/businessIdentity";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import ShowWhenConnectOn from "@/components/imotara/ShowWhenConnectOn";

// ─── SVG icons ────────────────────────────────────────────────────────────────

function IconX() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden>
      <path d="M18.9 2H22l-6.8 7.8L23 22h-6.8l-5.3-6.8L4.9 22H2l7.4-8.5L1 2h7l4.8 6.1L18.9 2Zm-1.2 18h1.7L7.3 3.9H5.5L17.7 20Z" />
    </svg>
  );
}

function IconLinkedIn() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden>
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.86-3.04-1.86 0-2.14 1.45-2.14 2.95v5.66H9.35V9h3.41v1.56h.05c.48-.9 1.65-1.86 3.39-1.86 3.63 0 4.3 2.39 4.3 5.49v6.26ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.11 20.45H3.57V9h3.54v11.45ZM22 2H2v20h20V2Z" />
    </svg>
  );
}

function IconInstagram() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconYouTube() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8ZM10 15V9l5.2 3L10 15Z" />
    </svg>
  );
}
/** Facebook's "f" mark. */
function IconFacebook() {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
            <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.45-4.92 8.45-9.94Z" />
        </svg>
    );
}


function IconMail() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="m3 7 9 6 9-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function IconApple() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden>
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.7 9.05 7.4c1.31.07 2.22.72 2.98.75.97-.18 1.91-.78 2.92-.84 1.23-.07 2.46.47 3.14 1.5-2.62 1.57-1.98 4.97.61 5.95-.49 1.44-1.14 2.86-1.65 3.52ZM12.03 7.25c-.17-2.37 1.83-4.46 4.08-4.56.25 2.58-2.28 4.72-4.08 4.56Z" />
    </svg>
  );
}

function IconAndroid() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden>
      <path d="M17.523 15.341 19 12.668a.5.5 0 0 0-.183-.683.499.499 0 0 0-.683.183l-1.499 2.697A9.03 9.03 0 0 0 12 14a9.03 9.03 0 0 0-4.635 1.265l-1.5-2.697a.499.499 0 0 0-.865.5l1.476 2.673C4.166 17.35 3 19.502 3 22h18c0-2.498-1.166-4.65-3.477-6.659ZM8.5 20a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm7 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2ZM7.215 7.052 5.5 4.144a.5.5 0 1 1 .866-.5L8.1 6.57A8.938 8.938 0 0 1 12 5.5c1.403 0 2.73.32 3.9.87l1.734-3.026a.5.5 0 1 1 .866.5l-1.715 2.908C18.282 7.93 20 10.264 20 13H4c0-2.736 1.718-5.07 3.215-5.948Z" />
    </svg>
  );
}

function IconHeart() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3 text-rose-400" aria-hidden>
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

// ─── Nav links ────────────────────────────────────────────────────────────────

const NAV_LINKS = [
  { href: "/chat",     label: "Chat",     emoji: "💬" },
  { href: "/tutorial", label: "Tutorial", emoji: "📘" },
  { href: "/blog",     label: "Blog",     emoji: "📖" },
  { href: "/history",  label: "History",  emoji: "🕰" },
  { href: "/about",    label: "About",    emoji: "🌿" },
  { href: "/grow",     label: "Grow",     emoji: "✨" },
  { href: "/connect",  label: "Connect",  emoji: "🤝" },
  { href: "/careers",  label: "Careers",  emoji: "🌱" },
  { href: "/updates",  label: "Updates",  emoji: "✉️" },
  // #361 step 33 (owner OK 01 Jan): with tokens on this row is "Tokens" (server component: read at
  // render/build, and Day 0 is a redeploy). Swapped in SiteFooter() below.
  { href: "/upgrade",           label: "Plans",      emoji: "💎" },
  { href: "/pricing/corporate", label: "For Teams",  emoji: "🏢" },
  { href: "/contact",  label: "Contact",  emoji: "✉️" },
  { href: "/crisis-protocol", label: "Crisis protocol", emoji: "🛟" },
  { href: "/privacy",  label: "Privacy",  emoji: "🔒" },
  { href: "/terms",    label: "Terms",    emoji: "📋" },
  { href: "/refunds",  label: "Refunds",  emoji: "↩️" },
];

// ─── Footer ───────────────────────────────────────────────────────────────────

export default function SiteFooter() {
  const year = new Date().getFullYear();

  const raw = (packageJson?.version ?? "").trim();
  const version = raw ? `v${raw.replace(/^v/i, "").trim()}` : "v—";
  const build = ((packageJson as any)?.buildNumber ?? "").trim();
  const versionLabel = build ? `${version} (${build})` : version;

  return (
    <footer className="relative mt-auto overflow-hidden border-t border-white/8">
      {/* Decorative top glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/40 to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[600px] -translate-x-1/2 rounded-full bg-indigo-600/8 blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-5xl px-4 py-6 sm:py-10 sm:px-6">

        {/* ── Main grid ─────────────────────────────────────────────────── */}
        <div className="grid gap-10 md:grid-cols-3">

          {/* Column 1 — Brand */}
          <div className="space-y-5">
            {/* Logo */}
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 group"
              aria-label="Imotara home"
            >
              <Image
                src="/android-chrome-192.png"
                width={36}
                height={36}
                alt="Imotara"
                className="rounded-2xl shadow-[0_6px_20px_rgba(99,102,241,0.45)] transition group-hover:shadow-[0_8px_28px_rgba(99,102,241,0.55)]"
              />
              <span className="text-sm font-semibold tracking-tight text-zinc-200 transition group-hover:text-white">
                Imotara
              </span>
            </Link>

            <p className="text-xs leading-6 text-zinc-500 max-w-[22ch]">
              A quiet, private companion for your emotions — no ads, no noise.
              Just presence, memory, and care.
            </p>

            {/* Social links */}
            <div className="flex items-center gap-2">
              {/* 🔴 EVERY HREF COMES FROM businessIdentity.ts. On 2026-10-16 this
                  footer was found linking to x.com/imotara4me — a THIRD X handle,
                  matching neither the code's own imotara4x nor the owner's actual
                  account — and to a LinkedIn profile that had just been deleted.
                  A hardcoded social link looks plausible forever and nothing
                  checks it. ⇒ the owner's social table is the source of truth. */}
              <a
                href={BUSINESS.social.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Imotara on X"
                className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-500 transition hover:border-white/20 hover:bg-zinc-800 hover:text-zinc-200"
              >
                <IconX />
              </a>
              <a
                href={BUSINESS.social.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Imotara on LinkedIn"
                className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-500 transition hover:border-[#0A66C2]/40 hover:bg-[#0A66C2]/15 hover:text-[#70aee8]"
              >
                <IconLinkedIn />
              </a>
              <a
                href={BUSINESS.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Imotara on Instagram"
                className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-500 transition hover:border-pink-500/40 hover:bg-pink-500/10 hover:text-pink-300"
              >
                <IconInstagram />
              </a>
              <a
                href={BUSINESS.social.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Imotara on YouTube"
                className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-500 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
              >
                <IconYouTube />
              </a>
              <a
                href={BUSINESS.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Imotara on Facebook"
                className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-500 transition hover:border-[#1877F2]/40 hover:bg-[#1877F2]/15 hover:text-[#7cb0f5]"
              >
                <IconFacebook />
              </a>
              <a
                href="mailto:social@imotara.com"
                aria-label="Email Imotara"
                className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-500 transition hover:border-indigo-500/30 hover:bg-indigo-500/10 hover:text-indigo-300"
              >
                <IconMail />
              </a>
            </div>
          </div>

          {/* Column 2 — Navigation */}
          <div className="space-y-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-zinc-600">
              Explore
            </p>
            <nav className="grid grid-cols-2 gap-x-3 gap-y-1.5" aria-label="Footer navigation">
              {(tokensEnabled() ? NAV_LINKS.map((l) => (l.href === "/upgrade" ? { href: "/tokens", label: "Tokens", emoji: "🪙" } : l)) : NAV_LINKS).map(({ href, label, emoji }) => {
                const link = (
                  <Link
                    key={href}
                    href={href}
                    className="group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                  >
                    <span className="text-[13px] opacity-60 group-hover:opacity-100 transition">{emoji}</span>
                    {label}
                  </Link>
                );
                // #108: Connect only for people who switched it on (Settings → Appearance; off by default)
                return href === "/connect" ? <ShowWhenConnectOn key={href}>{link}</ShowWhenConnectOn> : link;
              })}
            </nav>
          </div>

          {/* Column 3 — Download */}
          <div className="space-y-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-zinc-600">
              Get the app
            </p>

            <p className="text-xs leading-5 text-zinc-600">
              Free to start — iOS &amp; Android.
            </p>

            <div className="flex flex-col gap-2.5">
              {/* App Store badge */}
              <a
                href="https://apps.apple.com/in/app/imotara/id6756697569"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Download Imotara on the App Store"
                className="group flex w-fit items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 transition hover:border-white/20 hover:bg-white/10"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-zinc-100 dark:bg-gradient-to-br dark:from-zinc-700 dark:to-zinc-800 dark:text-zinc-200 shadow-sm transition">
                  <IconApple />
                </span>
                <div className="leading-tight">
                  <p className="text-[9px] uppercase tracking-[0.15em] text-zinc-500">Download on the</p>
                  <p className="text-xs font-semibold text-zinc-200">App Store</p>
                </div>
              </a>

              {/* Play Store badge */}
              <a
                href="https://play.google.com/store/apps/details?id=com.imotara.imotara"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Get Imotara on Google Play"
                className="group flex w-fit items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 transition hover:border-white/20 hover:bg-white/10"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-700/60 to-sky-700/60 text-emerald-200 shadow-sm group-hover:from-emerald-600/70 group-hover:to-sky-600/70 transition">
                  <IconAndroid />
                </span>
                <div className="leading-tight">
                  <p className="text-[9px] uppercase tracking-[0.15em] text-zinc-500">Get it on</p>
                  <p className="text-xs font-semibold text-zinc-200">Google Play</p>
                </div>
              </a>
            </div>
          </div>
        </div>

        {/* ── Divider ───────────────────────────────────────────────────── */}
        <div className="my-4 sm:my-8 h-px bg-gradient-to-r from-transparent via-white/8 to-transparent" />

        {/* ── Bottom bar ────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-zinc-600">
          <p className="flex items-center gap-1.5">
            © {year} Imotara. Made with <IconHeart /> for a calmer world.
          </p>
          {/* 🔴 The operating entity, on EVERY page — not decoration.
              Payment aggregators verify that the website they are enabling
              payments for visibly names the applicant company. BillDesk
              rejected the Google Play PA-CB application on 2026-09-21 for
              exactly this ("Web Application has a missing/incomplete legal
              name of the Entity") when the name appeared on /contact alone. */}
          <p className="w-full text-zinc-600 sm:w-auto">
            Operated by{" "}
            <span className="text-zinc-500">{BUSINESS.legalName}</span>
            <span className="hidden sm:inline">
              {" "}· {BUSINESS.address.city}, {BUSINESS.address.country}
            </span>
          </p>
          <div className="flex items-center gap-3">
            <span className="text-zinc-500">Not a medical or crisis service.</span>
            <span className="rounded-full border border-zinc-700/50 bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-400 backdrop-blur-sm">
              {versionLabel}
            </span>
          </div>
        </div>

      </div>
    </footer>
  );
}
