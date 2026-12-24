// #310: shown before EVERY doctor session — the short note, plus the one-time
// agreement when this account has not agreed to the current version yet.
// The booking route checks the agreement on the server as well.
"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { DOCTOR_USER_ACK_VERSION, DOCTOR_USER_AGREEMENT, DOCTOR_USER_NOTE, countryLabel } from "@/lib/connect/doctorUserTerms";

export default function DoctorGate({
  doctorName, licenceCountry, crossBorder, onContinue, onClose,
}: {
  doctorName: string;
  licenceCountry?: string | null;
  crossBorder?: boolean;
  onContinue: () => void;
  onClose: () => void;
}) {
  const [agreed, setAgreed] = useState<boolean | null>(null);
  const [ticked, setTicked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/connect/doctor-ack", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAgreed(d?.agreed === true))
      .catch(() => setAgreed(false));
  }, []);

  async function handleContinue() {
    setError("");
    if (agreed) { onContinue(); return; }
    if (!ticked) { setError("Please tick the box to agree."); return; }
    setSaving(true);
    try {
      const r = await fetch("/api/connect/doctor-ack", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: DOCTOR_USER_ACK_VERSION }),
      });
      const d = await r.json().catch(() => null);
      if (!d?.ok) { setError(d?.error ?? "Please try again."); setSaving(false); return; }
      onContinue();
    } catch {
      setError("Network error. Please try again."); setSaving(false);
    }
  }

  const where = countryLabel(licenceCountry);
  return (
    <Modal open onClose={onClose} label="Before you talk to a doctor" className="imotara-glass-card w-full max-w-md rounded-2xl p-6 text-left">
      <p className="text-base font-semibold text-zinc-50">🩺 Before you talk to {doctorName}</p>
      {where && (
        <p className="mt-1 text-xs text-zinc-400">
          Licensed in {where}{crossBorder ? " — another country from yours" : ""}.
        </p>
      )}
      <p className="mt-3 rounded-xl border border-sky-500/20 bg-sky-500/10 px-3 py-2.5 text-sm text-sky-200">{DOCTOR_USER_NOTE}</p>

      {agreed === null ? (
        <div className="mt-4 flex justify-center"><Loader2 className="animate-spin text-violet-400" size={18} /></div>
      ) : !agreed && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Once only</p>
          <ul className="mt-2 list-disc space-y-1.5 ps-5 text-xs text-zinc-300">
            {DOCTOR_USER_AGREEMENT.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-zinc-200">
            <input id="doctor-ack-box" type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} className="mt-0.5 accent-violet-500" />
            I have read and agree
          </label>
        </div>
      )}

      {error && <p className="mt-3 text-xs text-rose-300" role="alert">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-xl border border-white/15 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5">Not now</button>
        <button onClick={handleContinue} disabled={agreed === null || saving}
          className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
          {saving && <Loader2 size={14} className="animate-spin" />}Continue
        </button>
      </div>
    </Modal>
  );
}
