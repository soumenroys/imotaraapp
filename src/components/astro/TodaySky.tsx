"use client";
// #334 (owner 26 Dec 2026, approved mock-up "Today's sky"): under the birth chart and its legend, where the
// planets are TODAY, drawn in this person's houses (counted from their lagna; from the Moon when the birth
// time is unknown) with the same marks. Redrawn every day it is opened; calculated, no cost.
import { useEffect, useState } from "react";
import type { Chart, PlanetPos } from "@/lib/astro/chart";
import { NorthIndianChart } from "./ChartViews";
import { chartLegend } from "@/lib/astro/chartLegend";

export default function TodaySky({ chart, lang, firstLabel, headers }: {
  chart: Chart; lang: string; firstLabel: string; headers: () => Promise<Record<string, string>>;
}) {
  const [sky, setSky] = useState<{ at: string; planets: PlanetPos[] } | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch("/api/astro/sky", { headers: await headers() });
        if (res.ok && live) setSky(await res.json());
      } catch { /* the birth chart stays; nothing else depends on this */ }
    })();
    return () => { live = false; };
  }, [headers]);
  if (!sky) return null;
  const lg = chartLegend(lang);
  let day = "";
  try { day = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" }).format(new Date(sky.at)); } catch { /* no date */ }
  return (
    <div className="mt-4 border-t border-dashed border-zinc-500/40 pt-3" data-testid="today-sky">
      <p className="mb-1 text-sm font-semibold text-indigo-700 dark:text-indigo-200">🌌 {lg.skyTitle}{day ? ` · ${day}` : ""}</p>
      <div className="flex justify-center">
        <NorthIndianChart chart={chart} planets={sky.planets} legend={false} label={lg.skyTitle} firstLabel={firstLabel} lang={lang} />
      </div>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{lg.skyNote}</p>
    </div>
  );
}
