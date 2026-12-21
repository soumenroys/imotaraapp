"use client";
// src/components/connect/CallPanel.tsx
// #281: the audio/video call inside a Connect session (web, phone browsers too).
// • joins with a short-lived token from our server (only while billing runs)
// • camera on/off (video sessions), mute, leave the call
// • NO recording anywhere; the session's own End button ends the session
// • the calling library is loaded only when a call screen opens

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Video as VideoIcon, VideoOff, PhoneOff, Phone } from "lucide-react";

type Mode = "audio" | "video";

type Phase = "idle" | "connecting" | "waiting-billing" | "in-call" | "left" | "error";

interface Props {
  sessionId: string;
  mode: Mode;
  /** The other person's label (the companion's name for the user, "your client" for the companion). */
  otherLabel: string;
}

// Minimal shapes we use from @100mslive/hms-video-store (typed loosely so the
// library stays a lazy import).
interface PeerLite { id: string; isLocal: boolean; videoTrack?: string; audioTrack?: string }

export default function CallPanel({ sessionId, mode, otherLabel }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(mode === "video");
  const [remote, setRemote] = useState<PeerLite | null>(null);
  const [local, setLocal] = useState<PeerLite | null>(null);

  const actionsRef = useRef<{
    join: (c: { userName: string; authToken: string; settings?: { isAudioMuted?: boolean; isVideoMuted?: boolean } }) => Promise<void>;
    leave: () => Promise<void>;
    setLocalAudioEnabled: (on: boolean) => Promise<void>;
    setLocalVideoEnabled: (on: boolean) => Promise<void>;
    attachVideo: (trackId: string, el: HTMLVideoElement) => Promise<void>;
    detachVideo: (trackId: string, el: HTMLVideoElement) => Promise<void>;
  } | null>(null);
  const unsubRef = useRef<Array<() => void>>([]);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leavingRef = useRef(false);
  // The retry timer calls the latest start() through this ref (a callback
  // cannot name itself before it is declared).
  const startRef = useRef<(() => Promise<void>) | null>(null);

  const cleanup = useCallback(async () => {
    if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null; }
    unsubRef.current.forEach((u) => { try { u(); } catch { /* ignore */ } });
    unsubRef.current = [];
    const a = actionsRef.current;
    actionsRef.current = null;
    if (a) { try { await a.leave(); } catch { /* already left */ } }
  }, []);

  const start = useCallback(async () => {
    leavingRef.current = false;
    setError(null);
    setPhase("connecting");
    try {
      const res = await fetch(`/api/connect/sessions/${sessionId}/call-token`, {
        method: "POST",
        credentials: "include",
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok) {
        if (d.reconnecting) {
          // Billing has not ticked yet (first tick ~60 s) — try again shortly.
          setPhase("waiting-billing");
          retryRef.current = setTimeout(() => { void startRef.current?.(); }, 10_000);
          return;
        }
        setError(typeof d.error === "string" ? d.error : "The call could not be started. Please try again.");
        setPhase("error");
        return;
      }

      const lib = await import("@100mslive/hms-video-store");
      const hms = new lib.HMSReactiveStore();
      hms.triggerOnSubscribe();
      const store = hms.getStore();
      const actions = hms.getActions() as unknown as NonNullable<typeof actionsRef.current>;
      actionsRef.current = actions;

      unsubRef.current.push(
        store.subscribe((connected: boolean | undefined) => {
          if (connected) setPhase("in-call");
          else if (!leavingRef.current) setPhase((p) => (p === "in-call" ? "left" : p));
        }, lib.selectIsConnectedToRoom),
        store.subscribe((peers) => {
          const list = (peers ?? []) as PeerLite[];
          setRemote(list.find((p) => !p.isLocal) ?? null);
          setLocal(list.find((p) => p.isLocal) ?? null);
        }, lib.selectPeers),
        store.subscribe((on: boolean) => setMicOn(on), lib.selectIsLocalAudioEnabled),
        store.subscribe((on: boolean) => setCamOn(on), lib.selectIsLocalVideoEnabled),
      );

      await actions.join({
        userName: "Imotara",
        authToken: String(d.token),
        settings: { isAudioMuted: false, isVideoMuted: mode !== "video" },
      });
    } catch (e) {
      console.error("[CallPanel] join failed:", e instanceof Error ? e.message : e);
      await cleanup();
      setError("Camera or microphone could not be used. Please allow them in your browser and try again.");
      setPhase("error");
    }
  }, [sessionId, mode, cleanup]);
  useEffect(() => { startRef.current = start; }, [start]);

  // Attach / detach video elements as tracks come and go.
  useEffect(() => {
    const a = actionsRef.current;
    const el = remoteVideoRef.current;
    const track = remote?.videoTrack;
    if (!a || !el || !track || mode !== "video") return;
    void a.attachVideo(track, el);
    return () => { void a.detachVideo(track, el).catch(() => {}); };
  }, [remote?.videoTrack, mode]);

  useEffect(() => {
    const a = actionsRef.current;
    const el = localVideoRef.current;
    const track = local?.videoTrack;
    if (!a || !el || !track || mode !== "video" || !camOn) return;
    void a.attachVideo(track, el);
    return () => { void a.detachVideo(track, el).catch(() => {}); };
  }, [local?.videoTrack, mode, camOn]);

  // Leave the call when the page goes away.
  useEffect(() => () => { leavingRef.current = true; void cleanup(); }, [cleanup]);

  async function leave() {
    leavingRef.current = true;
    await cleanup();
    setRemote(null);
    setLocal(null);
    setPhase("left");
  }

  const label = mode === "video" ? "Video call" : "Audio call";

  if (phase === "idle" || phase === "left" || phase === "error") {
    return (
      <div className="shrink-0 border-b border-white/8 bg-zinc-900/70 px-4 py-3 text-center">
        {error && <p className="mb-2 text-xs text-rose-300">{error}</p>}
        {phase === "left" && <p className="mb-2 text-xs text-zinc-400">You left the call. The session is still open.</p>}
        <button
          onClick={() => void start()}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 transition"
        >
          <Phone size={15} /> {phase === "idle" ? `Join ${label.toLowerCase()}` : "Join again"}
        </button>
        <p className="mt-2 text-[11px] text-zinc-500">Calls are never recorded.</p>
      </div>
    );
  }

  return (
    <div className="shrink-0 border-b border-white/8 bg-black/60 px-3 py-3">
      <div className="relative mx-auto aspect-video w-full max-w-xl overflow-hidden rounded-2xl bg-zinc-900">
        {mode === "video" && remote?.videoTrack ? (
          <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-300">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-500/20 text-2xl">🎧</div>
            <p className="text-sm">
              {phase === "connecting" && "Connecting…"}
              {phase === "waiting-billing" && "Getting the call ready…"}
              {phase === "in-call" && (remote ? otherLabel : `Waiting for ${otherLabel} to join…`)}
            </p>
          </div>
        )}
        {mode === "video" && local?.videoTrack && camOn && (
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="absolute bottom-2 right-2 h-24 w-32 rounded-xl border border-white/20 object-cover"
            style={{ transform: "scaleX(-1)" }}
          />
        )}
      </div>

      <div className="mt-3 flex items-center justify-center gap-3">
        <button
          onClick={() => void actionsRef.current?.setLocalAudioEnabled(!micOn)}
          disabled={phase !== "in-call"}
          aria-label={micOn ? "Mute" : "Unmute"}
          className={`rounded-full p-3 transition ${micOn ? "bg-white/10 text-white" : "bg-rose-600 text-white"} disabled:opacity-40`}
        >
          {micOn ? <Mic size={18} /> : <MicOff size={18} />}
        </button>
        {mode === "video" && (
          <button
            onClick={() => void actionsRef.current?.setLocalVideoEnabled(!camOn)}
            disabled={phase !== "in-call"}
            aria-label={camOn ? "Turn camera off" : "Turn camera on"}
            className={`rounded-full p-3 transition ${camOn ? "bg-white/10 text-white" : "bg-rose-600 text-white"} disabled:opacity-40`}
          >
            {camOn ? <VideoIcon size={18} /> : <VideoOff size={18} />}
          </button>
        )}
        <button
          onClick={() => void leave()}
          aria-label="Leave call"
          className="rounded-full bg-rose-600 p-3 text-white hover:bg-rose-500 transition"
        >
          <PhoneOff size={18} />
        </button>
      </div>
      <p className="mt-2 text-center text-[11px] text-zinc-500">Calls are never recorded.</p>
    </div>
  );
}
