"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Renders the site footer everywhere except on full-height app routes.
 *
 * A footer is a document convention: it marks where a page ends and you scroll
 * to it deliberately. The chat is not a document — it is an app screen that
 * should end at the bottom of the window. With the footer below it, the page
 * ran to 1306px on a 768px viewport, so the browser showed its own scrollbar
 * on top of the message list's and the app claimed there was more below when
 * there was nothing anyone was looking for.
 *
 * Nothing is lost by hiding it here: Privacy and Terms are in the header's
 * overflow menu on every page (SiteHeader.tsx), and the chat body links to
 * /privacy itself.
 *
 * Takes the footer as `children` rather than importing it, so SiteFooter stays
 * a server component and none of its markup ships as client JS.
 */

/** Routes that own the full viewport. Prefix match, so /chat/anything counts. */
const APP_SCREENS = ["/chat"];

function isAppScreen(pathname: string | null): boolean {
    if (!pathname) return false;
    return APP_SCREENS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export default function SiteFooterSlot({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const appScreen = isAppScreen(pathname);

    // Marks the full-height app screen (/chat) on <body>; no footer there.
    // #354: the 96px bottom-bar padding this once cleared is gone with the bar itself.
    useEffect(() => {
        const cls = "app-screen";
        document.body.classList.toggle(cls, appScreen);
        return () => document.body.classList.remove(cls);
    }, [appScreen]);

    if (appScreen) return null;
    return <>{children}</>;
}
