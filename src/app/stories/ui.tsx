// #360 Stories: small shared pieces (drawings, title font, feeling colours). No state.
import { Baloo_2 } from "next/font/google";
import type { Art as ArtT } from "@/lib/stories/art";
import type { FeelingId } from "@/lib/stories/catalog";

/** The mock-up's rounded, friendly title face (Latin only; other scripts fall back to the page font). */
export const titleFont = Baloo_2({ subsets: ["latin"], weight: ["700", "800"], display: "swap" });

export function Art({ art, size, className }: { art: ArtT; size: number; className?: string }) {
  const [, , w, h] = art.viewBox.split(" ").map(Number);
  return (
    <svg width={size} height={Math.round((size * h) / w)} viewBox={art.viewBox} aria-hidden="true" className={className}
      // static drawings written by us (lib/stories/art.ts) — no outside text ever goes in here
      dangerouslySetInnerHTML={{ __html: art.svg }} />
  );
}

export const FEEL_TINT: Record<FeelingId, { bg: string; ring: string; ink: string }> = {
  joy: { bg: "#fef3c7", ring: "#d97706", ink: "#92400e" },
  sorrow: { bg: "#dbeafe", ring: "#2563eb", ink: "#1e3a8a" },
  love: { bg: "#ffe4e6", ring: "#e11d48", ink: "#9f1239" },
  anger: { bg: "#ffedd5", ring: "#ea580c", ink: "#9a3412" },
  fear: { bg: "#ede9fe", ring: "#7c3aed", ink: "#5b21b6" },
  hope: { bg: "#fef9c3", ring: "#ca8a04", ink: "#854d0e" },
  courage: { bg: "#dcfce7", ring: "#16a34a", ink: "#166534" },
  kindness: { bg: "#d1fae5", ring: "#059669", ink: "#065f46" },
  friendship: { bg: "#e0f2fe", ring: "#0284c7", ink: "#075985" },
  wisdom: { bg: "#fef3c7", ring: "#b45309", ink: "#78350f" },
};

export function ReadMark({ label }: { label: string }) {
  return (
    <span className="inline-flex flex-none items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {label}
    </span>
  );
}

export function Heart({ on }: { on: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={on ? "#e11d48" : "none"} stroke="#e11d48" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
