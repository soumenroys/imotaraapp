// src/components/imotara/PageTransition.tsx
"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isEmbedPath } from "@/components/layout/HideOnEmbed";

/**
 * Wraps page children and re-fires the `page-enter` CSS animation
 * whenever the Next.js App Router pathname changes.
 */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Force reflow to restart animation
    el.classList.remove("page-enter");
    void el.offsetWidth;
    el.classList.add("page-enter");
  }, [pathname]);

  // #281 app: the in-app call page is full screen (position: fixed). The
  // animation's transform made this wrapper the box it is sized against —
  // height 0 — so the call shrank to a thin strip (22 Dec emulator test).
  if (isEmbedPath(pathname)) return <>{children}</>;

  return (
    <div ref={ref} className="page-enter">
      {children}
    </div>
  );
}
