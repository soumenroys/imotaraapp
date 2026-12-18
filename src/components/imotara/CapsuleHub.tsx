"use client";
// src/components/imotara/CapsuleHub.tsx
// 🔑 Owner 18 Dec 2026 ("do all of A–G, phone browsers first"): on a phone the chat shows at most ONE card, folds it
// away while the person writes, and keeps everything else behind a 🔔 in the top bar. The rules themselves are pure
// and tested in src/lib/imotara/sideCapsules.ts; this file only holds the shared state that every <SideSlot> reads:
// which capsules have something to show, which were hidden, whether this is a phone, and where the 🔔 sheet is.
// Without a hub (any page that does not provide one) <SideSlot> behaves exactly as before.
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, MoreVertical, X } from "lucide-react";
import { getVoiceStatusStrings } from "@/lib/imotara/voiceStatusStrings";
import { getCapsuleStrings } from "@/lib/imotara/capsuleStrings";
import {
    SIDE_PANEL_MIN_PX,
    phoneBellItems,
    phoneChatWinner,
    readCapsulesOff,
    writeCapsuleOff,
} from "@/lib/imotara/sideCapsules";

export type CapsuleHubValue = {
    phone: boolean;
    lang: string;
    drafting: boolean;
    winner: string | null;
    gone: ReadonlySet<string>;
    bellTarget: HTMLElement | null;
    setPresent: (name: string, on: boolean) => void;
    hideNow: (name: string) => void;
    hideForever: (name: string) => void;
};

export const CapsuleHubContext = createContext<CapsuleHubValue | null>(null);

/** True below the width where the left panel appears (phones). */
export function usePhoneWidth(): boolean {
    const [phone, setPhone] = useState(false);
    useEffect(() => {
        let mq: MediaQueryList | null = null;
        const f = () => setPhone(Boolean(mq?.matches));
        try { mq = window.matchMedia(`(max-width: ${SIDE_PANEL_MIN_PX - 1}px)`); } catch { return; }
        const t = window.setTimeout(f, 0);
        mq.addEventListener?.("change", f);
        return () => { window.clearTimeout(t); mq?.removeEventListener?.("change", f); };
    }, []);
    return phone;
}

/** Used by the invite + survey offers: a phone, right now (C — they wait for day 2 there). */
export function isPhoneNow(): boolean {
    try { return window.matchMedia(`(max-width: ${SIDE_PANEL_MIN_PX - 1}px)`).matches; } catch { return false; }
}

export function useCapsuleHub(o: { phone: boolean; pastFirstDay: boolean; drafting: boolean; lang: string }) {
    const [present, setPresentSet] = useState<ReadonlySet<string>>(() => new Set());
    const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
    const [bellTarget, setBellTarget] = useState<HTMLElement | null>(null);
    const [bellOpen, setBellOpen] = useState(false);

    useEffect(() => {
        // "Hide forever" from earlier visits
        const t = window.setTimeout(() => {
            const off = readCapsulesOff();
            if (off.length) setGone((g) => new Set([...g, ...off]));
        }, 0);
        return () => window.clearTimeout(t);
    }, []);

    const setPresent = useCallback((name: string, on: boolean) => {
        setPresentSet((p) => {
            if (p.has(name) === on) return p;
            const n = new Set(p);
            if (on) n.add(name); else n.delete(name);
            return n;
        });
    }, []);
    const hideNow = useCallback((name: string) => setGone((g) => new Set([...g, name])), []);
    const hideForever = useCallback((name: string) => {
        writeCapsuleOff(name);
        setGone((g) => new Set([...g, name]));
    }, []);

    const winner = useMemo(
        () => (o.phone ? phoneChatWinner({ present, gone, pastFirstDay: o.pastFirstDay }) : null),
        [o.phone, present, gone, o.pastFirstDay],
    );
    const bellItems = useMemo(() => (o.phone ? phoneBellItems(present, gone) : []), [o.phone, present, gone]);

    // B — the card shown when the person sends is done for this visit.
    const winnerRef = useRef<string | null>(null);
    useEffect(() => { winnerRef.current = winner; }, [winner]);
    const noteSend = useCallback(() => {
        const w = winnerRef.current;
        if (w) setGone((g) => new Set([...g, w]));
    }, []);

    useEffect(() => { if (bellOpen && bellItems.length === 0) setBellOpen(false); }, [bellOpen, bellItems.length]);

    const value = useMemo<CapsuleHubValue>(() => ({
        phone: o.phone, lang: o.lang, drafting: o.drafting, winner, gone, bellTarget, setPresent, hideNow, hideForever,
    }), [o.phone, o.lang, o.drafting, winner, gone, bellTarget, setPresent, hideNow, hideForever]);

    return { value, bellItems, bellOpen, setBellOpen, setBellTarget, noteSend };
}

/** The ⋮ menu every capsule shares (G): Hide for now · Hide forever · Cancel — in the person's language. */
export function CapsuleMenu({ name, lang, onHideNow, onHideForever }: {
    name: string; lang: string; onHideNow: () => void; onHideForever: () => void;
}) {
    const [open, setOpen] = useState(false);
    const s = getVoiceStatusStrings(lang);
    return (
        <div className="relative shrink-0">
            <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
                aria-label={s.moreOptions}
                aria-expanded={open}
                data-testid={`side-menu-${name}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 hover:bg-white/10 hover:text-zinc-300"
            >
                <MoreVertical className="h-3.5 w-3.5" />
            </button>
            {open && (
                <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                    <button type="button" data-testid={`side-hide-now-${name}`} onClick={() => { setOpen(false); onHideNow(); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">{s.hideForNow}</button>
                    <button type="button" data-testid={`side-hide-forever-${name}`} onClick={() => { setOpen(false); onHideForever(); }} className="w-full px-3 py-2 text-start text-xs text-rose-300 hover:bg-white/5 transition">{s.hideForever}</button>
                    <button type="button" onClick={() => setOpen(false)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">{s.cancel}</button>
                </div>
            )}
        </div>
    );
}

/** E — the 🔔 in the phone top bar, and the small sheet the tucked-away capsules are drawn into. */
export function CapsuleBell({ hub }: { hub: ReturnType<typeof useCapsuleHub> }) {
    const { value, bellItems, bellOpen, setBellOpen, setBellTarget } = hub;
    if (!value.phone) return null;
    const c = getCapsuleStrings(value.lang);
    const n = bellItems.length;
    return (
        <>
            {/* only when something is tucked away — an empty bell is just more clutter */}
            {n > 0 && <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                aria-label={c.bellLabel}
                aria-expanded={bellOpen}
                title={c.bellLabel}
                data-testid="capsule-bell"
                className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
            >
                <Bell className="h-3.5 w-3.5" />
                {n > 0 && <span data-testid="capsule-bell-dot" className="absolute -end-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-zinc-900" />}
            </button>}
            {/* always in the page on phones (hidden while closed) so the capsules have somewhere to be drawn */}
            <div
                data-testid="capsule-bell-sheet"
                dir={["ar", "ur", "he"].includes(value.lang) ? "rtl" : "ltr"}
                className={`${bellOpen ? "" : "hidden"} absolute inset-x-0 top-full z-50 mt-2 max-h-[60vh] overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900 p-3 shadow-2xl im-dropdown-menu`}
                style={{ backgroundColor: "var(--im-sheet-bg, #18181b)" }}
            >
                <div className="mb-2 flex items-center">
                    <p className="flex-1 text-xs font-semibold text-zinc-300">{c.bellLabel}</p>
                    <button type="button" onClick={() => setBellOpen(false)} aria-label={c.close} className="inline-flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 hover:bg-white/10 hover:text-zinc-300">
                        <X className="h-3.5 w-3.5" />
                    </button>
                </div>
                <div ref={setBellTarget} className="flex flex-col gap-2" />
                {n === 0 && <p className="text-[11px] text-zinc-500">{c.bellEmpty}</p>}
            </div>
        </>
    );
}
