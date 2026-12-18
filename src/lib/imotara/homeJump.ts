// src/lib/imotara/homeJump.ts
// Owner 18 Dec 2026 ("Home + mic, returners to chat"): someone who has already talked to Imotara and opens
// imotara.com again lands straight in the chat. First-time visitors (and search engines, which keep no storage)
// still get the home page with its explanation, so nothing changes for search.
//
// ⛔ Only on a FRESH open of the home page in this tab — never when the person clicked Home inside the site
// (that is a choice to see the home page), never on reload / back-forward, and only once per tab.
// ⚠️ document.referrer does NOT change on in-app (client-side) navigation, so it cannot tell us alone whether
// Home was clicked inside the site: the tab's own navigation entry (which page the tab first loaded) is checked too.

export const HOME_JUMP_DONE_KEY = "imotara.homeJump.done.v1"; // sessionStorage, per tab
export const FIRST_MSG_SEEN_KEY = "imotara.onboarding.firstMsgSeen.v1"; // set by the chat on the first send
export const HOME_JUMP_TARGET = "/chat";

export type HomeJumpInput = {
    /** localStorage FIRST_MSG_SEEN_KEY — has this browser ever sent a message? */
    firstMsgSeen: string | null;
    /** sessionStorage HOME_JUMP_DONE_KEY — already jumped once in this tab */
    jumpedThisTab: string | null;
    /** performance navigation entry type: "navigate" | "reload" | "back_forward" | "prerender" | undefined */
    navType: string | undefined;
    /** pathname of the URL this tab's document was FIRST loaded at */
    navPathname: string | undefined;
    /** current pathname (must be the home page) */
    pathname: string;
    /** document.referrer */
    referrer: string;
    /** location.origin */
    origin: string;
    /** location.search — "?home=1" keeps the home page (a link that really means the home page) */
    search: string;
};

export function shouldJumpToChat(i: HomeJumpInput): boolean {
    if (!i.firstMsgSeen) return false;
    if (i.jumpedThisTab) return false;
    if (i.pathname !== "/") return false;
    if (i.navType !== "navigate") return false;
    if (i.navPathname !== "/") return false; // the tab started elsewhere ⇒ Home was clicked inside the site
    if (/[?&]home=1(&|$)/.test(i.search)) return false;
    if (i.referrer) {
        try { if (new URL(i.referrer).origin === i.origin) return false; } catch { /* odd referrer ⇒ treat as outside */ }
    }
    return true;
}

/** Reads the browser and decides. Any storage / API error ⇒ stay on the home page. */
export function readHomeJump(): boolean {
    try {
        const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        let navPathname: string | undefined;
        try { navPathname = nav ? new URL(nav.name).pathname : undefined; } catch { navPathname = undefined; }
        return shouldJumpToChat({
            firstMsgSeen: localStorage.getItem(FIRST_MSG_SEEN_KEY),
            jumpedThisTab: sessionStorage.getItem(HOME_JUMP_DONE_KEY),
            navType: nav?.type,
            navPathname,
            pathname: location.pathname,
            referrer: document.referrer,
            origin: location.origin,
            search: location.search,
        });
    } catch {
        return false;
    }
}

export function markHomeJumped(): void {
    try { sessionStorage.setItem(HOME_JUMP_DONE_KEY, "1"); } catch { /* private mode */ }
}
