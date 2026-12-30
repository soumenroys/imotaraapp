"use client";
// #360 Stories in the person's language: small static files under /stories-text/<lang>/ (built by
// scripts/stories/pack-translations.py). A story with no translation yet stays English. Nothing personal is sent.
import { useEffect, useState } from "react";
import { STORIES_TRANSLATED } from "./translated";

export type StoryText = { title: string; paras: string[]; teaches: string };

const titleCache = new Map<string, Promise<Record<string, string>>>();
const chunkCache = new Map<string, Promise<Record<string, StoryText>>>();

const getJson = <T,>(url: string): Promise<T> =>
  fetch(url).then((r) => (r.ok ? (r.json() as Promise<T>) : ({} as T))).catch(() => ({} as T));

export const hasStories = (lang: string) => (STORIES_TRANSLATED[lang] ?? 0) > 0;

/** id → title in the person's language (empty while loading or when the language has none). */
export function useTranslatedTitles(lang: string): Record<string, string> {
  const [titles, setTitles] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    if (!hasStories(lang)) { const id = window.setTimeout(() => setTitles({}), 0); return () => window.clearTimeout(id); }
    let p = titleCache.get(lang);
    if (!p) { p = getJson<Record<string, string>>(`/stories-text/${lang}/titles.json`); titleCache.set(lang, p); }
    void p.then((t) => { if (live) setTitles(t); });
    return () => { live = false; };
  }, [lang]);
  return titles;
}

/** The story in the person's language, or null (English) — `ready` turns true once we know. */
export function useStoryText(lang: string, chunk: number, id: string): { text: StoryText | null; ready: boolean } {
  const [state, setState] = useState<{ key: string; text: StoryText | null }>({ key: "", text: null });
  const key = `${lang}/${chunk}/${id}`;
  useEffect(() => {
    let live = true;
    if (!hasStories(lang) || chunk < 0) { const t = window.setTimeout(() => setState({ key, text: null }), 0); return () => window.clearTimeout(t); }
    const url = `/stories-text/${lang}/c${String(chunk).padStart(2, "0")}.json`;
    let p = chunkCache.get(url);
    if (!p) { p = getJson<Record<string, StoryText>>(url); chunkCache.set(url, p); }
    void p.then((c) => { if (live) setState({ key, text: c[id] ?? null }); });
    return () => { live = false; };
  }, [lang, chunk, id, key]);
  return { text: state.key === key ? state.text : null, ready: state.key === key };
}
