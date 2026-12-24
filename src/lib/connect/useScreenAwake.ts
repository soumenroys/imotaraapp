"use client";
// Keep the screen on while a timed conversation is on (24 Dec 2026, Android screen-off
// test): with the screen asleep the page stopped its once-a-minute "still here", so the
// call was cut and minutes went unbilled. Browsers that support it (phone Chrome, Safari)
// keep the screen awake; asked again when the page is shown again. Family (#309) +
// Connect sessions (#281).
import { useEffect } from "react";

type Lock = { release: () => Promise<void> };
type WakeNav = Navigator & { wakeLock?: { request: (t: "screen") => Promise<Lock> } };

export function useScreenAwake(on: boolean): void {
  useEffect(() => {
    if (!on || typeof navigator === "undefined") return;
    const nav = navigator as WakeNav;
    if (!nav.wakeLock) return;
    let lock: Lock | null = null;
    let stop = false;
    const ask = () => {
      if (stop || document.visibilityState !== "visible") return;
      void nav.wakeLock!.request("screen").then((l) => { if (stop) void l.release().catch(() => {}); else lock = l; }).catch(() => {});
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      stop = true;
      document.removeEventListener("visibilitychange", ask);
      if (lock) void lock.release().catch(() => {});
    };
  }, [on]);
}
