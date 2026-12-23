"use client";
// src/components/connect/CallPanel.tsx
// #281: the audio/video call inside a Connect session (web, phone browsers too).
// • joins this session's private room with a token from our server (only
//   while billing runs); the token is refreshed through the same endpoint, so
//   a paused or ended session gets no new one
// • camera on/off (video sessions), mute, leave the call
// • if the call drops without the person leaving (e.g. billing paused), it
//   quietly tries again every 10 s — the server decides when that is allowed
// • NO recording anywhere; the session's own End button ends the session
// • #282 session notes (only while BOTH said yes): each person's OWN spoken
//   turns are turned into text — read from the call's own microphone stream
//   (no second microphone), sent as short clips to the transcriber and dropped;
//   only the text is kept. Nothing is sent while muted.
// • the calling library is loaded only when a call screen opens

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Video as VideoIcon, VideoOff, PhoneOff, Phone } from "lucide-react";
import { startVoiceTurnRecorder, serverVoiceTurnsSupported, type VoiceTurnRecorder } from "@/lib/imotara/voiceTurnRecorder";

type Mode = "audio" | "video";

type Phase = "idle" | "connecting" | "waiting-billing" | "in-call" | "left" | "error";

interface Props {
  sessionId: string;
  mode: Mode;
  /** The other person's label (the companion's name for the user, "your client" for the companion). */
  otherLabel: string;
  /** #282: both people said yes to session notes — turn my spoken words into text. */
  notesOn?: boolean;
  /** My language (the session's user_lang or consultant_lang), a hint for the transcriber. */
  speechLang?: string | null;
  /** #281 app: the in-app call page sends the app's sign-in with every request. Default: fetch (cookies). */
  apiFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  /** #281 app: tells the app what happens (phase changes, camera/mic refused). */
  onEvent?: (e: CallEvent) => void;
  /** #281 app: the person already pressed Join in the app — start at once. */
  autoStart?: boolean;
  /** #305 app: the app asks to leave (its own Leave button) — counts up each time. */
  leaveRequest?: number;
  /** #281 app: fill the whole screen (in-app call page) instead of the strip above the chat. */
  fullScreen?: boolean;
  /** #309 family calls ask for their call pass here. Default: the Connect session's call-token route. */
  tokenUrl?: string;
}

export type CallEvent =
  | { type: "phase"; phase: string }
  | { type: "media-refused"; name: string };

/** Passing server errors retried quietly (10 s apart) before an error is shown. */
const MAX_QUIET_SERVER_RETRIES = 3;

/** Clips shorter than this are a click or a cough, not speech. */
const MIN_TURN_MS = 400;

// Minimal shapes we use from @azure/communication-calling (typed loosely so
// the library stays a lazy import).
type Listener = (...args: unknown[]) => void;
interface Emitter { on(e: string, l: Listener): void; off(e: string, l: Listener): void }
interface VideoStreamLite extends Emitter { isAvailable: boolean; mediaStreamType: string }
interface ParticipantLite extends Emitter { videoStreams: ReadonlyArray<VideoStreamLite>; state?: string }
interface CallLite extends Emitter {
  state: string;
  isMuted: boolean;
  remoteParticipants: ReadonlyArray<ParticipantLite>;
  mute(): Promise<void>;
  unmute(): Promise<void>;
  startVideo(s: unknown): Promise<void>;
  stopVideo(s: unknown): Promise<void>;
  hangUp(): Promise<void>;
  localAudioStreams?: ReadonlyArray<{ getMediaStream(): Promise<MediaStream> }>;
}
interface RendererLite { createView(o?: { isMirrored?: boolean; scalingMode?: string }): Promise<{ target: HTMLElement }>; dispose(): void }

interface TokenReply { ok?: boolean; token?: string; expiresOn?: string; roomId?: string; error?: string; reconnecting?: boolean }

export default function CallPanel({ sessionId, mode, otherLabel, notesOn = false, speechLang = null, apiFetch, onEvent, autoStart = false, fullScreen = false, leaveRequest = 0, tokenUrl }: Props) {
  // Latest fetch + event sink without re-creating callbacks.
  const fetchRef = useRef<(url: string, init?: RequestInit) => Promise<Response>>(apiFetch ?? ((u, i) => fetch(u, i)));
  useEffect(() => { fetchRef.current = apiFetch ?? ((u, i) => fetch(u, i)); }, [apiFetch]);
  const eventRef = useRef(onEvent);
  useEffect(() => { eventRef.current = onEvent; }, [onEvent]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(mode === "video");
  const [hasRemote, setHasRemote] = useState(false);
  const [remoteVideo, setRemoteVideo] = useState<VideoStreamLite | null>(null);

  const callRef = useRef<CallLite | null>(null);
  const agentRef = useRef<{ dispose(): Promise<void> } | null>(null);
  const localStreamRef = useRef<{ dispose?: () => void } | null>(null);
  const libRef = useRef<{ VideoStreamRenderer: new (s: unknown) => RendererLite } | null>(null);
  const unsubRef = useRef<Array<() => void>>([]);
  const remoteBoxRef = useRef<HTMLDivElement | null>(null);
  const localBoxRef = useRef<HTMLDivElement | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leavingRef = useRef(false);
  // The retry timer calls the latest start() through this ref (a callback
  // cannot name itself before it is declared).
  const startRef = useRef<(() => Promise<void>) | null>(null);
  // A passing server error (5xx) is retried quietly a few times before the
  // person sees an error — 22 Dec E2E: one refused rejoin left the user out
  // of the call for good while billing ran.
  const serverErrorsRef = useRef(0);

  const listen = (target: Emitter, event: string, l: Listener) => {
    target.on(event, l);
    unsubRef.current.push(() => target.off(event, l));
  };

  const cleanup = useCallback(async () => {
    if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null; }
    unsubRef.current.forEach((u) => { try { u(); } catch { /* ignore */ } });
    unsubRef.current = [];
    const call = callRef.current;
    callRef.current = null;
    if (call && call.state !== "Disconnected") { try { await call.hangUp(); } catch { /* already gone */ } }
    const agent = agentRef.current;
    agentRef.current = null;
    if (agent) { try { await agent.dispose(); } catch { /* ignore */ } }
    try { localStreamRef.current?.dispose?.(); } catch { /* ignore */ }
    localStreamRef.current = null;
    setHasRemote(false);
    setRemoteVideo(null);
  }, []);

  const fetchToken = useCallback(async (): Promise<{ status: number; d: TokenReply }> => {
    const res = await fetchRef.current(tokenUrl ?? `/api/connect/sessions/${sessionId}/call-token`, { method: "POST", credentials: "include" });
    const d = (await res.json().catch(() => ({}))) as TokenReply;
    return { status: res.ok && d.ok ? 200 : res.status || 500, d };
  }, [sessionId, tokenUrl]);

  const retrySoon = useCallback(() => {
    setPhase("waiting-billing");
    retryRef.current = setTimeout(() => { void startRef.current?.(); }, 10_000);
  }, []);

  const start = useCallback(async () => {
    leavingRef.current = false;
    if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null; }
    setError(null);
    setPhase("connecting");
    try {
      const { status, d } = await fetchToken();
      if (status !== 200 || !d.token || !d.roomId) {
        // Billing has not ticked yet (first tick ~60 s) — try again shortly.
        if (d.reconnecting) { retrySoon(); return; }
        if (status >= 500 && serverErrorsRef.current < MAX_QUIET_SERVER_RETRIES) {
          serverErrorsRef.current += 1;
          retrySoon();
          return;
        }
        setError(typeof d.error === "string" ? d.error : "The call could not be started. Please try again.");
        setPhase("error");
        return;
      }

      serverErrorsRef.current = 0;
      const [calling, common] = await Promise.all([
        import("@azure/communication-calling"),
        import("@azure/communication-common"),
      ]);
      libRef.current = calling as unknown as NonNullable<typeof libRef.current>;
      await cleanup(); // never two calls at once

      const credential = new common.AzureCommunicationTokenCredential({
        token: d.token,
        refreshProactively: true,
        tokenRefresher: async () => {
          const r = await fetchToken();
          if (r.status !== 200 || !r.d.token) throw new Error("token refused");
          return r.d.token;
        },
      });
      const client = new calling.CallClient();
      const deviceManager = await client.getDeviceManager();
      // The answer used to be ignored: with the microphone refused the call
      // still "joined" — silent, nobody told (22 Dec in-app test). Microphone
      // refused ⇒ stop and say so. Camera refused: the website goes on with the
      // camera off; inside the app ⇒ stop, so the app can open the phone's own
      // browser instead (owner 22 Dec, option B → A).
      const access = (await deviceManager.askDevicePermission({ audio: true, video: mode === "video" })) as { audio?: boolean; video?: boolean } | undefined;
      const inApp = !!eventRef.current;
      if (access && (access.audio === false || (inApp && mode === "video" && access.video === false))) {
        throw Object.assign(new Error(access.audio === false ? "microphone refused" : "camera refused"), { name: "NotAllowedError" });
      }

      let localStream: InstanceType<typeof calling.LocalVideoStream> | null = null;
      if (mode === "video") {
        const cams = await deviceManager.getCameras();
        if (cams[0]) localStream = new calling.LocalVideoStream(cams[0]);
      }
      localStreamRef.current = localStream as unknown as { dispose?: () => void } | null;

      const agent = await client.createCallAgent(credential, { displayName: "Imotara" });
      agentRef.current = agent;
      const call = agent.join(
        { roomId: d.roomId },
        { audioOptions: { muted: false }, videoOptions: localStream ? { localVideoStreams: [localStream] } : undefined },
      ) as unknown as CallLite;
      callRef.current = call;
      setMicOn(!call.isMuted);
      setCamOn(!!localStream);

      const watchParticipant = (p: ParticipantLite) => {
        listen(p, "stateChanged", () => syncRemotes());
        const pick = () => {
          const v = p.videoStreams.find((s) => s.mediaStreamType === "Video" && s.isAvailable) ?? null;
          setRemoteVideo(v);
        };
        const watchStream = (s: VideoStreamLite) => listen(s, "isAvailableChanged", pick);
        p.videoStreams.forEach(watchStream);
        listen(p, "videoStreamsUpdated", (...a: unknown[]) => {
          const e = a[0] as { added: VideoStreamLite[] };
          e.added.forEach(watchStream);
          pick();
        });
        pick();
      };
      // #305: someone who left can stay in the list for a while, marked
      // Disconnected — count only people who are really there.
      const here = (p: ParticipantLite) => !p.state || (p.state !== "Disconnected" && p.state !== "Idle");
      const syncRemotes = () => {
        const n = call.remoteParticipants.filter(here).length;
        setHasRemote(n > 0);
        if (n === 0) setRemoteVideo(null);
      };

      listen(call, "stateChanged", () => {
        if (call.state === "Connected") setPhase("in-call");
        if (call.state === "Disconnected" && callRef.current === call && !leavingRef.current) {
          // Dropped without the person leaving (billing paused, network): try again.
          void cleanup().then(retrySoon);
        }
      });
      listen(call, "isMutedChanged", () => setMicOn(!call.isMuted));
      listen(call, "remoteParticipantsUpdated", (...a: unknown[]) => {
        const e = a[0] as { added: ParticipantLite[] };
        e.added.forEach(watchParticipant);
        syncRemotes();
      });
      call.remoteParticipants.forEach(watchParticipant);
      syncRemotes();
    } catch (e) {
      console.error("[CallPanel] join failed:", e instanceof Error ? e.message : e);
      // The app falls back to the phone's own browser when the embedded page
      // may not use the camera/microphone (owner 22 Dec: option B → A).
      const name = e instanceof Error ? e.name : "";
      eventRef.current?.({ type: "media-refused", name: name || "unknown" });
      await cleanup();
      setError("Camera or microphone could not be used. Please allow them in your browser and try again.");
      setPhase("error");
    }
  }, [mode, cleanup, fetchToken, retrySoon]);
  useEffect(() => { startRef.current = start; }, [start]);

  // Tell the app (if any) where the call is.
  useEffect(() => { eventRef.current?.({ type: "phase", phase }); }, [phase]);

  // In the app the person already pressed Join — start once on open.
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    void startRef.current?.();
  }, [autoStart, start]);

  // Draw the other person's video while it is on.
  useEffect(() => {
    const lib = libRef.current;
    const box = remoteBoxRef.current;
    if (!lib || !box || !remoteVideo || mode !== "video") return;
    const r = new lib.VideoStreamRenderer(remoteVideo);
    let gone = false;
    void r.createView({ scalingMode: "Crop" }).then((v) => { if (!gone) box.replaceChildren(v.target); }).catch(() => {});
    return () => { gone = true; try { r.dispose(); } catch { /* ignore */ } box.replaceChildren(); };
  }, [remoteVideo, mode]);

  // Draw my own small preview while the camera is on.
  useEffect(() => {
    const lib = libRef.current;
    const box = localBoxRef.current;
    const s = localStreamRef.current;
    if (!lib || !box || !s || mode !== "video" || !camOn || phase !== "in-call") return;
    const r = new lib.VideoStreamRenderer(s);
    let gone = false;
    void r.createView({ scalingMode: "Crop", isMirrored: true }).then((v) => { if (!gone) box.replaceChildren(v.target); }).catch(() => {});
    return () => { gone = true; try { r.dispose(); } catch { /* ignore */ } box.replaceChildren(); };
  }, [mode, camOn, phase]);

  // #282: while in the call and notes are agreed, turn my spoken turns into text.
  const micOnRef = useRef(micOn);
  useEffect(() => { micOnRef.current = micOn; }, [micOn]);
  const [notesListening, setNotesListening] = useState(false);
  useEffect(() => {
    if (!notesOn || phase !== "in-call" || !serverVoiceTurnsSupported()) return;
    const call = callRef.current;
    const local = call?.localAudioStreams?.[0];
    if (!local) return;
    let rec: VoiceTurnRecorder | null = null;
    let gone = false;
    const send = async (blob: Blob, ms: number) => {
      if (ms < MIN_TURN_MS || blob.size < 1200) return;
      try {
        const fd = new FormData();
        fd.append("file", blob, "voice");
        if (speechLang) fd.append("lang", speechLang);
        const res = await fetchRef.current("/api/voice/transcribe", { method: "POST", body: fd, credentials: "include" });
        if (!res.ok) return;
        const j = (await res.json().catch(() => ({}))) as { text?: unknown };
        const text = String(j?.text ?? "").trim();
        if (!text) return;
        await fetchRef.current(`/api/connect/sessions/${sessionId}/speech`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, seconds: +(ms / 1000).toFixed(1) }),
        });
      } catch { /* one lost turn; the call goes on */ }
    };
    void local.getMediaStream().then(async (stream) => {
      if (gone) return;
      rec = await startVoiceTurnRecorder({
        stream,
        shouldListen: () => micOnRef.current,
        onTurn: (blob, ms) => { void send(blob, ms); },
      });
      if (gone) { rec.stop(); rec = null; return; }
      setNotesListening(true);
    }).catch((e) => console.error("[CallPanel] notes listener failed:", e instanceof Error ? e.message : e));
    return () => { gone = true; rec?.stop({ sendWhatWasSaid: true }); rec = null; setNotesListening(false); };
  }, [notesOn, phase, sessionId, speechLang]);

  // Leave the call when the page goes away (also when the session ends and
  // this panel is removed).
  useEffect(() => () => { leavingRef.current = true; void cleanup(); }, [cleanup]);

  // #305: the page is being closed (the app closes its call screen) — hang up now,
  // so the other side sees at once that this person left.
  useEffect(() => {
    const bye = () => { const c = callRef.current; if (c && c.state !== "Disconnected") { leavingRef.current = true; void c.hangUp().catch(() => {}); } };
    window.addEventListener("pagehide", bye);
    return () => window.removeEventListener("pagehide", bye);
  }, []);

  async function leave() {
    leavingRef.current = true;
    await cleanup();
    setPhase("left");
  }

  // #305: the app's own Leave button — leave properly, then the app closes on "left".
  const leaveRef = useRef(leave);
  useEffect(() => { leaveRef.current = leave; });
  useEffect(() => { if (leaveRequest > 0) void leaveRef.current(); }, [leaveRequest]);

  async function toggleMic() {
    const c = callRef.current;
    if (!c) return;
    try { if (c.isMuted) await c.unmute(); else await c.mute(); } catch { /* keep the current state */ }
  }

  async function toggleCam() {
    const c = callRef.current;
    const s = localStreamRef.current;
    if (!c || !s) return;
    try {
      if (camOn) { await c.stopVideo(s); setCamOn(false); }
      else { await c.startVideo(s); setCamOn(true); }
    } catch { /* keep the current state */ }
  }

  const label = mode === "video" ? "Video call" : "Audio call";

  if (phase === "idle" || phase === "left" || phase === "error") {
    return (
      <div className={fullScreen ? "flex h-full flex-col items-center justify-center bg-black px-6 text-center" : "shrink-0 border-b border-white/8 bg-zinc-900/70 px-4 py-3 text-center"}>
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
    <div className={fullScreen ? "flex h-full flex-col bg-black px-3 py-3" : "shrink-0 border-b border-white/8 bg-black/60 px-3 py-3"}>
      <div className={`relative mx-auto w-full overflow-hidden rounded-2xl bg-zinc-900 ${fullScreen ? "flex-1" : "aspect-video max-w-xl"}`}>
        {/* 🔴 The calling library draws its video INSIDE the two boxes below, so
            React must never add or remove them while the call shows — only
            hide them. Rendering them conditionally crashed the whole page
            ("removeChild … not a child") when the other person turned their
            camera off (22 Dec 2026 end-to-end test). */}
        <div
          ref={remoteBoxRef}
          className={`h-full w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover ${mode === "video" && remoteVideo ? "" : "hidden"}`}
        />
        {!(mode === "video" && remoteVideo) && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-300">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-500/20 text-2xl">🎧</div>
            <p className="text-sm">
              {phase === "connecting" && "Connecting…"}
              {phase === "waiting-billing" && "Getting the call ready…"}
              {phase === "in-call" && (hasRemote ? otherLabel : `Waiting for ${otherLabel} to join…`)}
            </p>
          </div>
        )}
        <div
          ref={localBoxRef}
          className={`absolute bottom-2 right-2 h-24 w-32 overflow-hidden rounded-xl border border-white/20 [&_video]:h-full [&_video]:w-full [&_video]:object-cover ${mode === "video" && camOn && phase === "in-call" ? "" : "hidden"}`}
        />
      </div>

      <div className="mt-3 flex items-center justify-center gap-3">
        <button
          onClick={() => void toggleMic()}
          disabled={phase !== "in-call"}
          aria-label={micOn ? "Mute" : "Unmute"}
          className={`rounded-full p-3 transition ${micOn ? "bg-white/10 text-white" : "bg-rose-600 text-white"} disabled:opacity-40`}
        >
          {micOn ? <Mic size={18} /> : <MicOff size={18} />}
        </button>
        {mode === "video" && (
          <button
            onClick={() => void toggleCam()}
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
      <p className="mt-2 text-center text-[11px] text-zinc-500">
        {notesOn && notesListening
          ? "Calls are never recorded. Session notes are on: spoken words become text for your summary (the sound itself is not kept)."
          : "Calls are never recorded."}
      </p>
    </div>
  );
}
