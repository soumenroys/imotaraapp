"use client";
// src/components/imotara/SideSlot.tsx
// 🔑 Owner 18 Dec 2026: "keep the chat window clear — whatever capsule comes, show it small at the bottom of the
// left panel (under Conversations), closable from a ⋮ menu; never in the main chat."
//
// Each capsule stays exactly where it is in the code (its own conditions, buttons and counts unchanged); this
// wrapper only decides WHERE it is drawn: in the left panel's capsule area when that panel is on screen (≥640 px
// wide and not closed by the person), otherwise in its old place (phones have no left panel).
// ⛔ Never wrap the crisis card in this — it is a safety card and stays in the conversation.
import { Children, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";

export const SIDE_SLOT_ID = "imotara-side-capsules";
export const SIDE_PANEL_MIN_PX = 640; // Tailwind `sm` — the left panel is `hidden sm:flex`

export default function SideSlot({ panelOpen, children, menu = false, boxed = false, name }: {
    /** The left panel is open (the person has not closed it). */
    panelOpen: boolean;
    children: ReactNode;
    /** Give it a ⋮ menu (Hide for now · Cancel) — for capsules that have no menu of their own. */
    menu?: boolean;
    /** A plain line (no card of its own) gets a small card in the panel. */
    boxed?: boolean;
    /** For tests and for the menu's label. */
    name: string;
}) {
    const [wide, setWide] = useState(false);
    const [target, setTarget] = useState<HTMLElement | null>(null);
    const [hidden, setHidden] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    useEffect(() => {
        let mq: MediaQueryList | null = null;
        const f = () => setWide(Boolean(mq?.matches));
        try { mq = window.matchMedia(`(min-width: ${SIDE_PANEL_MIN_PX}px)`); } catch { return; }
        const t = window.setTimeout(f, 0);
        mq.addEventListener?.("change", f);
        return () => { window.clearTimeout(t); mq?.removeEventListener?.("change", f); };
    }, []);
    useEffect(() => {
        const t = window.setTimeout(() => setTarget(document.getElementById(SIDE_SLOT_ID)), 0);
        return () => window.clearTimeout(t);
    }, [panelOpen, wide]);

    if (Children.toArray(children).length === 0) return null; // the capsule's own condition is false
    if (!(panelOpen && wide && target)) return <>{children}</>; // phones / panel closed: where it always was
    if (hidden) return null;

    return createPortal(
        <div
            data-side-capsule={name}
            className={`relative text-[11px] ${boxed ? "rounded-2xl border border-white/10 bg-white/[0.04] py-2" : ""}`}
        >
            {/* the capsule itself, fitted to the panel (its chat-width margins and indents dropped) */}
            <div className={`[&>*]:!mx-0 [&>*]:!mb-0 [&>*]:!w-full [&>*]:!max-w-none [&>*]:!px-3 ${menu ? "[&>*]:!pe-7" : ""}`}>{children}</div>
            {menu && (
                <div className="absolute end-1 top-1.5">
                    <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}
                        aria-label="More options"
                        aria-expanded={menuOpen}
                        data-testid={`side-menu-${name}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 hover:bg-white/10 hover:text-zinc-300"
                    >
                        <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                    {menuOpen && (
                        <div className="absolute end-0 top-full z-50 mt-1 min-w-[140px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                            <button type="button" onClick={() => { setMenuOpen(false); setHidden(true); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Hide for now</button>
                            <button type="button" onClick={() => setMenuOpen(false)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                        </div>
                    )}
                </div>
            )}
        </div>,
        target,
    );
}
