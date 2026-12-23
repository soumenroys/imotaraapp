"use client";
// #309 app: one family conversation (chat / audio / video) INSIDE the phone app —
// the same view as the website's family call page, with the app's sign-in token.
// Call events (phase, "media-refused" ⇒ the app opens the phone's own browser at
// this address with the token after "#") go to the app as for /embed/call.
// Also: "family-status" (so the app's Back knows a call is on), "need-media" (the
// app asks the phone for the microphone/camera and answers {type:"media", ok});
// from the app: "end" (Back, confirmed) and "back" (to the Family list).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import FamilyCallView from "@/components/connect/FamilyCallView";
import type { CallEvent } from "@/components/connect/CallPanel";
import { tellApp, useAppToken } from "@/lib/connect/useAppToken";

export default function EmbeddedFamilyCallPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const listUrl = useSearchParams().get("pay") === "0" ? "/embed/family?pay=0" : "/embed/family";
  const { hasToken, apiFetch, onAppMessage } = useAppToken();
  const [endRequest, setEndRequest] = useState(0);
  useEffect(() => { tellApp({ type: "ready", callId: id }); }, [id]);
  const onCallEvent = useMemo(() => (e: CallEvent) => tellApp(e as unknown as Record<string, unknown>), []);
  const onStatus = useCallback((status: string) => tellApp({ type: "family-status", status }), []);

  useEffect(() => onAppMessage((m) => {
    if (m.type === "end") setEndRequest((n) => n + 1);
    else if (m.type === "back") router.push(listUrl);
  }), [onAppMessage, router, listUrl]);

  const mediaReady = useCallback((mode: "audio" | "video") => new Promise<boolean>((resolve) => {
    let done = false;
    const off = onAppMessage((m) => {
      if (m.type !== "media" || done) return;
      done = true; off(); resolve(m.ok === true);
    });
    tellApp({ type: "need-media", mode });
    // No answer (the phone's own browser, not the app): let the page ask itself.
    setTimeout(() => { if (!done) { done = true; off(); resolve(true); } }, window.ReactNativeWebView ? 60_000 : 0);
  }), [onAppMessage]);

  if (!hasToken) return <p className="px-6 py-16 text-center text-sm text-zinc-400">Opening…</p>;
  return (
    <FamilyCallView id={id} apiFetch={apiFetch} onCallEvent={onCallEvent}
      onStatus={onStatus} mediaReady={mediaReady} endRequest={endRequest}
      canAddMoney={!listUrl.includes("pay=0")}
      onBack={() => router.push(listUrl)} />
  );
}
