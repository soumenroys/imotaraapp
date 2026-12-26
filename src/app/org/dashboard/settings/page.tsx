"use client";
// src/app/org/dashboard/settings/page.tsx

import { useEffect, useState, useCallback } from "react";

interface OrgSettings {
  id: string; name: string; slug: string; billing_type: string;
  tier: string; status: string; seats_purchased: number; seats_used: number;
  expires_at: string | null; created_at: string;
}

const TYPE_LABELS: Record<string, string> = {
  commercial: "Company", ngo: "NGO / NPO", edu: "Educational", govt: "Government",
};

function ReadOnlyField({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-zinc-500">{label}</p>
      <p className="rounded-xl border border-white/8 bg-black/20 px-3 py-2 text-sm text-zinc-300">{value}</p>
      {note && <p className="mt-1 text-[11px] text-zinc-600">{note}</p>}
    </div>
  );
}

export default function SettingsPage() {
  const [org, setOrg]         = useState<OrgSettings | null>(null);
  const [myRole, setMyRole]   = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [name, setName]       = useState("");
  const [msg, setMsg]         = useState("");
  const [error, setError]     = useState("");

  // Delete-org state — owner only, see the Danger zone section.
  const [confirmName, setConfirmName] = useState("");
  const [deleting, setDeleting]       = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // API Keys state
  const [apiKeys, setApiKeys]       = useState<{id:string;name:string;key_prefix:string;scopes:string[];last_used_at:string|null;created_at:string}[]>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyPlain, setNewKeyPlain] = useState<string | null>(null);
  const [keyGenerating, setKeyGenerating] = useState(false);
  const [keyMsg, setKeyMsg]         = useState("");
  const [revoking, setRevoking]     = useState<string | null>(null);

  // Branding state
  const [brandLoading, setBrandLoading] = useState(true);
  const [brandSaving, setBrandSaving]   = useState(false);
  const [brandMsg, setBrandMsg]         = useState("");
  const [logoUrl, setLogoUrl]           = useState("");
  const [accentColor, setAccentColor]   = useState("#4f46e5");
  const [brandName, setBrandName]       = useState("");
  const [orgTier, setOrgTier]           = useState("");

  const loadBranding = useCallback(async () => {
    try {
      const r = await fetch("/api/org/dashboard/branding", { credentials: "same-origin" });
      if (r.ok) {
        const j = await r.json();
        setLogoUrl(j.branding?.logo_url     ?? "");
        setAccentColor(j.branding?.accent_color ?? "#4f46e5");
        setBrandName(j.branding?.brand_name  ?? "");
        setOrgTier(j.tier ?? "");
      }
    } catch { /* ignore */ }
    finally { setBrandLoading(false); }
  }, []);

  const loadApiKeys = useCallback(async () => {
    try {
      const r = await fetch("/api/org/dashboard/apikeys", { credentials: "same-origin" });
      if (r.ok) setApiKeys((await r.json()).keys ?? []);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    fetch("/api/org/dashboard/settings", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((j) => { setOrg(j.org); setName(j.org?.name ?? ""); setMyRole(j.role ?? null); })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
    void loadBranding();
    void loadApiKeys();
  }, [loadBranding, loadApiKeys]);

  async function handleGenerateKey(e: React.FormEvent) {
    e.preventDefault(); setKeyGenerating(true); setKeyMsg(""); setNewKeyPlain(null);
    try {
      const r = await fetch("/api/org/dashboard/apikeys", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKeyName, scopes: ["read:stats", "read:members"] }),
      });
      const j = await r.json();
      if (!r.ok) { setKeyMsg(j.error ?? "Failed"); return; }
      setNewKeyPlain(j.key.plaintext);
      setNewKeyName("");
      void loadApiKeys();
    } finally { setKeyGenerating(false); }
  }

  async function handleRevokeKey(keyId: string) {
    if (!confirm("Revoke this API key? This cannot be undone.")) return;
    setRevoking(keyId);
    await fetch(`/api/org/dashboard/apikeys?keyId=${keyId}`, { method: "DELETE", credentials: "same-origin" });
    setRevoking(null);
    void loadApiKeys();
  }

  async function handleBrandSave(e: React.FormEvent) {
    e.preventDefault(); setBrandSaving(true); setBrandMsg(""); setError("");
    try {
      const r = await fetch("/api/org/dashboard/branding", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logo_url:    logoUrl.trim()     || null,
          accent_color: accentColor.trim() || null,
          brand_name:  brandName.trim()  || null,
        }),
      });
      const j = await r.json();
      if (!r.ok) { setError(j.error ?? "Save failed."); return; }
      setBrandMsg("Branding saved ✓");
      if (accentColor) document.documentElement.style.setProperty("--org-accent", accentColor);
    } finally { setBrandSaving(false); }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setMsg(""); setError("");
    try {
      const r = await fetch("/api/org/dashboard/settings", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const j = await r.json();
      if (!r.ok) { setError(j.error ?? "Save failed."); return; }
      setOrg((prev) => prev ? { ...prev, name: j.org.name } : prev);
      setMsg("Saved ✓");
    } finally { setSaving(false); }
  }

  async function handleDeleteOrg() {
    if (!org) return;
    setDeleting(true); setDeleteError("");
    try {
      const r = await fetch("/api/org/dashboard/settings", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName }),
      });
      const j = await r.json();
      if (!r.ok) { setDeleteError(j.error ?? "Failed to delete organisation."); return; }
      window.location.href = "/";
    } finally { setDeleting(false); }
  }

  if (loading) return <div className="h-40 animate-pulse rounded-2xl bg-white/5" />;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-zinc-100">Settings</h1>

      {/* Editable fields */}
      <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
        <p className="text-sm font-medium text-zinc-300">Organisation details</p>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Organisation name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80}
              className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50" />
          </div>
          {error && <p className="text-xs text-rose-400">{error}</p>}
          {msg   && <p className="text-xs text-emerald-400">{msg}</p>}
          <button type="submit" disabled={saving || !name.trim()}
            className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
            {saving ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>

      {/* Read-only plan info */}
      {org && (
        <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
          <p className="text-sm font-medium text-zinc-300">Plan details</p>
          <p className="text-[11px] text-zinc-600">
            These are managed by Imotara. Contact{" "}
            <a href="mailto:social@imotara.com" className="underline hover:text-zinc-400">social@imotara.com</a>{" "}
            to change your plan, seats, or renewal date.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <ReadOnlyField label="Plan tier"        value={org.tier.charAt(0).toUpperCase() + org.tier.slice(1)} />
            <ReadOnlyField label="Organisation type" value={TYPE_LABELS[org.billing_type] ?? org.billing_type} />
            <ReadOnlyField label="Status"           value={org.status} />
            <ReadOnlyField label="Seats purchased"  value={String(org.seats_purchased)} />
            <ReadOnlyField label="Seats used"       value={String(org.seats_used)} />
            <ReadOnlyField label="Renewal date"     value={org.expires_at
              ? new Date(org.expires_at).toLocaleDateString("en-GB", { day:"numeric", month:"long", year:"numeric" })
              : "No expiry"} />
          </div>
        </div>
      )}

      {/* API Keys — Enterprise only */}
      {org && (
        <div className={`rounded-2xl border px-5 py-5 space-y-4 border-white/8 ${org.tier !== "enterprise" ? "bg-white/4 opacity-60" : "bg-white/4"}`}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-zinc-300">REST API Keys</p>
            {org.tier !== "enterprise" && (
              <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-medium text-orange-300 ring-1 ring-orange-500/20">Enterprise only</span>
            )}
          </div>
          {org.tier !== "enterprise" ? (
            <p className="text-xs text-zinc-500">API access requires Enterprise plan. Contact <a href="mailto:social@imotara.com" className="underline">social@imotara.com</a>.</p>
          ) : (
            <>
              <p className="text-xs text-zinc-500">Use API keys to access <code className="rounded bg-white/8 px-1">/api/v1/org/stats</code> and <code className="rounded bg-white/8 px-1">/api/v1/org/members</code> programmatically.</p>

              {/* Generate key */}
              <form onSubmit={handleGenerateKey} className="flex gap-2">
                <input value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} required placeholder="Key name e.g. HR dashboard"
                  className="flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50" />
                <button type="submit" disabled={keyGenerating}
                  className="rounded-xl bg-indigo-500/80 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
                  {keyGenerating ? "Generating…" : "Generate key"}
                </button>
              </form>

              {/* Show plaintext once */}
              {newKeyPlain && (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3">
                  <p className="mb-1 text-xs font-medium text-emerald-300">Copy this key now — it will never be shown again:</p>
                  <code className="block break-all rounded bg-black/30 px-3 py-2 text-xs font-mono text-emerald-200">{newKeyPlain}</code>
                </div>
              )}
              {keyMsg && <p className="text-xs text-rose-400">{keyMsg}</p>}

              {/* Key list */}
              {apiKeys.length > 0 && (
                <div className="space-y-2">
                  {apiKeys.map((k) => (
                    <div key={k.id} className="flex items-center justify-between rounded-xl border border-white/8 bg-white/3 px-3 py-2">
                      <div>
                        <p className="text-sm font-medium text-zinc-200">{k.name}</p>
                        <p className="text-[11px] text-zinc-500 font-mono">{k.key_prefix}••• · {k.scopes.join(", ")}</p>
                      </div>
                      <button onClick={() => handleRevokeKey(k.id)} disabled={revoking === k.id}
                        className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-2 py-1 text-xs text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-40">
                        {revoking === k.id ? "…" : "Revoke"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Custom Branding — EDU and Enterprise (per licensing matrix) */}
      {(["enterprise","edu"].includes(orgTier) || !brandLoading) && (
        <div className={`rounded-2xl border px-5 py-5 space-y-4 ${!["enterprise","edu"].includes(orgTier) ? "border-white/8 bg-white/4 opacity-60" : "border-white/8 bg-white/4"}`}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-zinc-300">Custom Branding</p>
            {!["enterprise","edu"].includes(orgTier) && (
              <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-medium text-orange-300 ring-1 ring-orange-500/20">EDU / Enterprise only</span>
            )}
          </div>
          {!["enterprise","edu"].includes(orgTier) ? (
            <p className="text-xs text-zinc-500">Custom branding is available on EDU and Enterprise plans. Contact <a href="mailto:social@imotara.com" className="underline">social@imotara.com</a>.</p>
          ) : (
            <form onSubmit={handleBrandSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Logo URL</label>
                <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://yourorg.com/logo.png"
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50" />
                {logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="Preview" className="mt-2 h-8 w-auto rounded object-contain" />
                )}
                <p className="mt-1 text-[11px] text-zinc-600">Paste a public URL to your logo (PNG/SVG, transparent background recommended)</p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Brand name <span className="text-zinc-600">(replaces &quot;Imotara&quot; in the dashboard header)</span></label>
                <input value={brandName} onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Acme Wellness"
                  className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Accent colour</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)}
                    className="h-10 w-14 cursor-pointer rounded-lg border border-white/10 bg-transparent" />
                  <input value={accentColor} onChange={(e) => setAccentColor(e.target.value)}
                    placeholder="#4f46e5" maxLength={7}
                    className="w-32 rounded-xl border border-white/10 bg-black/20 px-3 py-2 font-mono text-sm text-zinc-100 outline-none focus:border-indigo-400/50" />
                  <span className="text-xs text-zinc-500">Applied to buttons and active states in the org dashboard</span>
                </div>
              </div>
              {error    && <p className="text-xs text-rose-400">{error}</p>}
              {brandMsg && <p className="text-xs text-emerald-400">{brandMsg}</p>}
              <button type="submit" disabled={brandSaving}
                className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
                {brandSaving ? "Saving…" : "Save branding"}
              </button>
            </form>
          )}
        </div>
      )}

      {/* SSO / SAML — EDU and Enterprise */}
      {org && ["edu","enterprise"].includes(org.tier) && (
        <SsoSection orgTier={org.tier} />
      )}

      {/* Data Residency + LMS Embed — EDU and Enterprise */}
      {org && ["edu","enterprise"].includes(org.tier) && (
        <EmbedSection orgTier={org.tier} />
      )}

      {/* NGO Referral Codes — NGO billing_type only */}
      {org && org.billing_type === "ngo" && (
        <ReferralSection />
      )}

      {/* NGO / EDU Recognition Certificate */}
      {org && ["ngo","edu"].includes(org.billing_type) && (
        <CertificateSection orgName={org.name} orgTier={org.tier} seatsUsed={org.seats_used} orgStatus={org.status} createdAt={org.created_at} />
      )}

      {/* Impact report — EDU/NGO */}
      {org && ["ngo","edu"].includes(org.billing_type) && (
        <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-3">
          <p className="text-sm font-medium text-zinc-300">📄 Impact Report</p>
          <p className="text-xs text-zinc-500">
            An aggregate, anonymised impact report for grant applications, CSR reporting, or donor updates.
            Opens as a printable page — use your browser&apos;s Print → Save as PDF if you need a PDF file.
            A dedicated PDF export is on our roadmap.
          </p>
          <div className="flex flex-wrap gap-2">
            {[3,6,12].map((m) => (
              <a key={m} href={`/api/org/certificate/impact-report?months=${m}`} target="_blank" rel="noopener noreferrer"
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/10">
                Last {m} month{m !== 1 ? "s" : ""} →
              </a>
            ))}
          </div>
        </div>
      )}

      {/* NGO verification */}
      {org && org.billing_type === "ngo" && (
        <VerificationSection />
      )}

      {/* Domain auto-join (NGO + EDU) + academic year (EDU only) */}
      {org && ["ngo","edu"].includes(org.billing_type) && (
        <DomainVerifySection orgSlug={org.slug} billingType={org.billing_type} />
      )}

      {/* Contract/SLA storage — EDU + Enterprise */}
      {org && ["edu","enterprise"].includes(org.tier) && (
        <ContractsSection />
      )}

      {/* Imotara Connect — org-only companions + the public marketplace switch */}
      <ConnectCompanionsSection />

      {/* Danger zone */}
      <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 px-5 py-5">
        <p className="text-sm font-semibold text-rose-300">Danger zone</p>
        {myRole === "owner" ? (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-zinc-500">
              Permanently delete <strong className="text-zinc-300">{org?.name}</strong> — removes every member&apos;s access, API keys, license pools, and audit history. This cannot be undone. Only the owner can do this; Imotara support cannot do it on your behalf.
            </p>
            <input value={confirmName} onChange={(e) => setConfirmName(e.target.value)}
              placeholder={`Type "${org?.name ?? ""}" to confirm`}
              className="w-full rounded-xl border border-rose-500/20 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-rose-500/50" />
            {deleteError && <p className="text-xs text-rose-400">{deleteError}</p>}
            <button
              onClick={() => { if (confirm(`Permanently delete "${org?.name}"? This cannot be undone.`)) void handleDeleteOrg(); }}
              disabled={deleting || confirmName !== org?.name}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-40">
              {deleting ? "Deleting…" : "Permanently delete organisation"}
            </button>
          </div>
        ) : (
          <>
            <p className="mt-1 text-xs text-zinc-500">Only the organisation owner can delete it. Ask your owner, or contact us if you need help.</p>
            <a href="mailto:social@imotara.com?subject=Delete org request"
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-400 transition hover:bg-rose-500/20">
              Contact support →
            </a>
          </>
        )}
      </div>
    </div>
  );
}

// ── Loading a settings form ───────────────────────────────────────────────────
// 🔴 A form whose LOAD failed must not be saved. Its fields then hold defaults,
// not the org's values, and Save would write those blanks over the real SSO
// config / allowed domains / residency. Until 25 Oct each load was
// `.then(r => r.json())` with no r.ok check and a `?? ""` default, so a 401/500
// rendered exactly like "nothing configured" — to the admin and to us.
// ⇒ loadSettings answers null on ANY failure; the form says so and disables Save.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function loadSettings(url: string): Promise<any | null> {
  try {
    const r = await fetch(url, { credentials: "same-origin" });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

type LoadState = "loading" | "ok" | "failed";
const LOAD_FAILED_MSG = "Couldn't load your current settings. Reload the page before saving — saving now could overwrite them.";

function SaveNote({ load, msg, error }: { load: LoadState; msg: string; error: boolean }) {
  if (load === "failed") return <p className="text-xs text-rose-400">{LOAD_FAILED_MSG}</p>;
  if (!msg) return null;
  return <p className={`text-xs ${error ? "text-rose-400" : "text-emerald-400"}`}>{msg}</p>;
}

// ── SSO / SAML ────────────────────────────────────────────────────────────────
// 12 Nov 2026 (owner: "take care of company sign-in now"): was loose fields nothing used. Now:
// Imotara's details for their IT team ⇒ their metadata + domains ⇒ Imotara activates it.
// ⇒ api/org/dashboard/sso · lib/auth/companySso.ts
type SpDetails = { entityId: string; metadataUrl: string; metadataDownload: string; acsUrl: string; nameIdFormat: string };

function CopyRow({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <span className="w-40 shrink-0 text-[11px] text-zinc-500">{label}</span>
      <code className="min-w-0 flex-1 truncate rounded-lg bg-black/30 px-2 py-1 text-[11px] text-zinc-200">{value}</code>
      <button type="button" onClick={() => { void navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }); }} className="shrink-0 text-[11px] text-sky-300 hover:underline">
        {done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function SsoSection({ orgTier }: { orgTier: string }) {
  const [saml, setSaml]     = useState<Record<string, unknown> | null>(null);
  const [sp, setSp]         = useState<SpDetails | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]       = useState("");
  const [fields, setFields] = useState({ metadata_url: "", metadata_xml: "", domains: "" });
  const [load, setLoad]     = useState<LoadState>("loading");
  const [msgError, setMsgError] = useState(false);

  useEffect(() => {
    loadSettings("/api/org/dashboard/sso").then((j) => {
      if (!j) { setLoad("failed"); return; }
      setSaml(j.saml); setSp(j.serviceProvider ?? null);
      if (j.saml) setFields({
        metadata_url: (j.saml.metadata_url as string) ?? "",
        metadata_xml: (j.saml.metadata_xml as string) ?? "",
        domains: Array.isArray(j.saml.domains) ? (j.saml.domains as string[]).join(", ") : ((j.saml.email_domain as string) ?? ""),
      });
      setLoad("ok");
    });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (load !== "ok") return;
    setSaving(true); setMsg("");
    const r = await fetch("/api/org/dashboard/sso", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setSaving(false);
    if (r?.ok) { setSaml(j.saml); setMsgError(false); setMsg("Saved. Imotara will check that your organisation owns these domains and switch single sign-on on — usually within a working day. We'll email you."); }
    else { setMsgError(true); setMsg(j.error ?? "Couldn't save — nothing was changed. Please try again."); }
  }

  const status = (saml?.status as string | undefined) ?? null;
  const inputCls = "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50";
  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-zinc-300">Single sign-on (SAML)</p>
        {status === "active"
          ? <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">Active</span>
          : status === "pending"
            ? <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">Waiting for Imotara to switch on</span>
            : null}
      </div>
      <p className="text-xs text-zinc-500">
        Members with your email domain sign in through your own system (Okta, Microsoft Entra, Google Workspace, OneLogin, JumpCloud…).
        Plan tier: {orgTier}. Note: an account someone already made with a code or password stays separate from their single-sign-on account.
      </p>

      {sp && (
        <div className="space-y-1.5 rounded-xl border border-white/8 bg-black/10 p-3">
          <p className="text-[11px] font-medium text-zinc-400">1 · Give these to your IT team (a new SAML app in your identity provider):</p>
          <CopyRow label="Entity ID / Audience" value={sp.entityId} />
          <CopyRow label="ACS (reply) URL" value={sp.acsUrl} />
          <CopyRow label="Our metadata URL" value={sp.metadataUrl} />
          <CopyRow label="Name ID format" value={sp.nameIdFormat} />
          <p className="pt-1 text-[11px] text-zinc-500">Send the person&apos;s email address as the Name ID (or as an attribute called <code>email</code>).</p>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-3">
        <p className="text-[11px] font-medium text-zinc-400">2 · Then give us your identity provider&apos;s details:</p>
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">Your IdP metadata URL (preferred)</span>
          <input value={fields.metadata_url} onChange={(e) => setFields((p) => ({ ...p, metadata_url: e.target.value }))} placeholder="The https:// metadata link from your identity provider" className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">…or paste the metadata XML</span>
          <textarea rows={3} value={fields.metadata_xml} onChange={(e) => setFields((p) => ({ ...p, metadata_xml: e.target.value }))} placeholder="<EntityDescriptor …>…</EntityDescriptor>" className={`${inputCls} resize-y font-mono text-[11px]`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">Email domain(s) your members use</span>
          <input value={fields.domains} onChange={(e) => setFields((p) => ({ ...p, domains: e.target.value }))} placeholder="yourorg.org, staff.yourorg.org" className={inputCls} />
        </label>
        <SaveNote load={load} msg={msg} error={msgError} />
        <button type="submit" disabled={saving || load !== "ok"} className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
          {saving ? "Saving…" : "Save and ask Imotara to switch it on"}
        </button>
      </form>
    </div>
  );
}

// ── Data Residency + LMS Embed ────────────────────────────────────────────────
function EmbedSection({ orgTier }: { orgTier: string }) {
  const [residency, setResidency] = useState("");
  const [saving, setSaving]       = useState(false);
  const [msg, setMsg]             = useState("");
  const [load, setLoad]           = useState<LoadState>("loading");
  const [msgError, setMsgError]   = useState(false);

  useEffect(() => {
    loadSettings("/api/org/dashboard/settings").then((j) => {
      if (!j) { setLoad("failed"); return; }
      const s = j.org?.org_settings as Record<string,unknown> ?? {};
      setResidency((s.data_residency as string) ?? "");
      setLoad("ok");
    });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (load !== "ok") return;
    setSaving(true); setMsg("");
    // Only dataResidency — this form no longer edits embed domains (see EmbedSection).
    const r = await fetch("/api/org/dashboard/embed", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataResidency: residency || null }) }).catch(() => null);
    setSaving(false);
    if (r?.ok) { setMsgError(false); setMsg("Saved ✓"); }
    else { setMsgError(true); setMsg((r ? (await r.json().catch(() => ({}))).error : null) ?? "Couldn't save — nothing was changed. Please try again."); }
  }

  const inputCls = "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50";
  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-5">
      {/* LMS Embed — not yet built, see roadmap */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-zinc-300">LMS / iframe Embed</p>
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">Coming soon</span>
        </div>
        <p className="text-xs text-zinc-500">Embedding Imotara in Moodle, Canvas, or your LMS via iframe is on our roadmap but not yet available. Contact social@imotara.com if this is a priority for your rollout.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        {/* Data Residency */}
        <div className="border-t border-white/8 pt-3">
          <p className="text-sm font-medium text-zinc-300 mb-1">Data Residency</p>
          <p className="text-xs text-zinc-500 mb-2">Set your preferred geographic region for data storage. Enforcement requires contacting Imotara support to migrate your project.</p>
          <select value={residency} onChange={(e) => setResidency(e.target.value)} className={inputCls}>
            <option value="">Default (auto)</option>
            <option value="us">United States</option>
            <option value="eu">Europe (EU)</option>
            <option value="apac">Asia Pacific</option>
            <option value="in">India</option>
          </select>
          {residency && <p className="mt-1 text-[11px] text-amber-400">Preference saved. Email social@imotara.com to request data migration to this region.</p>}
        </div>

        <SaveNote load={load} msg={msg} error={msgError} />
        <button type="submit" disabled={saving || load !== "ok"} className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
          {saving ? "Saving…" : "Save"}
        </button>
      </form>
    </div>
  );
}

// ── NGO Referral Codes ────────────────────────────────────────────────────────
function ReferralSection() {
  const [codes, setCodes]     = useState<{id:string;code:string;description:string|null;uses_count:number;active:boolean;totalCommissionInr:string}[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [desc, setDesc]       = useState("");
  const [revoking, setRevoking] = useState<string|null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/org/dashboard/referrals", { credentials: "same-origin" });
    if (r.ok) setCodes((await r.json()).codes ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    await fetch("/api/org/dashboard/referrals", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ description: desc, commission_rate: 10 }) });
    setDesc(""); setSaving(false); void load();
  }

  async function handleRevoke(codeId: string) {
    setRevoking(codeId);
    await fetch(`/api/org/dashboard/referrals?codeId=${codeId}`, { method: "DELETE", credentials: "same-origin" });
    setRevoking(null); void load();
  }

  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
      <div className="flex items-center gap-2">
        <p className="text-sm font-medium text-zinc-300">Referral Codes (Revenue Sharing)</p>
        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">Commission tracking coming soon</span>
      </div>
      <p className="text-xs text-zinc-500">Reserve a referral code now for your beneficiaries. Automatic commission tracking (10% of first-year revenue when someone upgrades using your code) is on our roadmap and not yet active — usage/earnings below won&apos;t accrue until it ships.</p>
      <form onSubmit={handleGenerate} className="flex gap-2">
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Code label (optional)" className="flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50" />
        <button type="submit" disabled={saving} className="rounded-xl bg-emerald-500/80 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50">{saving ? "…" : "Generate"}</button>
      </form>
      {loading ? <div className="h-10 animate-pulse rounded-xl bg-white/5" /> : codes.length === 0 ? (
        <p className="text-xs text-zinc-500">No codes yet. Generate one above.</p>
      ) : (
        <div className="space-y-2">
          {codes.map((c) => (
            <div key={c.id} className={`flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 px-3 py-2 ${!c.active ? "opacity-50" : ""}`}>
              <div className="min-w-0 flex-1">
                <code className="text-sm font-mono font-medium text-emerald-300">{c.code}</code>
                <p className="text-[11px] text-zinc-500">{c.uses_count} uses · ₹{c.totalCommissionInr} earned{c.description ? ` · ${c.description}` : ""}</p>
              </div>
              {c.active && <button onClick={() => handleRevoke(c.id)} disabled={revoking === c.id} className="text-xs text-rose-400 hover:text-rose-300 transition shrink-0">{revoking === c.id ? "…" : "Deactivate"}</button>}
              {!c.active && <span className="text-[11px] text-zinc-600 shrink-0">Inactive</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── NGO / EDU Recognition Certificate ────────────────────────────────────────
function CertificateSection({ orgName, orgTier, seatsUsed, orgStatus, createdAt }: { orgName: string; orgTier: string; seatsUsed: number; orgStatus: string; createdAt: string }) {
  // Mirrors the backend's exact eligibility check (src/app/api/org/certificate/route.ts)
  // so the badge/button never promise a certificate the download route will refuse.
  const daysSinceCreation = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);
  const eligible = orgStatus === "active" && seatsUsed >= 10 && daysSinceCreation >= 30;
  const daysRemaining = Math.max(0, Math.ceil(30 - daysSinceCreation));
  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-zinc-300">🏆 Emotional Wellness Champion Certificate</p>
        {eligible
          ? <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">Eligible</span>
          : <span className="rounded-full bg-zinc-500/15 px-2 py-0.5 text-[10px] text-zinc-500">Not yet eligible</span>}
      </div>
      <p className="text-xs text-zinc-500">
        {eligible
          ? `${orgName} qualifies for the Imotara Emotional Wellness Champion certificate. Download it for use in grant applications, CSR reports, or website recognition.`
          : seatsUsed < 10
            ? `Earn this certificate when you have 10+ active members and have been active for 30+ days. Currently: ${seatsUsed} member${seatsUsed !== 1 ? "s" : ""}.`
            : `You have enough members — ${daysRemaining} more day${daysRemaining !== 1 ? "s" : ""} until your organisation has been active for 30 days.`}
      </p>
      {eligible && (
        <a href="/api/org/certificate" target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20">
          Download certificate →
        </a>
      )}
    </div>
  );
}

// ── NGO Verification ──────────────────────────────────────────────────────────
function VerificationSection() {
  const [status, setStatus]         = useState<string>("loading");
  const [docUrl, setDocUrl]         = useState("");
  const [docType, setDocType]       = useState("80G Certificate");
  const [notes, setNotes]           = useState("");
  const [saving, setSaving]         = useState(false);
  const [msg, setMsg]               = useState("");
  const [reviewNote, setReviewNote] = useState<string | null>(null);

  const [load, setLoad]             = useState<LoadState>("loading");
  const [msgError, setMsgError]     = useState(false);

  useEffect(() => {
    // ⛔ A failed load used to show "Not submitted" — inviting a duplicate
    // submission from an org that is already under review or verified.
    loadSettings("/api/org/dashboard/verification").then((j) => {
      if (!j) { setLoad("failed"); return; }
      setStatus(j.verificationStatus ?? "unverified");
      setDocUrl(j.verificationDocUrl ?? "");
      setReviewNote(j.reviewNote ?? null);
      setLoad("ok");
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (load !== "ok") return;
    setSaving(true); setMsg("");
    const r = await fetch("/api/org/dashboard/verification", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentUrl: docUrl, documentType: docType, notes }),
    });
    setSaving(false);
    if (r.ok) { setMsgError(false); setStatus("pending_review"); setMsg("Submitted ✓ — Imotara team will review within 48 hours."); }
    else { setMsgError(true); setMsg((await r.json().catch(() => ({}))).error ?? "Submission failed."); }
  }

  const STATUS_LABELS: Record<string, { label: string; color: string }> = {
    unverified:     { label: "Not submitted", color: "text-zinc-500 bg-zinc-500/10" },
    pending_review: { label: "Under review",  color: "text-amber-300 bg-amber-500/15" },
    verified:       { label: "Verified ✓",    color: "text-emerald-300 bg-emerald-500/15" },
    rejected:       { label: "Not approved",  color: "text-rose-400 bg-rose-500/15" },
  };
  const s = load === "failed"
    ? { label: "Couldn't load", color: "text-rose-400 bg-rose-500/15" }
    : STATUS_LABELS[status] ?? STATUS_LABELS.unverified;

  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-zinc-300">NGO Verification</p>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${s.color}`}>{s.label}</span>
      </div>
      <p className="text-xs text-zinc-500">Upload your NGO/NPO registration documents (80G certificate, FCRA registration, or trust deed) to get verified status — useful for your own grant/donor records. Subsidised pricing already applies automatically at checkout and doesn&apos;t require verification.</p>
      {status === "rejected" && reviewNote && (
        <p className="text-xs text-rose-400 rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2">
          Reviewer note: {reviewNote} — you can update your documents and resubmit below.
        </p>
      )}
      {status !== "verified" && (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Document type</label>
            <select value={docType} onChange={(e) => setDocType(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none">
              {["80G Certificate","FCRA Registration","Trust Deed","Society Registration","CSR Certificate","Other"].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Document URL (paste a public Google Drive / Dropbox link)</label>
            <input required value={docUrl} onChange={(e) => setDocUrl(e.target.value)} placeholder="https://drive.google.com/file/..."
              className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none" />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Notes (optional)</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Registration number, validity dates..."
              className="w-full resize-none rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none" />
          </div>
          <SaveNote load={load} msg={msg} error={msgError} />
          <button type="submit" disabled={saving || load !== "ok"} className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
            {saving ? "Submitting…" : "Submit for verification"}
          </button>
        </form>
      )}
    </div>
  );
}

// ── EDU Domain Verification + Academic Calendar ───────────────────────────────
function DomainVerifySection({ orgSlug, billingType }: { orgSlug: string; billingType: string }) {
  const isEdu = billingType === "edu";
  const [domains, setDomains]       = useState<string[]>([]);
  const [autoJoin, setAutoJoin]     = useState(false);
  const [newDomain, setNewDomain]   = useState("");
  const [yearStart, setYearStart]   = useState("08-01");
  const [yearEnd, setYearEnd]       = useState("07-31");
  const [saving, setSaving]         = useState(false);
  const [msg, setMsg]               = useState("");
  const [copied, setCopied]         = useState(false);

  const joinLink = typeof window !== "undefined" ? `${window.location.origin}/org/join/${orgSlug}` : `/org/join/${orgSlug}`;
  function handleCopyLink() {
    navigator.clipboard.writeText(joinLink).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {});
  }

  const [load, setLoad]             = useState<LoadState>("loading");
  const [msgError, setMsgError]     = useState(false);

  useEffect(() => {
    loadSettings("/api/org/dashboard/domain-verify").then((j) => {
      if (!j) { setLoad("failed"); return; }
      setDomains(j.allowedDomains ?? []);
      setAutoJoin(j.autoJoinEnabled ?? false);
      if (j.academicYearStart) setYearStart(j.academicYearStart);
      if (j.academicYearEnd)   setYearEnd(j.academicYearEnd);
      setLoad("ok");
    });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (load !== "ok") return;
    setSaving(true); setMsg("");
    const r = await fetch("/api/org/dashboard/domain-verify", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        allowedDomains: domains,
        autoJoinEnabled: autoJoin,
        // Academic year is an EDU-only concept — don't write meaningless
        // default values into an NGO's org_settings.
        ...(isEdu ? { academicYearStart: yearStart, academicYearEnd: yearEnd } : {}),
      }),
    }).catch(() => null);
    setSaving(false);
    if (r?.ok) { setMsgError(false); setMsg("Saved ✓"); }
    else { setMsgError(true); setMsg((r ? (await r.json().catch(() => ({}))).error : null) ?? "Couldn't save — nothing was changed. Please try again."); }
  }

  const inputCls = "rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-400/50";

  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
      <p className="text-sm font-medium text-zinc-300">{isEdu ? "EDU Domain Settings + Academic Calendar" : "Domain Auto-Join"}</p>
      <p className="text-xs text-zinc-500">
        {isEdu
          ? "Configure allowed email domains for student auto-join, and set your academic year billing cycle."
          : "Configure allowed email domains so staff or beneficiaries with a matching email can join automatically, without an individual invite."}
      </p>
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs text-zinc-400 mb-1">Allowed email domains (for auto-join)</label>
          <div className="flex gap-2 mb-2">
            <input value={newDomain} onChange={(e) => setNewDomain(e.target.value)} placeholder={isEdu ? "university.edu" : "yourngo.org"}
              className={`${inputCls} flex-1`} />
            <button type="button" onClick={() => { if (newDomain.trim()) { setDomains((p) => [...p, newDomain.trim().toLowerCase()]); setNewDomain(""); } }}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-300">+ Add</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {domains.map((d) => (
              <span key={d} className="flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[11px] text-teal-300">
                {d}
                <button type="button" onClick={() => setDomains((p) => p.filter((x) => x !== d))} className="hover:text-rose-400 transition">✕</button>
              </span>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={autoJoin} onChange={(e) => setAutoJoin(e.target.checked)} className="rounded" />
          <span className="text-xs text-zinc-300">Auto-approve users whose email domain matches (no explicit invite needed)</span>
        </label>
        {autoJoin && domains.length > 0 && (
          <div className="rounded-xl border border-white/8 bg-black/20 p-3">
            <p className="text-[10px] text-zinc-500 mb-1">Share this link with your whole cohort — anyone with a matching email can join, any number of times (unlike a single invite link)</p>
            <code className="block text-[11px] text-zinc-300 font-mono break-all leading-relaxed">{joinLink}</code>
            <button type="button" onClick={handleCopyLink} className="mt-2 text-xs text-indigo-400 hover:text-indigo-300 transition">{copied ? "✓ Copied!" : "Copy link"}</button>
          </div>
        )}
        {isEdu && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Academic year start (MM-DD)</label>
                <input value={yearStart} onChange={(e) => setYearStart(e.target.value)} placeholder="08-01" className={`${inputCls} w-full`} />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Academic year end (MM-DD)</label>
                <input value={yearEnd} onChange={(e) => setYearEnd(e.target.value)} placeholder="07-31" className={`${inputCls} w-full`} />
              </div>
            </div>
            <p className="text-[11px] text-zinc-600">Academic year dates are used for renewal reminders and billing cycle reference.</p>
          </>
        )}
        <SaveNote load={load} msg={msg} error={msgError} />
        <button type="submit" disabled={saving || load !== "ok"} className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
          {saving ? "Saving…" : "Save domain settings"}
        </button>
      </form>
    </div>
  );
}

// file_url is stored free-text and rendered as a raw <a href>; a javascript:
// or data: URI from a privileged org-admin actor (or stale bad data) would
// otherwise execute in every viewer's session. Only allow http(s) links.
function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// ── Contract / SLA Storage ────────────────────────────────────────────────────
function ContractsSection() {
  interface Contract { id: string; label: string; type: string; file_url: string; signed_at: string | null; valid_until: string | null; created_at: string }
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [label, setLabel]         = useState("");
  const [type, setType]           = useState("MSA");
  const [url, setUrl]             = useState("");
  const [signedAt, setSignedAt]   = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [saving, setSaving]       = useState(false);
  const [msg, setMsg]             = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/org/dashboard/contracts", { credentials: "same-origin" });
    if (r.ok) setContracts((await r.json()).contracts ?? []);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    const r = await fetch("/api/org/dashboard/contracts", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label, type, file_url: url, signed_at: signedAt || null, valid_until: validUntil || null }),
    });
    setSaving(false);
    if (r.ok) { setMsg("Contract added ✓"); setLabel(""); setUrl(""); void load(); }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/org/dashboard/contracts?contractId=${id}`, { method: "DELETE", credentials: "same-origin" });
    void load();
  }

  const inputCls = "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none";

  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-5 space-y-4">
      <p className="text-sm font-medium text-zinc-300">📋 Contracts & SLAs</p>
      <p className="text-xs text-zinc-500">Store links to signed agreements, SLAs, and compliance documents for this organisation.</p>
      <form onSubmit={handleAdd} className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Contract label" className={inputCls} />
          <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
            {["MSA","SLA","NDA","DPA","MoU","PO","Other"].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Document URL" className={`${inputCls} col-span-2`} />
          <input type="date" value={signedAt} onChange={(e) => setSignedAt(e.target.value)} placeholder="Signed date" className={inputCls} />
          <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} placeholder="Valid until" className={inputCls} />
        </div>
        {msg && <p className="text-xs text-emerald-400">{msg}</p>}
        <button type="submit" disabled={saving} className="rounded-xl bg-indigo-500/80 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
          {saving ? "Adding…" : "Add contract"}
        </button>
      </form>
      {contracts.length > 0 && (
        <div className="space-y-1.5">
          {contracts.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-zinc-200">{c.label}</p>
                <p className="text-[10px] text-zinc-500">{c.type}{c.valid_until ? ` · valid until ${new Date(c.valid_until).toLocaleDateString("en-GB")}` : ""}</p>
              </div>
              {isSafeHttpUrl(c.file_url) && (
                <a href={c.file_url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-indigo-400 hover:text-indigo-300">View</a>
              )}
              <button onClick={() => handleDelete(c.id)} className="text-[11px] text-rose-400 hover:text-rose-300">Delete</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Imotara Connect visibility controls.
 *
 * Two related switches, deliberately in one place because they only make sense
 * together: which companions are ours alone, and whether our members may also
 * reach the public marketplace.
 */
function ConnectCompanionsSection() {
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [msg, setMsg]           = useState("");
  const [allowPublic, setAllowPublic] = useState(true);
  const [companions, setCompanions]   = useState<
    { id: string; display_name: string; status: string; visibility: string }[]
  >([]);
  const [claimId, setClaimId] = useState("");

  const load = useCallback(async () => {
    try {
      const [sRes, cRes] = await Promise.all([
        fetch("/api/org/dashboard/settings", { credentials: "same-origin" }),
        fetch("/api/org/dashboard/connect-companions", { credentials: "same-origin" }),
      ]);
      if (sRes.ok) {
        const j = await sRes.json();
        // Absent means never set, and the server treats that as allowed.
        setAllowPublic(j.org?.org_settings?.connect_allow_public !== false);
      }
      if (cRes.ok) setCompanions((await cRes.json()).companions ?? []);
    } catch { /* leave the defaults */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function toggleMarketplace(next: boolean) {
    setSaving(true); setMsg("");
    try {
      const r = await fetch("/api/org/dashboard/settings", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectAllowPublic: next }),
      });
      const j = await r.json();
      if (!r.ok) { setMsg(j.error ?? "Could not save"); return; }
      setAllowPublic(next);
      setMsg("Saved");
    } finally { setSaving(false); }
  }

  async function claim(e: React.FormEvent) {
    e.preventDefault();
    if (!claimId.trim()) return;
    setSaving(true); setMsg("");
    try {
      const r = await fetch("/api/org/dashboard/connect-companions", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultantId: claimId.trim() }),
      });
      const j = await r.json();
      if (!r.ok) { setMsg(j.error ?? "Could not add"); return; }
      setClaimId(""); setMsg("Added"); void load();
    } finally { setSaving(false); }
  }

  async function release(consultantId: string, name: string) {
    if (!confirm(`Return ${name} to the public marketplace? Your members will still be able to reach them.`)) return;
    setSaving(true); setMsg("");
    try {
      const r = await fetch("/api/org/dashboard/connect-companions", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultantId }),
      });
      const j = await r.json();
      if (!r.ok) { setMsg(j.error ?? "Could not remove"); return; }
      setMsg("Returned to the marketplace"); void load();
    } finally { setSaving(false); }
  }

  return (
    <div className="rounded-2xl border border-white/8 bg-white/[0.02] px-5 py-5">
      <p className="text-sm font-semibold text-zinc-200">Imotara Connect</p>
      <p className="mt-1 text-xs text-zinc-500">
        Who your members can talk to one-on-one. Companions are peer supporters, not clinicians.
      </p>

      {loading ? (
        <p className="mt-3 text-xs text-zinc-600">Loading…</p>
      ) : (
        <>
          <div className="mt-4 flex items-start justify-between gap-4 rounded-xl border border-white/8 bg-black/20 px-3 py-3">
            <div>
              <p className="text-sm text-zinc-300">Public marketplace</p>
              <p className="mt-1 text-[11px] leading-5 text-zinc-500">
                {allowPublic
                  ? "Your members can book any approved Imotara companion, as well as your own."
                  : "Your members can only book your organisation's own companions."}
                {" "}Your own companions stay available either way.
              </p>
            </div>
            <button type="button" disabled={saving}
              onClick={() => toggleMarketplace(!allowPublic)}
              className={`shrink-0 rounded-xl px-3 py-2 text-xs font-medium transition disabled:opacity-50 ${
                allowPublic
                  ? "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                  : "border border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
              }`}>
              {allowPublic ? "Turn off" : "Turn on"}
            </button>
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-zinc-400">Your organisation&apos;s companions</p>
            {companions.length === 0 ? (
              <p className="mt-1 text-[11px] text-zinc-600">
                None yet. A companion must first be a member of your organisation and have an approved
                Imotara Connect profile — then add them by profile ID below.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {companions.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-black/20 px-3 py-2">
                    <span className="text-sm text-zinc-300">
                      {c.display_name}
                      <span className="ml-2 text-[11px] text-zinc-600">{c.status}</span>
                    </span>
                    <button type="button" disabled={saving} onClick={() => release(c.id, c.display_name)}
                      className="shrink-0 rounded-lg border border-white/10 px-2 py-1 text-[11px] text-zinc-400 transition hover:bg-white/10 disabled:opacity-50">
                      Return to marketplace
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={claim} className="mt-3 flex gap-2">
              <input value={claimId} onChange={(e) => setClaimId(e.target.value)}
                placeholder="Companion profile ID"
                className="flex-1 rounded-xl border border-white/8 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-white/20" />
              <button type="submit" disabled={saving || !claimId.trim()}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/10 disabled:opacity-50">
                Add
              </button>
            </form>
            <p className="mt-1 text-[11px] text-zinc-600">
              You can only add companions who are members of your organisation.
            </p>
          </div>

          {msg && <p className="mt-3 text-xs text-zinc-400">{msg}</p>}
        </>
      )}
    </div>
  );
}
