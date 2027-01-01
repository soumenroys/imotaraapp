"use client";
// #309 Family in Connect — my connection code, requests to accept, my family, the
// family schedule, add family. Money (top-up) and calls are added on top of this.

import { useCallback, useEffect, useState } from "react";
import { Loader2, Copy, Check, RefreshCw, UserPlus, X, MessageCircle, Phone, Video } from "lucide-react";
import { openSignIn } from "@/lib/auth/signInOptions";
import { FAMILY_RELATIONS, RELATION_LABEL, formatFamilyCode } from "@/lib/connect/familyRelations";
import { setFamilyTabOpen } from "@/lib/connect/familyRingState";
import { BUSINESS } from "@/lib/imotara/businessIdentity";
import { familyApproxMinutes, familyBalanceLine } from "@/lib/connect/familyTokenView";
import { TOKEN_PACKS } from "@/lib/imotara/tokenPrices";

type Win = { days: string[]; start: string; end: string; timezone?: string; months?: string[] };
/** Owner 24 Dec: a TV cannot ring loudly while Imotara is closed. */
export const TV_RING_NOTE = "To hear family calls on this TV, keep Imotara open. You can also add the Imotara app on a phone — calls ring on every device you use.";

export function outsideNote(name: string, when: string): string {
  return `This is outside ${name}'s usual time for you (${when}). They may not answer. Nothing is charged unless they answer.`;
}
// #332 F4: honest about an email with no account (the server never says which — privacy).
export const FAMILY_REQUEST_SENT =
  "Request sent. If they have an Imotara account with these details, they will get an email and see it on their Family tab. No account yet? Ask them to sign up with this email, or to share their 8-character code with you.";

export function removeBalanceNote(amount: string): string {
  // #332 F8 (owner 26 Dec: admin decides each time): the balance is held safely and reviewed — never lost.
  return `Your shared balance of ${amount} stays safe. Our team will review it and contact you about a refund within 7 working days. Questions: ${BUSINESS.billingEmail}.`;
}

type LinkState = "waiting_for_elder" | "waiting_for_approval" | "not_approved" | "live" | "declined" | "removed";
interface FamilyLink {
  id: string;
  myRole: "elder" | "relative";
  relation: string;
  relationLabel: string;
  otherName: string;
  state: LinkState;
  familySchedule: Win[] | null;
  balancePaise: number;
  /** #361 step 24: the link's token balance — present only while tokens are on. */
  tokens?: number;
  prices: { chat: number; audio: number; video: number; custom: boolean };
}
interface OpenCall { id: string; linkId: string; mode: "chat" | "audio" | "video"; status: "ringing" | "active"; incoming: boolean }
interface FamilyData {
  code: string;
  prices: { chat: number; audio: number; video: number };
  canAddFamily: boolean;
  myElderStatus: string | null;
  links: FamilyLink[];
  /** #361 step 21/24: tokens a minute per kind of call — present only while tokens are on. */
  tokenRates?: { chat: number; audio: number; video: number };
}

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
const DAY_SHORT: Record<string, string> = {
  monday: "Mon", tuesday: "Tue", wednesday: "Wed", thursday: "Thu", friday: "Fri", saturday: "Sat", sunday: "Sun",
};

const rupees = (paise: number) => `₹${(paise / 100).toFixed(2).replace(/\.00$/, "")}`;

/**
 * Owner 24 Dec: true when `now` is outside every window of the relative's family time
 * (each window read in its own time zone). No schedule ⇒ never outside.
 * The call still goes through — the caller only sees a gentle note first.
 */
export function outsideFamilyTime(w: Win[] | null, now: Date = new Date()): boolean {
  if (!w || w.length === 0) return false;
  return !w.some((x) => {
    let parts: Intl.DateTimeFormatPart[];
    try {
      parts = new Intl.DateTimeFormat("en-US", { timeZone: x.timezone || undefined, weekday: "long", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
    } catch { return true; } // unknown time zone: never block or nag
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    const day = get("weekday").toLowerCase();
    const month = get("month").toLowerCase();
    const hm = `${get("hour").padStart(2, "0")}:${get("minute").padStart(2, "0")}`;
    if (x.months && x.months.length && !x.months.map((m) => m.toLowerCase()).includes(month)) return false;
    const days = x.days.map((d) => d.toLowerCase());
    if (x.start <= x.end) return days.includes(day) && hm >= x.start && hm < x.end;
    // overnight (e.g. 22:00–02:00): after start on a listed day, or before end on the day after one
    const prev = DAYS[(DAYS.indexOf(day as (typeof DAYS)[number]) + 6) % 7];
    return (days.includes(day) && hm >= x.start) || (days.includes(prev) && hm < x.end);
  });
}
export function scheduleLabel(w: Win[] | null): string {
  if (!w || w.length === 0) return "Any time";
  return w.map((x) => `${x.days.map((d) => DAY_SHORT[d.toLowerCase()] ?? d).join(", ")} ${x.start}–${x.end}`).join(" · ");
}

function stateText(l: FamilyLink): { text: string; cls: string } {
  switch (l.state) {
    case "live": return { text: "Connected", cls: "bg-emerald-500/15 text-emerald-300" };
    case "waiting_for_elder":
      return l.myRole === "elder"
        ? { text: "Waiting for your answer", cls: "bg-amber-500/15 text-amber-300" }
        : { text: "Waiting for them to accept", cls: "bg-amber-500/15 text-amber-300" };
    case "waiting_for_approval": return { text: "Being checked by Imotara", cls: "bg-sky-500/15 text-sky-300" };
    case "not_approved": return { text: "Not approved by Imotara — write to social@imotara.com", cls: "bg-zinc-500/15 text-zinc-400" };
    default: return { text: "Ended", cls: "bg-zinc-500/15 text-zinc-400" };
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RazorpayCtor = new (opts: Record<string, any>) => { open(): void };
function loadCheckout(): Promise<boolean> {
  return new Promise((resolve) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).Razorpay) { resolve(true); return; }
    const sc = document.createElement("script");
    sc.src = "https://checkout.razorpay.com/v1/checkout.js";
    sc.onload = () => resolve(true);
    sc.onerror = () => resolve(false);
    document.head.appendChild(sc);
  });
}
const TOPUP_PRESETS = [100, 200, 500];

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
const plainFetch: Fetcher = (u, i) => fetch(u, i);
/** What the app's native payment sheet returns (the server verifies the signature). */
export interface PaidOrder { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
/** The create-order reply, handed to the app when it pays (key + order id + amount). */
export interface FamilyOrder { razorpay_key_id: string; razorpay_order_id: string; amount_paise: number }

async function post(doFetch: Fetcher, body: Record<string, unknown>) {
  const res = await doFetch("/api/connect/family", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await res.json().catch(() => null)) as { ok?: boolean; error?: string; code?: string } | null;
}

export default function FamilyTab({ callsOn = false, apiFetch, onOpenCall, payInApp, addTokensInApp, onRegister, canAddMoney = true, onTv = false }: {
  callsOn?: boolean;
  // ── Inside the phone app (embedded page) only; the website leaves these out ──
  /** A fetch that carries the app's sign-in token. */
  apiFetch?: Fetcher;
  /** Open one family conversation (default: the website's call page). */
  onOpenCall?: (callId: string) => void;
  /** Pay with the phone's own payment sheet instead of the web checkout. */
  payInApp?: (order: FamilyOrder, description: string) => Promise<PaidOrder>;
  /** #361 step 28 (owner pick F-A): the app's OWN store sheet (Google Play / App Store) for a token pack
   *  into this link's balance. Given ⇒ "Add tokens" opens it (iPhone too) and never a web payment. */
  addTokensInApp?: (linkId: string) => Promise<void>;
  /** Open the app's own Connect registration (default: the website's page). */
  onRegister?: () => void;
  /** False in the iPhone app (owner 24 Dec): no "Add money" there — the balance is
   *  shared, so it is added from Android or the website; calls still use it. */
  canAddMoney?: boolean;
  /** The TV app (?tv=1, owner 24 Dec): a TV rings only while Imotara is open. */
  onTv?: boolean;
}) {
  const doFetch = apiFetch ?? plainFetch;
  // A full page load, not router.push: the call page needs its own headers
  // (camera + the calling service) — a move inside the site keeps these.
  const openCall = (callId: string) => (onOpenCall ? onOpenCall(callId) : window.location.assign(`/connect/family/call/${callId}`));
  const [data, setData] = useState<FamilyData | null>(null);
  const [openCalls, setOpenCalls] = useState<OpenCall[]>([]);
  const [signedOut, setSignedOut] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  // add money (owner Q3: any amount, min ₹50)
  const [topUpFor, setTopUpFor] = useState<string | null>(null);
  const [topUpAmount, setTopUpAmount] = useState("200");
  // #361 step 24: tokens on ⇒ a pack goes into the shared balance instead of a rupee amount.
  const [packFor, setPackFor] = useState<string>("tokens_v2_250");
  // add family
  const [relation, setRelation] = useState<string>("son");
  const [codeOrEmail, setCodeOrEmail] = useState("");
  const [guardian, setGuardian] = useState(false);
  const [guardianAccept, setGuardianAccept] = useState(false); // #309: a 13–17 elder accepting needs it too
  // schedule editor (one link at a time)
  const [editing, setEditing] = useState<string | null>(null);
  const [anyTime, setAnyTime] = useState(true);
  const [wins, setWins] = useState<Win[]>([]);
  const [wDays, setWDays] = useState<string[]>([]);
  const [wStart, setWStart] = useState("18:00");
  const [wEnd, setWEnd] = useState("20:00");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await doFetch("/api/connect/family", { credentials: "include" });
      if (res.status === 401) { setSignedOut(true); return; }
      const d = await res.json().catch(() => null);
      if (!d?.ok) { setError(d?.error ?? "Could not load your family."); return; }
      setData(d as FamilyData);
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(false); }
  }, [doFetch]);

  useEffect(() => { void load(); }, [load]);

  // The site-wide ring (FamilyRing) stays quiet while this tab shows calls itself.
  useEffect(() => { setFamilyTabOpen(true); return () => setFamilyTabOpen(false); }, []);

  // Incoming / open family calls — checked every 10 s while this tab is open.
  useEffect(() => {
    if (signedOut) return;
    const pull = async () => {
      const d = await doFetch("/api/connect/family/calls", { credentials: "include" }).then((r) => r.json()).catch(() => null);
      if (d?.ok) setOpenCalls(d.calls ?? []);
    };
    void pull();
    const t = setInterval(pull, 10_000);
    return () => clearInterval(t);
  }, [signedOut, doFetch]);

  // Owner 24 Dec: outside the relative's family time ⇒ a gentle note first, never a block.
  const [askOutside, setAskOutside] = useState<{ linkId: string; mode: "chat" | "audio" | "video" } | null>(null);
  function tryTalk(l: FamilyLink, mode: "chat" | "audio" | "video") {
    if (l.myRole === "elder" && outsideFamilyTime(l.familySchedule)) { setAskOutside({ linkId: l.id, mode }); return; }
    void talk(l, mode);
  }

  async function talk(l: FamilyLink, mode: "chat" | "audio" | "video") {
    setAskOutside(null);
    setBusy(`talk-${l.id}`); setError(""); setInfo("");
    const d = await doFetch("/api/connect/family/calls", {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linkId: l.id, mode }),
    }).then((r) => r.json()).catch(() => null);
    setBusy(null);
    if (!d?.ok) {
      // #309: where this screen cannot take money (iPhone app), say who can — no store
      // rules are touched by naming the family, unlike pointing to another payment page.
      const tokenLink = l.tokens !== undefined && !!data?.tokenRates;
      if (d?.needMoney && tokenLink && addTokensInApp) { void addTokensInApp(l.id).then(() => load()); return; }
      setError(d?.needMoney && !canAddMoney
        ? "The shared balance is too low for one minute. Ask your family member to add money to your shared balance."
        : (d?.error ?? "Could not start. Please try again."));
      if (d?.needMoney && canAddMoney) { setTopUpFor(l.id); setTopUpAmount("200"); }
      return;
    }
    openCall(d.id);
  }

  async function run(key: string, body: Record<string, unknown>, done?: string) {
    setBusy(key); setError(""); setInfo("");
    const d = await post(doFetch, body);
    setBusy(null);
    if (!d?.ok) { setError(d?.error ?? "Something went wrong. Please try again."); return false; }
    if (done) setInfo(done);
    await load();
    return true;
  }

  function startEdit(l: FamilyLink) {
    setEditing(l.id);
    setAnyTime(!l.familySchedule || l.familySchedule.length === 0);
    setWins(l.familySchedule ?? []);
    setWDays([]);
  }

  async function saveSchedule(linkId: string) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const windows = anyTime ? null : wins.map((w) => ({ ...w, timezone: w.timezone ?? tz }));
    if (!anyTime && wins.length === 0) { setError("Add at least one time, or choose Any time."); return; }
    if (await run(`sched-${linkId}`, { action: "schedule", linkId, windows }, "Family schedule saved.")) setEditing(null);
  }

  async function addMoney(l: FamilyLink) {
    const tokenMode = l.tokens !== undefined && !!data?.tokenRates;
    const pack = tokenMode ? TOKEN_PACKS.find((p) => p.id === packFor) ?? TOKEN_PACKS[1] : null;
    const rupees = Number(topUpAmount);
    if (!pack && (!Number.isInteger(rupees) || rupees < 50 || rupees > 100000)) { setError("Please enter a whole amount from ₹50 to ₹1,00,000."); return; }
    setBusy(`pay-${l.id}`); setError(""); setInfo("");
    try {
      const res = await doFetch("/api/connect/family/topup/create", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pack ? { linkId: l.id, productId: pack.id } : { linkId: l.id, rupees }),
      });
      const d = await res.json().catch(() => null);
      if (!d?.ok) throw new Error(d?.error ?? "Payment could not start. Please try again.");
      const verify = async (r: PaidOrder) => {
        const v = await doFetch("/api/connect/family/topup/verify", {
          method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(r),
        }).then((x) => x.json()).catch(() => null);
        if (!v?.ok) throw new Error(v?.error ?? "Payment received — it will show here shortly.");
      };
      if (payInApp) {
        await verify(await payInApp(d as FamilyOrder, `Family balance with ${l.otherName}`));
      } else {
      if (!(await loadCheckout())) throw new Error("Payment window could not open. Please try again.");
      await new Promise<void>((resolve, reject) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const Rz = (window as any).Razorpay as RazorpayCtor;
        new Rz({
          key: d.razorpay_key_id,
          order_id: d.razorpay_order_id,
          amount: d.amount_paise,
          currency: "INR",
          name: "Imotara Connect",
          description: pack ? `${pack.tokens} tokens · family balance with ${l.otherName}` : `Family balance with ${l.otherName}`,
          handler: async (r: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
            try { await verify(r); resolve(); } catch (e) { reject(e); }
          },
          modal: { ondismiss: () => reject(new Error("Payment cancelled.")) },
          theme: { color: "#6366f1" },
        }).open();
      });
      }
      setTopUpFor(null);
      setInfo(pack
        ? `${pack.tokens.toLocaleString("en-IN")} tokens added to your family balance with ${l.otherName}.`
        : `₹${rupees} added to your shared balance with ${l.otherName}.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment failed.");
    } finally {
      setBusy(null);
    }
  }

  if (loading && !data) {
    return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-zinc-500" size={22} /></div>;
  }
  if (signedOut) {
    return (
      <div className="imotara-glass-card rounded-2xl p-8 text-center">
        <p className="text-sm text-zinc-300">Sign in to talk with your family through Connect.</p>
        <button onClick={() => openSignIn("/connect?tab=family")}
          className="mt-4 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500">
          Sign in
        </button>
      </div>
    );
  }
  if (!data) return <p className="py-10 text-center text-sm text-rose-400">{error || "Could not load your family."}</p>;

  const incoming = data.links.filter((l) => l.myRole === "elder" && l.state === "waiting_for_elder");
  const family = data.links.filter((l) => !(l.myRole === "elder" && l.state === "waiting_for_elder"));

  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-zinc-400">
        Talk with your own family — a son, daughter or grandchild far away — by chat, audio or video.
        Only the family you accept can reach you here.
      </p>
      {onTv && <p className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-300">{TV_RING_NOTE}</p>}

      {error && <p className="text-xs text-rose-400">{error}</p>}
      {info && <p className="text-xs text-emerald-300">{info}</p>}

      {openCalls.map((c) => {
        const l = data.links.find((x) => x.id === c.linkId);
        const who = l?.otherName ?? "Your family member";
        const what = c.mode === "chat" ? "chat" : `${c.mode} call`;
        return (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <p className="text-sm text-zinc-100">
              {c.status === "active" ? `Your ${what} with ${who} is on.` : c.incoming ? `${who} wants to talk (${what}).` : `Calling ${who}…`}
            </p>
            <button onClick={() => openCall(c.id)}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">
              {c.status === "ringing" && c.incoming ? "Answer" : "Open"}
            </button>
          </div>
        );
      })}

      {/* Requests waiting for me */}
      {incoming.length > 0 && (
        <section className="imotara-glass-card space-y-3 rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-zinc-100">Asking to join your family</h2>
          {incoming.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-sm text-zinc-200">
                <b>{l.otherName}</b> <span className="text-zinc-400">says they are your {l.relationLabel.toLowerCase()}.</span>
              </p>
              <div className="flex gap-2">
                <button disabled={busy !== null} onClick={() => run(`acc-${l.id}`, { action: "respond", linkId: l.id, accept: true, guardianConsent: guardianAccept }, "Accepted. Imotara checks new family members once — usually within a few days.")}
                  className="rounded-lg bg-emerald-600/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50">
                  {busy === `acc-${l.id}` ? "…" : "Accept"}
                </button>
                <button disabled={busy !== null} onClick={() => run(`dec-${l.id}`, { action: "respond", linkId: l.id, accept: false }, "Declined.")}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-50">
                  Decline
                </button>
              </div>
            </div>
          ))}
          <p className="text-[11px] text-zinc-500">Accept only people you know. You can remove anyone later.</p>
          <label className="flex items-start gap-2 text-[11px] text-zinc-400">
            <input type="checkbox" checked={guardianAccept} onChange={(e) => setGuardianAccept(e.target.checked)} className="mt-0.5 accent-violet-500" />
            I am under 18 and my parent or guardian agrees.
          </label>
        </section>
      )}

      {/* My family */}
      <section className="imotara-glass-card space-y-3 rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-zinc-100">My family</h2>
        {family.length === 0 ? (
          <p className="text-xs text-zinc-500">Nobody yet. Share your connection code below, or add a family member.</p>
        ) : family.map((l) => {
          const st = stateText(l);
          return (
            <div key={l.id} className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-zinc-100">
                  <b>{l.otherName}</b>{" "}
                  <span className="text-zinc-400">
                    {l.myRole === "elder" ? `· your ${l.relationLabel.toLowerCase()}` : `· you are their ${l.relationLabel.toLowerCase()}`}
                  </span>
                </p>
                <span className={`rounded-full px-2 py-0.5 text-[11px] ${st.cls}`}>{st.text}</span>
              </div>
              {l.state !== "waiting_for_elder" && l.tokens !== undefined && data.tokenRates ? (
                /* #361 step 24 — mock-up screen 7: tokens, with "≈ N min" per kind of call. */
                <div className="space-y-1.5 text-xs text-zinc-400" data-testid="family-token-balance">
                  <p className="text-zinc-300">{familyBalanceLine(l.tokens, l.balancePaise)}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(["chat", "audio", "video"] as const).filter((m) => m === "chat" || callsOn).map((m) => (
                      <span key={m} className="rounded-lg border border-white/10 px-2 py-1 text-zinc-300">
                        {{ chat: "💬 Chat", audio: "🎙️ Audio", video: "🎥 Video" }[m]} · {data.tokenRates![m]}/min · ≈ {familyApproxMinutes({ tokens: l.tokens!, ratePerMin: data.tokenRates![m], balancePaise: l.balancePaise, pricePaisePerMin: l.prices[m] })} min
                      </span>
                    ))}
                  </div>
                  <p className="text-zinc-500">Either of you can add tokens to this balance. If you unlink, what is left goes back to whoever added it.</p>
                </div>
              ) : l.state !== "waiting_for_elder" && (
                <p className="text-xs text-zinc-400">
                  Shared balance: <span className="text-zinc-200">{rupees(l.balancePaise)}</span>
                  <span className="text-zinc-500"> · chat {rupees(l.prices.chat)} · audio {rupees(l.prices.audio)} · video {rupees(l.prices.video)} per minute</span>
                </p>
              )}
              {l.state === "live" && (
                <div className="flex flex-wrap gap-2">
                  <button disabled={busy !== null} onClick={() => tryTalk(l, "chat")}
                    className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                    <MessageCircle size={13} /> Chat
                  </button>
                  {callsOn && (<>
                    <button disabled={busy !== null} onClick={() => tryTalk(l, "audio")}
                      className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                      <Phone size={13} /> Audio call
                    </button>
                    <button disabled={busy !== null} onClick={() => tryTalk(l, "video")}
                      className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                      <Video size={13} /> Video call
                    </button>
                  </>)}
                </div>
              )}
              {l.state === "live" && askOutside?.linkId === l.id && (
                <div role="alert" className="space-y-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-100">
                  <p>{outsideNote(l.otherName, scheduleLabel(l.familySchedule))}</p>
                  <div className="flex gap-2">
                    <button disabled={busy !== null} onClick={() => talk(l, askOutside.mode)}
                      className="rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-500 disabled:opacity-50">Call anyway</button>
                    <button onClick={() => setAskOutside(null)} className="rounded-lg border border-white/15 px-3 py-1.5 text-zinc-300 hover:bg-white/5">Not now</button>
                  </div>
                </div>
              )}
              {canAddMoney && topUpFor === l.id && l.tokens !== undefined && data.tokenRates && (
                <div className="space-y-2 rounded-lg border border-white/10 bg-black/20 p-3" data-testid="family-add-tokens">
                  <p className="text-xs text-zinc-300">Add tokens to the balance you share with {l.otherName}. Either of you can use them.</p>
                  <div className="flex flex-wrap gap-2">
                    {TOKEN_PACKS.map((p) => (
                      <button key={p.id} type="button" onClick={() => setPackFor(p.id)} aria-pressed={packFor === p.id}
                        className={`rounded-md border px-3 py-1 text-xs ${packFor === p.id ? "border-violet-500 bg-violet-500/20 text-violet-200" : "border-white/10 text-zinc-300"}`}>
                        {p.tokens.toLocaleString("en-IN")} · ₹{p.inr.toLocaleString("en-IN")}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button disabled={busy !== null} onClick={() => addMoney(l)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
                      {busy === `pay-${l.id}` ? "Opening…" : "Buy"}
                    </button>
                    <button onClick={() => setTopUpFor(null)} className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200">Cancel</button>
                  </div>
                </div>
              )}
              {canAddMoney && topUpFor === l.id && !(l.tokens !== undefined && data.tokenRates) && (
                <div className="space-y-2 rounded-lg border border-white/10 bg-black/20 p-3">
                  <p className="text-xs text-zinc-300">Add money to the balance you share with {l.otherName}. Either of you can use it.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {TOPUP_PRESETS.map((v) => (
                      <button key={v} type="button" onClick={() => setTopUpAmount(String(v))}
                        className={`rounded-md border px-3 py-1 text-xs ${topUpAmount === String(v) ? "border-violet-500 bg-violet-500/20 text-violet-200" : "border-white/10 text-zinc-300"}`}>
                        ₹{v}
                      </button>
                    ))}
                    <label className="flex items-center gap-1 text-xs text-zinc-400">
                      ₹<input type="number" min={50} max={100000} step={1} inputMode="numeric" aria-label="Amount in rupees"
                        value={topUpAmount} onChange={(e) => setTopUpAmount(e.target.value)}
                        className="w-24 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-zinc-100" />
                    </label>
                  </div>
                  <p className="text-[11px] text-zinc-500">Any amount from ₹50.</p>
                  <div className="flex gap-2">
                    <button disabled={busy !== null} onClick={() => addMoney(l)}
                      className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                      {busy === `pay-${l.id}` ? "Opening…" : "Pay"}
                    </button>
                    <button onClick={() => setTopUpFor(null)} className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200">Cancel</button>
                  </div>
                </div>
              )}
              <p className="text-xs text-zinc-400">
                {l.myRole === "relative" ? "Your time for them: " : "Usually free: "}
                <span className="text-zinc-200">{scheduleLabel(l.familySchedule)}</span>
              </p>

              {editing === l.id && (
                <div className="space-y-2 rounded-lg border border-white/10 bg-black/20 p-3">
                  <label className="flex items-center gap-2 text-xs text-zinc-300">
                    <input type="radio" checked={anyTime} onChange={() => setAnyTime(true)} className="accent-violet-500" /> Any time
                  </label>
                  <label className="flex items-center gap-2 text-xs text-zinc-300">
                    <input type="radio" checked={!anyTime} onChange={() => setAnyTime(false)} className="accent-violet-500" /> Only on these days and times
                  </label>
                  {!anyTime && (
                    <div className="space-y-2 ps-5">
                      <div className="flex flex-wrap gap-1">
                        {DAYS.map((d) => (
                          <button key={d} type="button"
                            onClick={() => setWDays((p) => p.includes(d) ? p.filter((x) => x !== d) : [...p, d])}
                            className={`rounded-md border px-2 py-1 text-[11px] ${wDays.includes(d) ? "border-violet-500 bg-violet-500/20 text-violet-200" : "border-white/10 text-zinc-400"}`}>
                            {DAY_SHORT[d]}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <input type="time" aria-label="From" value={wStart} onChange={(e) => setWStart(e.target.value)}
                          className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-zinc-100" />
                        to
                        <input type="time" aria-label="To" value={wEnd} onChange={(e) => setWEnd(e.target.value)}
                          className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-zinc-100" />
                        <button type="button"
                          onClick={() => {
                            if (wDays.length === 0) { setError("Pick at least one day."); return; }
                            if (wEnd <= wStart) { setError("The end time must be after the start time."); return; }
                            setError("");
                            setWins((p) => [...p, { days: DAYS.filter((d) => wDays.includes(d)), start: wStart, end: wEnd }]);
                            setWDays([]);
                          }}
                          className="rounded-md border border-white/15 px-2 py-1 text-zinc-200 hover:bg-white/5">Add</button>
                      </div>
                      {wins.map((w, i) => (
                        <p key={i} className="flex items-center gap-2 text-xs text-zinc-300">
                          {scheduleLabel([w])}
                          <button type="button" aria-label="Remove this time" onClick={() => setWins((p) => p.filter((_, j) => j !== i))}
                            className="text-zinc-500 hover:text-rose-400"><X size={12} /></button>
                        </p>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button disabled={busy !== null} onClick={() => saveSchedule(l.id)}
                      className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                      {busy === `sched-${l.id}` ? "Saving…" : "Save"}
                    </button>
                    <button onClick={() => setEditing(null)} className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200">Cancel</button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-1 text-xs">
                {l.state === "live" && (canAddMoney || (!!addTokensInApp && l.tokens !== undefined && !!data.tokenRates)) && topUpFor !== l.id && (
                  <button data-testid="family-add" onClick={() => {
                    if (addTokensInApp && l.tokens !== undefined && data.tokenRates) { void addTokensInApp(l.id).then(() => load()); return; }
                    setTopUpFor(l.id); setTopUpAmount("200");
                  }} className="font-medium text-emerald-300 hover:text-emerald-200">{l.tokens !== undefined && data.tokenRates ? "Add tokens" : "Add money"}</button>
                )}
                {l.myRole === "relative" && editing !== l.id && (
                  <button onClick={() => startEdit(l)} className="text-violet-300 hover:text-violet-200">Change my time for them</button>
                )}
                {confirmRemove !== l.id ? (
                  <button onClick={() => setConfirmRemove(l.id)} className="text-zinc-500 hover:text-rose-400">Remove</button>
                ) : (
                  <span className="flex flex-wrap items-center gap-2 text-zinc-400">
                    Remove {l.otherName} from your family here?
                    {l.balancePaise > 0 && (
                      <span className="basis-full text-amber-200/90">{removeBalanceNote(rupees(l.balancePaise))}</span>
                    )}
                    <button disabled={busy !== null}
                      onClick={async () => { await run(`rm-${l.id}`, { action: "remove", linkId: l.id }, "Removed."); setConfirmRemove(null); }}
                      className="text-rose-300 hover:text-rose-200 disabled:opacity-50">Yes, remove</button>
                    <button onClick={() => setConfirmRemove(null)} className="text-zinc-500">Cancel</button>
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <p className="text-[11px] leading-relaxed text-zinc-500">
          Family prices (set by Imotara): chat {rupees(data.prices.chat)} · audio {rupees(data.prices.audio)} · video {rupees(data.prices.video)} per minute,
          from a balance you share. Either of you can add money to it. A family member may have their own rate, shown above.
        </p>
      </section>

      {/* Add family */}
      <section className="imotara-glass-card space-y-3 rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100"><UserPlus size={15} /> Add a family member</h2>
        {data.canAddFamily ? (
          <>
            <p className="text-xs text-zinc-400">Ask them for the connection code on their Family tab, or use the email of their Imotara account. They accept your request.</p>
            <div className="grid gap-2 sm:grid-cols-[11rem_1fr_auto]">
              <select aria-label="How you are related" value={relation} onChange={(e) => setRelation(e.target.value)}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-zinc-100">
                {FAMILY_RELATIONS.map((r) => <option key={r} value={r}>I am their {RELATION_LABEL[r].toLowerCase()}</option>)}
              </select>
              <input aria-label="Their connection code or email" value={codeOrEmail} onChange={(e) => setCodeOrEmail(e.target.value)}
                placeholder="Code (e.g. ABCD-2345) or email" maxLength={254}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-100 placeholder-zinc-500" />
              <button disabled={busy !== null || !codeOrEmail.trim()}
                onClick={async () => {
                  if (await run("add", { action: "request", relation, codeOrEmail: codeOrEmail.trim(), guardianConsent: guardian },
                    FAMILY_REQUEST_SENT)) setCodeOrEmail("");
                }}
                className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                {busy === "add" ? "Sending…" : "Send"}
              </button>
            </div>
            <label className="flex items-start gap-2 text-[11px] text-zinc-500">
              <input type="checkbox" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} className="mt-0.5 accent-violet-500" />
              I am under 18 and my parent or guardian agrees.
            </label>
          </>
        ) : (
          <p className="text-xs text-zinc-400">
            To add a parent or grandparent, first {onRegister
              ? <button type="button" onClick={onRegister} className="text-violet-300 underline">register in Connect</button>
              : <a href="/connect/register" className="text-violet-300 underline">register in Connect</a>} —
            you can choose “Only my family can see me”.
          </p>
        )}
      </section>

      {/* My connection code */}
      <section className="imotara-glass-card space-y-2 rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-zinc-100">My connection code</h2>
        <p className="text-xs text-zinc-400">Give this code to a family member who wants to talk with you here. Nobody can reach you until you accept.</p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 font-mono text-lg tracking-[0.2em] text-zinc-100">
            {formatFamilyCode(data.code)}
          </span>
          <button onClick={() => { void navigator.clipboard?.writeText(formatFamilyCode(data.code)); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
            className="flex items-center gap-1 text-xs text-violet-300 hover:text-violet-200">
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
          </button>
          {!confirmRotate ? (
            <button onClick={() => setConfirmRotate(true)} className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300">
              <RefreshCw size={12} /> New code
            </button>
          ) : (
            <span className="flex items-center gap-2 text-xs text-zinc-400">
              The old code will stop working.
              <button disabled={busy !== null} onClick={async () => { await run("rotate", { action: "rotate_code" }, "New code ready."); setConfirmRotate(false); }}
                className="text-violet-300 hover:text-violet-200">Make a new code</button>
              <button onClick={() => setConfirmRotate(false)} className="text-zinc-500">Cancel</button>
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
