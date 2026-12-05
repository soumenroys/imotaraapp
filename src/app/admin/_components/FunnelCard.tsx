"use client";
// Admin → Analytics: the anonymous funnel (#129, 11 Nov 2026). Counted once per device per day per
// step — so these are "devices that reached the step that day", never people or names.
import { useEffect, useState } from "react";
import { Card } from "@/app/admin/_components/ui";
import type { FunnelSummary } from "@/lib/analytics/funnelSummary";

const LABEL: Record<string, string> = {
  invite_shown: "Check-in invite shown", invite_accepted: "Invite accepted", invite_declined: "Invite declined",
  invite_no_push: "Invite not possible — browser can't notify", invite_no_identity: "Invite not possible — no identity", invite_already_on: "Invite skipped — check-in already on",
  input_mode_voice: "Message box switched to voice", input_mode_type: "Message box switched to typing",
  exitq_shown: "Exit question shown", exitq_better_replies: "→ Replies that understand me better", exitq_voice: "→ Talking by voice", exitq_memory: "→ Remembering what I said", exitq_checkin: "→ A daily check-in", exitq_other: "→ Something else", exitq_not_now: "→ Not now", different_tip_shown: "'Why Imotara is different' tip shown", different_tip_close: "→ Tip closed", feeling_hint_shown: "Feeling hint shown (once per device)", share_shown: "'Share Imotara' line shown", share_click: "→ Share pressed (line)", share_menu_click: "Share pressed (menu)", share_arrival: "Visitor arrived by a shared link", invite_email_offered: "Check-in invite offered email", invite_email_accepted: "→ Said yes to the email",
  welcome_shown: "Welcome-back shown", welcome_pick: "Welcome-back → Pick up", welcome_fresh: "Welcome-back → Start fresh",
  checkin_opened: "Check-in reminder opened", upgrade_view: "Upgrade page viewed", checkout_start: "Checkout started",
  purchase_ok: "Payment done", purchase_cancel: "Checkout closed / failed", quota_hit: "Daily free limit reached",
  landing_send: "Landing box → Send pressed", landing_sent: "Landing message sent in chat",
  app_handoff_shown: "App invite shown (after 3rd message)", app_handoff_click: "App invite → store link", app_header_click: "Header \"App\" → store link",
  get_app_android: "imotara.com/get-app → Google Play", get_app_ios: "imotara.com/get-app → App Store", get_app_web: "imotara.com/get-app → website (computer)",
  get_app_from_fb_button: "get-app ← Facebook Page button", get_app_from_fb_pinned: "get-app ← Facebook pinned post",
  get_app_from_fb_story: "get-app ← Facebook Story", get_app_from_ig_story: "get-app ← Instagram Story", get_app_from_other: "get-app ← other / untagged link",
};
const rate = (v: number | null) => (v === null ? "—" : `${v}%`);

export default function FunnelCard({ days }: { days: number }) {
  const [d, setD] = useState<(FunnelSummary & { ok: boolean }) | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let off = false;
    fetch(`/api/admin/funnel?days=${days}`, { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => { if (!off) setD(j); })
      .catch(() => { if (!off) setErr(true); });
    return () => { off = true; };
  }, [days]);
  return (
    <Card title="Funnel (anonymous)" hint="Devices reaching each step, counted once per device per day. Web from 11 Nov 2026; the apps from their next release. No names, no accounts.">
      {err && <p className="text-sm text-zinc-500">Could not load the funnel.</p>}
      {d && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2 text-xs text-zinc-300 md:grid-cols-4">
            <div>Landing box → sent in chat: <b>{rate(d.rates.landingCarried)}</b></div>
            <div>Invite accepted: <b>{rate(d.rates.inviteAccepted)}</b></div>
            <div>Welcome-back picked: <b>{rate(d.rates.welcomePicked)}</b></div>
            <div>Upgrade → checkout: <b>{rate(d.rates.viewToCheckout)}</b></div>
            <div>Checkout → paid: <b>{rate(d.rates.checkoutToPaid)}</b></div>
          </div>
          <table className="w-full text-xs">
            <thead><tr className="text-left text-zinc-500"><th className="py-1">Step</th><th>Web</th><th>iPhone</th><th>Android</th><th>Total</th></tr></thead>
            <tbody>
              {d.steps.map((s) => (
                <tr key={s.step} className="border-t border-white/5 text-zinc-300">
                  <td className="py-1">{LABEL[s.step] ?? s.step}</td><td>{s.web}</td><td>{s.ios}</td><td>{s.android}</td><td className="font-semibold">{s.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Card>
  );
}
