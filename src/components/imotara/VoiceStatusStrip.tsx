"use client";
// Owner 18 Dec 2026: "the tiny 'Thinking…' under the mic goes unnoticed — show, with a little picture, what
// Imotara is doing right now (listening, writing, about to speak, speaking, your turn), in the person's
// language, so they always know what to do." The strip is always there in a voice conversation; the guide
// line under it only in the first days (guidance.ts) and it has a ✕.
import { Mic, Volume2, X } from "lucide-react";
import type { VoiceStatusStrings } from "@/lib/imotara/voiceStatusStrings";

export type VoicePhase = "yourTurn" | "listening" | "heard" | "writing" | "aboutToSpeak" | "speaking";

/** Pure (tested): what the companion is doing, from the chat page's voice flags. */
export function voicePhaseOf(f: {
    isListening: boolean;
    voiceSpeaking: boolean;
    voiceTranscribing: boolean;
    analyzing: boolean;
    voiceMicShut: boolean;
}): VoicePhase {
    if (f.voiceSpeaking) return "speaking";
    if (f.voiceTranscribing) return "heard";
    if (f.analyzing) return "writing";
    if (f.voiceMicShut) return "aboutToSpeak"; // reply written, its voice not playing yet
    if (f.isListening) return "listening";
    return "yourTurn";
}

const GUIDE: Record<VoicePhase, keyof VoiceStatusStrings> = {
    yourTurn: "gYourTurn",
    listening: "gListening",
    heard: "gHeard",
    writing: "gWriting",
    aboutToSpeak: "gAboutToSpeak",
    speaking: "gSpeaking",
};

function Picture({ phase }: { phase: VoicePhase }) {
    const box = "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full";
    if (phase === "listening") {
        return (
            <span className={`${box} bg-rose-500/20 text-rose-200`} aria-hidden>
                <span className="absolute inset-0 rounded-full border border-rose-400/50 motion-safe:animate-ping" />
                <Mic className="h-5 w-5" />
            </span>
        );
    }
    if (phase === "heard" || phase === "writing") {
        return (
            <span className={`${box} gap-1 bg-sky-500/15`} aria-hidden>
                {[0, 150, 300].map((d) => (
                    <span key={d} className="h-1.5 w-1.5 rounded-full bg-sky-300 motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />
                ))}
            </span>
        );
    }
    if (phase === "aboutToSpeak") {
        return (
            <span className={`${box} bg-violet-500/15 text-violet-200`} aria-hidden>
                <Volume2 className="h-5 w-5 motion-safe:animate-pulse" />
            </span>
        );
    }
    if (phase === "speaking") {
        return (
            <span className={`${box} items-end gap-[3px] bg-violet-500/20 pb-2.5`} aria-hidden>
                {[0, 200, 100, 300].map((d, i) => (
                    <span key={i} className="w-[3px] rounded-full bg-violet-300 motion-safe:animate-bounce" style={{ height: `${[10, 16, 12, 8][i]}px`, animationDelay: `${d}ms` }} />
                ))}
            </span>
        );
    }
    return (
        <span className={`${box} bg-emerald-500/15 text-emerald-200`} aria-hidden>
            <Mic className="h-5 w-5" />
        </span>
    );
}

export default function VoiceStatusStrip(props: {
    phase: VoicePhase;
    strings: VoiceStatusStrings;
    showGuide: boolean;
    onHideGuide: () => void;
    rtl?: boolean;
}) {
    const { phase, strings, showGuide, onHideGuide, rtl } = props;
    const guide = strings[GUIDE[phase]];
    return (
        <div
            className="mx-auto mb-2 flex w-full max-w-md items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2"
            dir={rtl ? "rtl" : undefined}
            data-testid="voice-status-strip"
            data-phase={phase}
        >
            <Picture phase={phase} />
            <div className="min-w-0 flex-1" aria-live="polite">
                <p className="text-sm font-medium text-zinc-100">{strings[phase]}</p>
                {showGuide && <p className="mt-0.5 text-xs text-zinc-400">{guide}</p>}
            </div>
            {showGuide && (
                <button
                    type="button"
                    onClick={onHideGuide}
                    aria-label={strings.hideTips}
                    title={strings.hideTips}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-white/10 hover:text-zinc-300"
                >
                    <X className="h-3.5 w-3.5" />
                </button>
            )}
        </div>
    );
}
