"use client";
// src/app/org/dashboard/layout.tsx
// Org admin dashboard shell — sidebar nav, auth guard, role-based tab visibility.
// Entirely separate from the main consumer app layout.

import { openSignIn } from "@/lib/auth/signInOptions";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type OrgInfo = {
  orgId: string; orgName: string; orgRole: string; billingType: string;
  brandName?: string | null; accentColor?: string | null; logoUrl?: string | null;
};

const NAV_ITEMS = [
  { href: "/org/dashboard/overview",  label: "Overview",  icon: "📊", adminOnly: false },
  { href: "/org/dashboard/members",   label: "Members",   icon: "👥", adminOnly: false },
  { href: "/org/dashboard/licenses",  label: "Licenses",  icon: "🔑", adminOnly: true  },
  { href: "/org/dashboard/pool",      label: "Pool",      icon: "🎫", adminOnly: true  },
  { href: "/org/dashboard/teams",     label: "Teams",     icon: "🏫", adminOnly: true  },
  { href: "/org/dashboard/analytics", label: "Analytics", icon: "📈", adminOnly: true  },
  { href: "/org/dashboard/audit",     label: "Audit log", icon: "📋", adminOnly: true  },
  { href: "/org/dashboard/settings",  label: "Settings",  icon: "⚙️",  adminOnly: true  },
];

export default function OrgDashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router   = useRouter();
  const [org, setOrg]       = useState<OrgInfo | null>(null);
  const [loading, setLoading] = useState(true);
  // Set when we could not determine org membership at all — distinct from
  // "this user genuinely has no org", which redirects to /org/new.
  const [loadError, setLoadError] = useState(false);
  // #134 (12 Nov 2026): a signed-OUT org admin was sent to /org/new ("submit an organisation
  // request"), as if they had no organisation. Signed out ⇒ ask them to sign in, then come back.
  const [signedOut, setSignedOut] = useState(false);
  // #309 ⑦: a relative holding a family seat in an old-age home does not see the home's pages.
  const [familySeatOrg, setFamilySeatOrg] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        try {
          const { createBrowserClient } = await import("@supabase/ssr");
          const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
          const { data } = await sb.auth.getUser();
          if (!data.user || data.user.is_anonymous) { setSignedOut(true); setLoading(false); return; }
        } catch { /* fall through to the status check, as before */ }

        const r    = await fetch("/api/license/status", { credentials: "same-origin" });

        // 🔴 "Could not find out" is NOT "you have no organisation".
        //
        // This read `json?.org` straight off an unchecked response and bounced
        // the user to /org/new whenever it was absent. So a transient failure
        // threw an org ADMIN out of their own dashboard and onto a page telling
        // them to create an organisation they already have.
        //
        // Same class of bug as the one that showed a paying subscriber "Free"
        // on 2026-09-30 (see lib/imotara/licenseRefresh.ts): an unknown answer
        // being rendered as a negative one. Stop, surface it, do not redirect.
        if (!r.ok) { setLoadError(true); setLoading(false); return; }

        const json = await r.json();
        const o    = json?.org;

        if (!o?.orgId) { router.replace("/org/new"); return; }
        if (o.familySeat) { setFamilySeatOrg(o.orgName || ""); setLoading(false); return; }

        // Load branding (non-blocking)
        let brandName: string | null = null;
        let accentColor: string | null = null;
        let logoUrl: string | null = null;
        try {
          const br = await fetch("/api/org/dashboard/branding", {
            credentials: "same-origin",
            headers: { "x-org-id": o.orgId },
          });
          if (br.ok) {
            const bd = await br.json();
            brandName   = bd.branding?.brand_name   ?? null;
            accentColor = bd.branding?.accent_color ?? null;
            logoUrl     = bd.branding?.logo_url     ?? null;
            if (accentColor) {
              document.documentElement.style.setProperty("--org-accent", accentColor);
            }
          }
        } catch { /* ignore */ }

        setOrg({ orgId: o.orgId, orgName: o.orgName, orgRole: o.orgRole,
                 billingType: "", brandName, accentColor, logoUrl });
        setLoading(false);
      } catch {
        router.replace("/org/new");
      }
    }
    void load();
  }, [router]);

  const isAdmin = org?.orgRole === "owner" || org?.orgRole === "admin";

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-indigo-400" />
      </div>
    );
  }

  if (signedOut) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-4xl">🔐</p>
        <h1 className="mt-4 text-xl font-semibold text-zinc-100">Sign in to your organisation dashboard</h1>
        <p className="mt-2 text-sm text-zinc-400">Use the same account your organisation added you with.</p>
        <button type="button" onClick={() => openSignIn(pathname || "/org/dashboard")}
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-2.5 text-sm font-medium text-zinc-100 transition hover:bg-white/10">
          Sign in
        </button>
        <p className="mt-4 text-xs text-zinc-500">Google, or your work or personal email — a code, or a password.</p>
      </div>
    );
  }

  if (familySeatOrg !== null) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-4xl">👪</p>
        <h1 className="mt-4 text-xl font-semibold text-zinc-100">
          You have a family seat{familySeatOrg ? ` at ${familySeatOrg}` : ""}
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          It comes with your family member&apos;s home, so you can use Imotara on their plan. The home&apos;s own pages are for its staff.
        </p>
        <Link href="/connect" className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-2.5 text-sm font-medium text-zinc-100 transition hover:bg-white/10">
          Go to Family in Connect
        </Link>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm text-zinc-300">
          We couldn&apos;t load your organisation just now.
        </p>
        <p className="text-xs text-zinc-500">
          This is usually temporary. Your organisation and its licences are unaffected.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-1 rounded-lg border border-white/15 px-4 py-2 text-sm text-zinc-100 hover:bg-white/5"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!org) return null;

  return (
    <div className="flex min-h-[80vh] gap-0">
      {/* Sidebar */}
      <aside className="hidden w-52 shrink-0 flex-col gap-1 pr-4 pt-2 sm:flex">
        {/* Org identity */}
        <div className="mb-4 rounded-2xl border border-white/8 bg-white/4 px-3 py-3">
          {org.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={org.logoUrl} alt={org.orgName} className="mb-2 h-8 w-auto max-w-full rounded object-contain" />
          )}
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Organisation</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-zinc-100">{org.brandName || org.orgName}</p>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
            org.orgRole === "owner" ? "bg-orange-500/15 text-orange-300" :
            org.orgRole === "admin" ? "bg-indigo-500/15 text-indigo-300" :
            "bg-zinc-500/10 text-zinc-400"
          }`}>
            {org.orgRole}
          </span>
        </div>

        {/* Nav links */}
        {NAV_ITEMS.filter((n) => !n.adminOnly || isAdmin).map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${
                active
                  ? "bg-white/10 font-medium text-zinc-100 shadow-sm"
                  : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
              }`}>
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}

        <div className="mt-auto pt-6">
          <Link href="/" className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-zinc-600 transition hover:text-zinc-400">
            ← Back to Imotara
          </Link>
        </div>
      </aside>

      {/* Mobile nav strip */}
      <div className="mb-4 flex gap-1 overflow-x-auto sm:hidden">
        {NAV_ITEMS.filter((n) => !n.adminOnly || isAdmin).map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs transition ${
                active ? "bg-white/10 font-medium text-zinc-100" : "text-zinc-400 hover:bg-white/5"
              }`}>
              <span>{item.icon}</span>{item.label}
            </Link>
          );
        })}
      </div>

      {/* Main content */}
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
