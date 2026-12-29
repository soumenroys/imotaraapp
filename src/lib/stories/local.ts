"use client";
// #360 Stories: what the person has read and saved — kept in THIS browser only (localStorage), never sent anywhere.
// Owner 29 Dec 2026 (Bengali): stories already read get a mark, so people see which are read and which are not.
import { useCallback, useEffect, useState } from "react";
import { getImotaraProfile } from "@/lib/imotara/profile";

export const READ_KEY = "imotara.stories.read.v1";
export const SAVED_KEY = "imotara.stories.saved.v1";
export const SIZE_KEY = "imotara.stories.textSize.v1";
const EVENT = "imotara-stories-local";
const MAX = 2000; // more than the library holds; keeps a damaged value from growing without end

export function readIds(key: string): Set<string> {
  try {
    const j = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(Array.isArray(j) ? j.filter((x): x is string => typeof x === "string").slice(-MAX) : []);
  } catch { return new Set(); }
}

export function writeIds(key: string, ids: Set<string>): void {
  try { localStorage.setItem(key, JSON.stringify([...ids].slice(-MAX))); } catch { /* private mode: marks just don't stay */ }
  try { window.dispatchEvent(new Event(EVENT)); } catch { /* none */ }
}

/** A live set (read or saved) that every component on the page shares; changes in another tab show up too. */
export function useIdSet(key: string): [Set<string>, (id: string, on: boolean) => void, boolean] {
  const [ids, setIds] = useState<Set<string>>(() => new Set());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => { setIds(readIds(key)); setReady(true); };
    const id = window.setTimeout(load, 0);
    const onStorage = (e: StorageEvent) => { if (e.key === key) load(); };
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", onStorage);
    return () => { window.clearTimeout(id); window.removeEventListener(EVENT, load); window.removeEventListener("storage", onStorage); };
  }, [key]);
  const set = useCallback((id: string, on: boolean) => {
    const next = readIds(key);
    if (on) { next.delete(id); next.add(id); } else next.delete(id);
    writeIds(key, next);
  }, [key]);
  return [ids, set, ready];
}

/** The person's language (the app passes ?lang=; the website follows their Imotara language) and age group. */
export function usePerson(): { lang: string; minor: boolean } {
  const [p, setP] = useState({ lang: "en", minor: false });
  useEffect(() => {
    const id = window.setTimeout(() => {
      const prof = getImotaraProfile();
      const q = new URLSearchParams(window.location.search).get("lang");
      const pref = String(q || prof?.user?.preferredLang || "").trim().toLowerCase();
      const age = prof?.user?.ageRange;
      setP({ lang: pref && pref !== "auto" ? pref : "en", minor: age === "13_17" || age === "under_13" });
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  return p;
}
