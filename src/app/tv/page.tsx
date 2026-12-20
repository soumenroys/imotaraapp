"use client";

// src/app/tv/page.tsx — #290 (owner 20 Dec 2026): "sign in on your TV with your phone", like Netflix.
// The TV shows a QR of imotara.com/tv?code=XXXX-XXXX. Here the person (signed in with a REAL account —
// any way: Google, email code, password…) checks the code and approves it; the TV then signs in to
// the same account. ⇒ lib/auth/tvSignIn.ts · api/tv/approve
//
// 🔴 Standing rule (owner 12 Dec): the page shows WHICH account is signed in before approving.
// A website guest (anonymous) counts as not signed in — a guest has nothing to carry to the TV.

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { openSignIn } from "@/lib/auth/signInOptions";
import { getImotaraProfile } from "@/lib/imotara/profile";
import { isRtlLang } from "@/lib/lang/rtlLangs";
import { tvPageText } from "@/lib/auth/tvPageText";

type Who = { state: "loading" } | { state: "none" } | { state: "user"; email: string; token: string };
type Phase = "idle" | "busy" | "done" | "bad" | "failed";

function pageLang(): string {
    try {
        const p = getImotaraProfile()?.user?.preferredLang;
        if (p) return p;
        return (navigator.language || "en").split(/[-_]/)[0];
    } catch {
        return "en";
    }
}

function TvApprove() {
    const params = useSearchParams();
    const sb = useMemo(() => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!), []);
    const [lang, setLang] = useState("en");
    const [who, setWho] = useState<Who>({ state: "loading" });
    const [code, setCode] = useState(() => (params.get("code") ?? "").toUpperCase().slice(0, 12));
    const [phase, setPhase] = useState<Phase>("idle");
    const t = tvPageText(lang);

    // The language lives in the browser (profile / navigator), so it is read after the first paint;
    // reading it during render would make the server and browser HTML differ.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { setLang(pageLang()); }, []);

    const readSession = useCallback(async () => {
        const { data } = await sb.auth.getSession();
        const s = data.session;
        if (s?.user && !s.user.is_anonymous && s.user.email) setWho({ state: "user", email: s.user.email, token: s.access_token });
        else setWho({ state: "none" });
    }, [sb]);

    useEffect(() => {
        // onAuthStateChange reports the current session first (INITIAL_SESSION), then every change.
        const { data: sub } = sb.auth.onAuthStateChange(() => { void readSession(); });
        return () => sub.subscription.unsubscribe();
    }, [sb, readSession]);

    const here = `/tv${code ? `?code=${encodeURIComponent(code)}` : ""}`;

    async function approve() {
        if (who.state !== "user" || phase === "busy") return;
        setPhase("busy");
        try {
            const r = await fetch("/api/tv/approve", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${who.token}` },
                body: JSON.stringify({ code }),
            });
            if (r.ok) { setPhase("done"); return; }
            if (r.status === 401) { setWho({ state: "none" }); setPhase("idle"); return; }
            setPhase(r.status === 404 || r.status === 400 ? "bad" : "failed");
        } catch {
            setPhase("failed");
        }
    }

    async function otherAccount() {
        await sb.auth.signOut();
        openSignIn(here);
    }

    return (
        <main dir={isRtlLang(lang) ? "rtl" : "ltr"} className="mx-auto flex min-h-[70vh] max-w-md flex-col gap-5 px-5 py-10 text-zinc-900 dark:text-zinc-100">
            <h1 className="text-2xl font-semibold">📺 {t.title}</h1>

            {phase === "done" ? (
                <p role="status" className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-lg">{t.done}</p>
            ) : (
                <>
                    <p className="text-zinc-600 dark:text-zinc-300">{t.intro}</p>

                    <label className="flex flex-col gap-2">
                        <span className="text-sm text-zinc-500 dark:text-zinc-400">{t.codeLabel}</span>
                        <input
                            value={code}
                            onChange={(e) => { setCode(e.target.value.toUpperCase().slice(0, 12)); if (phase !== "busy") setPhase("idle"); }}
                            autoCapitalize="characters"
                            autoComplete="one-time-code"
                            spellCheck={false}
                            inputMode="text"
                            dir="ltr"
                            className="rounded-xl border border-zinc-300 bg-white px-4 py-3 text-center font-mono text-2xl tracking-[0.2em] dark:border-zinc-700 dark:bg-zinc-900"
                        />
                    </label>

                    {who.state === "loading" ? null : who.state === "none" ? (
                        <div className="flex flex-col gap-3">
                            <p className="text-zinc-600 dark:text-zinc-300">{t.needSignIn}</p>
                            <button type="button" onClick={() => openSignIn(here)} className="rounded-xl bg-sky-500 px-4 py-3 text-lg font-semibold text-white hover:bg-sky-600">
                                {t.signIn}
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            <p className="text-sm text-zinc-600 dark:text-zinc-300">
                                {t.signedInAs} <strong dir="ltr" className="break-all">{who.email}</strong>
                            </p>
                            <button
                                type="button"
                                onClick={() => void approve()}
                                disabled={phase === "busy" || code.replace(/[^A-Z0-9]/gi, "").length !== 8}
                                className="rounded-xl bg-sky-500 px-4 py-3 text-lg font-semibold text-white hover:bg-sky-600 disabled:opacity-50"
                            >
                                {phase === "busy" ? "…" : t.approve}
                            </button>
                            <button type="button" onClick={() => void otherAccount()} className="text-sm text-zinc-500 underline dark:text-zinc-400">
                                {t.otherAccount}
                            </button>
                        </div>
                    )}

                    {phase === "bad" ? <p role="alert" className="text-amber-600 dark:text-amber-400">{t.bad}</p> : null}
                    {phase === "failed" ? <p role="alert" className="text-amber-600 dark:text-amber-400">{t.failed}</p> : null}
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">🔒 {t.warn}</p>
                </>
            )}
        </main>
    );
}

export default function TvPage() {
    return (
        <Suspense fallback={null}>
            <TvApprove />
        </Suspense>
    );
}
