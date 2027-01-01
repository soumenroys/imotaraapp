"use client";
import { useEffect, useState } from "react";
import StarsClient from "@/app/stars/StarsClient";
import { StatusFallback } from "@/components/imotara/StatusLine";
import { tellApp, useAppToken } from "@/lib/connect/useAppToken";
import { followAppToken } from "@/lib/astro/inApp";

export default function EmbedStars() {
  const { hasToken, apiFetch } = useAppToken();
  const [state, setState] = useState<"wait" | "ok" | "no">("wait");
  useEffect(() => followAppToken(), []);
  useEffect(() => {
    if (!hasToken) return;
    let live = true;
    apiFetch("/api/astro/access", { cache: "no-store" })
      .then((r) => { if (live) { setState(r.ok ? "ok" : "no"); tellApp({ type: r.ok ? "ready" : "not-allowed" }); } })
      .catch(() => { if (live) setState("no"); });
    return () => { live = false; };
  }, [hasToken, apiFetch]);
  if (state === "ok") return <StarsClient />;
  if (state === "no") return <p className="px-6 py-16 text-center text-sm text-zinc-400">—</p>;
  // #371: a live neutral line while the access check runs (no astrology words before it passes — owner 26 Dec)
  return <StatusFallback k="loading" />;
}
