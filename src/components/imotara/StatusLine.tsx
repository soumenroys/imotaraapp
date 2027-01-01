"use client";
// #371 (owner 01 Jan 2027, picked look A "one live line"): wherever Imotara loads or works, one calm line
// with a soft pulsing dot says what is happening right now, so it never looks stuck. The words change at
// each real step. 22 languages (src/lib/lang/pageText/status/*.json).
import { useEffect, useState } from "react";
import STATUS_EN from "@/lib/lang/pageText/status/en.json";
import { usePageText } from "@/lib/lang/pageText";

export type StatusText = typeof STATUS_EN;

export function useStatusText(): StatusText {
  return usePageText("status", STATUS_EN).t;
}

/**
 * While `active`, the first step shows at once and each next one after `everyMs` — it stops on the last
 * (never loops), because the last step is the one that takes longest (writing). Inactive ⇒ null.
 */
export function useSteps(active: boolean, steps: string[], everyMs = 1500): string | null {
  const [i, setI] = useState(0);
  const key = steps.join("|");
  useEffect(() => {
    if (!active || steps.length < 2) return;
    const id = window.setInterval(() => setI((n) => (n + 1 < steps.length ? n + 1 : n)), everyMs);
    return () => { window.clearInterval(id); setI(0); }; // next time it starts from the first step
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key, everyMs]);
  return active ? steps[Math.min(i, steps.length - 1)] ?? null : null;
}

export default function StatusLine({ text, className = "", testId = "status-line" }: { text: string | null; className?: string; testId?: string }) {
  if (!text) return null;
  return (
    <p
      role="status"
      aria-live="polite"
      data-testid={testId}
      className={`inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1.5 text-[12.5px] text-indigo-700 dark:text-indigo-200 ${className}`}
    >
      <span aria-hidden className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-400" />
      </span>
      {text}
    </p>
  );
}

/** For a server page's <Suspense fallback>: the same line, centred, while the page's code is on its way. */
export function StatusFallback({ k, className = "py-16" }: { k: keyof StatusText; className?: string }) {
  const t = useStatusText();
  return <div className={`text-center ${className}`}><StatusLine text={t[k]} testId="status-fallback" /></div>;
}
