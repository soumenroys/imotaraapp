"use client";
// #309 app (owner 24 Dec: build the app part for 1.8.1): the Family section of
// Connect, shown INSIDE the Android / iPhone app — same screen as the website's
// Family tab. The app gives its sign-in token (useAppToken); payment uses the
// phone's own payment sheet: we send {type:"pay", order, description} and wait
// for {type:"pay-result", ok, paid?|error?}. The server verifies every payment.
// Events to the app: "ready", "register" (open the app's own registration).
// ?pay=0 (the iPhone app, owner 24 Dec): no "Add money" — the shared balance is
// added from Android or the website; calls and chat still use it.
// ?store=1 (#361 step 28, app 1.8.2+): tokens on ⇒ "Add tokens" asks the app for its OWN store sheet —
// {type:"addTokens", linkId} — and waits for {type:"tokens-result"}; the app's store check puts the pack in
// this link's balance (server-side). iPhone can add tokens this way too. Never a web payment in the app.
import { Suspense, useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import FamilyTab, { type FamilyOrder, type PaidOrder } from "@/components/connect/FamilyTab";
import { tellApp, useAppToken } from "@/lib/connect/useAppToken";
import { callsEnabled } from "@/lib/connect/callsEnabled";

// useSearchParams needs a Suspense boundary on a static route.
export default function EmbeddedFamilyPage() {
  return <Suspense fallback={null}><EmbeddedFamily /></Suspense>;
}

function EmbeddedFamily() {
  const params = useSearchParams();
  const canAddMoney = params.get("pay") !== "0";
  const onTv = params.get("tv") === "1"; // the TV app (owner 24 Dec): ring advice
  const storeTokens = params.get("store") === "1";
  const { hasToken, apiFetch, onAppMessage } = useAppToken();
  const pending = useRef<{ resolve(p: PaidOrder): void; reject(e: Error): void } | null>(null);
  const tokensPending = useRef<(() => void) | null>(null);

  useEffect(() => { tellApp({ type: "ready" }); }, []);

  useEffect(() => onAppMessage((m) => {
    if (m.type === "tokens-result") { const done = tokensPending.current; tokensPending.current = null; done?.(); return; }
    if (m.type !== "pay-result" || !pending.current) return;
    const p = pending.current; pending.current = null;
    const paid = m.paid as PaidOrder | undefined;
    if (m.ok === true && paid?.razorpay_payment_id && paid.razorpay_order_id && paid.razorpay_signature) p.resolve(paid);
    else p.reject(new Error(typeof m.error === "string" && m.error ? m.error.slice(0, 200) : "Payment cancelled."));
  }), [onAppMessage]);

  const payInApp = useCallback((order: FamilyOrder, description: string) => new Promise<PaidOrder>((resolve, reject) => {
    pending.current?.reject(new Error("Payment cancelled."));
    pending.current = { resolve, reject };
    tellApp({ type: "pay", order: { key: order.razorpay_key_id, orderId: order.razorpay_order_id, amountPaise: order.amount_paise }, description });
  }), []);

  const addTokensInApp = useCallback((linkId: string) => new Promise<void>((resolve) => {
    tokensPending.current?.();
    tokensPending.current = resolve;
    tellApp({ type: "addTokens", linkId });
  }), []);

  if (!hasToken) return <p className="px-6 py-16 text-center text-sm text-zinc-400">Opening Family…</p>;
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-4 text-zinc-50">
      <FamilyTab
        callsOn={callsEnabled()}
        apiFetch={apiFetch}
        payInApp={payInApp}
        addTokensInApp={storeTokens ? addTokensInApp : undefined}
        canAddMoney={canAddMoney}
        onTv={onTv}
        onOpenCall={(id) => window.location.assign(`/embed/family/call/${id}${canAddMoney ? "" : "?pay=0"}`)}
        onRegister={() => tellApp({ type: "register" })}
      />
    </main>
  );
}
