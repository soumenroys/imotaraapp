// src/lib/analytics/internalVisitor.ts — #297 (21 Dec 2026): our own devices are not visitors.
//
// 🔑 WHY: Analytics counted our own work as visitors: the SAML sign-in tests (mocksaml.com,
// 25 sessions in 28 days), the owner's and family's browsers. Every rate we read was diluted.
//
// A device is marked "internal" in THIS BROWSER (localStorage, nothing sent) when:
//   1. it opens an /admin page (only we do), or
//   2. it comes back from mocksaml.com (our SAML test identity provider), or
//   3. someone opens any page with ?internal=1 once (family / test phones). ?internal=0 undoes it.
// Then:
//   - Google Analytics gets traffic_type "internal" ⇒ GA's "Internal Traffic" data filter drops it
//     (Admin → Data filters; while that filter is "Testing" the data is only labelled, not dropped);
//   - our anonymous visit tally sends nothing from that device.
// ⛔ Never blocks anything, never throws: a wrong mark costs one uncounted visit, nothing else.

const KEY = "imotara.internalDevice.v1";

const INTERNAL_REFERRER_HOSTS = ["mocksaml.com"] as const;

/** What this page load says about the device. Pure — tested. */
export function internalMarkFromLocation(p: {
    pathname: string | null | undefined;
    search: string | null | undefined;
    referrer: string | null | undefined;
}): "mark" | "unmark" | null {
    try {
        const q = new URLSearchParams(p.search ?? "");
        const flag = q.get("internal");
        if (flag === "0") return "unmark";
        if (flag === "1") return "mark";
    } catch { /* ignore */ }
    const path = p.pathname ?? "";
    if (path === "/admin" || path.startsWith("/admin/")) return "mark";
    if (p.referrer) {
        try {
            const host = new URL(p.referrer).hostname.toLowerCase();
            if (INTERNAL_REFERRER_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return "mark";
        } catch { /* not a URL */ }
    }
    return null;
}

/** Read the current page and remember the result. Returns whether the device is internal. */
export function noteInternalDevice(): boolean {
    try {
        const m = internalMarkFromLocation({
            pathname: window.location.pathname,
            search: window.location.search,
            referrer: document.referrer,
        });
        if (m === "mark") localStorage.setItem(KEY, "1");
        if (m === "unmark") localStorage.removeItem(KEY);
    } catch { /* private mode */ }
    return isInternalDevice();
}

export function isInternalDevice(): boolean {
    try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
