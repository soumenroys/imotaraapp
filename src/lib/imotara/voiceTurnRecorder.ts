/**
 * Website voice conversation — speech goes to OUR transcriber, like the phone apps (owner, 13 Dec 2026).
 *
 * Why: Chrome's own recogniser (SpeechRecognition) cannot detect a language — it must be told one,
 * and with none chosen it was told English, so Bengali/Hindi/Tamil… speech came back as English
 * nonsense. It also misheard local words ("ব্যাটা" → "ব্যাটারি"). Our transcriber (the phones' one,
 * /api/voice/transcribe) detects the language itself: measured 13 Dec on 44 clips in all 22
 * languages, 19 of 22 exact with NO language given (Urdu and short Punjabi came back in Hindi script).
 *
 * How: the microphone stays open for the conversation; a simple sound-level detector decides when
 * the person starts and stops talking. A turn = from the first word to ~2 s of quiet. Each turn is
 * recorded and handed over as ONE recording. Nothing is recorded while `shouldListen()` is false
 * (we are speaking, or a reply is on its way) — the same "never hear ourselves" rule as before.
 *
 * The decision logic (`createTurnDetector`) is pure and tested without a microphone.
 */

export const TURN_END_SILENCE_MS = 2000;   // same pause as the Chrome path (VOICE_MODE_SEND_PAUSE_MS)
export const MIN_SPEECH_MS = 250;          // shorter bursts (a cough, a click) are not a turn
export const MAX_TURN_MS = 60_000;         // a turn longer than this is sent anyway
export const IDLE_RESTART_MS = 8000;       // quiet with no speech: start a fresh recording (nothing billed for long silences)

export type TurnEvent = "none" | "speech-start" | "turn-end" | "discard" | "idle-restart";

export type TurnDetector = {
    /** Feed one level reading (0..1, RMS) taken at `now` (ms). */
    feed: (level: number, now: number) => TurnEvent;
    /** Begin a fresh segment (after a pause, or after a turn ended). */
    reset: (now: number) => void;
    /** Is someone talking in this segment (a turn is in progress)? */
    inTurn: () => boolean;
    /** The level threshold currently used — for tests. */
    threshold: () => number;
};

/**
 * Decides speech start / turn end from sound levels.
 *
 * The threshold follows the room: it is a few times the background level (a slow-moving floor),
 * never below `minThreshold` — a quiet room and a noisy café both work.
 */
export function createTurnDetector(opts: {
    silenceMs?: number;
    minSpeechMs?: number;
    maxTurnMs?: number;
    idleRestartMs?: number;
    minThreshold?: number;
    floorFactor?: number;
} = {}): TurnDetector {
    const silenceMs = opts.silenceMs ?? TURN_END_SILENCE_MS;
    const minSpeechMs = opts.minSpeechMs ?? MIN_SPEECH_MS;
    const maxTurnMs = opts.maxTurnMs ?? MAX_TURN_MS;
    const idleRestartMs = opts.idleRestartMs ?? IDLE_RESTART_MS;
    const minThreshold = opts.minThreshold ?? 0.012;
    const floorFactor = opts.floorFactor ?? 3;
    const maxCalibratedFloor = 0.02;

    let floor = minThreshold / floorFactor;
    let calibrated = false;               // the room is measured once, in the first moments
    let cal: number[] = [];
    let calStart = 0;
    let segStart = 0;
    let loudSince: number | null = null;  // candidate speech start
    let turnStart: number | null = null;  // confirmed speech start
    let lastLoud = 0;
    let speechMs = 0;
    let lastNow = 0;

    const thr = () => Math.max(minThreshold, floor * floorFactor);
    const reset = (now: number) => {
        segStart = now; loudSince = null; turnStart = null; lastLoud = now; speechMs = 0; lastNow = now;
        if (!calibrated) { cal = []; calStart = now; }
    };

    return {
        reset,
        inTurn: () => turnStart !== null,
        threshold: thr,
        feed(level: number, now: number): TurnEvent {
            const dt = Math.max(0, now - lastNow);
            lastNow = now;
            // 1. Measure the room first (~0.4 s): a café's steady hum must not count as a voice.
            //    A LOW reading (the gaps between syllables), capped at an ordinary room level —
            //    someone who starts talking the moment they tap must not become "the background".
            if (!calibrated) {
                cal.push(level);
                if (now - calStart < 400) return "none";
                const sorted = [...cal].sort((a, b) => a - b);
                const low = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
                floor = Math.max(floor, Math.min(low, maxCalibratedFloor));
                calibrated = true;
            }
            const loud = level > thr();
            // 2. Follow the background: down quickly; up slowly and only between turns
            //    (speech is in bursts and must not raise its own bar; steady noise does).
            if (!loud) floor = floor * 0.95 + level * 0.05;
            else if (turnStart === null) floor += (level - floor) * 0.004;

            if (turnStart === null) {
                if (loud) {
                    if (loudSince === null) loudSince = now;
                    if (now - loudSince >= 120) { turnStart = loudSince; lastLoud = now; speechMs = now - loudSince; return "speech-start"; }
                } else {
                    loudSince = null;
                    if (now - segStart >= idleRestartMs) { segStart = now; return "idle-restart"; }
                }
                return "none";
            }

            if (loud) { lastLoud = now; speechMs += dt; }
            if (now - turnStart >= maxTurnMs) { reset(now); return "turn-end"; }
            if (now - lastLoud >= silenceMs) {
                const ev: TurnEvent = speechMs >= minSpeechMs ? "turn-end" : "discard";
                reset(now);
                return ev;
            }
            return "none";
        },
    };
}

/** The recording format this browser can make (Chrome/Edge: WebM-Opus, Firefox: Ogg/WebM, Safari: MP4). */
export function pickRecordingMime(isSupported: (m: string) => boolean): string {
    for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]) {
        try { if (isSupported(m)) return m; } catch { /* keep looking */ }
    }
    return "";
}

/** Can this browser run the transcriber path at all? */
export function serverVoiceTurnsSupported(): boolean {
    if (typeof window === "undefined") return false;
    const w = window as any;
    return Boolean(w.MediaRecorder && typeof navigator.mediaDevices?.getUserMedia === "function" && (w.AudioContext || w.webkitAudioContext));
}

export type VoiceTurnRecorder = {
    stop: (opts?: { sendWhatWasSaid?: boolean }) => void;
};

/**
 * Open the microphone and hand over one recording per spoken turn.
 * Resolves once the microphone is open (rejects if the person refuses it).
 */
export async function startVoiceTurnRecorder(o: {
    shouldListen: () => boolean;
    /** `durationMs`: how long that recording ran (for what speech-to-text costs). */
    onTurn: (blob: Blob, durationMs: number) => void;
    onSpeechStart?: () => void;
    onLevel?: (level: number) => void;
    silenceMs?: number;
    /**
     * An already-open microphone stream to listen to (#282: the call's own
     * microphone). It is NOT closed by stop() — its owner closes it.
     */
    stream?: MediaStream;
}): Promise<VoiceTurnRecorder> {
    const ownStream = !o.stream;
    const stream = o.stream ?? await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new AC();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const mime = pickRecordingMime((m) => (window as any).MediaRecorder.isTypeSupported(m));

    const det = createTurnDetector({ silenceMs: o.silenceMs });
    // Each recording keeps ITS OWN pieces. ⚠️ Found in the mic-free browser check: with one shared
    // list, the last piece of a recording that was just stopped arrived AFTER the next recording had
    // started and landed at the front of it — the next turn was sent as a corrupt file.
    let rec: MediaRecorder | null = null;
    let recStartedAt = 0;
    let chunks: Blob[] = [];
    let listening = false;
    let stopped = false;

    const begin = () => {
        const own: Blob[] = [];
        chunks = own;
        rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        rec.ondataavailable = (e) => { if (e.data && e.data.size) own.push(e.data); };
        rec.start(250);
        recStartedAt = performance.now();
        det.reset(recStartedAt);
    };
    /** End the current recording; `keep` hands it over as a turn. */
    const end = (keep: boolean) => {
        const r = rec; rec = null;
        if (!r) return;
        const mine = chunks;
        const ranMs = Math.max(0, performance.now() - recStartedAt);
        r.onstop = () => { // fires after the LAST piece has arrived in `mine`
            if (keep && mine.length) o.onTurn(new Blob(mine, { type: r.mimeType || mime || "audio/webm" }), ranMs);
        };
        try { r.stop(); } catch { /* already stopped */ }
    };

    const tick = () => {
        if (stopped) return;
        const want = o.shouldListen();
        if (!want) {
            if (listening) { end(false); listening = false; } // we talk / a reply is coming: nothing is kept
            o.onLevel?.(0);
            return;
        }
        if (!listening) { begin(); listening = true; }
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const level = Math.sqrt(sum / buf.length);
        o.onLevel?.(level);
        const ev = det.feed(level, performance.now());
        if (ev === "speech-start") o.onSpeechStart?.();
        else if (ev === "turn-end") { end(true); listening = false; }
        else if (ev === "discard" || ev === "idle-restart") { end(false); begin(); }
    };
    const timer = setInterval(tick, 50);
    if (ctx.state === "suspended") { try { await ctx.resume(); } catch { /* still works on most browsers */ } }

    return {
        stop(opts) {
            if (stopped) return;
            stopped = true;
            clearInterval(timer);
            end(Boolean(opts?.sendWhatWasSaid) && det.inTurn());
            if (ownStream) { try { stream.getTracks().forEach((t) => t.stop()); } catch { /* gone */ } }
            try { void ctx.close(); } catch { /* gone */ }
            o.onLevel?.(0);
        },
    };
}
