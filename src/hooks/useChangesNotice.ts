"use client";
// #361 step 32 (owner 01 Jan 2027): the "What's changing" notice on the website — one read of
// /api/notice/changes (same answer the apps and TV get), in the one Imotara language, with the
// visitor's time zone so the page can say when "midnight India time" is for them.
// Outside the notice window the answer is show:false and nothing renders (the site looks as before).
// ?notice=preview on the page lets an internal account see it early (the server checks the account).
import { useEffect, useState } from "react";
import { useImotaraLang } from "@/lib/lang/imotaraLang";

export type ChangesNotice = {
  version: string;
  lang: string;
  groups: string[];
  card: { title: string; lead: string; free: string; mine: string; see: string; got: string };
  page: {
    title: string;
    hello: string;
    intro: string;
    sections: { head: string; lines: string[]; list?: boolean; mine?: boolean }[];
    links: { label: string; href: string }[];
    contact: string;
    thanks: string;
    sign: string;
  };
  menu: string;
};

export const noticeDismissKey = (version: string) => `imotara.notice.${version}.seen`;

export function noticeQuery(lang: string): string {
  const q = new URLSearchParams({ lang });
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) q.set("tz", tz);
  } catch { /* no time zone ⇒ the page just says "midnight India time" */ }
  try {
    if (new URLSearchParams(window.location.search).get("notice") === "preview") q.set("preview", "1");
  } catch { /* server render */ }
  return q.toString();
}

export function useChangesNotice(): ChangesNotice | null {
  const lang = useImotaraLang();
  const [n, setN] = useState<ChangesNotice | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/notice/changes?${noticeQuery(lang)}`, { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (live) setN(j?.show && j.notice ? (j.notice as ChangesNotice) : null); })
      .catch(() => { if (live) setN(null); });
    return () => { live = false; };
  }, [lang]);
  return n;
}
