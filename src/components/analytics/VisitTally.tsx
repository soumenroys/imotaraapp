// src/components/analytics/VisitTally.tsx
//
// Starts the anonymous visit tally on every visitor page and reports the visit
// when the page is hidden. ⇒ lib/analytics/visitTallyClient.ts
//
// Not on /admin or /unsubscribe — our own work and mail scanners are not
// visitors ⇒ lib/analytics/ga.ts isUntrackedPath.
"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isUntrackedPath } from "@/lib/analytics/ga";
import { noteVisit, reportVisit, tallyFunnel } from "@/lib/analytics/visitTallyClient";
import { noteInternalDevice } from "@/lib/analytics/internalVisitor";

export default function VisitTally() {
    const pathname = usePathname();
    const untracked = isUntrackedPath(pathname);

    useEffect(() => {
        // #297: mark our own devices first (an /admin visit marks, so it runs before the untracked return).
        noteInternalDevice();
        if (untracked) return;
        noteVisit();
        // #196: a visitor who came through a shared "Share Imotara" link (?from=share) — counted once a day, nothing else.
        try { if (new URLSearchParams(window.location.search).get("from") === "share") tallyFunnel("share_arrival"); } catch { /* never in the way */ }
        const onHide = () => { if (document.visibilityState === "hidden") reportVisit(); };
        document.addEventListener("visibilitychange", onHide);
        window.addEventListener("pagehide", onHide);
        return () => {
            document.removeEventListener("visibilitychange", onHide);
            window.removeEventListener("pagehide", onHide);
        };
    }, [untracked]);

    return null;
}
