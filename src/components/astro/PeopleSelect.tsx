"use client";
// Your stars → "Whose chart" (owner 31 Dec 2026, mock-up B): one list — Me, the saved people (each with the full
// birth date), "+ Add a person", and "Rename or delete" for the one shown. Choosing someone rebuilds the page for
// that chart only (their readings, questions and history), so two people's things are never mixed on screen.
import { useEffect, useRef, useState } from "react";
import { peopleStrings, fillPeople } from "@/lib/astro/peopleStrings";
import { fullDateYmd, clockText } from "@/lib/astro/fullDate";

export type PersonBrief = { id: string; label: string; birth_date: string; birth_time: string | null; time_known: boolean };
export type MeBrief = { birth_date: string; birth_time: string | null; time_known: boolean } | null;

function line(p: { birth_date: string; birth_time: string | null; time_known: boolean }, lang: string, unknownTime: string): string {
  const d = fullDateYmd(p.birth_date, lang);
  return p.time_known && p.birth_time ? `${d} · ${clockText(p.birth_time.slice(0, 5), lang)}` : `${d} · ${unknownTime}`;
}

export default function PeopleSelect({ lang, unknownTime, who, people, me, max, num, onPick, onEdit }: {
  lang: string; unknownTime: string;
  /** null = Me · "new" = the add form · an id = that person */
  who: string | null;
  people: PersonBrief[]; me: MeBrief; max: number; num: (n: number) => string;
  onPick: (who: string | null) => void; onEdit: () => void;
}) {
  const tp = peopleStrings(lang);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  const current = who === "new" ? `＋ ${tp.add}` : who ? (people.find((p) => p.id === who)?.label ?? tp.me) : tp.me;
  const full = people.length >= max;
  const pick = (w: string | null) => { setOpen(false); if (w !== who) onPick(w); };
  const item = "flex w-full flex-col items-start gap-0.5 border-b border-zinc-500/20 px-4 py-2.5 text-start hover:bg-zinc-500/10";
  return (
    <div ref={box} className="relative my-3" data-testid="people-select">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} data-testid="people-open"
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-500/40 bg-zinc-500/[0.08] px-3 py-2.5 text-start text-zinc-100 hover:bg-zinc-500/[0.14]">
        <span>{tp.whose}: <b data-testid="people-current">{current}</b></span><span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div role="listbox" aria-label={tp.whose} className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-zinc-500/40 bg-[#f8fafc] text-zinc-100 shadow-xl dark:bg-[#1a1830]">
          <button type="button" role="option" aria-selected={who === null} onClick={() => pick(null)} data-testid="people-item" className={`${item} ${who === null ? "bg-indigo-500/15" : ""}`}>
            <span className="font-semibold">{who === null ? "✓ " : ""}{tp.me}</span>
            {me && <span className="text-xs text-zinc-400">{line(me, lang, unknownTime)}</span>}
          </button>
          {people.map((p) => (
            <button key={p.id} type="button" role="option" aria-selected={who === p.id} onClick={() => pick(p.id)} data-testid="people-item" dir="auto"
              className={`${item} ${who === p.id ? "bg-indigo-500/15" : ""}`}>
              <span className="font-semibold">{who === p.id ? "✓ " : ""}{p.label}</span>
              <span className="text-xs text-zinc-400">{line(p, lang, unknownTime)}</span>
            </button>
          ))}
          {full
            ? <p className="px-4 py-2.5 text-sm text-zinc-400" data-testid="people-full">{fillPeople(tp.full, { n: num(max + 1) })}</p>
            : <button type="button" onClick={() => pick("new")} data-testid="people-add" className={`${item} font-semibold text-indigo-700 dark:text-indigo-300`}>＋ {tp.add}</button>}
          {who && who !== "new" && (
            <button type="button" onClick={() => { setOpen(false); onEdit(); }} data-testid="people-edit" className={`${item} border-b-0 text-zinc-300`}>✏️ {tp.edit}</button>
          )}
        </div>
      )}
    </div>
  );
}
