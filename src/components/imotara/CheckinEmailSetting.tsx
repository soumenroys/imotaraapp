"use client";
// src/components/imotara/CheckinEmailSetting.tsx
// #184 (owner, 5 Dec 2026): Settings switch "Send me a check-in email the day after I talk".
// OFF by default. Shown only to a signed-in person (the server says "available").
// ⛔ Hidden for anyone who picked an under-18 age range.
// #362: words follow the one Imotara language, like the rest of Settings (settings/<lang>.json).

import { useEffect, useState } from "react";
import { getImotaraProfile } from "@/lib/imotara/profile";
import { saveEmailConsent } from "@/lib/imotara/checkInEmailStrings";
import { isUnder18 } from "@/lib/checkinEmail/rules";
import { usePageText } from "@/lib/lang/pageText";
import SETTINGS_EN from "@/lib/lang/pageText/settings/en.json";

type Status = { available: boolean; consented: boolean; sent: boolean; stopped: boolean };

export default function CheckinEmailSetting() {
    const { t } = usePageText("settings", SETTINGS_EN);
    const [st, setSt] = useState<Status | null>(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [under18, setUnder18] = useState(false);

    useEffect(() => {
        setUnder18(isUnder18(getImotaraProfile()?.user?.ageRange));
        fetch("/api/checkin-email", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => setSt(j as Status | null))
            .catch(() => setSt(null));
    }, []);

    if (!st?.available || under18) return null;

    async function toggle() {
        if (busy || !st) return;
        setBusy(true);
        setErr(null);
        if (st.consented) {
            const r = await fetch("/api/checkin-email", { method: "DELETE", credentials: "include" }).catch(() => null);
            if (r?.ok) setSt({ ...st, consented: false });
            else setErr(t.checkinEmailSaveFailed);
        } else {
            const p = getImotaraProfile();
            const r = await saveEmailConsent("settings", p?.user?.preferredLang, p?.user?.ageRange);
            if (r === "ok") setSt({ ...st, consented: true });
            else if (r === "age") setUnder18(true);
            else setErr(t.checkinEmailSaveFailed);
        }
        setBusy(false);
    }

    const on = st.consented;
    return (
        <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
            <div className="flex items-center justify-between">
                <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-200">{t.checkinEmailTitle}</p>
                    <p className="mt-0.5 text-[11px] leading-5 text-zinc-500">
                        {t.checkinEmailDesc}
                    </p>
                    {st.stopped && (
                        <p className="mt-0.5 text-[11px] text-amber-400">{t.checkinEmailStopped}</p>
                    )}
                    {on && st.sent && !st.stopped && (
                        <p className="mt-0.5 text-[11px] text-zinc-500">{t.checkinEmailSent}</p>
                    )}
                    {err && <p className="mt-0.5 text-[11px] text-rose-400">{err}</p>}
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={t.checkinEmailAria}
                    disabled={busy}
                    onClick={() => void toggle()}
                    className={`relative ms-4 inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${on ? "bg-sky-500" : "bg-zinc-600"}`}
                >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : "translate-x-0"}`} />
                </button>
            </div>
        </section>
    );
}
