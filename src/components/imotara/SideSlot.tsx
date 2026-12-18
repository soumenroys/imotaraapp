"use client";
// src/components/imotara/SideSlot.tsx
// 🔑 Owner 18 Dec 2026: "keep the chat window clear — whatever capsule comes, show it small at the bottom of the
// left panel (under Conversations), closable from a ⋮ menu; never in the main chat."
// 🔑 Owner 18 Dec 2026 (phones, "do all of A–G, phone browsers first"): below 640 px there is no left panel, so the
// hub (CapsuleHub.tsx) decides: at most ONE card in the chat (welcome back › check-in invite › survey), folded away
// while writing; everything else in the 🔔 sheet; the two old English greetings not at all. Rules: sideCapsules.ts.
//
// Each capsule stays exactly where it is in the code (its own conditions, buttons and counts unchanged); this
// wrapper only decides WHERE it is drawn.
// ⛔ Never wrap the crisis card in this — it is a safety card and stays in the conversation.
import { Children, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CapsuleHubContext, CapsuleMenu } from "@/components/imotara/CapsuleHub";
import { SIDE_PANEL_MIN_PX, phonePlaceOf } from "@/lib/imotara/sideCapsules";

export { SIDE_PANEL_MIN_PX };
export const SIDE_SLOT_ID = "imotara-side-capsules";

const FIT = "[&>*]:!mx-0 [&>*]:!mb-0 [&>*]:!w-full [&>*]:!max-w-none [&>*]:!px-3";

export default function SideSlot({ panelOpen, children, menu = false, boxed = false, name }: {
    /** The left panel is open (the person has not closed it). */
    panelOpen: boolean;
    children: ReactNode;
    /** Give it a ⋮ menu — for capsules that have no menu of their own (on phones every card gets one). */
    menu?: boolean;
    /** A plain line (no card of its own) gets a small card in the panel / 🔔 sheet. */
    boxed?: boolean;
    /** For tests, the menu and the phone rules. */
    name: string;
}) {
    const hub = useContext(CapsuleHubContext);
    const [wide, setWide] = useState(false);
    const [target, setTarget] = useState<HTMLElement | null>(null);
    const [hiddenLocal, setHiddenLocal] = useState(false);
    const has = Children.toArray(children).length > 0;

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

    // tell the hub whether this capsule has something to show (it picks the one phone card + fills the 🔔)
    const setPresent = hub?.setPresent;
    useEffect(() => {
        setPresent?.(name, has);
        return () => setPresent?.(name, false);
    }, [setPresent, name, has]);

    if (!has) return null; // the capsule's own condition is false
    const gone = hiddenLocal || Boolean(hub?.gone.has(name)); // hidden for now / forever / done on send
    if (gone) return null;

    const lang = hub?.lang ?? "en";
    const hideNow = () => (hub ? hub.hideNow(name) : setHiddenLocal(true));
    const hideForever = () => (hub ? hub.hideForever(name) : setHiddenLocal(true));
    const menuEl = <CapsuleMenu name={name} lang={lang} onHideNow={hideNow} onHideForever={hideForever} />;

    // ── phones ──
    if (hub?.phone) {
        const place = phonePlaceOf(name);
        if (place === "none") return null;                                    // D
        if (place === "chat") {
            if (hub.winner !== name || hub.drafting) return null;            // A + C · B (folds away while writing)
            return (
                <div data-phone-capsule={name} className="flex items-start gap-1">
                    <div className="min-w-0 flex-1">{children}</div>
                    {menuEl}
                </div>
            );
        }
        if (!hub.bellTarget) return null;                                      // E
        return createPortal(
            <div data-bell-capsule={name} className={`relative text-[11px] ${boxed ? "rounded-2xl border border-white/10 bg-white/[0.04] py-2" : ""}`}>
                <div className={`${FIT} ${menu ? "[&>*]:!pe-7" : ""}`}>{children}</div>
                {/* capsules with a ⋮ of their own keep theirs — never two */}
                {menu && <div className="absolute end-1 top-1.5">{menuEl}</div>}
            </div>,
            hub.bellTarget,
        );
    }

    // ── wide screens ──
    if (!(panelOpen && wide && target)) return <>{children}</>; // panel closed: where it always was
    return createPortal(
        <div
            data-side-capsule={name}
            className={`relative text-[11px] ${boxed ? "rounded-2xl border border-white/10 bg-white/[0.04] py-2" : ""}`}
        >
            {/* the capsule itself, fitted to the panel (its chat-width margins and indents dropped) */}
            <div className={`${FIT} ${menu ? "[&>*]:!pe-7" : ""}`}>{children}</div>
            {menu && <div className="absolute end-1 top-1.5">{menuEl}</div>}
        </div>,
        target,
    );
}
