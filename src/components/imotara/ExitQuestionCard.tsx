"use client";
// src/components/imotara/ExitQuestionCard.tsx
// #191 (owner, 28 Nov 2026): one gentle question, once per device ⇒ lib/imotara/exitQuestionStrings.
// Tap one choice — counted anonymously (funnel steps, never the words, never who). A card under the
// replies, never inside one; same look as the check-in invite.

import { useEffect } from "react";
import { isRtlLang } from "@/lib/lang/rtlLangs";
import { EXIT_CHOICES, type ExitChoice, getExitStrings } from "@/lib/imotara/exitQuestionStrings";
import { tallyFunnel } from "@/lib/analytics/visitTallyClient";

const STEP: Record<ExitChoice, "exitq_better_replies" | "exitq_voice" | "exitq_memory" | "exitq_checkin" | "exitq_other"> = {
    better_replies: "exitq_better_replies", voice: "exitq_voice", memory: "exitq_memory", checkin: "exitq_checkin", other: "exitq_other",
};

export default function ExitQuestionCard(props: { lang?: string; onDone: (thanks: string | null) => void }) {
    const s = getExitStrings(props.lang);
    const rtl = isRtlLang(props.lang);
    useEffect(() => { tallyFunnel("exitq_shown"); }, []);
    const chip = "rounded-xl px-3.5 py-2 text-[12px] font-semibold transition";
    return (
        <div className="flex justify-start animate-fade-in px-1" dir={rtl ? "rtl" : "ltr"}>
            <div className="im-quota-card w-full max-w-[82%] rounded-2xl border border-violet-500/25 bg-zinc-100 dark:bg-[#1e1028] p-4 shadow-lg">
                <p className="text-[14px] font-medium text-zinc-800 dark:text-zinc-200">💬 {s.q}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    {EXIT_CHOICES.map((c) => (
                        <button key={c} type="button" onClick={() => { tallyFunnel(STEP[c]); props.onDone(s.thanks); }}
                            className={`${chip} border border-violet-500/35 text-zinc-800 dark:text-zinc-200 hover:bg-violet-500/10`}>
                            {s.choices[c]}
                        </button>
                    ))}
                    <button type="button" onClick={() => { tallyFunnel("exitq_not_now"); props.onDone(null); }}
                        className={`${chip} text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300`}>
                        {s.notNow}
                    </button>
                </div>
            </div>
        </div>
    );
}
