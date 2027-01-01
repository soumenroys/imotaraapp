"use client";

// src/app/whats-changing/page.tsx — #361 step 32 (owner 01 Jan 2027): the full "What's changing" notice,
// 30 days before Day 0. The same text the apps and TV show (built once on the server, /api/notice/changes),
// in the one Imotara language, with only the visitor's own lines. Opening it counts as "seen" for the
// chat card. Outside the notice window there is nothing to show ⇒ back to the chat.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { noticeDismissKey, noticeQuery, type ChangesNotice } from "@/hooks/useChangesNotice";
import { useImotaraLang } from "@/lib/lang/imotaraLang";

export default function WhatsChangingPage() {
  const lang = useImotaraLang();
  const router = useRouter();
  const [n, setN] = useState<ChangesNotice | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/notice/changes?${noticeQuery(lang)}`, { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!live) return;
        if (j?.show && j.notice) {
          setN(j.notice as ChangesNotice);
          try { localStorage.setItem(noticeDismissKey(j.notice.version), "1"); } catch { /* private mode */ }
        } else if (j) {
          router.replace("/chat");
        }
      })
      .catch(() => {});
    return () => { live = false; };
  }, [lang, router]);

  if (!n) return <main className="mx-auto min-h-[50vh] w-full max-w-2xl px-4 py-14" aria-busy="true" />;
  const rtl = ["ar", "he", "ur"].includes(n.lang);

  return (
    <main dir={rtl ? "rtl" : "ltr"} lang={n.lang} className="mx-auto w-full max-w-2xl px-4 py-10 text-zinc-800 dark:text-zinc-100 sm:px-6" data-testid="whats-changing">
      <Link href="/chat" className="text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300">{rtl ? "→" : "←"} Imotara</Link>
      <h1 className="mt-6 text-2xl font-bold">{n.page.title}</h1>
      <p className="mt-5">{n.page.hello}</p>
      <p className="mt-2">{n.page.intro}</p>
      {n.page.sections.map((s, i) => {
        const mine = !!s.mine;
        return (
          <section key={i} className={mine ? "mt-6 rounded-2xl border border-violet-500/30 bg-violet-50/80 p-4 dark:bg-violet-500/10" : s.head ? "mt-6" : "mt-2"}>
            {s.head ? <h2 className="text-base font-semibold">{s.head}</h2> : null}
            {s.list ? (
              <ul className="mt-2 list-disc space-y-1 ps-5 text-[15px]">
                {s.lines.map((l, j) => <li key={j}>{l}</li>)}
              </ul>
            ) : (
              s.lines.map((l, j) => <p key={j} className="mt-2 text-[15px]">{l}</p>)
            )}
          </section>
        );
      })}
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
        {n.page.links.map((l) => (
          <a key={l.href} href={l.href.replace("https://www.imotara.com", "")} className="font-semibold text-violet-600 hover:underline dark:text-violet-300">{l.label}</a>
        ))}
      </p>
      <p className="mt-6 text-[15px]">{n.page.contact}</p>
      <p className="mt-6">{n.page.thanks}</p>
      <p className="mt-1 font-semibold">{n.page.sign}</p>
    </main>
  );
}
