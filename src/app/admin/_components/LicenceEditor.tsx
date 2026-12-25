"use client";
// #332 D2a — admin edits a companion's licence details, or makes them a doctor /
// back to a companion. The server applies the same rules as sign-up
// (src/lib/connect/doctors.ts) and needs the licence certificate on file.

import { useState } from "react";
import { MEDICAL_SYSTEMS } from "@/lib/connect/doctors";

type C = {
  id: string; role_category?: string | null; medical_system?: string | null; qualification?: string | null;
  licence_number?: string | null; licensing_authority?: string | null; licence_country?: string | null;
};

export default function LicenceEditor({ c, token }: { c: C; token: string }) {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<"doctor" | "companion">(c.role_category === "doctor" ? "doctor" : "companion");
  const [f, setF] = useState({
    medical_system: c.medical_system ?? "allopathic",
    qualification: c.qualification ?? "", licence_number: c.licence_number ?? "",
    licensing_authority: c.licensing_authority ?? "", licence_country: c.licence_country ?? "",
  });
  const [terms, setTerms] = useState(c.role_category === "doctor");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const input = "rounded-md border border-white/10 bg-black/20 px-2 py-1 text-[11px] text-zinc-100";

  async function save() {
    setBusy(true); setMsg("");
    try {
      const res = await fetch(`/api/admin/connect/${c.id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ licence: { role, ...f, ...(role === "companion" && { medical_system: undefined }), doctor_terms_confirmed: terms } }),
      });
      const d = await res.json().catch(() => ({}));
      setMsg(d.ok ? "Saved — refresh the list to see it." : (d.error ?? "Not saved"));
    } catch { setMsg("Network error"); }
    finally { setBusy(false); }
  }

  if (!open) return <button onClick={() => setOpen(true)} className="text-[11px] text-violet-300 hover:text-violet-200">Edit licence / role</button>;
  return (
    <div className="mt-1 space-y-1.5 rounded-lg border border-white/10 bg-black/10 p-2 text-[11px] text-zinc-300">
      <div className="flex gap-3">
        <label><input type="radio" checked={role === "companion"} onChange={() => setRole("companion")} /> Companion</label>
        <label><input type="radio" checked={role === "doctor"} onChange={() => setRole("doctor")} /> Doctor</label>
      </div>
      {role === "doctor" && (
        <select className={input} value={f.medical_system} onChange={(e) => setF({ ...f, medical_system: e.target.value })} aria-label="Medical system">
          {MEDICAL_SYSTEMS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      )}
      <div className="flex flex-wrap gap-1.5">
        <input className={input} placeholder="Qualification" value={f.qualification} onChange={(e) => setF({ ...f, qualification: e.target.value })} aria-label="Qualification" />
        <input className={input} placeholder="Registration no." value={f.licence_number} onChange={(e) => setF({ ...f, licence_number: e.target.value })} aria-label="Registration number" />
        <input className={input} placeholder="Council / board" value={f.licensing_authority} onChange={(e) => setF({ ...f, licensing_authority: e.target.value })} aria-label="Council or board" />
        <input className={`${input} w-16`} placeholder="IN" maxLength={2} value={f.licence_country} onChange={(e) => setF({ ...f, licence_country: e.target.value.toUpperCase() })} aria-label="Licence country (2 letters)" />
      </div>
      {role === "doctor" && (
        <label className="block"><input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} /> They agreed the doctor terms (guidance only, no prescriptions)</label>
      )}
      <div className="flex gap-3">
        <button disabled={busy} onClick={save} className="rounded-md bg-indigo-600 px-2.5 py-1 font-medium text-white disabled:opacity-50">Save</button>
        <button onClick={() => setOpen(false)} className="text-zinc-500">Close</button>
        {msg && <span className="text-amber-300">{msg}</span>}
      </div>
    </div>
  );
}
