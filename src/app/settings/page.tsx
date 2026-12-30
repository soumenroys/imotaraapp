"use client";

import { isUnder18 } from "@/lib/checkinEmail/rules";
import { getImotaraProfile } from "@/lib/imotara/profile";
import CheckinEmailSetting from "@/components/imotara/CheckinEmailSetting";
import { openSignIn } from "@/lib/auth/signInOptions";
import React, { useEffect, useMemo, useState, useRef, useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useAnalysisConsent } from "@/hooks/useAnalysisConsent";
import { saveHistory } from "@/lib/imotara/historyPersist";
import { isCloudBackupOn, setCloudBackupOn } from "@/lib/imotara/cloudBackup";
import { OPEN_SECTION_EVENT } from "@/data/settingsSections";
import SettingsSearch from "@/components/imotara/SettingsSearch";
import { useAppearance, type Accent, type FontSize } from "@/hooks/useAppearance";
import EmotionalFingerprint from "@/components/imotara/EmotionalFingerprint";
import useFeatureGate from "@/hooks/useFeatureGate";
import { onLicenseRefresh } from "@/lib/imotara/licenseRefresh";
import { readGuidance, writeGuidance, readVoiceStatusOn, writeVoiceStatus } from "@/lib/imotara/guidance";
import { readShowConnect, writeShowConnect } from "@/lib/imotara/connectVisibility";
import { existingGuestChatToken } from "@/lib/imotara/guestChatIdentity";
import { nextStepEnabled, setNextStepEnabled } from "@/lib/imotara/nextStepClient";
import { nextStepStrings } from "@/lib/imotara/nextStepStrings";
import { useDonationPresets } from "@/hooks/useDonationPresets";
import {
    fetchLicense,
    subscribeLicenseStore,
    getLicenseSnapshot,
    getLicenseServerSnapshot,
} from "@/lib/imotara/licenseStore";
import SsoIcon from "@/components/imotara/SsoIcon";
import { normaliseTier, prettyTier } from "@/types/license";
import { reminderAuthHeaders } from "@/lib/imotara/enableDailyCheckIn";

const CHAT_STORAGE_KEY = "imotara.chat.v1";

// Cross-device Chat Link Key (same value on web + mobile => same remote chat scope)
const CHAT_LINK_KEY = "imotara.linkKey.v1";

// Local-first donation receipts — written immediately on payment success
// so users always see their history even without server auth.
const LOCAL_DONATIONS_KEY = "imotara.donations.v1";

type LocalDonationReceipt = {
    paymentId: string;
    orderId?: string;
    amount: number; // paise
    currency: string;
    timestamp: number; // epoch ms
};

function loadLocalDonations(): LocalDonationReceipt[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = window.localStorage.getItem(LOCAL_DONATIONS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveLocalDonation(receipt: LocalDonationReceipt) {
    try {
        const existing = loadLocalDonations();
        // Deduplicate by paymentId
        const deduped = existing.filter((r) => r.paymentId !== receipt.paymentId);
        const updated = [receipt, ...deduped].slice(0, 20); // keep last 20
        window.localStorage.setItem(LOCAL_DONATIONS_KEY, JSON.stringify(updated));
    } catch {
        // ignore quota errors
    }
}




// NOTE: "imotara.profile.v1" is owned by the Tone & Context profile (ImotaraProfileV1) below.
// Do not define a second schema for the same storage key, otherwise settings will reset.

/** Razorpay Checkout (web) */
declare global {
    interface Window {
        Razorpay?: any;
    }
}

type DonationIntentResponse = {
    ok: boolean;
    razorpay?: {
        orderId: string;
        keyId: string;
        amount: number; // paise
        currency: string; // INR
    };
    error?: string;
};

type LicenseStatusResponse = {
    ok?: boolean;
    // ⛔ NO top-level `tier`. /api/license/status returns it at `license.tier`.
    // A phantom `tier?: string` here let `lic.tier` typecheck while always being
    // undefined — see the comment at the tier useMemo below. `mode` IS real.
    mode?: string;
    message?: string;
    error?: string;
    license?: {
        status?: string;
        tier?: string;
        mode?: string;
        source?: string;    // 'personal' | 'org' | 'org_override' | 'pool_assignment' | 'default'
        expiresAt?: string | null;
        tokenBalance?: number;
    };
    org?: {
        orgId:   string;
        orgName: string;
        orgRole: string;
    } | null;
};

// ===== NEW: Tone & Context Preferences (local-only) =====

type Gender = "female" | "male" | "nonbinary" | "prefer_not" | "other";
type AgeRange =
    | "under_13"
    | "13_17"
    | "18_24"
    | "25_34"
    | "35_44"
    | "45_54"
    | "55_64"
    | "65_plus"
    | "prefer_not";

type SupportedLang =
    | "en" | "hi" | "mr" | "bn" | "ta" | "te" | "gu" | "pa" | "kn" | "ml" | "or"
    | "ur" | "zh" | "es" | "ar" | "fr" | "pt" | "ru" | "id" | "he" | "de" | "ja";
type ResponseStyle = "comfort" | "reflect" | "motivate" | "advise";

type ImotaraProfileV1 = {
    user: {
        name?: string;
        ageRange?: AgeRange;
        gender?: Gender;
        preferredLang?: SupportedLang;
        responseStyle?: ResponseStyle; // #16
        avatarAge?: number;
    };
    companion: {
        enabled?: boolean;
        name?: string;
        ageRange?: AgeRange;
        gender?: Gender;
        avatarAge?: number;
        relationship?:
        | "mentor"
        | "friend"
        | "elder"
        | "coach"
        | "sibling"
        | "junior_buddy"
        | "parent_like"
        | "partner_like"
        | "prefer_not";
    };
};

const PROFILE_STORAGE_KEY = "imotara.profile.v1";

/**
 * The browser's IANA timezone, e.g. "Asia/Kolkata".
 *
 * ⛔ Returns undefined rather than guessing: a wrong zone would nudge someone at
 * 3am, whereas no zone just falls back to the server's default hour.
 *
 * ⚠️ Module scope on purpose — it is needed by BOTH the profile sync (in
 * ToneAndContextTile) and the push subscribe (in SettingsPage). It lived inside
 * one component first, and the second caller could not see it.
 */
function resolveTimeZone(): string | undefined {
    try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        return tz && tz.trim() ? tz.trim() : undefined;
    } catch {
        return undefined;
    }
}

function safeParseProfile(json: string | null): ImotaraProfileV1 | null {
    if (!json) return null;
    try {
        return JSON.parse(json) as ImotaraProfileV1;
    } catch {
        return null;
    }
}

// ── Voice preview helpers (mirrors chat/page.tsx gender-aware logic) ──────────

const LANG_TO_BCP47_SETTINGS: Record<string, string> = {
    en: "en-US", hi: "hi-IN", mr: "mr-IN", bn: "bn-IN",
    ta: "ta-IN", te: "te-IN", gu: "gu-IN", pa: "pa-IN",
    kn: "kn-IN", ml: "ml-IN", or: "or-IN", ur: "ur-PK",
    ar: "ar-SA", zh: "zh-CN", es: "es-ES", fr: "fr-FR",
    pt: "pt-BR", ru: "ru-RU", id: "id-ID", he: "he-IL",
    de: "de-DE", ja: "ja-JP",
};

const FEMALE_PAT = /\b(female|woman|girl|samantha|victoria|karen|moira|tessa|fiona|zira|aria|jenny|emily|nancy|lisa|kate|susan|natasha|anna|ava|allison|noelle|zoe|olivia|heather|monica|serena|vicki|hazel|lekha|veena|damayanti|kanya)\b/i;
const MALE_PAT   = /\b(male|man|alex|tom|daniel|liam|david|james|mark|richard|aaron|evan|bruce|gordon|lee|rishi|aarav|hemant|kabir)\b/i;

// macOS/Chrome ship a handful of "novelty" system voices (robotic, comedic,
// or otherwise hard to understand) that must never be picked as a default —
// they're fine if a user deliberately selects one, but should never win a
// pool[0]/fallback selection ahead of a normal-sounding voice. Note: several
// of these (Fred, Reed, ...) are also plausible-looking "real names" — they
// must NOT also appear in MALE_PAT/FEMALE_PAT, or gender-matching would
// preferentially select the exact novelty voice this list exists to avoid.
const NOVELTY_VOICE_PAT = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|eddy|flo|fred|good news|grandma|grandpa|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b/i;

// Gender mapping to the two preview file variants (nonbinary/other/prefer_not → female file)
function previewGenderFile(gender: string): "male" | "female" {
    return gender === "male" ? "male" : "female";
}

// Tracks the single currently-playing preview <audio> so the two preview
// buttons (Personal Info / Companion) can never sound at once.
let _previewAudio: HTMLAudioElement | null = null;

// Localised preview sentences — one per supported language
const PREVIEW_TEXT_BY_LANG: Record<string, string> = {
    en: "Hi, I'm Imotara. I'm here with you.",
    hi: "नमस्ते, मैं इमोतारा हूँ. मैं तुम्हारे साथ हूँ।",
    mr: "नमस्कार, मी इमोतारा आहे. मी तुमच्यासोबत आहे।",
    bn: "হ্যালো, আমি ইমোতারা. আমি তোমার সাথে আছি।",
    ta: "வணக்கம், நான் இமோதாரா. நான் உங்களுடன் இருக்கிறேன்.",
    te: "నమస్కారం, నేను ఇమోతారా. నేను మీతో ఉన్నాను.",
    gu: "નમસ્તે, હું ઇમોતારા છું. હું તમારી સાથે છું.",
    pa: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ ਇਮੋਤਾਰਾ ਹਾਂ. ਮੈਂ ਤੁਹਾਡੇ ਨਾਲ ਹਾਂ।",
    kn: "ನಮಸ್ಕಾರ, ನಾನು ಇಮೋತಾರಾ. ನಾನು ನಿಮ್ಮೊಂದಿಗೆ ಇದ್ದೇನೆ.",
    ml: "ഹലോ, ഞാൻ ഇമോതാര. ഞാൻ നിങ്ങളോടൊപ്പം ഉണ്ട്.",
    or: "ନମସ୍କାର, ମୁଁ ଇମୋତାରା. ମୁଁ ତୁମ ସହ ଅଛି।",
    ur: "ہیلو، میں اموتارا ہوں. میں تمہارے ساتھ ہوں۔",
    zh: "您好，我是 Imotara。我在您身边。",
    es: "Hola, soy Imotara. Estoy aqui contigo.",
    ar: "مرحباً، أنا إيموتارا. أنا هنا معك.",
    fr: "Bonjour, je suis Imotara. Je suis la pour vous.",
    pt: "Ola, sou o Imotara. Estou aqui com voce.",
    ru: "Здравствуйте, я Имотара. Я здесь, рядом с вами.",
    id: "Halo, saya Imotara. Saya di sini bersamamu.",
    he: "שלום, אני אימוטרה. אני כאן איתך.",
    de: "Hallo, ich bin Imotara. Ich bin fuer dich da.",
    ja: "こんにちは、私はイモタラです。ここにいますよ。",
};

function speakPreview(gender: string, lang: string, name?: string, onResult?: (info: string, missing: boolean) => void) {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const synth = window.speechSynthesis;

    // Snapshot voices BEFORE cancel() — Chrome/macOS temporarily reduces the
    // voice list right after cancel(), which would cause wrong voice selection.
    const voiceSnapshot = synth.getVoices();

    synth.cancel();
    if (_previewAudio) {
        _previewAudio.pause();
        _previewAudio = null;
    }
    const bcp47 = LANG_TO_BCP47_SETTINGS[lang] ?? "en-US";

    const doSpeak = () => {
        const liveVoices = synth.getVoices();
        const voices = voiceSnapshot.length > 0 ? voiceSnapshot : liveVoices;
        if (voices.length === 0) {
            synth.onvoiceschanged = () => { synth.onvoiceschanged = null; doSpeak(); };
            return;
        }

        const nm      = (v: SpeechSynthesisVoice) => v.name.toLowerCase();
        const isMaleV = (v: SpeechSynthesisVoice) => MALE_PAT.test(nm(v));
        const isFemV  = (v: SpeechSynthesisVoice) => FEMALE_PAT.test(nm(v));
        const langBase = bcp47.split("-")[0];

        const effectiveName = name?.trim() || "Imotara";
        const hasCustomName = effectiveName !== "Imotara";

        // Non-English: always use pre-generated, bundled Azure MP3s for
        // accurate language + gender — no network/login required. These are
        // fixed recordings (always say "Imotara"), so no name tail is played
        // afterward even if a custom name is set — appending a separate
        // English-only clip made the preview sound like two disjointed clips.
        if (lang !== "en") {
            const genderFile = previewGenderFile(gender);
            const src = `/tts-preview/${lang}-${genderFile}.mp3`;
            onResult?.(`HD voice (${lang}-${genderFile})`, false);
            const audio = new Audio(src);
            audio.playbackRate = 0.95;
            _previewAudio = audio;
            audio.play().catch(err => console.warn("[speakPreview] audio play failed:", err));
            return;
        }

        // English: use native Web Speech API with gender selection.
        const previewText = hasCustomName
            ? `Hi, I'm ${effectiveName}. I'm here with you.`
            : PREVIEW_TEXT_BY_LANG["en"];

        const langPool = voices.filter(
            v => v.lang === bcp47 || v.lang.startsWith(langBase + "-") || v.lang === langBase,
        );
        const langSrc = langPool.length > 0 ? langPool : voices;
        const isNovelty = (v: SpeechSynthesisVoice) => NOVELTY_VOICE_PAT.test(nm(v));
        const nonNovelty = langSrc.filter(v => !isNovelty(v));
        const pool = nonNovelty.length > 0 ? nonNovelty : langSrc;
        let voice: SpeechSynthesisVoice;
        if (gender === "male") {
            voice = pool.find(isMaleV) ?? pool.find(v => !isFemV(v)) ?? pool[0];
        } else {
            // female, and any unset/non-male gender (nonbinary/other/prefer_not) —
            // matches previewGenderFile()'s default below for the non-English
            // branch, so English and non-English previews sound consistent
            // when no explicit gender is chosen.
            voice = pool.find(isFemV) ?? pool.find(v => !isMaleV(v)) ?? pool[0];
        }
        onResult?.(`${voice.name} (${voice.lang})`, false);

        const utt = new SpeechSynthesisUtterance(previewText);
        utt.lang  = voice.lang;
        utt.rate  = 0.95;
        utt.pitch = 1.0;
        utt.voice = voice;
        synth.speak(utt);
    };

    setTimeout(doSpeak, 100);
}

// ──────────────────────────────────────────────────────────────────────────────

const AVATAR_AGES = [6, 16, 26, 36, 46, 56, 66, 76, 86, 96];

const AGE_RANGE_TO_AVATAR: Record<string, number> = {
    prefer_not: 26,
    under_13: 6,
    "13_17": 16,
    "18_24": 26,
    "25_34": 26,
    "35_44": 36,
    "45_54": 46,
    "55_64": 56,
    "65_plus": 66,
};

const AVATAR_AGE_LABEL: Record<number, string> = {
    6:  "Under 13",
    16: "13–17",
    26: "18–34",
    36: "35–44",
    46: "45–54",
    56: "55–64",
    66: "65–75",
    76: "76–85",
    86: "86–95",
    96: "96+",
};

function AvatarSlider({
    gender,
    ageValue,
    onChange,
    name,
}: {
    gender: Gender;
    ageValue: number;
    onChange: (age: number) => void;
    name?: string;
}) {
    const enabled = gender === "male" || gender === "female";
    const idx = AVATAR_AGES.indexOf(ageValue);
    const safeIdx = idx === -1 ? 2 : idx;

    return (
        <div className="grid gap-2">
            <span className="text-xs text-zinc-300">Avatar appearance</span>
            {enabled ? (
                <div className="flex items-center gap-3">
                    <div className="flex-shrink-0 flex flex-col items-center gap-1">
                        <div className="h-16 w-16 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
                            <Image
                                key={`${gender}-${AVATAR_AGES[safeIdx]}`}
                                src={`/avatars/${gender}/${AVATAR_AGES[safeIdx]}.webp`}
                                alt={`${gender} age ${AVATAR_AGES[safeIdx]}`}
                                width={64}
                                height={64}
                                className="h-full w-full object-cover"
                            />
                        </div>
                        {name && (
                            <span className="max-w-[64px] truncate text-center text-[11px] font-medium text-zinc-300">
                                {name}
                            </span>
                        )}
                    </div>
                    <div className="flex-1 grid gap-1">
                        <input
                            type="range"
                            min={0}
                            max={9}
                            value={safeIdx}
                            onChange={(e) => onChange(AVATAR_AGES[parseInt(e.target.value)])}
                            /* This control is rendered twice (one per companion
                               gender), so it gets a name rather than an id —
                               two elements cannot share one. aria-valuetext
                               makes it read the age band, not "3 of 9". */
                            aria-label={name ? `${name} age` : "Companion age"}
                            aria-valuetext={AVATAR_AGE_LABEL[AVATAR_AGES[safeIdx]]}
                            className="w-full accent-emerald-400"
                        />
                        <span className="text-[11px] text-zinc-400 text-center">{AVATAR_AGE_LABEL[AVATAR_AGES[safeIdx]]}</span>
                    </div>
                </div>
            ) : (
                <p className="text-[11px] text-zinc-500">
                    Set Gender to <strong className="text-zinc-300">Male</strong> or <strong className="text-zinc-300">Female</strong> above to choose an avatar.
                </p>
            )}
        </div>
    );
}

function TinyBadge({ children }: { children: React.ReactNode }) {
    return (
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-zinc-200 ring-1 ring-white/10">
            {children}
        </span>
    );
}

// ── Per-section collapse/expand (used by every settings card) ─────────────────
// Persists per section in sessionStorage, matching the mechanism the old
// single "Advanced" accordion used (imotara.settings.advanced.v1).
function useSectionOpen(id: string, defaultOpen: boolean) {
    const key = `imotara.settings.section.${id}.v1`;
    const [open, setOpen] = useState<boolean>(() => {
        try {
            const v = sessionStorage.getItem(key);
            return v === null ? defaultOpen : v === "true";
        } catch { return defaultOpen; }
    });
    const toggle = () => setOpen((prev) => {
        const next = !prev;
        try { sessionStorage.setItem(key, String(next)); } catch { /* ignore */ }
        return next;
    });

    // Settings search needs to open a specific section, and every section owns
    // its own state through this hook. Listening here means one change covers
    // all 27 rather than threading a setter through 27 call sites.
    //
    // Only ever opens, never closes: a search result should not collapse
    // something the person had already opened for themselves.
    useEffect(() => {
        const onOpen = (e: Event) => {
            if ((e as CustomEvent<string>).detail !== id) return;
            setOpen((prev) => {
                if (prev) return prev;
                try { sessionStorage.setItem(key, "true"); } catch { /* ignore */ }
                return true;
            });
        };
        window.addEventListener(OPEN_SECTION_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_SECTION_EVENT, onOpen);
    }, [id, key]);

    return [open, toggle] as const;
}

function SectionToggleHeader({
    title,
    open,
    onToggle,
    titleClassName,
}: {
    title: React.ReactNode;
    open: boolean;
    onToggle: () => void;
    titleClassName?: string;
}) {
    return (
        <button
            type="button"
            onClick={onToggle}
            className="flex w-full items-center justify-between gap-2 text-start"
            aria-expanded={open}
        >
            <h2 className={titleClassName ?? "text-sm font-semibold text-zinc-50 sm:text-base"}>{title}</h2>
            <svg
                className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            >
                <polyline points="2,4 6,8 10,4" />
            </svg>
        </button>
    );
}

function ToneAndContextTile() {
    const [loaded, setLoaded] = useState(false);
    const [toast, setToast] = useState<{ message: string; type: "auto" | "manual" | "error" | "reset" } | null>(null);
    const [compVoiceInfo, setCompVoiceInfo] = useState<{ text: string; missing: boolean } | null>(null);
    // Defaults OPEN — this is one of the 3 sections exempt from collapse-by-default.
    const [toneOpen, toggleToneOpen] = useSectionOpen("tone-context", true);

    // Personal info
    const [userName, setUserName] = useState("");
    const [userAge, setUserAge] = useState<AgeRange>("prefer_not");
    const [userGender, setUserGender] = useState<Gender>("prefer_not");
    // "auto" is the default: reply in whatever language the person writes in.
    // It was "en", which made the picker show English as chosen for people who
    // had never touched it — and on mobile that stored "en" outranked
    // detection, so writing in Bengali got an English reply
    // (device-verified 2026-09-11). Saving "auto" stores undefined, which
    // statedPreference() reads as "not stated".
    const [preferredLang, setPreferredLang] = useState<SupportedLang | "auto">("auto");
    const [responseStyle, setResponseStyle] = useState<ResponseStyle | "auto">("auto"); // #16

    // Expected companion details (tone guidance)
    const [compEnabled, setCompEnabled] = useState(false);
    const [compName, setCompName] = useState("");

    // ITEM 6: focus tracking for character counters
    const [userNameFocused, setUserNameFocused] = useState(false);
    const [compNameFocused, setCompNameFocused] = useState(false);
    const USER_NAME_MAX = 50;
    const COMP_NAME_MAX = 50;
    const [compAge, setCompAge] = useState<AgeRange>("prefer_not");
    const [compGender, setCompGender] = useState<Gender>("prefer_not");
    const [compRel, setCompRel] = useState<
        | "mentor"
        | "friend"
        | "sibling"
        | "junior_buddy"
        | "elder"
        | "coach"
        | "parent_like"
        | "partner_like"
        | "prefer_not"
    >("prefer_not");
    const [userAvatarAge, setUserAvatarAge] = useState<number>(26);
    const [compAvatarAge, setCompAvatarAge] = useState<number>(26);
    // GAP-12: Teen Mode + Child-safe mode toggles
    const [teenMode, setTeenMode] = useState(false);
    const [childSafeMode, setChildSafeMode] = useState(false);
    const childSafeModeGate = useFeatureGate("CHILD_SAFE_MODE");

    // Auth state — used for cross-device profile sync
    //
    // 🔴 getSession() ALONE IS NOT ENOUGH. It answers "who is signed in right
    // now" once, on mount, and nothing ever asks again — so after signing out
    // this page still believed you were signed in until a manual reload. That
    // is why the sign-in capsule did not come back on 2026-09-30.
    //
    // 🔑 Every other surface in this app already subscribes — /connect,
    // SiteHeader, /upgrade, /auth/accept, /connect/register. Settings was the
    // only one that did not.
    const [sbEmail, setSbEmail] = useState<string | null>(null);
    useEffect(() => {
        let cancelled = false;
        let sub: { unsubscribe: () => void } | null = null;
        (async () => {
            try {
                const { createBrowserClient } = await import("@supabase/ssr");
                const sb = createBrowserClient(
                    process.env.NEXT_PUBLIC_SUPABASE_URL!,
                    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
                );
                const { data: { session } } = await sb.auth.getSession();
                if (!cancelled) setSbEmail(session?.user?.email ?? null);

                // SIGNED_OUT clears it, SIGNED_IN fills it — no reload needed.
                const { data } = sb.auth.onAuthStateChange((_event, s) => {
                    setSbEmail(s?.user?.email ?? null);
                });
                if (cancelled) data.subscription.unsubscribe();
                else sub = data.subscription;
            } catch { /* not signed in or env not set */ }
        })();
        return () => { cancelled = true; sub?.unsubscribe(); };
    }, []);

    useEffect(() => {
        // Hydration-safe: only read localStorage after mount
        const existing = safeParseProfile(window.localStorage.getItem(PROFILE_STORAGE_KEY));
        const savedTeenMode = window.localStorage.getItem("imotara.teen_mode.v1");
        if (savedTeenMode === "true") setTeenMode(true);
        const savedChildSafe = window.localStorage.getItem("imotara.child_safe_mode.v1");
        if (savedChildSafe === "true") setChildSafeMode(true);
        if (existing) {
            setUserName(existing.user?.name ?? "");
            setUserAge((existing.user?.ageRange as AgeRange) ?? "prefer_not");
            setUserGender((existing.user?.gender as Gender) ?? "prefer_not");
            setPreferredLang((existing.user?.preferredLang as SupportedLang | "auto") ?? "auto");
            setResponseStyle((existing.user?.responseStyle as ResponseStyle) ?? "auto");

            const enabled = !!existing.companion?.enabled;
            setCompEnabled(enabled);
            setCompName(existing.companion?.name ?? "");
            setCompAge((existing.companion?.ageRange as AgeRange) ?? "prefer_not");
            setCompGender((existing.companion?.gender as Gender) ?? "prefer_not");
            setCompRel((existing.companion?.relationship as any) ?? "prefer_not");
            setUserAvatarAge(existing.user?.avatarAge ?? 26);
            setCompAvatarAge(existing.companion?.avatarAge ?? 26);
        }
        setLoaded(true);
    }, []);

    const profile: ImotaraProfileV1 = useMemo(() => {
        return {
            user: {
                name: userName.trim() || undefined,
                ageRange: userAge === "prefer_not" ? undefined : userAge,
                gender: userGender === "prefer_not" ? undefined : userGender,
                preferredLang: preferredLang === "auto" ? undefined : preferredLang,
                responseStyle: responseStyle === "auto" ? undefined : responseStyle,
                avatarAge: (userGender === "male" || userGender === "female") ? userAvatarAge : undefined,
            },
            companion: {
                enabled: compEnabled,
                name: compEnabled ? (compName.trim() || undefined) : undefined,
                ageRange: compEnabled ? (compAge === "prefer_not" ? undefined : compAge) : undefined,
                gender: compEnabled ? (compGender === "prefer_not" ? undefined : compGender) : undefined,
                avatarAge: compEnabled && (compGender === "male" || compGender === "female") ? compAvatarAge : undefined,
                relationship: compEnabled ? (compRel === "prefer_not" ? undefined : compRel) : undefined,
            },
        };
    }, [userName, userAge, userGender, preferredLang, responseStyle, compEnabled, compName, compAge, compGender, compRel, userAvatarAge, compAvatarAge]);

    // ✅ NEW: visual "active" state (green) for selects once a real choice is set
    const selectActiveClass = (active: boolean) =>
        active ? "border-emerald-400/40 text-emerald-200" : "";

    // #362: the language changed somewhere else (☰ menu, Stars, Yoga, Stories, another tab) — show it here too,
    // so this page never writes the old language back over it.
    useEffect(() => {
        const onProfile = (e: Event) => {
            const v = (e as CustomEvent).detail?.user?.preferredLang;
            if (typeof v === "string" && v) setPreferredLang((prev) => (prev === v ? prev : (v as SupportedLang)));
        };
        window.addEventListener("imotara:profile-updated", onProfile);
        return () => window.removeEventListener("imotara:profile-updated", onProfile);
    }, []);

    // ✅ NEW: Auto-save on change (fixes reset when navigating to Chat and back)
    useEffect(() => {
        if (!loaded) return;
        try {
            window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
            window.dispatchEvent(new CustomEvent("imotara:profile-updated", { detail: profile }));
        } catch (e) {
            console.error("[imotara] profile autosave failed:", e);
        }
    }, [loaded, profile]);

    // Cross-device profile sync — pull from server when user signs in and local is empty
    useEffect(() => {
        if (!loaded || !sbEmail) return;
        const localEmpty = !userName.trim() && !compName.trim();
        if (!localEmpty) return;
        fetch("/api/profile/sync")
            .then((r) => r.ok ? r.json() : null)
            .then((data) => {
                const tc = data?.toneContext;
                if (!tc) return;
                if (tc?.user?.name)          setUserName(tc.user.name);
                if (tc?.user?.preferredLang) setPreferredLang(tc.user.preferredLang as any);
                if (tc?.user?.gender)        setUserGender(tc.user.gender as any);
                if (tc?.user?.responseStyle) setResponseStyle(tc.user.responseStyle as any);
                if (tc?.companion?.enabled !== undefined) setCompEnabled(!!tc.companion.enabled);
                if (tc?.companion?.name)         setCompName(tc.companion.name);
                if (tc?.companion?.relationship) setCompRel(tc.companion.relationship as any);
                if (tc?.companion?.gender)       setCompGender(tc.companion.gender as any);
            })
            .catch(() => {}); // best-effort
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loaded, sbEmail]);

    // Cross-device profile sync — push to server on profile change when signed in (debounced)
    useEffect(() => {
        if (!loaded || !sbEmail) return;
        const timer = setTimeout(() => {
            const toneContext = {
                user: {
                    name:          userName.trim() || undefined,
                    preferredLang: preferredLang !== "auto" ? preferredLang : undefined,
                    gender:        userGender !== "prefer_not" ? userGender : undefined,
                    responseStyle: responseStyle !== "auto" ? responseStyle : undefined,
                    // ⚠️ Read from the browser, not asked for. The daily check-in
                    // is a SERVER push, so the server must know what hour it is
                    // where the person is — otherwise everyone is nudged at one
                    // absolute UTC hour, which is the middle of the night for a
                    // large part of the world. The server re-validates it.
                    timeZone:      resolveTimeZone(),
                },
                companion: {
                    enabled:      compEnabled,
                    name:         compEnabled && compName.trim() ? compName.trim() : undefined,
                    relationship: compEnabled && compRel !== "prefer_not" ? compRel : undefined,
                    gender:       compEnabled && compGender !== "prefer_not" ? compGender : undefined,
                },
            };
            fetch("/api/profile/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(toneContext),
            }).catch(() => {}); // best-effort
        }, 3000);
        return () => clearTimeout(timer);
     
    }, [loaded, sbEmail, userName, preferredLang, userGender, responseStyle, compEnabled, compName, compRel, compGender]);

    // GAP-12: persist teen mode
    useEffect(() => {
        if (!loaded) return;
        try { window.localStorage.setItem("imotara.teen_mode.v1", String(teenMode)); } catch { /* ignore */ }
    }, [loaded, teenMode]);

    useEffect(() => {
        if (!loaded) return;
        try { window.localStorage.setItem("imotara.child_safe_mode.v1", String(childSafeMode)); } catch { /* ignore */ }
    }, [loaded, childSafeMode]);

    function save() {
        try {
            window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
            window.dispatchEvent(new CustomEvent("imotara:profile-updated", { detail: profile }));
            setToast({ message: "Saved ✓", type: "manual" });
            window.setTimeout(() => setToast(null), 1800);
        } catch (e) {
            console.error("[imotara] profile save failed:", e);
            setToast({ message: "Save failed", type: "error" });
            window.setTimeout(() => setToast(null), 2200);
        }
        // Sync age-gate status to server so Connect API can enforce age server-side.
        fetch("/api/connect/user/age-gate", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
                restricted: userAge === "under_13" || userAge === "13_17",
                ageRange: userAge === "under_13" || userAge === "13_17" ? userAge : null,
            }),
        }).catch(() => {});
    }

    function reset() {
        try {
            window.localStorage.removeItem(PROFILE_STORAGE_KEY);
        } catch {
            // ignore
        }
        setUserName("");
        setUserAge("prefer_not");
        setUserGender("prefer_not");
        setPreferredLang("auto");
        setResponseStyle("auto");
        setCompEnabled(false);
        setCompName("");
        setCompAge("prefer_not");
        setCompGender("prefer_not");
        setCompRel("prefer_not");
        setUserAvatarAge(26);
        setCompAvatarAge(26);
        setToast({ message: "Reset ✓", type: "reset" });
        window.setTimeout(() => setToast(null), 1800);

        // ✅ NEW: notify listeners immediately that profile is cleared
        try {
            window.dispatchEvent(new CustomEvent("imotara:profile-updated", { detail: null }));
        } catch {
            // ignore
        }
    }

    if (!loaded) return null;

    return (
        <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <SectionToggleHeader
                        title={
                            <span className="inline-flex flex-wrap items-center gap-2">
                                Tone &amp; Context Preferences
                                <TinyBadge>optional</TinyBadge>
                                <TinyBadge>local-only</TinyBadge>
                            </span>
                        }
                        open={toneOpen}
                        onToggle={toggleToneOpen}
                    />

                    {toneOpen && (<>
                    <p className="mt-1 text-xs leading-6 text-zinc-400 sm:text-sm">
                        This helps Imotara adjust communication tone based on your context and the kind of companion voice you prefer.
                    </p>

                    <p className="mt-2 text-[11px] text-zinc-500">
                        Imotara does not replace human relationships. These settings only guide how reflections are written.
                    </p>
                    </>)}
                </div>

                {toneOpen && (
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={reset}
                        className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-white/20"
                    >
                        Reset
                    </button>
                    <button
                        type="button"
                        onClick={save}
                        className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-white/20"
                    >
                        Save
                    </button>
                </div>
                )}
            </div>

            {toneOpen && (<>

            {toast && (
                <div className={[
                    "mt-3 rounded-xl px-3 py-2 text-[11px]",
                    toast.type === "manual"
                        ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300 font-medium"
                        : toast.type === "error"
                        ? "border border-rose-400/30 bg-rose-500/10 text-rose-300"
                        : "border border-zinc-600/30 bg-zinc-700/20 text-zinc-400",
                ].join(" ")}>
                    {toast.message}
                </div>
            )}

            <div className="mt-4 grid gap-4 md:grid-cols-2">
                {/* Personal info */}
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-400">Personal info</p>

                    <div className="mt-3 grid gap-3">
                        <label className="grid gap-1">
                            <span className="text-xs text-zinc-300">Name (optional)</span>
                            <input
                                value={userName}
                                onChange={(e) => setUserName(e.target.value)}
                                placeholder="e.g., Sam"
                                maxLength={USER_NAME_MAX}
                                onFocus={() => setUserNameFocused(true)}
                                onBlur={() => setUserNameFocused(false)}
                                className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-white/20"
                            />
                            {(userNameFocused || userName.length > USER_NAME_MAX * 0.8) && (
                                <p className="text-end text-xs text-zinc-500">{userName.length}/{USER_NAME_MAX}</p>
                            )}
                        </label>

                        <div className="flex gap-3">
                            <label className="flex min-w-0 flex-1 flex-col gap-1">
                                <span className="text-xs text-zinc-300">Age range</span>
                                <select
                                    value={userAge}
                                    onChange={(e) => {
                                        const next = e.target.value as AgeRange;
                                        setUserAge(next);
                                        setUserAvatarAge(AGE_RANGE_TO_AVATAR[next] ?? 26);
                                    }}
                                    className={[
                                        "h-10 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-white/20",
                                        selectActiveClass(userAge !== "prefer_not"),
                                    ].join(" ")}
                                >
                                    <option value="prefer_not">Prefer not to say</option>
                                    <option value="13_17">13–17</option>
                                    <option value="18_24">18–24</option>
                                    <option value="25_34">25–34</option>
                                    <option value="35_44">35–44</option>
                                    <option value="45_54">45–54</option>
                                    <option value="55_64">55–64</option>
                                    <option value="65_plus">65+</option>
                                </select>
                            </label>

                            <label className="flex min-w-0 flex-1 flex-col gap-1">
                                <span className="text-xs text-zinc-300">Gender</span>
                                <select
                                    value={userGender}
                                    onChange={(e) => setUserGender(e.target.value as Gender)}
                                    className={[
                                        "h-10 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-white/20",
                                        selectActiveClass(userGender !== "prefer_not"),
                                    ].join(" ")}
                                >
                                    <option value="prefer_not">Prefer not to say</option>
                                    <option value="female">Female</option>
                                    <option value="male">Male</option>
                                    <option value="nonbinary">Non-binary</option>
                                    <option value="other">Other</option>
                                </select>
                            </label>
                        </div>

                        <AvatarSlider
                            gender={userGender}
                            ageValue={userAvatarAge}
                            onChange={setUserAvatarAge}
                            name={userName.trim() || undefined}
                        />

                        {userAge === "13_17" && (
                            <p className="text-[10px] text-amber-400/80">
                                If you are under 13, please use Imotara with a parent or guardian.
                            </p>
                        )}

                        <label className="grid gap-1">
                            <span className="text-xs text-zinc-300">Preferred language</span>
                            <select
                                value={preferredLang}
                                onChange={(e) => setPreferredLang(e.target.value as SupportedLang | "auto")}
                                className={[
                                    "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-white/20",
                                    // Highlight when a language was actually chosen —
                                    // "auto" is the default, not a choice.
                                    selectActiveClass(preferredLang !== "auto"),
                                ].join(" ")}
                            >
                                <option value="auto">Auto-detect</option>
                                <optgroup label="English">
                                    <option value="en">English</option>
                                </optgroup>
                                <optgroup label="Indian Languages">
                                    <option value="bn">Bengali (বাংলা)</option>
                                    <option value="gu">Gujarati (ગુજરાતી)</option>
                                    <option value="hi">Hindi (हिंदी)</option>
                                    <option value="kn">Kannada (ಕನ್ನಡ)</option>
                                    <option value="ml">Malayalam (മലയാളം)</option>
                                    <option value="mr">Marathi (मराठी)</option>
                                    <option value="or">Odia (ଓଡ଼ିଆ)</option>
                                    <option value="pa">Punjabi (ਪੰਜਾਬੀ)</option>
                                    <option value="ta">Tamil (தமிழ்)</option>
                                    <option value="te">Telugu (తెలుగు)</option>
                                    <option value="ur">Urdu (اردو)</option>
                                </optgroup>
                                <optgroup label="Other Languages">
                                    <option value="ar">Arabic (العربية)</option>
                                    <option value="zh">Chinese — Mandarin (普通话)</option>
                                    <option value="fr">French (Français)</option>
                                    <option value="de">German (Deutsch)</option>
                                    <option value="he">Hebrew (עברית)</option>
                                    <option value="id">Indonesian (Bahasa Indonesia)</option>
                                    <option value="ja">Japanese (日本語)</option>
                                    <option value="pt">Portuguese (Português)</option>
                                    <option value="ru">Russian (Русский)</option>
                                    <option value="es">Spanish (Español)</option>
                                </optgroup>
                            </select>
                        </label>

                        <p className="text-[11px] text-zinc-500">Used only to make wording feel more natural. Not shared.</p>
                    </div>
                </div>

                {/* Expected companion info */}
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-400">Expected companion tone</p>
                            <p className="mt-1 text-[11px] text-zinc-500">
                                Optional. This is tone guidance only (not identity simulation).
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setCompEnabled(prev => {
                                    const next = !prev;

                                    const existing =
                                        (safeParseProfile(
                                            window.localStorage.getItem(PROFILE_STORAGE_KEY)
                                        ) as ImotaraProfileV1) || {};

                                    const updated = {
                                        ...existing,
                                        companion: {
                                            ...existing.companion,
                                            enabled: next,
                                        },
                                    };

                                    window.localStorage.setItem(
                                        PROFILE_STORAGE_KEY,
                                        JSON.stringify(updated)
                                    );

                                    return next;
                                });
                            }}
                            aria-label="Toggle expected companion tone"
                            role="switch"
                            aria-checked={compEnabled}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${compEnabled ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${compEnabled ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {!compEnabled ? (
                        <p className="mt-3 text-[11px] text-zinc-400">Turn on to set preferred companion characteristics.</p>
                    ) : (
                        <div className="mt-3 grid gap-3">
                            <label className="grid gap-1">
                                <span className="text-xs text-zinc-300">Companion name (optional)</span>
                                <input
                                    value={compName}
                                    onChange={(e) => setCompName(e.target.value)}
                                    placeholder="e.g., A calm friend voice"
                                    maxLength={COMP_NAME_MAX}
                                    onFocus={() => setCompNameFocused(true)}
                                    onBlur={() => setCompNameFocused(false)}
                                    className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-white/20"
                                />
                                {(compNameFocused || compName.length > COMP_NAME_MAX * 0.8) && (
                                    <p className="text-end text-xs text-zinc-500">{compName.length}/{COMP_NAME_MAX}</p>
                                )}
                            </label>

                            <div className="flex gap-3">
                                <label className="flex min-w-0 flex-1 flex-col gap-1">
                                    <span className="text-xs text-zinc-300">Age range</span>
                                    <select
                                        value={compAge}
                                        onChange={(e) => {
                                            const next = e.target.value as AgeRange;
                                            setCompAge(next);
                                            setCompAvatarAge(AGE_RANGE_TO_AVATAR[next] ?? 26);
                                        }}
                                        className={[
                                            "h-10 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-white/20",
                                            selectActiveClass(compAge !== "prefer_not"),
                                        ].join(" ")}
                                    >
                                        <option value="prefer_not">Prefer not to say</option>
                                        <option value="under_13">Under 13</option>
                                        <option value="13_17">13–17</option>
                                        <option value="18_24">18–24</option>
                                        <option value="25_34">25–34</option>
                                        <option value="35_44">35–44</option>
                                        <option value="45_54">45–54</option>
                                        <option value="55_64">55–64</option>
                                        <option value="65_plus">65+</option>
                                    </select>
                                </label>

                                <label className="flex min-w-0 flex-1 flex-col gap-1">
                                    <span className="text-xs text-zinc-300">Gender</span>
                                    <select
                                        value={compGender}
                                        onChange={(e) => setCompGender(e.target.value as Gender)}
                                        className={[
                                            "h-10 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-white/20",
                                            selectActiveClass(compGender !== "prefer_not"),
                                        ].join(" ")}
                                    >
                                        <option value="prefer_not">Prefer not to say</option>
                                        <option value="female">Female</option>
                                        <option value="male">Male</option>
                                        <option value="nonbinary">Non-binary</option>
                                        <option value="other">Other</option>
                                    </select>
                                    <button
                                        type="button"
                                        onClick={() => speakPreview(compGender, preferredLang, compName.trim(), (text, missing) => setCompVoiceInfo({ text, missing }))}
                                        className="mt-0.5 flex items-center gap-1 self-start text-[11px] text-zinc-400 transition hover:text-zinc-200"
                                    >
                                        🔊 Preview voice
                                    </button>
                                    {compVoiceInfo && (
                                        <span className="text-[10px] text-amber-400/80 font-mono leading-snug">
                                            {compVoiceInfo.text}
                                        </span>
                                    )}
                                </label>
                            </div>

                            <AvatarSlider
                                gender={compGender}
                                ageValue={compAvatarAge}
                                onChange={setCompAvatarAge}
                                name={compName.trim() || undefined}
                            />

                            <label className="grid gap-1">
                                <span className="text-xs text-zinc-300">Relationship vibe</span>
                                <select
                                    value={compRel}
                                    onChange={(e) => {
                                        const next = e.target.value as any;
                                        setCompRel(next);

                                        const existing =
                                            (safeParseProfile(
                                                window.localStorage.getItem(PROFILE_STORAGE_KEY)
                                            ) as ImotaraProfileV1) || {};

                                        const updated: ImotaraProfileV1 = {
                                            ...existing,
                                            companion: {
                                                ...existing.companion,
                                                relationship: next === "prefer_not" ? undefined : next,
                                            },
                                        };

                                        window.localStorage.setItem(
                                            PROFILE_STORAGE_KEY,
                                            JSON.stringify(updated)
                                        );
                                    }}
                                    className={[
                                        "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-white/20",
                                        selectActiveClass(compRel !== "prefer_not"),
                                    ].join(" ")}
                                >
                                    <option value="prefer_not">Prefer not to specify</option>
                                    <option value="mentor">Mentor</option>
                                    <option value="elder">Elder</option>
                                    <option value="friend">Friend</option>
                                    <option value="coach">Coach</option>
                                    <option value="sibling">Sibling (younger/peer vibe)</option>
                                    <option value="junior_buddy">Junior buddy (younger vibe)</option>
                                    <option value="parent_like">Parent-like (tone only)</option>
                                    <option value="partner_like">Partner-like (tone only)</option>
                                </select>
                            </label>

                            <label className="grid gap-1">
                                <span className="text-xs text-zinc-300">Response style</span>
                                <select
                                    value={responseStyle}
                                    onChange={(e) => setResponseStyle(e.target.value as ResponseStyle | "auto")}
                                    className={[
                                        "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-white/20",
                                        selectActiveClass(responseStyle !== "auto"),
                                    ].join(" ")}
                                >
                                    <option value="auto">Let Imotara decide</option>
                                    <option value="comfort">Comfort me — be present &amp; warm</option>
                                    <option value="reflect">Help me reflect — ask gentle questions</option>
                                    <option value="motivate">Motivate me — be encouraging &amp; energetic</option>
                                    <option value="advise">Give advice — practical next steps</option>
                                </select>
                                {responseStyle !== "auto" && (
                                    <p className="mt-0.5 rounded-xl border border-white/8 bg-white/5 px-3 py-2 text-[11px] italic leading-snug text-zinc-400">
                                        {responseStyle === "comfort"  && "\u201cThat sounds really hard. I\u2019m here with you \u2014 take all the time you need.\u201d"}
                                        {responseStyle === "reflect"  && "\u201cWhat do you think that feeling is trying to tell you?\u201d"}
                                        {responseStyle === "motivate" && "\u201cYou\u2019re doing better than you think. One small step is all it takes today.\u201d"}
                                        {responseStyle === "advise"   && "\u201cHere\u2019s what might help: start with the smallest task, just to build momentum.\u201d"}
                                    </p>
                                )}
                                <p className="text-[10px] text-zinc-500">You can always override this in conversation.</p>
                            </label>

                            <p className="text-[11px] text-zinc-500">
                                This only influences how Imotara phrases reflections (warmth, directness, pacing).
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* GAP-12: Teen Mode toggle */}
            <div className="mt-4 flex items-center justify-between rounded-xl border border-violet-500/20 bg-sky-500/6 px-4 py-3">
                <div>
                    <p className="text-sm font-medium text-violet-200">Teen Insights Mode</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">Shows age-appropriate reflections with peer-supportive language and enhanced safety filters.</p>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={teenMode}
                    onClick={() => setTeenMode((v) => !v)}
                    className={`relative ms-4 inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${teenMode ? "bg-sky-500" : "bg-zinc-600"}`}
                >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${teenMode ? "translate-x-4" : "translate-x-0"}`} />
                </button>
            </div>

            {/* Child-safe mode — gated: Family/EDU/Enterprise */}
            <div className={`mt-3 flex items-center justify-between rounded-xl border px-4 py-3 ${childSafeModeGate.allowed ? "border-emerald-500/20 bg-emerald-500/6" : "border-white/8 bg-white/3 opacity-60"}`}>
                <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-200">Child-safe Mode</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">Applies strict content filters — removes adult themes, violence, and scary content from all reflections.</p>
                    {childSafeModeGate.nudge && (
                        <p className="mt-0.5 text-[10px] text-amber-400">{childSafeModeGate.reason ?? "Requires Family, EDU, or Enterprise plan."}</p>
                    )}
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={childSafeMode}
                    disabled={!childSafeModeGate.allowed}
                    onClick={() => childSafeModeGate.allowed && setChildSafeMode((v) => !v)}
                    className={`relative ms-4 inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${childSafeMode && childSafeModeGate.allowed ? "bg-emerald-500" : "bg-zinc-600"} disabled:cursor-not-allowed`}
                >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${childSafeMode && childSafeModeGate.allowed ? "translate-x-4" : "translate-x-0"}`} />
                </button>
            </div>

            <p className="mt-3 text-[11px] text-zinc-500">Stored only in this browser. Reset clears it.</p>

            </>)}
        </section>
    );
}

// ===== Existing helpers =====

function formatINRFromPaise(paise: number) {
    const rupees = paise / 100;
    try {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(rupees);
    } catch {
        return `₹${Math.round(rupees)}`;
    }
}

function loadRazorpayScript(): Promise<boolean> {
    if (typeof window === "undefined") return Promise.resolve(false);
    if (window.Razorpay) return Promise.resolve(true);

    return new Promise((resolve) => {
        const existing = document.querySelector(
            'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
        ) as HTMLScriptElement | null;

        if (existing) {
            existing.addEventListener("load", () => resolve(true));
            existing.addEventListener("error", () => resolve(false));
            return;
        }

        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });
}

// ── DataDashboard sub-component ───────────────────────────────────────────────
function DataDashboard({ getStorageSummary }: { getStorageSummary: () => { historyCount: number; chatCount: number; reflectionCount: number; totalKB: number } }) {
    const [summary, setSummary] = useState<ReturnType<typeof getStorageSummary> | null>(null);
    const [clearing, setClearing] = useState(false);
    const [clearDays, setClearDays] = useState<30 | 60 | 90>(30);
    const [clearMsg, setClearMsg] = useState<string | null>(null);
    const [dataOpen, toggleDataOpen] = useSectionOpen("data-on-device", false);

    useEffect(() => { setSummary(getStorageSummary()); }, [getStorageSummary]);

    function autoClear() {
        if (!confirm(`Delete emotion history older than ${clearDays} days?`)) return;
        setClearing(true);
        try {
            const raw = localStorage.getItem("imotara:history:v1");
            if (raw) {
                const all = JSON.parse(raw) as any[];
                const cutoff = Date.now() - clearDays * 86_400_000;
                const kept = all.filter((r) => r.createdAt >= cutoff);
                localStorage.setItem("imotara:history:v1", JSON.stringify(kept));
                setClearMsg(`Removed ${all.length - kept.length} entries older than ${clearDays} days.`);
                setSummary(getStorageSummary());
            }
        } catch { setClearMsg("Could not clear — storage may be restricted."); }
        setClearing(false);
    }

    return (
        <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
            <SectionToggleHeader title="Data on this device" open={dataOpen} onToggle={toggleDataOpen} />
            {dataOpen && (<>
            <p className="mt-1 text-xs leading-6 text-zinc-400">A quick summary of what Imotara stores locally in your browser.</p>

            {summary && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                    {[
                        { label: "Emotion entries", value: summary.historyCount },
                        { label: "Chat messages",   value: summary.chatCount },
                        { label: "Reflections",     value: summary.reflectionCount },
                    ].map(({ label, value }) => (
                        <div key={label} className="rounded-xl border border-white/8 bg-white/5 px-3 py-2 text-center">
                            <p className="text-lg font-semibold text-zinc-100 tabular-nums">{value}</p>
                            <p className="text-[10px] text-zinc-500">{label}</p>
                        </div>
                    ))}
                </div>
            )}
            {summary && (
                <p className="mt-2 text-[11px] text-zinc-600">
                    Approx. {summary.totalKB} KB used in localStorage
                </p>
            )}

            {/* Auto-clear */}
            <div className="mt-4 rounded-xl border border-white/8 bg-white/5 px-3 py-3">
                <p className="text-xs font-medium text-zinc-300">Auto-clear old history</p>
                <p className="mt-0.5 text-[11px] text-zinc-500">Remove emotion entries older than a chosen number of days. Chat and reflections are not affected.</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <div className="flex flex-wrap gap-2">
                        {([30, 60, 90] as const).map((d) => (
                            <button
                                key={d}
                                type="button"
                                onClick={() => setClearDays(d)}
                                className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${clearDays === d ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}
                            >
                                {d}d
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={autoClear}
                        disabled={clearing}
                        className="rounded-full border border-red-400/25 bg-red-500/10 px-3 py-1 text-xs text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                    >
                        {clearing ? "Clearing…" : `Clear older than ${clearDays} days`}
                    </button>
                </div>
                {clearMsg && <p className="mt-1.5 text-[11px] text-emerald-400">{clearMsg}</p>}
            </div>
            </>)}
        </section>
    );
}

const ACCENT_OPTIONS: { value: Accent; label: string; color: string; gradient?: string }[] = [
    { value: "twilight", label: "Twilight", color: "#6366f1", gradient: "linear-gradient(to right, #6366f1, #0ea5e9, #34d399)" },
    { value: "indigo",   label: "Indigo",   color: "#6366f1" },
    { value: "teal",     label: "Teal",     color: "#14b8a6" },
    { value: "rose",     label: "Rose",     color: "#f43f5e" },
    { value: "amber",    label: "Amber",    color: "#f59e0b" },
    { value: "emerald",  label: "Emerald",  color: "#10b981" },
];

const FONT_OPTIONS: { value: FontSize; label: string }[] = [
    { value: "sm", label: "Small" },
    { value: "md", label: "Medium" },
    { value: "lg", label: "Large" },
];

const HISTORY_KEY = "imotara:history:v1";
const CHAT_STORAGE = "imotara.chat.v1";
const REFLECTIONS_KEY = "imotara.reflections.v1";

function getStorageSummary() {
    if (typeof window === "undefined") return { historyCount: 0, chatCount: 0, reflectionCount: 0, totalKB: 0 };
    let historyCount = 0, chatCount = 0, reflectionCount = 0, totalBytes = 0;
    try {
        const h = localStorage.getItem(HISTORY_KEY);
        if (h) { historyCount = (JSON.parse(h) as any[]).filter((r) => !r.deleted).length; totalBytes += h.length; }
    } catch { /* ignore */ }
    try {
        const c = localStorage.getItem(CHAT_STORAGE);
        if (c) {
            const threads = JSON.parse(c)?.threads ?? [];
            chatCount = threads.reduce((s: number, t: any) => s + (t.messages?.length ?? 0), 0);
            totalBytes += c.length;
        }
    } catch { /* ignore */ }
    try {
        const r = localStorage.getItem(REFLECTIONS_KEY);
        if (r) { reflectionCount = (JSON.parse(r) as any[]).length; totalBytes += r.length; }
    } catch { /* ignore */ }
    return { historyCount, chatCount, reflectionCount, totalKB: Math.round(totalBytes / 1024) };
}

export default function SettingsPage() {
    const { mode } = useAnalysisConsent();
    const { accent, setAccent, fontSize, setFontSize, colorMode, themePref, setThemePref } = useAppearance();

    // The companion's chosen name, for the few strings on this page where the
    // COMPANION is the subject. ToneAndContextTile owns the editable fields but
    // is a SIBLING component, so its compName/compEnabled are not in scope here
    // — this reads the saved profile with this file's own helpers and follows
    // the same "imotara:profile-updated" event the chat header uses, so editing
    // the name in the tile above updates the label below without a reload.
    // ⚠️ Brand strings ("Imotara Connect", the page title) are NOT this.
    const [companionDisplayName, setCompanionDisplayName] = useState<string | null>(null);
    useEffect(() => {
        const sync = (p: ImotaraProfileV1 | null) => {
            const c = p?.companion;
            setCompanionDisplayName(c?.enabled && c.name?.trim() ? c.name.trim() : null);
        };
        sync(safeParseProfile(localStorage.getItem(PROFILE_STORAGE_KEY)));
        const handler = (e: Event) => sync((e as CustomEvent).detail as ImotaraProfileV1 | null);
        window.addEventListener("imotara:profile-updated", handler);
        return () => window.removeEventListener("imotara:profile-updated", handler);
    }, []);

    // ── Supabase session (nullable — local-only users have no session) ─────────
    const [sbEmail, setSbEmail] = useState<string | null>(null);
    const [signingOut, setSigningOut] = useState(false);
    const [signingIn, setSigningIn] = useState(false);
    const [emailPasswordHref, setEmailPasswordHref] = useState("/login");

    useEffect(() => {
        // 🔴 Same fix as the copy above: a one-shot getSession() left this tile
        // showing "Signed in as …" after a sign-out, until the page was
        // reloaded. Subscribe, don't sample once.
        let cancelled = false;
        let sub: { unsubscribe: () => void } | null = null;
        (async () => {
            try {
                const { createBrowserClient } = await import("@supabase/ssr");
                const sb = createBrowserClient(
                    process.env.NEXT_PUBLIC_SUPABASE_URL!,
                    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
                );
                const { data: { session } } = await sb.auth.getSession();
                if (!cancelled) setSbEmail(session?.user?.email ?? null);

                const { data } = sb.auth.onAuthStateChange((_event, s) => {
                    setSbEmail(s?.user?.email ?? null);
                });
                if (cancelled) data.subscription.unsubscribe();
                else sub = data.subscription;
            } catch { /* not signed in or env not set */ }
        })();

        const rawRedirect = new URLSearchParams(window.location.search).get("redirect") ?? "";
        const target = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : "/chat"; // owner 20 Dec: signed in from Settings ⇒ chat
        setEmailPasswordHref(`/login?redirect=${encodeURIComponent(target)}`);

        return () => { cancelled = true; sub?.unsubscribe(); };
    }, []);

    async function handleSignIn() {
        if (signingIn) return;
        setSigningIn(true);
        try {
            const { createBrowserClient } = await import("@supabase/ssr");
            const rawRedirect = new URLSearchParams(window.location.search).get("redirect") ?? "";
            const target = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : "/chat"; // owner 20 Dec: signed in from Settings ⇒ chat
            // #134: one panel for every way in (Google keeps its account chooser there).
            openSignIn(target);
        } finally { setSigningIn(false); }
    }

    async function handleSignOut() {
        if (signingOut) return;
        setSigningOut(true);
        try {
            const { createBrowserClient } = await import("@supabase/ssr");
            const sb = createBrowserClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
            );
            await sb.auth.signOut();
            setCloudBackupOn(false); setCloudBackup(false); // #94: backup belongs to the signed-in user
            setSbEmail(null);
        } catch { /* ignore */ } finally {
            setSigningOut(false);
        }
    }

    // ── Feature gates ─────────────────────────────────────────────────────────
    const ttsAdvancedGate     = useFeatureGate("TTS_ADVANCED");
    const searchModeGate      = useFeatureGate("SEARCH_MODE");
    const replyCadenceGate    = useFeatureGate("REPLY_CADENCE");
    const companionLetterGate = useFeatureGate("COMPANION_LETTER");
    const growthArcGate       = useFeatureGate("GROWTH_ARC");
    const multiProfileGate    = useFeatureGate("MULTI_PROFILE");

    // Letter archive — loaded on mount
    type LetterEntry = { id: string; generatedAt: number; body: string; companionName: string; reaction?: string; reply?: string; replyAt?: number };
    const [letterArchive, setLetterArchive] = useState<LetterEntry[]>([]);
    const [expandedLetterId, setExpandedLetterId] = useState<string | null>(null);
    const [letterReplyDraft, setLetterReplyDraft] = useState<Record<string, string>>({});
    const [speakingLetterId, setSpeakingLetterId] = useState<string | null>(null);
    const ttsRef = useRef<SpeechSynthesisUtterance | null>(null);

    useEffect(() => {
        try {
            const raw = localStorage.getItem("imotara.companion_letters.archive.v1");
            if (raw) {
                const parsed: LetterEntry[] = JSON.parse(raw);
                setLetterArchive([...parsed].reverse()); // newest first
            } else {
                // Migrate legacy single letter
                const legacyRaw = localStorage.getItem("imotara.companion_letter.v1");
                if (legacyRaw) setLetterArchive([JSON.parse(legacyRaw)]);
            }
        } catch {}
     
    }, []);

    const updateLetterInState = useCallback((id: string, patch: Partial<LetterEntry>) => {
        setLetterArchive((prev) => prev.map((l) => l.id === id ? { ...l, ...patch } : l));
        try {
            const raw = localStorage.getItem("imotara.companion_letters.archive.v1");
            const archive: LetterEntry[] = raw ? JSON.parse(raw) : [];
            const updated = archive.map((l) => l.id === id ? { ...l, ...patch } : l);
            localStorage.setItem("imotara.companion_letters.archive.v1", JSON.stringify(updated));
        } catch {}
    }, []);

    function handleLetterTTS(letter: LetterEntry) {
        if (speakingLetterId === letter.id) {
            window.speechSynthesis.cancel();
            setSpeakingLetterId(null);
            return;
        }
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(letter.body);
        utt.lang = "en-US";
        utt.rate = 0.95;
        utt.onend = () => setSpeakingLetterId(null);
        utt.onerror = () => setSpeakingLetterId(null);
        ttsRef.current = utt;
        window.speechSynthesis.speak(utt);
        setSpeakingLetterId(letter.id);
    }

    const LETTER_EMOJIS = ["❤️", "🥰", "💕", "💜", "💛", "🌟", "✨", "🫂", "🙏", "🕊️"];

    // ─────────────────────────────────────────────────────────────────────────

    // Cross-device chat link key (optional)
    const [linkKey, setLinkKey] = useState("");
    const [linkKeyStatus, setLinkKeyStatus] = useState<string | null>(null);

    function saveLinkKey() {
        const next = (linkKey ?? "").trim();
        try {
            if (!next) {
                localStorage.removeItem(CHAT_LINK_KEY);
                setLinkKey("");
                setLinkKeyStatus("Link Key cleared.");
                return;
            }
            // keep reasonably short (server also sanitizes)
            const safe = next.slice(0, 80);
            localStorage.setItem(CHAT_LINK_KEY, safe);
            setLinkKey(safe);
            setLinkKeyStatus("Link Key saved on this device.");
        } catch {
            setLinkKeyStatus("Could not save Link Key (storage blocked).");
        }
    }

    function clearLinkKey() {
        try {
            localStorage.removeItem(CHAT_LINK_KEY);
        } catch { }
        setLinkKey("");
        setLinkKeyStatus("Link Key cleared.");
    }

    async function copyLinkKey() {
        const v = (linkKey ?? "").trim();
        if (!v) {
            setLinkKeyStatus("Nothing to copy.");
            return;
        }
        try {
            await navigator.clipboard.writeText(v);
            setLinkKeyStatus("Copied.");
        } catch {
            setLinkKeyStatus("Copy failed. You can select and copy manually.");
        }
    }


    // ✅ Hydration-safe: render certain sections only after mount
    const [mounted, setMounted] = useState(false);

    // ─── Browser push notifications ──────────────────────────────────────────
    const [notifPermission, setNotifPermission] = useState<NotificationPermission>("default");
    const [notifSubscribed, setNotifSubscribed] = useState(false);
    const [notifLoading, setNotifLoading] = useState(false);
    const [notifToast, setNotifToast] = useState<string | null>(null);
    const NOTIF_INACTIVITY_KEY = "imotara.notif.inactivityHours.v1";
    const [notifInactivityHours, setNotifInactivityHours] = useState(48);
    useEffect(() => {
        try { const v = parseInt(localStorage.getItem(NOTIF_INACTIVITY_KEY) ?? "48", 10); if ([24, 48, 72, 168].includes(v)) setNotifInactivityHours(v); } catch { /* ignore */ }
    }, []);
    function handleNotifInactivityChange(hours: number) {
        setNotifInactivityHours(hours);
        try { localStorage.setItem(NOTIF_INACTIVITY_KEY, String(hours)); } catch { /* ignore */ }
    }
    const NOTIF_REMINDER_TIME_KEY = "imotara.notif.reminderTime.v1";
    // ⚠️ 20:00, matching the mobile reminder's DEFAULT_HOUR and the server's
    // DEFAULT_REMINDER_HOUR. This used to default to "09:00" while mobile used
    // 20:00 and the cron used 20:00 — three defaults for one idea.
    const [notifReminderTime, setNotifReminderTime] = useState("20:00");
    // Snooze / permanent-off. ⛔ The tier gate is enforced by the API, not here;
    // this only decides which controls to SHOW.
    const [reminderSnoozedUntil, setReminderSnoozedUntil] = useState<string | null>(null);
    const [reminderBusy, setReminderBusy] = useState(false);

    async function callReminderApi(action: "snooze" | "disable" | "resume", days?: 3 | 5) {
        setReminderBusy(true);
        try {
            const res = await fetch("/api/reminders/snooze", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action, days }),
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok) {
                setReminderSnoozedUntil(action === "snooze" ? (json.until ?? null) : null);
            }
        } catch { /* best-effort */ } finally {
            setReminderBusy(false);
        }
    }
    useEffect(() => {
        try { const v = localStorage.getItem(NOTIF_REMINDER_TIME_KEY); if (v) setNotifReminderTime(v); } catch { /* ignore */ }
    }, []);
    function handleNotifReminderTimeChange(val: string) {
        setNotifReminderTime(val);
        try { localStorage.setItem(NOTIF_REMINDER_TIME_KEY, val); } catch { /* ignore */ }
        // ⛔ This used to stop at localStorage. The daily check-in is a SERVER
        // push, so a time kept only on the device changed nothing at all —
        // the control looked like it worked and did not. Same family as the
        // setup-≠-outcome trap recorded for the voice settings.
        const hour = Number.parseInt(String(val).slice(0, 2), 10);
        if (Number.isInteger(hour) && hour >= 0 && hour <= 23) {
            void reminderAuthHeaders().then((who) => fetch("/api/profile/sync", { // #16 A: guests too
                method: "POST",
                body: JSON.stringify({ user: { reminderHour: hour } }),
                headers: { "Content-Type": "application/json", ...who },
            })).catch(() => {}); // best-effort; the local value still stands
        }
    }

    useEffect(() => {
        if (typeof window === "undefined" || !("Notification" in window)) return;
        setNotifPermission(Notification.permission);
        // Check if already subscribed
        navigator.serviceWorker?.ready.then((reg) =>
            reg.pushManager.getSubscription().then((sub) => setNotifSubscribed(!!sub))
        ).catch(() => {});
    }, []);

    async function enableNotifications() {
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
        setNotifLoading(true);
        try {
            const permission = await Notification.requestPermission();
            setNotifPermission(permission);
            if (permission !== "granted") return;

            const reg = await navigator.serviceWorker.ready;
            const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
            if (!vapidKey) { console.warn("[push] NEXT_PUBLIC_VAPID_PUBLIC_KEY not set"); return; }

            const sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: vapidKey,
            });

            const pushRes = await fetch("/api/push/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...(await reminderAuthHeaders()) },
                // ⚠️ timeZone rides along with the subscription so the server
                // knows what hour it is where this person actually is. Without
                // it the daily check-in falls back to 20:00 UTC — 01:30 in
                // India — for anyone who never opens this page again.
                body: JSON.stringify({ ...sub.toJSON(), timeZone: resolveTimeZone() }),
            });
            if (pushRes.ok) {
                setNotifSubscribed(true);
            } else {
                console.error("[push] subscribe failed: server returned", pushRes.status);
                setNotifToast("Could not save notification subscription — please try again");
                window.setTimeout(() => setNotifToast(null), 3000);
            }
        } catch (e) {
            console.error("[push] subscribe failed:", e);
        } finally {
            setNotifLoading(false);
        }
    }

    async function disableNotifications() {
        setNotifLoading(true);
        try {
            if ("serviceWorker" in navigator) {
                const reg = await navigator.serviceWorker.ready;
                const sub = await reg.pushManager.getSubscription();
                if (sub) await sub.unsubscribe();
            }
            await fetch("/api/push/subscribe", { method: "DELETE", headers: await reminderAuthHeaders() });
            setNotifSubscribed(false);
        } catch (e) {
            console.error("[push] unsubscribe failed:", e);
        } finally {
            setNotifLoading(false);
        }
    }

    const consentLabel =
        mode === "allow-remote"
            ? "Remote analysis allowed"
            : mode === "auto"
                ? "Auto (smart routing)"
                : "On-device only (local analysis)";

    const consentBadgeClass =
        mode === "allow-remote"
            ? "border-emerald-300/70 bg-emerald-500/10 text-emerald-200"
            : mode === "auto"
                ? "border-violet-300/70 bg-sky-500/10 text-violet-200"
                : "border-zinc-400/70 bg-zinc-900/40 text-zinc-100";

    const [busy, setBusy] = useState<"chat" | "history" | "all" | null>(null);
    const [status, setStatus] = useState<string | null>(null);

    // Donations (web)
    const [donating, setDonating] = useState(false);
    const [donateStatus, setDonateStatus] = useState<string | null>(null);

    // Razorpay script readiness (prevents "nothing happened" + spam clicks)
    const [rzLoading, setRzLoading] = useState(false);
    const [rzReady, setRzReady] = useState(false);

    // Licensing (web)
    // 🔴 READS THE SHARED STORE. This page used to keep its own `lic` state and
    // its own fetch — an eighth independent copy alongside every useLicense()
    // call site. On 2026-10-01 that produced the header showing "Plus" and this
    // card showing "Free" simultaneously. One store, one answer.
    const licSnap = useSyncExternalStore(
        subscribeLicenseStore, getLicenseSnapshot, getLicenseServerSnapshot,
    );
    const lic = licSnap.data as LicenseStatusResponse | null;
    const licLoading = licSnap.refreshing;

    // Recent donations (web)
    const [donLoading, setDonLoading] = useState(false);
    const [donations, setDonations] = useState<any[]>([]);

    // Companion memories (web)
    type MemoryRow = { id: string; type: string; key: string; value: string; confidence: number; updated_at: string };
    const [memories, setMemories] = useState<MemoryRow[]>([]);
    const [memoriesLoading, setMemoriesLoading] = useState(false);
    const [memoriesDeletingId, setMemoriesDeletingId] = useState<string | null>(null);

    async function loadMemories() {
        setMemoriesLoading(true);
        try {
            const res = await fetch("/api/memory");
            if (res.ok) {
                const json = await res.json();
                setMemories(json.memories ?? []);
            }
        } catch { }
        setMemoriesLoading(false);
    }

    async function deleteMemory(id: string) {
        setMemoriesDeletingId(id);
        try {
            await fetch(`/api/memory?id=${encodeURIComponent(id)}`, { method: "DELETE" });
            setMemories((prev) => prev.filter((m) => m.id !== id));
        } catch { }
        setMemoriesDeletingId(null);
    }

    // NF-3: Family snapshot share
    const [familySnapUrl, setFamilySnapUrl] = useState<string | null>(null);
    const [familySnapCopied, setFamilySnapCopied] = useState(false);

    function generateFamilySnapshot() {
        try {
            const EMOTION_MAP: Record<string, string> = {
                joy: "joy", happiness: "joy", happy: "joy", gratitude: "gratitude", hopeful: "hopeful",
                sadness: "sadness", sad: "sadness", grief: "grief", loss: "grief",
                anxiety: "anxiety", anxious: "anxiety", stressed: "stressed", stress: "stressed",
                anger: "anger", angry: "anger", fear: "fear", confused: "confused",
                lonely: "lonely", surprise: "surprise", neutral: "neutral",
            };
            const rawHistory: any[] = (() => {
                try { return JSON.parse(localStorage.getItem("imotara:history:v1") ?? "[]"); } catch { return []; }
            })();
            // Build 7-day emotion array
            const now = Date.now();
            const week: string[] = Array.from({ length: 7 }, (_, i) => {
                const dayStart = now - (6 - i) * 86_400_000;
                const dayEnd = dayStart + 86_400_000;
                const dayMsgs = rawHistory.filter((m: any) => m.timestamp >= dayStart && m.timestamp < dayEnd && m.from === "user");
                const withEmotion = dayMsgs.find((m: any) => m.emotion || m.moodHint);
                const raw = withEmotion?.emotion ?? withEmotion?.moodHint ?? "neutral";
                return EMOTION_MAP[raw.toLowerCase()] ?? "neutral";
            });
            const freq: Record<string, number> = {};
            for (const e of week) freq[e] = (freq[e] ?? 0) + 1;
            const dominant = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "neutral";
            const challengeRaw: any = (() => {
                try { return JSON.parse(localStorage.getItem("imotara.challenge30.v1") ?? "{}"); } catch { return {}; }
            })();
            const reflectionDays = Array.isArray(challengeRaw.completedDays) ? challengeRaw.completedDays.filter((d: number) => d < 7).length : 0;
            const profile: any = (() => {
                try { return JSON.parse(localStorage.getItem("imotara.profile.v1") ?? "{}"); } catch { return {}; }
            })();
            const snap = {
                displayName: profile?.user?.name || "",
                week,
                dominant,
                reflectionDays,
                generatedAt: new Date().toISOString().slice(0, 10),
            };
            const encoded = btoa(encodeURIComponent(JSON.stringify(snap)));
            const url = `${window.location.origin}/family/view?snap=${encoded}`;
            setFamilySnapUrl(url);
            setFamilySnapCopied(false);
        } catch { /* ignore */ }
    }

    async function copyFamilySnapUrl() {
        if (!familySnapUrl) return;
        try {
            await navigator.clipboard.writeText(familySnapUrl);
            setFamilySnapCopied(true);
            setTimeout(() => setFamilySnapCopied(false), 2500);
        } catch { /* ignore */ }
    }

    const licenseMode = useMemo(() => {
        // This is a PUBLIC env var and is safe to display.
        return process.env.NEXT_PUBLIC_IMOTARA_LICENSE_MODE || "off";
    }, []);

    // #38 (24 Nov 2026): the visitor's own country band, same as /donate — the server
    // charges by band, so a fixed ₹ ladder here showed one amount and charged another.
    const DONATION_PRESETS = useDonationPresets();

    async function handleClearChat() {
        if (typeof window === "undefined") return;

        const ok = window.confirm(
            "Clear all chat conversations on this device? This cannot be undone."
        );
        if (!ok) return;

        try {
            setBusy("chat");
            setStatus(null);
            window.localStorage.removeItem(CHAT_STORAGE_KEY);
            setStatus("Chat conversations cleared on this device.");
        } catch (err) {
            console.error("[imotara] failed to clear chat conversations:", err);
            setStatus("Something went wrong while clearing chat.");
        } finally {
            setBusy(null);
        }
    }

    async function handleClearHistory() {
        const ok =
            typeof window !== "undefined"
                ? window.confirm(
                    "Clear all emotion history on this device? This cannot be undone."
                )
                : true;
        if (!ok) return;

        try {
            setBusy("history");
            setStatus(null);
            await saveHistory([]);
            setStatus("Emotion history cleared on this device.");
        } catch (err) {
            console.error("[imotara] failed to clear emotion history:", err);
            setStatus("Something went wrong while clearing emotion history.");
        } finally {
            setBusy(null);
        }
    }

    async function handleClearAll() {
        if (typeof window === "undefined") return;

        const ok = window.confirm(
            "Clear ALL local Imotara data (chat + emotion history) on this device? This cannot be undone."
        );
        if (!ok) return;

        try {
            setBusy("all");
            setStatus(null);
            window.localStorage.removeItem(CHAT_STORAGE_KEY);
            await saveHistory([]);
            setStatus(
                "All local Imotara data (chat + emotion history) cleared on this device."
            );
        } catch (err) {
            console.error("[imotara] failed to clear all local data:", err);
            setStatus("Something went wrong while clearing local data.");
        } finally {
            setBusy(null);
        }
    }

    // ─── Export Data (JSON) ──────────────────────────────────────────────────
    const [exportBusy, setExportBusy] = useState(false);

    async function handleExportData() {
        if (exportBusy) return;
        setExportBusy(true);
        try {
            const rawHistory: unknown[] = (() => {
                try { return JSON.parse(localStorage.getItem("imotara:history:v1") ?? "[]"); } catch { return []; }
            })();
            const payload = {
                exportedAt: new Date().toISOString(),
                appVersion: typeof window !== "undefined"
                    ? (document.querySelector("meta[name='app-version']")?.getAttribute("content") ?? "web")
                    : "web",
                messages: rawHistory,
            };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `imotara-export-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            setStatus("Export failed. Please try again.");
        } finally {
            setExportBusy(false);
        }
    }

    // ─── Remote History Sync ─────────────────────────────────────────────────
    const [syncBusy, setSyncBusy] = useState(false);
    const [syncMsg, setSyncMsg] = useState<string | null>(null);
    // #94 (owner, 14 Nov 2026): cloud backup is OPT-IN, free for every
    // signed-in user. Off until the user switches it on — one source of truth
    // in lib/imotara/cloudBackup.
    const [cloudBackup, setCloudBackup] = useState(false);
    useEffect(() => { setCloudBackup(isCloudBackupOn()); }, []);
    function toggleCloudBackup(on: boolean) {
        setCloudBackupOn(on);
        setCloudBackup(on);
        setSyncMsg(on
            ? "Cloud backup is on — new chats are copied to Imotara's secure cloud."
            : "Cloud backup is off — new chats stay only in this browser. Copies already in the cloud are kept; you can delete them under Privacy.");
    }

    async function handleSyncNow() {
        if (syncBusy) return;
        if (!isCloudBackupOn()) {
            setSyncMsg("Turn cloud backup on first.");
            return;
        }
        setSyncBusy(true);
        setSyncMsg(null);
        try {
            const rawHistory: unknown[] = (() => {
                try { return JSON.parse(localStorage.getItem("imotara:history:v1") ?? "[]"); } catch { return []; }
            })();
            const res = await fetch("/api/history/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    clientSince: 0,
                    clientChanges: rawHistory,
                }),
            });
            if (res.status === 401) {
                setSyncMsg("Sign in to sync your history across devices.");
                return;
            }
            if (!res.ok) {
                setSyncMsg("Sync failed — please try again.");
                return;
            }
            const json = await res.json();
            const serverChanges: unknown[] = Array.isArray(json?.serverChanges) ? json.serverChanges : [];
            setSyncMsg(serverChanges.length > 0
                ? `Sync complete — ${serverChanges.length} new record${serverChanges.length !== 1 ? "s" : ""} from the cloud.`
                : "Sync complete — you are up to date.");
        } catch {
            setSyncMsg("Sync failed — check your connection.");
        } finally {
            setSyncBusy(false);
        }
    }

    // ─── H-1: Haptic intensity picker (off / light / strong) ─────────────────
    const HAPTIC_INTENSITY_KEY = "imotara.haptic.intensity.v1";
    const HAPTIC_ENABLED_KEY_LEGACY = "imotara.haptic.enabled.v1";
    const [hapticIntensity, setHapticIntensity] = useState<"off" | "light" | "strong">("light");
    useEffect(() => {
        try {
            const v = localStorage.getItem(HAPTIC_INTENSITY_KEY);
            if (v === "off" || v === "light" || v === "strong") { setHapticIntensity(v); return; }
            // Migrate legacy boolean key
            if (localStorage.getItem(HAPTIC_ENABLED_KEY_LEGACY) === "0") setHapticIntensity("off");
        } catch { /* ignore */ }
    }, []);
    function handleHapticIntensityChange(val: "off" | "light" | "strong") {
        setHapticIntensity(val);
        try { localStorage.setItem(HAPTIC_INTENSITY_KEY, val); } catch { /* ignore */ }
    }

    // ─── C-2: Reduced motion toggle ──────────────────────────────────────────
    const REDUCED_MOTION_KEY = "imotara.reduced.motion.v1";
    const [reducedMotion, setReducedMotion] = useState(false);
    useEffect(() => {
        try { setReducedMotion(localStorage.getItem(REDUCED_MOTION_KEY) === "1"); } catch { /* ignore */ }
    }, []);
    function handleReducedMotionToggle(val: boolean) {
        setReducedMotion(val);
        try { localStorage.setItem(REDUCED_MOTION_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── C-3: Show timestamps toggle ─────────────────────────────────────────
    const SHOW_TIMESTAMPS_KEY = "imotara.chat.showTimestamps.v1";
    const [showTimestamps, setShowTimestamps] = useState(false);
    useEffect(() => {
        try { setShowTimestamps(localStorage.getItem(SHOW_TIMESTAMPS_KEY) === "1"); } catch { /* ignore */ }
    }, []);
    function handleShowTimestampsToggle(val: boolean) {
        setShowTimestamps(val);
        try { localStorage.setItem(SHOW_TIMESTAMPS_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── H-3: TTS rate + pitch ───────────────────────────────────────────────
    const TTS_RATE_KEY = "imotara.tts.rate.v1";
    const TTS_PITCH_KEY = "imotara.tts.pitch.v1";
    const [ttsRate, setTtsRate] = useState(0.95);
    const [ttsPitch, setTtsPitch] = useState(1.0);
    useEffect(() => {
        try {
            const r = parseFloat(localStorage.getItem(TTS_RATE_KEY) ?? "0.95");
            const p = parseFloat(localStorage.getItem(TTS_PITCH_KEY) ?? "1.0");
            if (isFinite(r)) setTtsRate(r);
            if (isFinite(p)) setTtsPitch(p);
        } catch { /* ignore */ }
    }, []);
    function handleTtsRateChange(val: number) {
        const v = Math.round(val * 20) / 20; // snap to 0.05 steps
        setTtsRate(v);
        try { localStorage.setItem(TTS_RATE_KEY, String(v)); } catch { /* ignore */ }
    }
    function handleTtsPitchChange(val: number) {
        const v = Math.round(val * 20) / 20;
        setTtsPitch(v);
        try { localStorage.setItem(TTS_PITCH_KEY, String(v)); } catch { /* ignore */ }
    }

    // ─── Mindset Analysis Toggles ────────────────────────────────────────────
    const MINDSET_PREFS_KEY = "imotara:mindset.analysis.prefs.v1";
    type MindsetPrefs = { today: boolean; week7: boolean; days30: boolean; allTime: boolean };
    const [mindsetPrefs, setMindsetPrefs] = useState<MindsetPrefs>({ today: false, week7: false, days30: false, allTime: false });
    useEffect(() => {
        try {
            const raw = localStorage.getItem(MINDSET_PREFS_KEY);
            if (raw) setMindsetPrefs((p) => ({ ...p, ...JSON.parse(raw) }));
        } catch { /* ignore */ }
    }, []);
    function handleMindsetToggle(key: keyof MindsetPrefs) {
        const next = { ...mindsetPrefs, [key]: !mindsetPrefs[key] };
        setMindsetPrefs(next);
        try {
            localStorage.setItem(MINDSET_PREFS_KEY, JSON.stringify(next));
            // Notify the History page (same-tab SPA — storage event only fires cross-tab)
            window.dispatchEvent(new CustomEvent("imotara:mindsetPrefsChanged"));
        } catch { /* ignore */ }
    }

    // ─── G-4: Grow nudge permanent dismiss ───────────────────────────────────
    const GROW_NUDGE_PERM_KEY = "imotara.grow.nudge.perm.v1";
    const [growNudgePerm, setGrowNudgePerm] = useState(false);
    useEffect(() => {
        try { setGrowNudgePerm(localStorage.getItem(GROW_NUDGE_PERM_KEY) === "1"); } catch { /* ignore */ }
    }, []);
    function handleGrowNudgePermToggle(val: boolean) {
        setGrowNudgePerm(val);
        try { localStorage.setItem(GROW_NUDGE_PERM_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Sentiment seed chips ─────────────────────────────────────────────────
    const SENTIMENT_CHIPS_KEY = "imotara.sentiment.chips.enabled.v1";
    const [sentimentChipsEnabled, setSentimentChipsEnabled] = useState(true);
    useEffect(() => {
        try { setSentimentChipsEnabled(localStorage.getItem(SENTIMENT_CHIPS_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleSentimentChipsToggle(val: boolean) {
        setSentimentChipsEnabled(val);
        try { localStorage.setItem(SENTIMENT_CHIPS_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Weekly mood recap banner ─────────────────────────────────────────────
    const WEEKLY_RECAP_KEY = "imotara.weekly.recap.enabled.v1";
    const [weeklyRecapEnabled, setWeeklyRecapEnabled] = useState(true);
    useEffect(() => {
        try { setWeeklyRecapEnabled(localStorage.getItem(WEEKLY_RECAP_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleWeeklyRecapToggle(val: boolean) {
        setWeeklyRecapEnabled(val);
        try { localStorage.setItem(WEEKLY_RECAP_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Daily check-in capsule ───────────────────────────────────────────────
    const DAILY_CHECKIN_SHOW_KEY = "imotara.daily.checkin.show.v1";
    const [dailyCheckinShow, setDailyCheckinShow] = useState(true);
    useEffect(() => {
        try { setDailyCheckinShow(localStorage.getItem(DAILY_CHECKIN_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleDailyCheckinShowToggle(val: boolean) {
        setDailyCheckinShow(val);
        try { localStorage.setItem(DAILY_CHECKIN_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Collective pulse capsule ─────────────────────────────────────────────
    const COLLECTIVE_PULSE_SHOW_KEY = "imotara.collective.pulse.show.v1";
    const [collectivePulseShow, setCollectivePulseShow] = useState(true);
    useEffect(() => {
        try { setCollectivePulseShow(localStorage.getItem(COLLECTIVE_PULSE_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleCollectivePulseShowToggle(val: boolean) {
        setCollectivePulseShow(val);
        try { localStorage.setItem(COLLECTIVE_PULSE_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Milestone capsule ────────────────────────────────────────────────────
    const MILESTONE_SHOW_KEY = "imotara.milestone.show.v1";
    const [milestoneShow, setMilestoneShow] = useState(true);
    useEffect(() => {
        try { setMilestoneShow(localStorage.getItem(MILESTONE_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleMilestoneShowToggle(val: boolean) {
        setMilestoneShow(val);
        try { localStorage.setItem(MILESTONE_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Return greeting on/off ───────────────────────────────────────────────
    const RETURN_GREETING_SHOW_KEY = "imotara.return.greeting.show.v1";
    const [returnGreetingShow, setReturnGreetingShow] = useState(true);
    useEffect(() => {
        try { setReturnGreetingShow(localStorage.getItem(RETURN_GREETING_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleReturnGreetingShowToggle(val: boolean) {
        setReturnGreetingShow(val);
        try { localStorage.setItem(RETURN_GREETING_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Unsent Letter hint ───────────────────────────────────────────────────
    const UNSENT_HINT_SHOW_KEY = "imotara.unsent.hint.show.v1";
    const [unsentHintShow, setUnsentHintShow] = useState(true);
    useEffect(() => {
        try { setUnsentHintShow(localStorage.getItem(UNSENT_HINT_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleUnsentHintShowToggle(val: boolean) {
        setUnsentHintShow(val);
        try { localStorage.setItem(UNSENT_HINT_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Mood glimpse capsule ─────────────────────────────────────────────────
    const MOOD_GLIMPSE_KEY = "imotara.mood.glimpse.show.v1";
    const [moodGlimpseShow, setMoodGlimpseShow] = useState(true);
    useEffect(() => {
        try { setMoodGlimpseShow(localStorage.getItem(MOOD_GLIMPSE_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleMoodGlimpseShowToggle(val: boolean) {
        setMoodGlimpseShow(val);
        try { localStorage.setItem(MOOD_GLIMPSE_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── 30-day mood chart (web History page) ────────────────────────────────
    const MOOD_CHART_KEY = "imotara.mood.chart.show.v1";
    const [moodChartEnabled, setMoodChartEnabled] = useState(true);
    useEffect(() => {
        try { setMoodChartEnabled(localStorage.getItem(MOOD_CHART_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleMoodChartToggle(val: boolean) {
        setMoodChartEnabled(val);
        try { localStorage.setItem(MOOD_CHART_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Message undo ─────────────────────────────────────────────────────────
    const MESSAGE_UNDO_KEY = "imotara.undo.enabled.v1";
    const [undoEnabled, setUndoEnabled] = useState(true);
    useEffect(() => {
        try { setUndoEnabled(localStorage.getItem(MESSAGE_UNDO_KEY) === "1"); } catch { /* ignore */ }
    }, []);
    function handleUndoEnabledToggle(val: boolean) {
        setUndoEnabled(val);
        try { localStorage.setItem(MESSAGE_UNDO_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Hands-free mode ─────────────────────────────────────────────────────
    const HANDSFREE_KEY = "imotara:handsfree.v1";
    const [handsfree, setHandsfree] = useState(false);
    useEffect(() => {
        try { setHandsfree(localStorage.getItem(HANDSFREE_KEY) === "1"); } catch { /* ignore */ }
    }, []);
    function handleHandsfreeToggle(val: boolean) {
        setHandsfree(val);
        try {
            localStorage.setItem(HANDSFREE_KEY, val ? "1" : "0");
            window.dispatchEvent(new CustomEvent("imotara:handsfreeChanged"));
        } catch { /* ignore */ }
    }

    // ─── A-4: Tone reflection visibility ─────────────────────────────────────
    const TONE_REFLECT_KEY = "imotara.tone.reflection.show.v1";
    const [showToneReflect, setShowToneReflect] = useState(true);
    useEffect(() => {
        try {
            // Migrate from old key (imotara.tone.reflect.show.v1 → imotara.tone.reflection.show.v1)
            const newVal = localStorage.getItem(TONE_REFLECT_KEY);
            if (newVal !== null) { setShowToneReflect(newVal !== "0"); return; }
            const oldVal = localStorage.getItem("imotara.tone.reflect.show.v1");
            if (oldVal !== null) {
                localStorage.setItem(TONE_REFLECT_KEY, oldVal);
                localStorage.removeItem("imotara.tone.reflect.show.v1");
                setShowToneReflect(oldVal !== "0");
            }
        } catch { /* ignore */ }
    }, []);
    function handleToneReflectToggle(val: boolean) {
        setShowToneReflect(val);
        try { localStorage.setItem(TONE_REFLECT_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── P-3: Crisis country override ────────────────────────────────────────
    const CRISIS_COUNTRY_KEY = "imotara.crisis.country.v1";
    const CRISIS_COUNTRIES = [
        { code: "auto", label: "Auto-detect" },
        { code: "IN", label: "India" }, { code: "US", label: "United States" },
        { code: "GB", label: "United Kingdom" }, { code: "AU", label: "Australia" },
        { code: "CA", label: "Canada" }, { code: "JP", label: "Japan" },
        { code: "KR", label: "South Korea" }, { code: "SG", label: "Singapore" },
        { code: "MY", label: "Malaysia" }, { code: "PH", label: "Philippines" },
        { code: "LK", label: "Sri Lanka" }, { code: "PK", label: "Pakistan" },
        { code: "BD", label: "Bangladesh" }, { code: "NZ", label: "New Zealand" },
        { code: "IE", label: "Ireland" }, { code: "DE", label: "Germany" },
        { code: "FR", label: "France" }, { code: "NL", label: "Netherlands" },
    ];
    const [crisisCountry, setCrisisCountry] = useState("auto");
    useEffect(() => {
        try { setCrisisCountry(localStorage.getItem(CRISIS_COUNTRY_KEY) ?? "auto"); } catch { /* ignore */ }
    }, []);
    function handleCrisisCountryChange(code: string) {
        setCrisisCountry(code);
        try { localStorage.setItem(CRISIS_COUNTRY_KEY, code); } catch { /* ignore */ }
    }

    // ─── M-2: Auto-cleanup history ───────────────────────────────────────────
    const AUTO_CLEANUP_KEY = "imotara.history.autoCleanupDays.v1";
    const [autoCleanupDays, setAutoCleanupDays] = useState(0);
    const AUTO_CLEANUP_OPTIONS = [0, 30, 60, 90] as const;
    useEffect(() => {
        try {
            const v = parseInt(localStorage.getItem(AUTO_CLEANUP_KEY) ?? "0", 10);
            setAutoCleanupDays(isFinite(v) ? v : 0);
        } catch { /* ignore */ }
    }, []);
    function handleAutoCleanupChange(days: number) {
        setAutoCleanupDays(days);
        try { localStorage.setItem(AUTO_CLEANUP_KEY, String(days)); } catch { /* ignore */ }
        if (days > 0) {
            try {
                const raw: unknown[] = JSON.parse(localStorage.getItem("imotara:history:v1") ?? "[]");
                const cutoff = Date.now() - days * 86_400_000;
                const kept = (raw as { timestamp?: number }[]).filter((r) => (r.timestamp ?? Date.now()) >= cutoff);
                localStorage.setItem("imotara:history:v1", JSON.stringify(kept));
            } catch { /* ignore */ }
        }
    }

    // ─── O-1: Feature discovery reset ────────────────────────────────────────
    const DISCOVERY_KEY = "imotara.onboarding.discovery.v1";
    const [discoveryResetMsg, setDiscoveryResetMsg] = useState<string | null>(null);
    function handleDiscoveryReset() {
        try { localStorage.removeItem(DISCOVERY_KEY); } catch { /* ignore */ }
        setDiscoveryResetMsg("Discovery cards reset — they will reappear next time you open Chat.");
    }

    // ─── O-1b: Feature discovery cards visibility ────────────────────────────
    const DISCOVERY_ENABLED_KEY = "imotara.onboarding.discovery.enabled.v1";
    const [showDiscoveryCards, setShowDiscoveryCards] = useState(true);
    useEffect(() => {
        try { setShowDiscoveryCards(localStorage.getItem(DISCOVERY_ENABLED_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleDiscoveryCardsToggle(val: boolean) {
        setShowDiscoveryCards(val);
        try { localStorage.setItem(DISCOVERY_ENABLED_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Owner 18 Dec 2026: the chat's short voice guide (first 3 days by default; ✕ or this switch) ──
    const [showGuidance, setShowGuidance] = useState(true);
    useEffect(() => { setShowGuidance(readGuidance()); }, []);
    function handleShowGuidanceToggle(val: boolean) {
        setShowGuidance(val);
        writeGuidance(val);
    }
    // Owner 18 Dec 2026: the status capsule above the mic ("Hide forever" in its ⋮ menu turns this off)
    const [showVoiceStatus, setShowVoiceStatus] = useState(true);
    useEffect(() => { setShowVoiceStatus(readVoiceStatusOn()); }, []);
    function handleShowVoiceStatusToggle(val: boolean) {
        setShowVoiceStatus(val);
        writeVoiceStatus(val);
    }

    // ─── #108: Show Connect in the menu (owner 22 Nov 2026: OFF by default) ──
    const [showConnectTab, setShowConnectTab] = useState(false);
    useEffect(() => { setShowConnectTab(readShowConnect()); }, []);
    function handleShowConnectToggle(val: boolean) {
        setShowConnectTab(val);
        writeShowConnect(val);
    }

    // ─── #335: next step under replies (on by default; the row shows only where the feature is on) ──
    const [nextStepAvailable, setNextStepAvailable] = useState(false);
    const [nextStepOn, setNextStepOn] = useState(true);
    useEffect(() => {
        setNextStepOn(nextStepEnabled());
        void (async () => {
            try {
                // #352: opening Settings never makes a guest identity (peek only).
                const guest = await existingGuestChatToken();
                const r = await fetch("/api/chat-next", { headers: guest ? { "x-imotara-guest-token": guest } : {} });
                setNextStepAvailable(r.ok);
            } catch { /* stays hidden */ }
        })();
    }, []);
    function handleNextStepToggle(val: boolean) {
        setNextStepOn(val);
        setNextStepEnabled(val);
    }

    // ─── O-2: Restart onboarding ─────────────────────────────────────────────
    const ONBOARDING_DONE_KEY = "imotara.onboarding.done.v1";
    const [onboardingResetMsg, setOnboardingResetMsg] = useState<string | null>(null);
    function handleRestartOnboarding() {
        if (!window.confirm("Restart onboarding? Your data, history, and settings are not affected.")) return;
        try {
            localStorage.removeItem(ONBOARDING_DONE_KEY);
            localStorage.removeItem(DISCOVERY_KEY);
        } catch { /* ignore */ }
        setOnboardingResetMsg("Onboarding will appear next time you open Imotara.");
    }

    // ─── O-3: First-message tip reset ────────────────────────────────────────
    const FIRST_MSG_KEY = "imotara.onboarding.firstMsgSeen.v1";
    const [firstMsgResetMsg, setFirstMsgResetMsg] = useState<string | null>(null);
    function handleFirstMsgReset() {
        try { localStorage.removeItem(FIRST_MSG_KEY); } catch { /* ignore */ }
        setFirstMsgResetMsg("Welcome tip reset — it will appear again on your next Chat visit.");
    }

    // ─── U-1: Trial banner permanent dismiss ─────────────────────────────────
    const TRIAL_BANNER_KEY = "imotara.trial.banner.show.v1";
    const [trialBannerPerm, setTrialBannerPerm] = useState(false);
    useEffect(() => {
        try {
            // Migrate from old key (imotara.trial.bannerDismissed.v1 → imotara.trial.banner.show.v1)
            const newVal = localStorage.getItem(TRIAL_BANNER_KEY);
            if (newVal !== null) { setTrialBannerPerm(newVal === "0"); return; }
            const oldVal = localStorage.getItem("imotara.trial.bannerDismissed.v1");
            if (oldVal === "never") {
                localStorage.setItem(TRIAL_BANNER_KEY, "0");
                localStorage.removeItem("imotara.trial.bannerDismissed.v1");
                setTrialBannerPerm(true);
            }
        } catch { /* ignore */ }
    }, []);
    function handleTrialBannerPermToggle(val: boolean) {
        setTrialBannerPerm(val);
        try { localStorage.setItem(TRIAL_BANNER_KEY, val ? "0" : "1"); } catch { /* ignore */ }
    }

    // C-4: Return-greeting threshold
    const RETURN_GREETING_KEY = "imotara.return.greeting.hours.v1";
    const [returnGreetingHours, setReturnGreetingHours] = useState(24);
    const RETURN_GREETING_OPTIONS = [6, 12, 24, 48] as const;
    useEffect(() => {
        try {
            const n = parseInt(localStorage.getItem(RETURN_GREETING_KEY) ?? "24", 10);
            setReturnGreetingHours(isFinite(n) ? n : 24);
        } catch { /* ignore */ }
    }, []);
    function handleReturnGreetingChange(hours: number) {
        setReturnGreetingHours(hours);
        try { localStorage.setItem(RETURN_GREETING_KEY, String(hours)); } catch { /* ignore */ }
    }

    // U-3: Search mode
    const SEARCH_MODE_KEY = "imotara.search.mode.v1";
    const [searchMode, setSearchMode] = useState<"fuzzy" | "exact">("fuzzy");
    useEffect(() => {
        try {
            const v = localStorage.getItem(SEARCH_MODE_KEY);
            if (v === "exact" || v === "fuzzy") setSearchMode(v);
        } catch { /* ignore */ }
    }, []);
    function handleSearchModeChange(val: "fuzzy" | "exact") {
        setSearchMode(val);
        try { localStorage.setItem(SEARCH_MODE_KEY, val); } catch { /* ignore */ }
    }

    // U-2: Reaction emoji set (web)
    const WEB_REACTIONS_SET_KEY = "imotara.reactions.set.v1";
    const [webReactionsSet, setWebReactionsSet] = useState<"default" | "minimal" | "extended">("default");
    useEffect(() => {
        try {
            const v = localStorage.getItem(WEB_REACTIONS_SET_KEY);
            if (v === "minimal" || v === "default" || v === "extended") setWebReactionsSet(v as "default" | "minimal" | "extended");
        } catch { /* ignore */ }
    }, []);
    function handleWebReactionsSetChange(val: "default" | "minimal" | "extended") {
        setWebReactionsSet(val);
        try { localStorage.setItem(WEB_REACTIONS_SET_KEY, val); } catch { /* ignore */ }
    }

    const COMPANION_REACTIONS_KEY = "imotara.companionReactions.v1";
    const [companionReactionsEnabled, setCompanionReactionsEnabledState] = useState(true);
    useEffect(() => {
        try { setCompanionReactionsEnabledState(localStorage.getItem(COMPANION_REACTIONS_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleCompanionReactionsChange(val: boolean) {
        setCompanionReactionsEnabledState(val);
        try { localStorage.setItem(COMPANION_REACTIONS_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // G-1: Emotional arc cadence (web)
    const WEB_ARC_CADENCE_KEY = "imotara.arc.cadenceDays.v1";
    const [webArcCadenceDays, setWebArcCadenceDays] = useState(30);
    const WEB_CADENCE_OPTIONS = [7, 14, 30, 60] as const;
    useEffect(() => {
        try {
            const n = parseInt(localStorage.getItem(WEB_ARC_CADENCE_KEY) ?? "30", 10);
            setWebArcCadenceDays(isFinite(n) ? n : 30);
        } catch { /* ignore */ }
    }, []);
    function handleWebArcCadenceChange(days: number) {
        setWebArcCadenceDays(days);
        try { localStorage.setItem(WEB_ARC_CADENCE_KEY, String(days)); } catch { /* ignore */ }
    }

    // G-2: Companion letter cadence (web)
    const WEB_LETTER_CADENCE_KEY = "imotara.letter.cadenceDays.v1";
    const [webLetterCadenceDays, setWebLetterCadenceDays] = useState(30);
    useEffect(() => {
        try {
            const n = parseInt(localStorage.getItem(WEB_LETTER_CADENCE_KEY) ?? "30", 10);
            setWebLetterCadenceDays(isFinite(n) ? n : 30);
        } catch { /* ignore */ }
    }, []);
    function handleWebLetterCadenceChange(days: number) {
        setWebLetterCadenceDays(days);
        try { localStorage.setItem(WEB_LETTER_CADENCE_KEY, String(days)); } catch { /* ignore */ }
    }

    // G-3: Open-loop thresholds (web)
    const WEB_OPENLOOP_THREADS_KEY = "imotara.openloop.minThreads.v1";
    const WEB_OPENLOOP_AGE_KEY = "imotara.openloop.minAgeDays.v1";
    const [webOpenLoopThreads, setWebOpenLoopThreads] = useState(3);
    const [webOpenLoopAgeDays, setWebOpenLoopAgeDays] = useState(14);
    const WEB_THREAD_OPTIONS = [2, 3, 5] as const;
    const WEB_AGE_OPTIONS = [7, 14, 21, 30] as const;
    useEffect(() => {
        try {
            const t = parseInt(localStorage.getItem(WEB_OPENLOOP_THREADS_KEY) ?? "3", 10);
            setWebOpenLoopThreads(isFinite(t) ? t : 3);
            const a = parseInt(localStorage.getItem(WEB_OPENLOOP_AGE_KEY) ?? "14", 10);
            setWebOpenLoopAgeDays(isFinite(a) ? a : 14);
        } catch { /* ignore */ }
    }, []);
    function handleWebOpenLoopThreadsChange(n: number) {
        setWebOpenLoopThreads(n);
        try { localStorage.setItem(WEB_OPENLOOP_THREADS_KEY, String(n)); } catch { /* ignore */ }
    }
    function handleWebOpenLoopAgeChange(days: number) {
        setWebOpenLoopAgeDays(days);
        try { localStorage.setItem(WEB_OPENLOOP_AGE_KEY, String(days)); } catch { /* ignore */ }
    }

    // C-1: Typing indicator speed (web)
    const WEB_TYPING_SPEED_KEY = "imotara.typing.speed.v1";
    const [webTypingSpeed, setWebTypingSpeed] = useState<"slow" | "normal" | "fast">("normal");
    useEffect(() => {
        try {
            const v = localStorage.getItem(WEB_TYPING_SPEED_KEY);
            if (v === "slow" || v === "normal" || v === "fast") setWebTypingSpeed(v);
        } catch { /* ignore */ }
    }, []);
    function handleWebTypingSpeedChange(val: "slow" | "normal" | "fast") {
        setWebTypingSpeed(val);
        try { localStorage.setItem(WEB_TYPING_SPEED_KEY, val); } catch { /* ignore */ }
    }

    // P-1: Adult content guard sensitivity (web)
    const WEB_CONTENT_GUARD_KEY = "imotara.content.guard.v1";
    const [webContentGuard, setWebContentGuard] = useState<"strict" | "standard" | "relaxed">("standard");
    useEffect(() => {
        try {
            const v = localStorage.getItem(WEB_CONTENT_GUARD_KEY);
            if (v === "strict" || v === "standard" || v === "relaxed") setWebContentGuard(v as "strict" | "standard" | "relaxed");
        } catch { /* ignore */ }
    }, []);
    function handleWebContentGuardChange(val: "strict" | "standard" | "relaxed") {
        setWebContentGuard(val);
        try { localStorage.setItem(WEB_CONTENT_GUARD_KEY, val); } catch { /* ignore */ }
    }

    // P-2: Crisis detection threshold (web)
    const WEB_CRISIS_THRESHOLD_KEY = "imotara.crisis.threshold.v1";
    const [webCrisisThreshold, setWebCrisisThreshold] = useState<"sensitive" | "standard" | "conservative">("standard");
    useEffect(() => {
        try {
            const v = localStorage.getItem(WEB_CRISIS_THRESHOLD_KEY);
            if (v === "sensitive" || v === "standard" || v === "conservative") setWebCrisisThreshold(v as "sensitive" | "standard" | "conservative");
        } catch { /* ignore */ }
    }, []);
    function handleWebCrisisThresholdChange(val: "sensitive" | "standard" | "conservative") {
        setWebCrisisThreshold(val);
        try { localStorage.setItem(WEB_CRISIS_THRESHOLD_KEY, val); } catch { /* ignore */ }
    }

    // ─── V-1: Voice max duration picker ──────────────────────────────────────
    const VOICE_MAX_DURATION_KEY = "imotara.voice.maxDuration.v1";
    const VOICE_DURATION_OPTIONS = [30, 60, 120, 300] as const;
    const [voiceMaxDuration, setVoiceMaxDuration] = useState(60);
    useEffect(() => {
        try { const n = parseInt(localStorage.getItem(VOICE_MAX_DURATION_KEY) ?? "60", 10); if (isFinite(n)) setVoiceMaxDuration(n); } catch { /* ignore */ }
    }, []);
    function handleVoiceDurationChange(secs: number) {
        setVoiceMaxDuration(secs);
        try { localStorage.setItem(VOICE_MAX_DURATION_KEY, String(secs)); } catch { /* ignore */ }
    }
    const voiceDurationLabel = (s: number) => s < 60 ? `${s}s` : `${s / 60} min`;

    // ─── V-2: Recording quality picker ───────────────────────────────────────
    const VOICE_QUALITY_KEY = "imotara.voice.quality.v1";
    const [voiceQuality, setVoiceQuality] = useState<"high" | "low">("high");
    useEffect(() => {
        try { const v = localStorage.getItem(VOICE_QUALITY_KEY); if (v === "high" || v === "low") setVoiceQuality(v); } catch { /* ignore */ }
    }, []);
    function handleVoiceQualityChange(val: "high" | "low") {
        setVoiceQuality(val);
        try { localStorage.setItem(VOICE_QUALITY_KEY, val); } catch { /* ignore */ }
    }

    // ─── V-3: Cloud transcription toggle ─────────────────────────────────────
    const VOICE_CLOUD_KEY = "imotara.voice.cloudTranscription.v1";
    const [voiceCloudTranscription, setVoiceCloudTranscription] = useState(true);
    useEffect(() => {
        try { setVoiceCloudTranscription(localStorage.getItem(VOICE_CLOUD_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleVoiceCloudToggle(val: boolean) {
        setVoiceCloudTranscription(val);
        try { localStorage.setItem(VOICE_CLOUD_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── V-4: Voice confirmation mode ────────────────────────────────────────
    const VOICE_CONFIRM_KEY = "imotara.voice.confirmTranscription.v1";
    const [voiceConfirm, setVoiceConfirm] = useState(false);
    useEffect(() => {
        try { setVoiceConfirm(localStorage.getItem(VOICE_CONFIRM_KEY) === "1"); } catch { /* ignore */ }
    }, []);
    function handleVoiceConfirmToggle(val: boolean) {
        setVoiceConfirm(val);
        try { localStorage.setItem(VOICE_CONFIRM_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── M-1: Memory max items picker ────────────────────────────────────────
    const MEMORY_MAX_ITEMS_KEY = "imotara.memory.maxItems.v1";
    const MEMORY_MAX_OPTIONS = [6, 12, 20, 30] as const;
    const [memoryMaxItems, setMemoryMaxItems] = useState(12);
    useEffect(() => {
        try { const n = parseInt(localStorage.getItem(MEMORY_MAX_ITEMS_KEY) ?? "12", 10); if (isFinite(n)) setMemoryMaxItems(n); } catch { /* ignore */ }
    }, []);
    function handleMemoryMaxItemsChange(n: number) {
        setMemoryMaxItems(n);
        try { localStorage.setItem(MEMORY_MAX_ITEMS_KEY, String(n)); } catch { /* ignore */ }
    }

    // ─── M-3: Status poll interval picker ────────────────────────────────────
    const STATUS_POLL_KEY = "imotara.status.pollInterval.v1";
    const STATUS_POLL_OPTIONS = [10, 15, 30, 60] as const;
    const [statusPollInterval, setStatusPollInterval] = useState(15);
    useEffect(() => {
        try { const n = parseInt(localStorage.getItem(STATUS_POLL_KEY) ?? "15", 10); if (isFinite(n)) setStatusPollInterval(n); } catch { /* ignore */ }
    }, []);
    function handleStatusPollChange(secs: number) {
        setStatusPollInterval(secs);
        try { localStorage.setItem(STATUS_POLL_KEY, String(secs)); } catch { /* ignore */ }
    }

    // ─── G-M11: API timeout picker ───────────────────────────────────────────
    const API_TIMEOUT_KEY = "imotara.api.timeout.v1";
    const API_TIMEOUT_OPTIONS = [10, 20, 30, 60] as const;
    const [apiTimeoutSecs, setApiTimeoutSecs] = useState(20);
    useEffect(() => {
        try { const n = parseInt(localStorage.getItem(API_TIMEOUT_KEY) ?? "20", 10); if (isFinite(n)) setApiTimeoutSecs(n); } catch { /* ignore */ }
    }, []);
    function handleApiTimeoutChange(secs: number) {
        setApiTimeoutSecs(secs);
        try { localStorage.setItem(API_TIMEOUT_KEY, String(secs)); } catch { /* ignore */ }
    }

    // ─── S-1: Breathing default pattern ─────────────────────────────────────
    const BREATHING_PATTERN_KEY = "imotara.breathing.defaultPattern.v1";
    const BREATHING_PATTERN_LABELS = ["Box (4-4-4-4)", "4-7-8 Calming", "Simple (4-0-6-0)"] as const;
    const [breathingDefaultPattern, setBreathingDefaultPattern] = useState(0);
    useEffect(() => {
        try { const n = parseInt(localStorage.getItem(BREATHING_PATTERN_KEY) ?? "0", 10); if ([0,1,2].includes(n)) setBreathingDefaultPattern(n); } catch { /* ignore */ }
    }, []);
    function handleBreathingPatternChange(idx: number) {
        setBreathingDefaultPattern(idx);
        try { localStorage.setItem(BREATHING_PATTERN_KEY, String(idx)); } catch { /* ignore */ }
    }

    // ─── S-2: Session greeting show/hide ────────────────────────────────────
    const SESSION_GREETING_SHOW_KEY = "imotara.session.greeting.show.v1";
    const [sessionGreetingShow, setSessionGreetingShow] = useState(true);
    useEffect(() => {
        try { setSessionGreetingShow(localStorage.getItem(SESSION_GREETING_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleSessionGreetingShowToggle(val: boolean) {
        setSessionGreetingShow(val);
        try { localStorage.setItem(SESSION_GREETING_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── S-3: On This Day show/hide ─────────────────────────────────────────
    const OTD_SHOW_KEY = "imotara.history.otd.show.v1";
    const [otdShow, setOtdShow] = useState(true);
    useEffect(() => {
        try { setOtdShow(localStorage.getItem(OTD_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleOtdShowToggle(val: boolean) {
        setOtdShow(val);
        try { localStorage.setItem(OTD_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── S-4: 30-day challenge show/hide ────────────────────────────────────
    const CHALLENGE_SHOW_KEY = "imotara.challenge.show.v1";
    const [challengeShow, setChallengeShow] = useState(true);
    useEffect(() => {
        try { setChallengeShow(localStorage.getItem(CHALLENGE_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleChallengeShowToggle(val: boolean) {
        setChallengeShow(val);
        try { localStorage.setItem(CHALLENGE_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── S-5: Companion memory auto-capture ─────────────────────────────────
    const MEMORY_CAPTURE_KEY = "imotara.memory.capture.enabled.v1";
    const [memoryCaptureEnabled, setMemoryCaptureEnabled] = useState(true);
    useEffect(() => {
        try { setMemoryCaptureEnabled(localStorage.getItem(MEMORY_CAPTURE_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleMemoryCaptureToggle(val: boolean) {
        setMemoryCaptureEnabled(val);
        try { localStorage.setItem(MEMORY_CAPTURE_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── S-6: Chat thread auto-cleanup ──────────────────────────────────────
    const CHAT_CLEANUP_KEY = "imotara.chat.cleanupDays.v1";
    const CHAT_CLEANUP_OPTIONS = [0, 30, 60, 90] as const;
    const [chatCleanupDays, setChatCleanupDays] = useState(0);
    useEffect(() => {
        try { const n = parseInt(localStorage.getItem(CHAT_CLEANUP_KEY) ?? "0", 10); if (isFinite(n)) setChatCleanupDays(n); } catch { /* ignore */ }
    }, []);
    function handleChatCleanupChange(days: number) {
        setChatCleanupDays(days);
        try { localStorage.setItem(CHAT_CLEANUP_KEY, String(days)); } catch { /* ignore */ }
        if (days > 0) {
            try {
                const raw = localStorage.getItem("imotara.chat.v1");
                if (!raw) return;
                const data = JSON.parse(raw);
                const cutoff = Date.now() - days * 86_400_000;
                if (Array.isArray(data?.threads)) {
                    data.threads = data.threads.filter((t: { updatedAt?: number; createdAt?: number }) => (t.updatedAt ?? t.createdAt ?? Date.now()) >= cutoff);
                    localStorage.setItem("imotara.chat.v1", JSON.stringify(data));
                }
            } catch { /* ignore */ }
        }
    }

    // ─── S-7: TTS auto-read new assistant messages ───────────────────────────
    const TTS_AUTO_READ_KEY = "imotara.tts.autoRead.v1";
    const [ttsAutoRead, setTtsAutoRead] = useState(false);
    useEffect(() => {
        try { setTtsAutoRead(localStorage.getItem(TTS_AUTO_READ_KEY) === "1"); } catch { /* ignore */ }
    }, []);
    function handleTtsAutoReadToggle(val: boolean) {
        setTtsAutoRead(val);
        try { localStorage.setItem(TTS_AUTO_READ_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── S-8: Journal settings ───────────────────────────────────────────────
    const JOURNAL_SHOW_KEY = "imotara.journal.show.v1";
    const JOURNAL_MAX_KEY = "imotara.journal.maxEntries.v1";
    const JOURNAL_AUTO_DELETE_KEY = "imotara.journal.autoDeleteDays.v1";
    const JOURNAL_MAX_OPTIONS = [50, 100, 200, 0] as const;
    const JOURNAL_DELETE_OPTIONS = [0, 30, 60, 90] as const;
    const [journalShow, setJournalShow] = useState(true);
    const [journalMaxEntries, setJournalMaxEntries] = useState(100);
    const [journalAutoDeleteDays, setJournalAutoDeleteDays] = useState(0);
    useEffect(() => {
        try { setJournalShow(localStorage.getItem(JOURNAL_SHOW_KEY) !== "0"); } catch { /* ignore */ }
        try { const n = parseInt(localStorage.getItem(JOURNAL_MAX_KEY) ?? "100", 10); if (isFinite(n)) setJournalMaxEntries(n); } catch { /* ignore */ }
        try { const n = parseInt(localStorage.getItem(JOURNAL_AUTO_DELETE_KEY) ?? "0", 10); if (isFinite(n)) setJournalAutoDeleteDays(n); } catch { /* ignore */ }
    }, []);
    function handleJournalShowToggle(val: boolean) {
        setJournalShow(val);
        try { localStorage.setItem(JOURNAL_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }
    function handleJournalMaxChange(n: number) {
        setJournalMaxEntries(n);
        try { localStorage.setItem(JOURNAL_MAX_KEY, String(n)); } catch { /* ignore */ }
    }
    function handleJournalAutoDeleteChange(days: number) {
        setJournalAutoDeleteDays(days);
        try { localStorage.setItem(JOURNAL_AUTO_DELETE_KEY, String(days)); } catch { /* ignore */ }
    }

    // ─── S-9: Emotional fingerprint show/hide ────────────────────────────────
    const FINGERPRINT_SHOW_KEY = "imotara.fingerprint.show.v1";
    const [fingerprintShow, setFingerprintShow] = useState(true);
    useEffect(() => {
        try { setFingerprintShow(localStorage.getItem(FINGERPRINT_SHOW_KEY) !== "0"); } catch { /* ignore */ }
    }, []);
    function handleFingerprintShowToggle(val: boolean) {
        setFingerprintShow(val);
        try { localStorage.setItem(FINGERPRINT_SHOW_KEY, val ? "1" : "0"); } catch { /* ignore */ }
    }

    // ─── Per-section collapse/expand ─────────────────────────────────────────
    // Every card on this page is individually collapsible (see useSectionOpen /
    // SectionToggleHeader near the top of this file). All default closed except
    // Sign in, Tone & Context Preferences (see ToneAndContextTile), and Your plan.
    const [signInOpen, toggleSignInOpen] = useSectionOpen("sign-in", true);
    const [planOpen, togglePlanOpen] = useSectionOpen("your-plan", true);
    const [familyProfilesOpen, toggleFamilyProfilesOpen] = useSectionOpen("family-profiles", false);
    const [donateOpen, toggleDonateOpen] = useSectionOpen("donate", false);
    const [donationsOpen, toggleDonationsOpen] = useSectionOpen("your-donations", false);
    const [browserNotifOpen, toggleBrowserNotifOpen] = useSectionOpen("browser-notifications", false);
    const [chatBehaviourOpen, toggleChatBehaviourOpen] = useSectionOpen("chat-behaviour", false);
    const [growWellbeingOpen, toggleGrowWellbeingOpen] = useSectionOpen("grow-wellbeing", false);
    const [mindsetOpen, toggleMindsetOpen] = useSectionOpen("mindset-analysis", false);
    const [appearanceOpen, toggleAppearanceOpen] = useSectionOpen("appearance", false);
    const [emotionModeOpen, toggleEmotionModeOpen] = useSectionOpen("emotion-analysis-mode", false);
    const [safetyOpen, toggleSafetyOpen] = useSectionOpen("safety-crisis", false);
    const [localDataOpen, toggleLocalDataOpen] = useSectionOpen("local-data-controls", false);
    const [exportDataOpen, toggleExportDataOpen] = useSectionOpen("export-data", false);
    const [remoteSyncOpen, toggleRemoteSyncOpen] = useSectionOpen("remote-history-sync", false);
    const [deviceSyncOpen, toggleDeviceSyncOpen] = useSectionOpen("device-sync", false);
    const [companionInsightsOpen, toggleCompanionInsightsOpen] = useSectionOpen("companion-insights", false);
    const [historyMgmtOpen, toggleHistoryMgmtOpen] = useSectionOpen("history-management", false);
    const [tipsToursOpen, toggleTipsToursOpen] = useSectionOpen("tips-tours", false);
    const [companionMemoryOpen, toggleCompanionMemoryOpen] = useSectionOpen("companion-memory", false);
    const [familySnapshotOpen, toggleFamilySnapshotOpen] = useSectionOpen("family-snapshot", false);
    const [howToUseOpen, toggleHowToUseOpen] = useSectionOpen("how-to-use-imotara", false);
    const [networkOpen, toggleNetworkOpen] = useSectionOpen("network", false);
    const [dataPrivacyOpen, toggleDataPrivacyOpen] = useSectionOpen("data-privacy", false);

    // ── Individual wellbeing reporting consent (org members only) ────────────
    //
    // The owner's spec: ONE checkbox, ON when the account is on an
    // organisational licence and OFF otherwise. Switching it off means the org
    // admin sees no user-specific data for this person — but they ARE still
    // counted in the organisation's aggregate. Opting out is exclusion from
    // identification, not from the numbers.
    //
    // `applicable` comes from the server, which is the only place that knows
    // whether this user has an active EDU/NGO membership. Rendering nothing
    // when it is false is deliberate: a personal user should never be shown a
    // control implying someone could be watching them.
    const [reportConsentApplicable, setReportConsentApplicable] = useState(false);
    // #311 (owner 26 Dec): every organisation member is told what the organisation sees.
    const [orgMember, setOrgMember] = useState(false);
    const [reportConsent, setReportConsent] = useState(false);
    const [reportConsentOrg, setReportConsentOrg] = useState<string | null>(null);
    const [reportConsentSaving, setReportConsentSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const r = await fetch("/api/org/report-consent", { credentials: "include", cache: "no-store" });
                if (!r.ok) return;
                const j = await r.json();
                if (cancelled) return;
                setReportConsentApplicable(!!j.applicable);
                setOrgMember(!!j.member);
                setReportConsent(!!j.consent);
                setReportConsentOrg(j.orgName ?? null);
            } catch { /* not signed in, or no membership — leave it hidden */ }
        })();
        return () => { cancelled = true; };
    }, []);

    const toggleReportConsent = useCallback(async () => {
        const next = !reportConsent;
        setReportConsent(next);            // optimistic
        setReportConsentSaving(true);
        try {
            const r = await fetch("/api/org/report-consent", {
                method: "PATCH",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ consent: next }),
            });
            if (!r.ok) setReportConsent(!next);   // revert — never leave the UI
        } catch {                                 // claiming a privacy choice
            setReportConsent(!next);              // that was not saved
        } finally {
            setReportConsentSaving(false);
        }
    }, [reportConsent]);
    const [deleteAccountOpen, toggleDeleteAccountOpen] = useSectionOpen("delete-account", false);

    // ─── Delete Account ──────────────────────────────────────────────────────
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [deleteAccountMsg, setDeleteAccountMsg] = useState<string | null>(null);

    function clearAllLocalImotaraData() {
        const keysToRemove = [
            "imotara:history:v1",
            CHAT_STORAGE_KEY,
            CHAT_LINK_KEY,
            LOCAL_DONATIONS_KEY,
            "imotara.profile.v1",
            "imotara.companion_letters.archive.v1",
            "imotara.companion_letter.v1",
            "imotara.journal.autoDeleteDays.v1",
            "imotara.haptic.intensity.v1",
            "imotara.haptic.enabled.v1",
            "imotara.teen_mode.v1",
            "imotara.child_safe_mode.v1",
        ];
        keysToRemove.forEach((k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } });
    }

    async function handleDeleteAccount() {
        if (deletingAccount) return;
        const step1 = typeof window !== "undefined"
            ? window.confirm("Delete your account? This will permanently remove all your conversations, memories, and settings. This cannot be undone.")
            : false;
        if (!step1) return;
        const step2 = typeof window !== "undefined"
            ? window.confirm("This is irreversible. Are you absolutely sure?")
            : false;
        if (!step2) return;

        setDeletingAccount(true);
        setDeleteAccountMsg(null);
        try {
            const { createBrowserClient } = await import("@supabase/ssr");
            const sb = createBrowserClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
            );
            const { data: { session } } = await sb.auth.getSession();

            if (session) {
                // Signed-in user — delete server-side first (cascades all cloud data), then clear local
                const res = await fetch("/api/account/delete", { method: "DELETE" });
                if (res.ok || res.status === 404) {
                    clearAllLocalImotaraData();
                    setSbEmail(null);
                    setDeleteAccountMsg("Account deleted. All your data has been removed.");
                    try { await sb.auth.signOut(); } catch { /* already gone */ } setCloudBackupOn(false); // #94
                } else {
                    const json = await res.json().catch(() => null);
                    setDeleteAccountMsg(
                        json?.detail
                            ? `Could not delete account: ${json.detail}`
                            : "Could not delete account — please contact support at social@imotara.com"
                    );
                }
            } else {
                // Local-only user — no cloud account; just clear device data
                clearAllLocalImotaraData();
                setDeleteAccountMsg("All local data has been cleared from this device.");
            }
        } catch {
            setDeleteAccountMsg("Something went wrong. Please try again.");
        } finally {
            setDeletingAccount(false);
        }
    }

    // The manual "Refresh" link. Delegates to the shared store so this page and
    // the header cannot answer differently.
    async function refreshLicenseStatus() {
        await fetchLicense();
    }

    async function refreshDonations() {
        // Always start from local receipts so the list is never empty for anonymous users
        const local = loadLocalDonations();

        try {
            setDonLoading(true);

            const res = await fetch("/api/donations/recent?limit=10", { method: "GET" });
            const json = await res.json();

            if (!res.ok || !json?.ok) {
                // Server unavailable / not authed — show local only, no error shown to user
                setDonations(local);
                return;
            }

            const serverItems: any[] = Array.isArray(json.items) ? json.items : [];

            // Merge: server items take precedence (richer data); fill in any local-only entries
            const serverPaymentIds = new Set(
                serverItems.map((d: any) => d.razorpay_payment_id).filter(Boolean)
            );
            const localOnly = local.filter((r) => !serverPaymentIds.has(r.paymentId));

            // Normalise local-only items to a display-compatible shape
            const normalisedLocal = localOnly.map((r) => ({
                id: r.paymentId,
                razorpay_payment_id: r.paymentId,
                razorpay_order_id: r.orderId ?? null,
                amount_paise: r.amount,
                currency: r.currency,
                status: "captured",
                is_test: false,
                created_at: new Date(r.timestamp).toISOString(),
                _source: "local" as const,
            }));

            // Sort combined list newest-first
            const combined = [...serverItems, ...normalisedLocal].sort(
                (a, b) =>
                    new Date(b.created_at ?? 0).getTime() -
                    new Date(a.created_at ?? 0).getTime()
            );

            setDonations(combined);
        } catch {
            // Network error — show local only
            setDonations(local);
        } finally {
            setDonLoading(false);
        }
    }


    useEffect(() => {
        // ✅ ensure client-only rendering for locale-dependent content
        setMounted(true);

        // Load Link Key (optional)
        try {
            const raw = localStorage.getItem(CHAT_LINK_KEY);
            if (raw) setLinkKey(raw);
        } catch { }

        // Read-only licensing status on page load.
        //
        // 🔴 THIS FETCH ALONE IS NOT ENOUGH, and assuming it was cost a paying
        // subscriber their plan on 2026-09-30. On a slow OAuth round-trip
        // `auth/callback` gives up after 10 s and navigates here anyway with
        // `?auth_error=timeout` — so this runs BEFORE the session cookie exists,
        // the server correctly answers "anonymous ⇒ free", and without the
        // subscription below nothing would ever ask again. The card then reads
        // FREE all session while /api/license/status says `plus`.
        //
        // 🔑 Payment history looked fine in that same session only because
        // PaymentHistoryPanel fetches when you EXPAND it — later, once the
        // cookie had landed. That asymmetry is the fingerprint of this bug.
        refreshLicenseStatus();

        // Re-read whenever auth changes, the tab regains focus, or a purchase
        // completes. Triggers are owned by @/lib/imotara/licenseRefresh so this
        // page and useLicense() can never drift apart again.
        const unsubscribeLicense = onLicenseRefresh(() => { void refreshLicenseStatus(); });

        // Handle Stripe payment success redirect (?stripe_success=1)
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            if (params.get("stripe_success") === "1") {
                window.history.replaceState({}, "", "/settings");
                // For corporate purchases: org is pending admin approval — 24h wait.
                // For individual subscriptions: license granted via webhook (allow 30s processing).
                setTimeout(() => { refreshLicenseStatus(); }, 2000);
            }
        }


        // Preload Razorpay script in the background for smoother UX
        setRzLoading(true);
        loadRazorpayScript()
            .then((ok) => setRzReady(!!ok))
            .catch(() => setRzReady(false))
            .finally(() => setRzLoading(false));

        // Load local receipts (always — no auth needed)
        setDonations(loadLocalDonations());
        // Also try fetching from server (works when user is signed in)
        refreshDonations();
        // Load companion memories (server-side; no-ops if not authenticated)
        loadMemories();

        return () => { unsubscribeLicense(); };
    }, []);

    async function handleDonate(presetId: string, presetLabel: string) {
        if (typeof window === "undefined") return;

        try {
            setDonating(true);
            setDonateStatus(null);

            // ✅ If script isn't ready yet, fail softly (buttons are disabled anyway)
            if (typeof window === "undefined") return;

            // If Razorpay isn't already present, try loading once
            if (!(window as any).Razorpay) {
                const scriptOk = await loadRazorpayScript();
                if (!scriptOk) {
                    setDonateStatus("Checkout is still loading. Please try again in a moment.");
                    return;
                }
            }

            const res = await fetch("/api/payments/donation-intent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    presetId,
                    purpose: "imotara_donation",
                    platform: "web",
                }),
            });

            const json = (await res.json()) as DonationIntentResponse;

            if (!res.ok || !json.ok || !json.razorpay) {
                setDonateStatus(json?.error || "Donation order failed.");
                return;
            }

            const rz = json.razorpay;

            const options: any = {
                key: rz.keyId,
                amount: rz.amount,
                currency: rz.currency || "INR",
                name: "Imotara",
                description:
                    "Support Imotara (UPI preferred) — privacy-first, non-commercial Indian initiative",
                order_id: rz.orderId,
                method: {
                    upi: true,
                    card: true,
                    netbanking: true,
                    wallet: false,
                },
                notes: {
                    purpose: "imotara_donation",
                },
                theme: { color: "#38bdf8" },
                handler: function (response: any) {
                    const pid = response?.razorpay_payment_id as string | undefined;

                    // ✅ Persist locally immediately — no server auth needed for receipt display
                    if (pid && rz.amount) {
                        saveLocalDonation({
                            paymentId: pid,
                            orderId: rz.orderId,
                            amount: rz.amount,
                            currency: rz.currency || "INR",
                            timestamp: Date.now(),
                        });
                        // Reflect new local receipt in UI immediately
                        setDonations(loadLocalDonations());
                    }

                    setDonateStatus("Donation received — thank you for supporting Imotara 🙏");

                    // Also attempt server refresh (succeeds when user is signed in)
                    void refreshDonations();
                },
                modal: {
                    ondismiss: function () {
                        setDonateStatus("Checkout closed. No payment was made.");
                    },
                },
            };

            const rzp = new (window as any).Razorpay(options);

            // ✅ Handle failure without breaking settings/chat
            rzp.on("payment.failed", function (resp: any) {
                const msg =
                    resp?.error?.description ||
                    resp?.error?.reason ||
                    resp?.error?.code ||
                    "Please try again.";
                setDonateStatus(`Payment failed. ${msg}`);
            });

            rzp.open();
        } catch (e: any) {
            setDonateStatus(e?.message || "Donation failed.");
        } finally {
            setDonating(false);
        }
    }

    // Was a hand-written if-chain duplicating LicenseBadge's map, which had
    // drifted ("EDU" vs "Education"). prettyTier keeps the premium/education
    // aliases this chain tolerated.
    // `tier` drives BEHAVIOUR, `tierLabel` is for display only.
    //
    // 🔴 These used to be one value. Every branch below compared the LABEL
    // (`tierLabel === "Pro"`) — which silently breaks the moment the public
    // name changes, and Stage C renames the paid tier to "Imotara Plus".
    // prettyTier(x) === "Pro" and normaliseTier(x) === "pro" are exactly
    // equivalent (same alias map, same fallback), so this swap changes nothing
    // today and stops the rename changing anything tomorrow.
    // 🔴 THE TIER LIVES AT `lic.license.tier`, NOT `lic.tier`.
    //
    // This read `lic?.tier` — a field /api/license/status has NEVER sent. The
    // response is { ok, mode, license: { tier, ... }, org, user }. So it was
    // always undefined, and normaliseTier(undefined) returns "free" by design.
    //
    // ⇒ This card could not display anything but FREE, for any user, ever.
    // Invisible while enforcement was off; on 2026-09-30 it showed a subscriber
    // with three paid invoices the free plan, and sent us chasing sessions,
    // cookies and re-fetch timing for hours. The fetch was always correct.
    //
    // 🔑 `tier?: string` has been removed from LicenseStatusResponse so reading
    // it again is a compile error rather than a silent "free".
    const tier      = useMemo(() => normaliseTier(lic?.license?.tier), [lic?.license?.tier]);
    const tierLabel = useMemo(() => prettyTier(lic?.license?.tier), [lic?.license?.tier]);

    return (
        <main className="mx-auto w-full max-w-5xl px-4 py-10 text-zinc-50 sm:px-6">
            <div className="space-y-6 text-sm text-zinc-100">
                {/* Page header */}
                <header className="imotara-glass-card rounded-2xl px-4 py-5 sm:px-5 sm:py-6">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-zinc-400">
                        Imotara · Settings
                    </p>
                    <h1 className="mt-2 text-xl font-semibold tracking-tight text-zinc-50 sm:text-2xl">
                        Settings &amp; Data
                    </h1>
                    <p className="mt-2 text-xs leading-6 text-zinc-400 sm:text-sm">
                        A single place to see your current analysis mode and manage how
                        Imotara stores data on this device.
                    </p>
                </header>

                {/* Find-a-setting. 27 sections, 24 collapsed by default, so
                    Ctrl-F cannot reach most of this page — the text is not in
                    the DOM until a section is open. Sits directly under the
                    header because that is where someone looks first when they
                    already know what they came for. */}
                <SettingsSearch />

                {/* Signed-out sign-in prompt — surfaced right up top so it's visible
                    without scrolling past every local-preference section below. The
                    full sign-in controls also live further down in "Remote history
                    sync" for context; this is just the fast path to them. */}
                {mounted && !sbEmail && (
                    <section className="imotara-glass-card rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-sky-500 to-emerald-400 shadow-lg">
                                <SsoIcon className="h-6 w-6 text-white" />
                            </div>
                            <div className="flex-1">
                                <SectionToggleHeader title="Sign in" open={signInOpen} onToggle={toggleSignInOpen} />
                                {signInOpen && (<>
                                <p className="mt-1 text-xs leading-5 text-zinc-400">
                                    Sign in to sync your history across devices, manage your plan, or access an organisation account.
                                </p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={handleSignIn}
                                        disabled={signingIn}
                                        className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-100 transition hover:bg-white/10 disabled:opacity-50"
                                    >
                                        <SsoIcon className="h-3.5 w-3.5" />
                                        {signingIn ? "Redirecting…" : "Sign in"}
                                    </button>
                                    <Link
                                        href={emailPasswordHref}
                                        className="inline-flex items-center rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/10"
                                    >
                                        or sign in with email &amp; password
                                    </Link>
                                </div>
                                </>)}
                            </div>
                        </div>
                    </section>
                )}

                {/* ── Group 1: Your companion ──────────────────────────── */}
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-widest text-zinc-400 shrink-0">Your companion</span>
                    <div className="flex-1 h-px bg-white/10" />
                </div>

                {/* Tone & Context Preferences */}
                {mounted && <ToneAndContextTile />}

                {/* ── Group 2: Plan & support ──────────────────────────── */}
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-widest text-zinc-400 shrink-0">Plan &amp; support</span>
                    <div className="flex-1 h-px bg-white/10" />
                </div>

                {/* Licensing — your plan card */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                            <SectionToggleHeader title="Your plan" open={planOpen} onToggle={togglePlanOpen} />
                        </div>
                        {planOpen && (
                        <button
                            type="button"
                            onClick={refreshLicenseStatus}
                            disabled={licLoading}
                            className="text-[11px] text-zinc-500 hover:text-zinc-300 transition disabled:opacity-40"
                        >
                            {licLoading ? "Refreshing…" : "Refresh"}
                        </button>
                        )}
                    </div>

                    {planOpen && (<>

                    {/* Launch offer banner */}
                    {mounted && (() => {
                        const launchRaw = process.env.NEXT_PUBLIC_IMOTARA_LAUNCH_DATE;
                        const freeDays = parseInt(process.env.NEXT_PUBLIC_IMOTARA_FREE_DAYS ?? "90", 10) || 90;
                        if (!launchRaw) return null;
                        const launchMs = Date.parse(launchRaw);
                        if (isNaN(launchMs)) return null;
                        const endsAt = new Date(launchMs + freeDays * 24 * 60 * 60 * 1000);
                        if (Date.now() >= endsAt.getTime()) return null;
                        return (
                            <div className="mt-3 flex items-start gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3">
                                <span className="text-lg leading-none">🎁</span>
                                <div>
                                    <p className="text-sm font-semibold text-emerald-200">
                                        Launch offer — everything free for everyone
                                    </p>
                                    <p className="mt-0.5 text-xs text-emerald-300/80">
                                        All Imotara Plus features are available at no cost until{" "}
                                        <span className="font-medium">
                                            {endsAt.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
                                        </span>.
                                    </p>
                                </div>
                            </div>
                        );
                    })()}

                    {/* Current plan card */}
                    <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
                        {/* Tier badge */}
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                                    tier === "plus"      ? "bg-indigo-500/25 text-indigo-300 border border-indigo-400/30" :
                                    tier === "family"    ? "bg-emerald-500/25 text-emerald-300 border border-emerald-400/30" :
                                    "bg-zinc-500/25 text-zinc-300 border border-zinc-400/20"
                                }`}>
                                    {tierLabel}
                                </span>
                                {lic?.license?.status === "trial" && (
                                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-400/20">
                                        Trial
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* License source context — shows org/pool/personal origin */}
                        {lic?.license?.source && lic.license.source !== "default" && lic.license.source !== "personal" && (
                            <div className="mt-2 rounded-xl border border-white/8 bg-white/4 px-3 py-2 text-[11px] text-zinc-400">
                                {lic.license.source === "org" && lic.org && (
                                    <>🏢 Managed by <span className="font-medium text-zinc-200">{lic.org.orgName}</span> · your role: {lic.org.orgRole}</>
                                )}
                                {lic.license.source === "org_override" && lic.org && (
                                    <>🏢 License assigned by <span className="font-medium text-zinc-200">{lic.org.orgName}</span> (custom tier)</>
                                )}
                                {lic.license.source === "pool_assignment" && lic.org && (
                                    <>🎫 License from <span className="font-medium text-zinc-200">{lic.org.orgName}</span>&apos;s license pool</>
                                )}
                            </div>
                        )}

                        {/* Feature bullets for current tier */}
                        <ul className="mt-3 space-y-1">
                            {(tier === "plus" ? [
                                // One paid tier. Grandfathered subscribers on the
                                // old price see this same list — same plan (L10).
                                "Unlimited replies",
                                "Unlimited history",
                                "Emotion insights (radar & heatmap)",
                                "Companion letters & growth arc",
                                "Data export (JSON)",
                                "Account backup",
                            ] : tier === "family" ? [
                                "Unlimited history",
                                "Account backup",
                                "Multi-profile support",
                                "Child-safe mode",
                            ] : [
                                "20 replies / day",
                                "On-device replies (unlimited)",
                                "7-day history",
                            ]).map((f) => (
                                <li key={f} className="flex items-center gap-2 text-xs text-zinc-300">
                                    <span className="h-1 w-1 flex-shrink-0 rounded-full bg-emerald-400" />
                                    {f}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* CTA */}
                    {tier === "free" && (
                        <div className="mt-4">
                            <p className="mb-2 text-xs text-zinc-400">
                                Remove the daily reply limit, unlock unlimited history, and see your insights.
                            </p>
                            <Link
                                href="/upgrade"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-4 py-2 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
                            >
                                View plans &amp; upgrade →
                            </Link>
                        </div>
                    )}
                    {(tier === "plus" || tier === "family") && (
                        <p className="mt-3 text-xs text-zinc-500">
                            Need to manage your subscription?{" "}
                            <Link href="/upgrade" className="text-zinc-300 underline underline-offset-2 hover:text-zinc-100 transition">
                                Visit the upgrade page
                            </Link>
                        </p>
                    )}

                    {/* Cancel subscription — shown for paid personal tiers only (not org plans) */}
                    {tier !== "free" && tier !== "enterprise" && !lic?.org && (
                        <CancelSubscriptionPanel tierLabel={tierLabel} />
                    )}

                    {lic?.error && (
                        <p className="mt-3 text-[11px] text-rose-200/90">{lic.error}</p>
                    )}

                    </>)}
                </section>

                {/* Multi-profile — gated: Family plan */}
                {multiProfileGate.allowed && (
                    <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                        <SectionToggleHeader title="Family Profiles" open={familyProfilesOpen} onToggle={toggleFamilyProfilesOpen} />
                        {familyProfilesOpen && (<>
                        <p className="mt-1 text-xs leading-5 text-zinc-400">
                            Manage separate profiles for each family member. Each profile keeps its own settings, companion, and reflection history.
                        </p>
                        <div className="mt-3 rounded-xl border border-white/10 bg-white/4 px-4 py-3 text-xs text-zinc-400 space-y-1">
                            <p className="font-medium text-zinc-300">Coming soon</p>
                            <p>Full profile switcher is being built. You&apos;ll be able to create up to 6 profiles — each with its own companion and history.</p>
                        </div>
                        </>)}
                    </section>
                )}
                {multiProfileGate.nudge && !multiProfileGate.allowed && (
                    <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5 opacity-60">
                        <SectionToggleHeader title="Family Profiles" open={familyProfilesOpen} onToggle={toggleFamilyProfilesOpen} />
                        {familyProfilesOpen && (<>
                        <p className="mt-1 text-xs leading-5 text-zinc-400">{multiProfileGate.reason ?? "Upgrade to the Family plan to create separate profiles for each family member."}</p>
                        <Link href="/upgrade" className="mt-2 inline-flex items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20">
                            Upgrade to Family →
                        </Link>
                        </>)}
                    </section>
                )}

                {/* Payment history */}
                <PaymentHistoryPanel />

                {/* Donations (web) */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Support Imotara (Donate)" open={donateOpen} onToggle={toggleDonateOpen} />
                    {donateOpen && (<>
                    <p className="mt-1 text-xs leading-6 text-zinc-400 sm:text-sm">
                        Imotara is privacy-first and non-commercial. Donations help keep it
                        running and improving. (UPI preferred)
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs sm:text-sm">
                        {DONATION_PRESETS.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => handleDonate(p.id, p.label)}
                                disabled={donating || rzLoading || !rzReady}
                                className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
                                title={`Donate ${formatINRFromPaise(p.amount)}`}
                            >
                                {donating ? "Opening…" : p.label}
                            </button>
                        ))}
                    </div>

                    {donateStatus && (
                        <p className="mt-3 text-[11px] text-zinc-400">{donateStatus}</p>
                    )}

                    <p className="mt-3 text-[11px] text-zinc-500">
                        Note: Final confirmation is recorded via secure server webhook after payment.
                    </p>
                    </>)}
                </section>

                {/* Recent donations — always shown, sourced from localStorage + server */}
                {mounted && (
                    <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <SectionToggleHeader title="Your Donations" open={donationsOpen} onToggle={toggleDonationsOpen} />
                                {donationsOpen && (
                                <p className="mt-1 text-xs leading-6 text-zinc-400 sm:text-sm">
                                    Receipts are saved on this device immediately. Server records sync when you&apos;re signed in.
                                </p>
                                )}
                            </div>

                            {donationsOpen && (
                            <button
                                type="button"
                                onClick={refreshDonations}
                                disabled={donLoading}
                                className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {donLoading ? "Refreshing…" : "Refresh"}
                            </button>
                            )}
                        </div>

                        {donationsOpen && (<>
                        {donations.length === 0 && (
                            <p className="mt-3 text-[11px] text-zinc-500">
                                No donations yet on this device.
                            </p>
                        )}

                        {donations.length > 0 && (
                            <div className="mt-4 space-y-2">
                                {donations.map((d: any) => (
                                    <div
                                        key={d.id ?? d.razorpay_payment_id}
                                        className="rounded-2xl border border-white/10 bg-white/5 p-4"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-sm font-semibold text-zinc-50">
                                                {formatINRFromPaise(Number(d.amount_paise || 0))}
                                            </p>
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-[11px] text-zinc-400">
                                                    {String(d.status || "captured").toUpperCase()}
                                                </span>
                                                {d.is_test && (
                                                    <span className="rounded-full border border-amber-400/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                                                        TEST
                                                    </span>
                                                )}
                                                {d._source === "local" && (
                                                    <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-300">
                                                        local
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <p className="mt-1 text-[10px] text-zinc-500 font-mono">
                                            {d.razorpay_payment_id || "—"}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-zinc-500">
                                            {d.created_at
                                                ? new Date(d.created_at).toLocaleString()
                                                : ""}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                        </>)}
                    </section>
                )}

                {/* ── Group 3: Experience ──────────────────────────────── */}
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-widest text-zinc-400 shrink-0">Experience</span>
                    <div className="flex-1 h-px bg-white/10" />
                </div>

                {/* Browser push notifications — #344 ⑤ (WA ESHB 2225): hidden under 18; the server never sends them a nudge */}
                {mounted && "Notification" in window && "PushManager" in window && !isUnder18(getImotaraProfile()?.user?.ageRange) && (
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Browser notifications" open={browserNotifOpen} onToggle={toggleBrowserNotifOpen} />
                    {browserNotifOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                        Get a gentle daily reminder to check in, even when the tab is closed.
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                        {notifPermission === "denied" ? (
                            <p className="text-xs text-rose-400">
                                Notifications blocked by your browser. Allow them in your browser&apos;s site settings, then reload.
                            </p>
                        ) : notifSubscribed ? (
                            <button
                                type="button"
                                onClick={disableNotifications}
                                disabled={notifLoading}
                                className="rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-xs text-zinc-300 transition hover:bg-white/15 disabled:opacity-50"
                            >
                                {notifLoading ? "Disabling…" : "Disable notifications"}
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={enableNotifications}
                                disabled={notifLoading}
                                className="im-cta-bg rounded-xl px-4 py-2 text-xs font-medium text-black shadow transition hover:brightness-110 disabled:opacity-50"
                            >
                                {notifLoading ? "Enabling…" : "Enable notifications"}
                            </button>
                        )}
                        {notifSubscribed && (
                            <span className="text-xs text-emerald-400">Active ✓</span>
                        )}
                    </div>
                    {notifToast && (
                        <p className="mt-2 text-xs text-rose-400">{notifToast}</p>
                    )}
                    {/* Inactivity threshold */}
                    {notifSubscribed && (
                    <div className="mt-4 space-y-4">
                        <div>
                            <p className="text-xs font-medium text-zinc-300">Preferred reminder time</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Daily check-in reminder fires around this time</p>
                            <input
                                type="time"
                                value={notifReminderTime}
                                onChange={(e) => handleNotifReminderTimeChange(e.target.value)}
                                className="mt-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-zinc-200 outline-none focus:border-sky-400/60 focus:ring-1 focus:ring-sky-500/40"
                            />
                        </div>

                        {/* Pause / turn off. Owner decision 2026-10-13 (option a):
                            Free may snooze 3 or 5 days; Plus may turn it off.
                            ⚠️ The system-level notification switch always remains
                            free to everyone — that is what keeps this defensible,
                            so it is said here rather than left implied. */}
                        <div>
                            <p className="text-xs font-medium text-zinc-300">
                                {tier === "free" ? "Pause reminders" : "Reminders"}
                            </p>

                            {reminderSnoozedUntil ? (
                                <div className="mt-2 flex flex-wrap items-center gap-3">
                                    <span className="text-[11px] text-zinc-400">
                                        Paused — reminders resume on{" "}
                                        <span className="text-zinc-200">
                                            {new Date(reminderSnoozedUntil).toLocaleDateString(undefined, {
                                                day: "numeric", month: "long",
                                            })}
                                        </span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => callReminderApi("resume")}
                                        disabled={reminderBusy}
                                        className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-zinc-300 transition hover:bg-white/10 disabled:opacity-50"
                                    >
                                        Resume now
                                    </button>
                                </div>
                            ) : (
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {([3, 5] as const).map((d) => (
                                        <button
                                            key={d}
                                            type="button"
                                            onClick={() => callReminderApi("snooze", d)}
                                            disabled={reminderBusy}
                                            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10 disabled:opacity-50"
                                        >
                                            Pause {d} days
                                        </button>
                                    ))}
                                    {tier !== "free" && (
                                        <button
                                            type="button"
                                            onClick={() => callReminderApi("disable")}
                                            disabled={reminderBusy}
                                            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10 disabled:opacity-50"
                                        >
                                            Turn off
                                        </button>
                                    )}
                                </div>
                            )}

                            <p className="mt-2 text-[11px] text-zinc-500">
                                {tier === "free"
                                    ? "You can also silence Imotara entirely in your browser or system notification settings, at any time."
                                    : "You can also silence Imotara entirely in your browser or system notification settings."}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs font-medium text-zinc-300">Remind me if I haven&apos;t visited in</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                                {([24, 48, 72, 168] as const).map((h) => (
                                    <button
                                        key={h}
                                        type="button"
                                        onClick={() => handleNotifInactivityChange(h)}
                                        className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${notifInactivityHours === h ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}
                                    >
                                        {h === 168 ? "7 days" : h === 24 ? "24 h" : `${h} h`}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                    )}
                    </>)}
                </section>
                )}

                {/* #184 Check-in email (signed in only; off by default) */}
                {mounted && <CheckinEmailSetting />}

                {/* ── Chat behaviour preferences ──────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Chat behaviour" open={chatBehaviourOpen} onToggle={toggleChatBehaviourOpen} />
                    {chatBehaviourOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">Control what appears in your chat window.</p>

                    {/* Hands-free mode */}
                    <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-violet-500/20 bg-sky-500/8 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Hands-free conversation</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Speak → {companionDisplayName || "Imotara"} types, replies, and reads aloud — no tapping needed</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={handsfree}
                            onClick={() => handleHandsfreeToggle(!handsfree)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${handsfree ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${handsfree ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* G-4: Grow nudge permanent dismiss */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Hide &quot;Grow&quot; nudge</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Permanently hide the Grow feature suggestion in Chat</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={growNudgePerm}
                            onClick={() => handleGrowNudgePermToggle(!growNudgePerm)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${growNudgePerm ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${growNudgePerm ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* A-4: Tone reflection visibility */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Show tone reflection card</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show the emotion summary card after sessions</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={showToneReflect}
                            onClick={() => handleToneReflectToggle(!showToneReflect)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${showToneReflect ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${showToneReflect ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* U-1: Trial banner permanent dismiss */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Hide upgrade banner</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Permanently hide the upgrade notice in Chat (not just for today)</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={trialBannerPerm}
                            onClick={() => handleTrialBannerPermToggle(!trialBannerPerm)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${trialBannerPerm ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${trialBannerPerm ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* C-4: Return greeting threshold */}
                    <div className="mt-4">
                        <p className="mb-1 text-xs font-medium text-zinc-400">Return greeting after</p>
                        <p className="mb-2 text-[11px] text-zinc-500">Imotara greets you warmly when you haven&apos;t chatted for this long</p>
                        <div className="flex flex-wrap gap-2">
                            {RETURN_GREETING_OPTIONS.map((h) => (
                                <button
                                    key={h}
                                    type="button"
                                    onClick={() => handleReturnGreetingChange(h)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        returnGreetingHours === h
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    {h}h
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* U-3: Search mode — gated: Plus+ (SEARCH_MODE) */}
                    {searchModeGate.allowed ? (
                    <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <div className="flex items-center gap-2">
                                <p className="text-xs font-medium text-zinc-200">Exact history search</p>
                                {searchModeGate.nudge && (
                                    <Link href="/upgrade" className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition">Plus+</Link>
                                )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Match only exact phrases in history search (off = fuzzy match)</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={searchMode === "exact"}
                            onClick={() => handleSearchModeChange(searchMode === "exact" ? "fuzzy" : "exact")}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${searchMode === "exact" ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${searchMode === "exact" ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>
                    ) : (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-3 opacity-60">
                        <div>
                            <p className="text-xs font-medium text-zinc-300">Exact history search</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">{searchModeGate.reason}</p>
                        </div>
                        <Link href="/upgrade" className="shrink-0 rounded-full bg-indigo-500/20 px-2.5 py-1 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/30 transition">Upgrade →</Link>
                    </div>
                    )}

                    {/* U-2: Reactions set */}
                    <div className="mt-4">
                        <p className="mb-2 text-xs font-medium text-zinc-400">Message reactions</p>
                        <div className="flex flex-wrap gap-2">
                            {(["minimal", "default", "extended"] as const).map((v) => (
                                <button
                                    key={v}
                                    type="button"
                                    onClick={() => handleWebReactionsSetChange(v)}
                                    className={`flex-1 text-center rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        webReactionsSet === v
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    {v === "minimal" ? "Minimal" : v === "default" ? "Default" : "Extended"}
                                </button>
                            ))}
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500">Controls the number of emoji reactions shown on messages.</p>
                    </div>

                    {/* Companion emoji reactions */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Companion reactions</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Your companion reacts to your messages with mood-relevant emoji ❤️ 🌟 🤗</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={companionReactionsEnabled}
                            onClick={() => handleCompanionReactionsChange(!companionReactionsEnabled)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${companionReactionsEnabled ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${companionReactionsEnabled ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Sentiment seed chips */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Sentiment seed chips</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show quick-tap mood hint chips above the message input</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={sentimentChipsEnabled}
                            onClick={() => handleSentimentChipsToggle(!sentimentChipsEnabled)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${sentimentChipsEnabled ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${sentimentChipsEnabled ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Weekly mood recap banner */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Weekly mood recap</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show the weekly mood summary banner in Chat</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={weeklyRecapEnabled}
                            onClick={() => handleWeeklyRecapToggle(!weeklyRecapEnabled)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${weeklyRecapEnabled ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${weeklyRecapEnabled ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Daily check-in capsule */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Daily check-in</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show the &quot;How are you right now?&quot; prompt once per day</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={dailyCheckinShow}
                            onClick={() => handleDailyCheckinShowToggle(!dailyCheckinShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${dailyCheckinShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${dailyCheckinShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Return greeting */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Return greeting</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show the &quot;Welcome back&quot; banner after an absence</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={returnGreetingShow}
                            onClick={() => handleReturnGreetingShowToggle(!returnGreetingShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${returnGreetingShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${returnGreetingShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Collective pulse capsule */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Collective pulse</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show anonymous community mood insight in Chat</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={collectivePulseShow}
                            onClick={() => handleCollectivePulseShowToggle(!collectivePulseShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${collectivePulseShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${collectivePulseShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Milestone celebration capsule */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Milestone celebration</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show the &quot;You closed a loop&quot; milestone card</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={milestoneShow}
                            onClick={() => handleMilestoneShowToggle(!milestoneShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${milestoneShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${milestoneShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Unsent Letter hint */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Unsent Letter hint</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show the contextual Unsent Letter suggestion in Chat</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={unsentHintShow}
                            onClick={() => handleUnsentHintShowToggle(!unsentHintShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${unsentHintShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${unsentHintShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Mood glimpse capsule */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Mood glimpse</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show latest detected mood at the top of Chat</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={moodGlimpseShow}
                            onClick={() => handleMoodGlimpseShowToggle(!moodGlimpseShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${moodGlimpseShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${moodGlimpseShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* 30-day mood line chart */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">30-day mood chart</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show the 30-day mood line chart on the History page</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={moodChartEnabled}
                            onClick={() => handleMoodChartToggle(!moodChartEnabled)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${moodChartEnabled ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${moodChartEnabled ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Message undo */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Message undo (5s window)</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Allow undoing a sent message within 5 seconds of sending</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={undoEnabled}
                            onClick={() => handleUndoEnabledToggle(!undoEnabled)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${undoEnabled ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${undoEnabled ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* S-2: Session greeting */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Session greeting</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show a time-of-day greeting banner when you open a chat</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={sessionGreetingShow}
                            onClick={() => handleSessionGreetingShowToggle(!sessionGreetingShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${sessionGreetingShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${sessionGreetingShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* S-5: Companion memory auto-capture */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Companion memory auto-capture</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Automatically save important details from conversations to companion memory</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={memoryCaptureEnabled}
                            onClick={() => handleMemoryCaptureToggle(!memoryCaptureEnabled)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${memoryCaptureEnabled ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${memoryCaptureEnabled ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* S-7: TTS auto-read */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Auto-read assistant replies</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Automatically read out new assistant messages using text-to-speech</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={ttsAutoRead}
                            onClick={() => handleTtsAutoReadToggle(!ttsAutoRead)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${ttsAutoRead ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${ttsAutoRead ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>
                    </>)}
                </section>

                {/* ── Grow & Wellbeing ─────────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Grow & Wellbeing" open={growWellbeingOpen} onToggle={toggleGrowWellbeingOpen} />
                    {growWellbeingOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                        Control which wellbeing features and widgets appear across the app.
                    </p>

                    {/* S-1: Breathing default pattern */}
                    <div className="mt-3">
                        <p className="mb-1.5 text-xs font-medium text-zinc-300">Default breathing pattern</p>
                        <div className="flex flex-wrap gap-2">
                            {BREATHING_PATTERN_LABELS.map((label, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleBreathingPatternChange(idx)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${breathingDefaultPattern === idx ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <p className="mt-1.5 text-[11px] text-zinc-500">The pattern selected when you open the breathing exercise</p>
                    </div>

                    {/* S-4: 30-day challenge */}
                    <div className="mt-3 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">30-day challenge widget</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show the 30-day emotional wellness challenge on the Grow page</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={challengeShow}
                            onClick={() => handleChallengeShowToggle(!challengeShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${challengeShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${challengeShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* S-8: Reflection journal */}
                    <div className="mt-3 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <p className="text-xs font-medium text-zinc-200">Reflection journal</p>
                                <p className="mt-0.5 text-[11px] text-zinc-500">Show the reflection journal section on the Grow page</p>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={journalShow}
                                onClick={() => handleJournalShowToggle(!journalShow)}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${journalShow ? "bg-sky-500" : "bg-zinc-600"}`}
                            >
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${journalShow ? "translate-x-4" : "translate-x-0"}`} />
                            </button>
                        </div>
                        {journalShow && (
                            <div className="mt-3 space-y-2 border-t border-white/8 pt-3">
                                <div>
                                    <p className="mb-1.5 text-[11px] font-medium text-zinc-400">Max journal entries</p>
                                    <div className="flex flex-wrap gap-2">
                                        {JOURNAL_MAX_OPTIONS.map((n) => (
                                            <button
                                                key={n}
                                                type="button"
                                                onClick={() => handleJournalMaxChange(n)}
                                                className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${journalMaxEntries === n ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}
                                            >
                                                {n === 0 ? "Unlimited" : String(n)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <p className="mb-1.5 text-[11px] font-medium text-zinc-400">Auto-delete entries after</p>
                                    <div className="flex flex-wrap gap-2">
                                        {JOURNAL_DELETE_OPTIONS.map((d) => (
                                            <button
                                                key={d}
                                                type="button"
                                                onClick={() => handleJournalAutoDeleteChange(d)}
                                                className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${journalAutoDeleteDays === d ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}
                                            >
                                                {d === 0 ? "Never" : `${d} days`}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* S-3: On This Day */}
                    <div className="mt-3 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">On This Day card</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show past entries from this date on the History page</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={otdShow}
                            onClick={() => handleOtdShowToggle(!otdShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${otdShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${otdShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* S-9: Emotional fingerprint */}
                    <div className="mt-3 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Emotional fingerprint</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Show your unique emotional pattern analysis on the History page</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={fingerprintShow}
                            onClick={() => handleFingerprintShowToggle(!fingerprintShow)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${fingerprintShow ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${fingerprintShow ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>
                    </>)}
                </section>

                {/* ── Mindset Analysis Toggles ─────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Mindset Analysis" open={mindsetOpen} onToggle={toggleMindsetOpen} />
                    {mindsetOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                        Choose which time windows appear as psychological summaries on your History page.
                    </p>
                    {([
                        { key: "today",   label: "Today's mindset analysis",       desc: "A psychological snapshot of today's conversations." },
                        { key: "week7",   label: "Last 7 days mindset analysis",   desc: "A 7-day emotional pattern overview." },
                        { key: "days30",  label: "Last 30 days mindset analysis",  desc: "A 30-day mood trend summary." },
                        { key: "allTime", label: "All time mindset analysis",      desc: "A complete overview since you started." },
                    ] as { key: keyof MindsetPrefs; label: string; desc: string }[]).map(({ key, label, desc }) => (
                        <div key={key} className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                            <div>
                                <p className="text-xs font-medium text-zinc-200">{label}</p>
                                <p className="mt-0.5 text-[11px] text-zinc-500">{desc}</p>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={mindsetPrefs[key]}
                                onClick={() => handleMindsetToggle(key)}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${mindsetPrefs[key] ? "bg-sky-500" : "bg-zinc-600"}`}
                            >
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${mindsetPrefs[key] ? "translate-x-4" : "translate-x-0"}`} />
                            </button>
                        </div>
                    ))}
                    </>)}
                </section>

                {/* ── Appearance ─────────────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Appearance" open={appearanceOpen} onToggle={toggleAppearanceOpen} />
                    {appearanceOpen && (<>
                    <p className="mt-1 text-xs leading-6 text-zinc-400">Accent colour and text size — saved on this device.</p>

                    {/* Accent picker */}
                    <div className="mt-4">
                        <p className="mb-2 text-xs font-medium text-zinc-400">Accent colour</p>
                        <div className="flex flex-wrap gap-2">
                            {ACCENT_OPTIONS.map((o) => {
                                const active = accent === o.value;
                                const swatchStyle = o.gradient
                                    ? { backgroundImage: o.gradient }
                                    : { backgroundColor: o.color };
                                return (
                                    <button
                                        key={o.value}
                                        type="button"
                                        onClick={() => setAccent(o.value)}
                                        title={o.value === "twilight" ? "Twilight (default)" : o.label}
                                        className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition"
                                        style={active ? {
                                            borderColor: o.color,
                                            borderWidth: 2,
                                            backgroundColor: colorMode === "light" ? `${o.color}55` : `${o.color}28`,
                                            color: colorMode === "light" ? "#18181b" : "#f4f4f5",
                                            fontWeight: 600,
                                            boxShadow: colorMode === "light" ? `0 0 0 3px ${o.color}25` : `0 0 14px ${o.color}55`,
                                        } : {
                                            borderColor: colorMode === "light" ? "rgba(0,0,0,0.15)" : "rgba(255,255,255,0.10)",
                                            backgroundColor: colorMode === "light" ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.05)",
                                            color: colorMode === "light" ? "#52525b" : "#a1a1aa",
                                        }}
                                    >
                                        <span className="h-3 w-3 rounded-full shrink-0" style={swatchStyle} />
                                        {o.label}
                                        {active && <span className="ms-0.5 text-[10px] opacity-60">✓</span>}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Font size */}
                    <div className="mt-4">
                        <p className="mb-2 text-xs font-medium text-zinc-400">Text size</p>
                        <div className="flex flex-wrap gap-2">
                            {FONT_OPTIONS.map((o) => (
                                <button
                                    key={o.value}
                                    type="button"
                                    onClick={() => setFontSize(o.value)}
                                    className={`flex-1 text-center rounded-xl border px-3.5 py-2 font-medium transition-colors ${
                                        fontSize === o.value
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                    style={{ fontSize: o.value === "sm" ? "11px" : o.value === "lg" ? "15px" : "13px" }}
                                >
                                    {o.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Color mode — three-way, defaulting to the device (UX-20) */}
                    <div className="mt-4">
                        <p className="mb-2 text-xs font-medium text-zinc-400">Color mode</p>
                        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color mode">
                            {([
                                { key: "system", label: "System", icon: "💻" },
                                { key: "light",  label: "Light",  icon: "☀️" },
                                { key: "dark",   label: "Dark",   icon: "🌙" },
                            ] as const).map((o) => (
                                <button
                                    key={o.key}
                                    type="button"
                                    role="radio"
                                    aria-checked={themePref === o.key}
                                    aria-label={
                                        o.key === "system"
                                            ? "Color mode: match my device"
                                            : `Color mode: always ${o.label.toLowerCase()}`
                                    }
                                    onClick={() => setThemePref(o.key)}
                                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        themePref === o.key
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    <span aria-hidden>{o.icon}</span>
                                    {o.label}
                                </button>
                            ))}
                        </div>
                        <p className="mt-2 text-[11px] text-zinc-500">
                            {themePref === "system"
                                ? `Following your device — currently ${colorMode}`
                                : `Always ${themePref}`}
                        </p>
                    </div>

                    {/* H-1: Haptic intensity */}
                    <div className="mt-5 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <p className="text-xs font-medium text-zinc-200">Haptic feedback</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">Vibration intensity on taps and emotion moments (mobile browsers)</p>
                        <div className="mt-2 flex gap-2">
                            {(["off", "light", "strong"] as const).map((level) => (
                                <button
                                    key={level}
                                    type="button"
                                    onClick={() => handleHapticIntensityChange(level)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium capitalize transition-colors ${hapticIntensity === level ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}
                                >
                                    {level}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* C-2: Reduced motion */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Reduced motion</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Use instant scroll instead of smooth animation (helps with motion sensitivity)</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={reducedMotion}
                            onClick={() => handleReducedMotionToggle(!reducedMotion)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${reducedMotion ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${reducedMotion ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* C-3: Show timestamps */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Show message timestamps</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Display time sent on each chat bubble</p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={showTimestamps}
                            onClick={() => handleShowTimestampsToggle(!showTimestamps)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${showTimestamps ? "bg-sky-500" : "bg-zinc-600"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${showTimestamps ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* C-1: Typing indicator speed — gated: Plus+ (REPLY_CADENCE) */}
                    {replyCadenceGate.allowed ? (
                    <div className="mt-4">
                        <div className="flex items-center gap-2 mb-2">
                            <p className="text-xs font-medium text-zinc-400">Typing indicator speed</p>
                            {replyCadenceGate.nudge && (
                                <Link href="/upgrade" className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition">Plus+</Link>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {(["slow", "normal", "fast"] as const).map((v) => (
                                <button
                                    key={v}
                                    type="button"
                                    onClick={() => handleWebTypingSpeedChange(v)}
                                    className={`flex-1 text-center rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        webTypingSpeed === v
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    {v === "slow" ? "Slow" : v === "normal" ? "Normal" : "Fast"}
                                </button>
                            ))}
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500">Speed of the animated dots while Imotara is composing a reply.</p>
                    </div>
                    ) : (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-2.5 opacity-60">
                        <div>
                            <p className="text-xs font-medium text-zinc-300">Typing indicator speed</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">{replyCadenceGate.reason}</p>
                        </div>
                        <Link href="/upgrade" className="shrink-0 rounded-full bg-indigo-500/20 px-2.5 py-1 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/30 transition">Upgrade →</Link>
                    </div>
                    )}

                    {/* H-3: TTS rate + pitch — gated: Plus+ (TTS_ADVANCED) */}
                    {ttsAdvancedGate.allowed ? (
                    <div className="mt-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-zinc-200">Voice playback speed &amp; pitch</p>
                            {ttsAdvancedGate.nudge && (
                                <Link href="/upgrade" className="shrink-0 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition">Plus+</Link>
                            )}
                        </div>
                        <div className="space-y-1">
                            <div className="flex justify-between text-[11px] text-zinc-400">
                                <span>Speed: {ttsRate.toFixed(2)}×</span>
                                <span className="text-zinc-600">0.50 — 1.50</span>
                            </div>
                            <input type="range" min="0.5" max="1.5" step="0.05" value={ttsRate}
                                onChange={(e) => handleTtsRateChange(parseFloat(e.target.value))}
                                className="w-full accent-sky-400 cursor-pointer" />
                        </div>
                        <div className="space-y-1">
                            <div className="flex justify-between text-[11px] text-zinc-400">
                                <span>Pitch: {ttsPitch.toFixed(2)}</span>
                                <span className="text-zinc-600">0.50 — 1.50</span>
                            </div>
                            <input type="range" min="0.5" max="1.5" step="0.05" value={ttsPitch}
                                onChange={(e) => handleTtsPitchChange(parseFloat(e.target.value))}
                                className="w-full accent-sky-400 cursor-pointer" />
                        </div>
                        <p className="text-[10px] text-zinc-600">Applies to voice preview on avatar taps in Chat.</p>
                    </div>
                    ) : (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-3 opacity-60">
                        <div>
                            <p className="text-xs font-medium text-zinc-300">Voice playback speed &amp; pitch</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">{ttsAdvancedGate.reason}</p>
                        </div>
                        <Link href="/upgrade" className="shrink-0 rounded-full bg-indigo-500/20 px-2.5 py-1 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/30 transition">Upgrade →</Link>
                    </div>
                    )}

                    {/* V-1: Voice max duration */}
                    <div className="mt-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <p className="text-xs font-medium text-zinc-200">Max recording duration</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">How long the microphone records before auto-stopping</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {(VOICE_DURATION_OPTIONS as readonly number[]).map((s) => (
                                <button key={s} type="button" onClick={() => handleVoiceDurationChange(s)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${voiceMaxDuration === s ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}>
                                    {voiceDurationLabel(s)}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* V-2: Recording quality */}
                    <div className="mt-2 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <p className="text-xs font-medium text-zinc-200">Recording quality</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">Higher quality uses more data and processing time</p>
                        <div className="mt-2 flex gap-2">
                            {(["high", "low"] as const).map((v) => (
                                <button key={v} type="button" onClick={() => handleVoiceQualityChange(v)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium capitalize transition-colors ${voiceQuality === v ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}>
                                    {v}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* V-3: Cloud transcription */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Cloud transcription</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Send audio to server for higher-accuracy speech recognition</p>
                        </div>
                        <button type="button" role="switch" aria-checked={voiceCloudTranscription}
                            onClick={() => handleVoiceCloudToggle(!voiceCloudTranscription)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${voiceCloudTranscription ? "bg-sky-500" : "bg-zinc-600"}`}>
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${voiceCloudTranscription ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* V-4: Confirm transcript before send */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Confirm before sending</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Review and edit the transcript before it is sent as a message</p>
                        </div>
                        <button type="button" role="switch" aria-checked={voiceConfirm}
                            onClick={() => handleVoiceConfirmToggle(!voiceConfirm)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${voiceConfirm ? "bg-sky-500" : "bg-zinc-600"}`}>
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${voiceConfirm ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Owner 18 Dec 2026: the status capsule above the mic */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Show voice status</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">The card above the mic that shows what Imotara is doing (listening, writing, speaking…). When it is off, a short line under the mic shows it instead.</p>
                        </div>
                        <button type="button" role="switch" aria-checked={showVoiceStatus} aria-label="Show voice status"
                            onClick={() => handleShowVoiceStatusToggle(!showVoiceStatus)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${showVoiceStatus ? "bg-sky-500" : "bg-zinc-600"}`}>
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${showVoiceStatus ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* Owner 18 Dec 2026: the voice guide lines in the chat */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Show guidance</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Short tips in the voice status card (speak now, pause and I&apos;ll answer…). On for your first 3 days.</p>
                        </div>
                        <button type="button" role="switch" aria-checked={showGuidance} aria-label="Show guidance"
                            onClick={() => handleShowGuidanceToggle(!showGuidance)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${showGuidance ? "bg-sky-500" : "bg-zinc-600"}`}>
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${showGuidance ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* #108 (owner 22 Nov 2026): Connect tab — OFF by default, shown only when switched on */}
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">Show Connect</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">Adds Connect to the menu — for booking a session with a human wellness companion. Off by default.</p>
                        </div>
                        <button type="button" role="switch" aria-checked={showConnectTab} aria-label="Show Connect"
                            onClick={() => handleShowConnectToggle(!showConnectTab)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${showConnectTab ? "bg-sky-500" : "bg-zinc-600"}`}>
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${showConnectTab ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>

                    {/* #335 (owner 26 Dec 2026): next step under replies — can be turned off */}
                    {nextStepAvailable && (
                    <div className="mt-2 flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                        <div>
                            <p className="text-xs font-medium text-zinc-200">{nextStepStrings("en").setting}</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">One small suggestion and two questions you could ask next, under the newest reply.</p>
                        </div>
                        <button type="button" role="switch" aria-checked={nextStepOn} aria-label="Suggest a next step under replies"
                            onClick={() => handleNextStepToggle(!nextStepOn)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${nextStepOn ? "bg-sky-500" : "bg-zinc-600"}`}>
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${nextStepOn ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                    </div>
                    )}
                    </>)}
                </section>

                {/* ── Group 4: Privacy & safety ────────────────────────── */}
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-widest text-zinc-400 shrink-0">Privacy &amp; safety</span>
                    <div className="flex-1 h-px bg-white/10" />
                </div>

                {/* Analysis mode overview */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Emotion analysis mode" open={emotionModeOpen} onToggle={toggleEmotionModeOpen} />
                    {emotionModeOpen && (<>
                    <p className="mt-1 text-xs leading-6 text-zinc-400 sm:text-sm">
                        This mode is shared between Chat, History, and Settings and is stored only in
                        this browser.
                    </p>

                    <div className="mt-3 inline-flex flex-wrap items-center gap-2">
                        <span
                            className={[
                                "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] backdrop-blur-sm",
                                consentBadgeClass,
                            ].join(" ")}
                        >
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${mode === "allow-remote" ? "bg-emerald-400" : mode === "auto" ? "bg-violet-400" : "bg-zinc-500"
                                    }`}
                            />
                            {consentLabel}
                        </span>

                        <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] text-zinc-300">
                            Change this from the Chat page using the toggle.
                        </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs sm:text-sm">
                        <Link
                            href="/chat"
                            className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-white/20"
                        >
                            Go to Chat
                        </Link>
                        <Link
                            href="/history"
                            className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-white/20"
                        >
                            View Emotion History
                        </Link>
                    </div>
                    </>)}
                </section>

                {/* ── Safety settings ──────────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Safety & crisis resources" open={safetyOpen} onToggle={toggleSafetyOpen} />
                    {safetyOpen && (<>

                    {/* A-3: Auto-routing transparency */}
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                        In <span className="text-zinc-200 font-medium">Auto</span> mode, Imotara tries local analysis first. Data is sent to the cloud only when local confidence is low.
                        Use <span className="text-zinc-200 font-medium">Local only</span> to keep everything on-device.
                    </p>

                    {/* P-3: Crisis country override */}
                    <div className="mt-4">
                        <p className="mb-2 text-xs font-medium text-zinc-400">Crisis resources country</p>
                        <p className="mb-2 text-[11px] text-zinc-500">By default, resources are auto-detected from your browser locale. Override if you need resources for a different country.</p>
                        <select
                            value={crisisCountry}
                            onChange={(e) => handleCrisisCountryChange(e.target.value)}
                            className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-white/20"
                        >
                            {CRISIS_COUNTRIES.map((c) => (
                                <option key={c.code} value={c.code}>{c.label}</option>
                            ))}
                        </select>
                    </div>

                    {/* P-1: Content guard sensitivity */}
                    <div className="mt-4">
                        <p className="mb-2 text-xs font-medium text-zinc-400">Content sensitivity</p>
                        <div className="flex flex-wrap gap-2">
                            {(["relaxed", "standard", "strict"] as const).map((v) => (
                                <button
                                    key={v}
                                    type="button"
                                    onClick={() => handleWebContentGuardChange(v)}
                                    className={`flex-1 text-center rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        webContentGuard === v
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    {v === "relaxed" ? "Relaxed" : v === "standard" ? "Standard" : "Strict"}
                                </button>
                            ))}
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500">Strict blocks adult content; Relaxed turns off the content filter.</p>
                    </div>

                    {/* P-2: Crisis detection threshold */}
                    <div className="mt-4">
                        <p className="mb-2 text-xs font-medium text-zinc-400">Crisis detection sensitivity</p>
                        <div className="flex flex-wrap gap-2">
                            {(["sensitive", "standard", "conservative"] as const).map((v) => (
                                <button
                                    key={v}
                                    type="button"
                                    onClick={() => handleWebCrisisThresholdChange(v)}
                                    className={`flex-1 text-center rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        webCrisisThreshold === v
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    {v === "sensitive" ? "Sensitive" : v === "standard" ? "Standard" : "Conservative"}
                                </button>
                            ))}
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500">Sensitive surfaces resources at earliest signs; Conservative only for clear distress.</p>
                    </div>
                    </>)}
                </section>

                {/* Local data controls */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Local data controls" open={localDataOpen} onToggle={toggleLocalDataOpen} />
                    {localDataOpen && (<>
                    <p className="mt-1 text-xs leading-6 text-zinc-400 sm:text-sm">
                        These actions affect only this browser on this device. They do not
                        touch any future cloud backups or accounts.
                    </p>

                    {/* S-6: Chat thread auto-cleanup */}
                    <div className="mt-3">
                        <p className="mb-1.5 text-xs font-medium text-zinc-300">Auto-delete chat threads older than</p>
                        <div className="flex flex-wrap gap-2">
                            {CHAT_CLEANUP_OPTIONS.map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => handleChatCleanupChange(d)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${chatCleanupDays === d ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}
                                >
                                    {d === 0 ? "Never" : `${d} days`}
                                </button>
                            ))}
                        </div>
                        {chatCleanupDays > 0 && (
                            <p className="mt-1.5 text-[11px] text-zinc-500">Threads older than {chatCleanupDays} days were removed. This setting applies immediately.</p>
                        )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs sm:text-sm">
                        <button
                            type="button"
                            onClick={handleClearChat}
                            disabled={busy !== null}
                            className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {busy === "chat" || busy === "all" ? "Clearing chat…" : "Clear Chat conversations"}
                        </button>

                        <button
                            type="button"
                            onClick={handleClearHistory}
                            disabled={busy !== null}
                            className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {busy === "history" || busy === "all" ? "Clearing history…" : "Clear Emotion History"}
                        </button>

                        <button
                            type="button"
                            onClick={handleClearAll}
                            disabled={busy !== null}
                            className="rounded-xl border border-rose-400/50 bg-rose-600/20 px-3 py-1.5 text-zinc-100 shadow-sm transition hover:bg-rose-500/30 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {busy === "all" ? "Clearing all…" : "Clear ALL local Imotara data"}
                        </button>
                    </div>

                    {status && <p className="mt-3 text-[11px] text-zinc-400">{status}</p>}
                    </>)}
                </section>

                {/* ── Export Data (JSON) ──────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Export data" open={exportDataOpen} onToggle={toggleExportDataOpen} />
                    {exportDataOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                        Download all your local chat history as a JSON file. This only includes messages stored on this device.
                    </p>
                    <button
                        type="button"
                        onClick={handleExportData}
                        disabled={exportBusy}
                        className="mt-3 rounded-xl border border-sky-400/30 bg-sky-500/10 px-4 py-2 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
                    >
                        {exportBusy ? "Preparing…" : "Download JSON"}
                    </button>
                    </>)}
                </section>

                {/* ── Remote History Sync ─────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Cloud backup" open={remoteSyncOpen} onToggle={toggleRemoteSyncOpen} />
                    {remoteSyncOpen && (<>
                    {sbEmail && (
                        <p className="mt-1 text-[11px] text-emerald-400">Signed in as {sbEmail}</p>
                    )}
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                        Off by default. When it is on, your chats are copied to Imotara&apos;s secure cloud so you can restore them or see them on another device. When it is off, your chat history stays only in this browser. Free for everyone who is signed in.
                    </p>
                    {sbEmail ? (<>
                        {/* Same switch as every other Settings toggle (owner, 14 Nov 2026) */}
                        <div className="mt-3 flex items-center justify-between gap-3">
                            <span id="cloud-backup-label" className="text-xs text-zinc-200">Back up my chats to Imotara&apos;s cloud</span>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={cloudBackup}
                                aria-labelledby="cloud-backup-label"
                                aria-describedby="cloud-backup-help"
                                onClick={() => toggleCloudBackup(!cloudBackup)}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${cloudBackup ? "bg-sky-500" : "bg-zinc-600"}`}
                            >
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${cloudBackup ? "translate-x-4" : "translate-x-0"}`} />
                            </button>
                        </div>
                        <p id="cloud-backup-help" className="mt-1 text-[11px] text-zinc-500">
                            {cloudBackup ? "On — new chats are backed up." : "Off — nothing is copied to the cloud."}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={handleSyncNow}
                                disabled={syncBusy || !cloudBackup}
                                className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-4 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/20 disabled:opacity-50"
                            >
                                {syncBusy ? "Saving…" : "Back up now"}
                            </button>
                            <button
                                type="button"
                                onClick={handleSignOut}
                                disabled={signingOut}
                                className="rounded-xl border border-zinc-500/40 bg-zinc-700/30 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-600/30 disabled:opacity-50"
                            >
                                {signingOut ? "Signing out…" : "Sign out"}
                            </button>
                        </div>
                    </>) : (
                        <p className="mt-2 text-[11px] text-zinc-500">
                            To use cloud backup, sign in using the <strong className="text-zinc-400">Sign in</strong> section at the top of this page.
                        </p>
                    )}
                    {syncMsg && <p className="mt-2 text-[11px] text-zinc-400">{syncMsg}</p>}
                    </>)}
                </section>

                {/* Cross-device continuity (optional) */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Sync with another device (optional)" open={deviceSyncOpen} onToggle={toggleDeviceSyncOpen} />
                    {deviceSyncOpen && (<>
                    <p className="mt-1 text-xs leading-6 text-zinc-400 sm:text-sm">
                        If you enter the same Link Key on both Web and Mobile, your remote chat history
                        will appear on both. Treat this key like a private password.
                    </p>

                    <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                        <input
                            value={linkKey}
                            onChange={(e) => {
                                setLinkKey(e.target.value);
                                setLinkKeyStatus(null);
                            }}
                            placeholder="Paste a Link Key (e.g., 8–20 characters)"
                            className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-white/20"
                        />
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={saveLinkKey}
                                className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs text-zinc-100 shadow-sm transition hover:bg-white/20"
                            >
                                Save
                            </button>
                            <button
                                type="button"
                                onClick={copyLinkKey}
                                className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs text-zinc-100 shadow-sm transition hover:bg-white/20"
                            >
                                Copy
                            </button>
                            <button
                                type="button"
                                onClick={clearLinkKey}
                                className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-zinc-100 shadow-sm transition hover:bg-black/45"
                            >
                                Clear
                            </button>
                        </div>
                    </div>

                    {linkKeyStatus ? (
                        <p className="mt-2 text-xs text-zinc-400">{linkKeyStatus}</p>
                    ) : null}

                    <p className="mt-3 text-[11px] text-zinc-500">
                        Tip: Use a short memorable phrase (no spaces) and set the same value on mobile later.
                    </p>
                    </>)}
                </section>

                {/* ── Group 5: Advanced ────────────────────────────────── */}
                {/* The old single "Advanced" umbrella accordion has been dismantled —
                    every section below is now individually collapsible, same as the
                    rest of the page (see useSectionOpen / SectionToggleHeader). */}
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-widest text-zinc-400 shrink-0">Advanced</span>
                    <div className="flex-1 h-px bg-white/10" />
                </div>

                {/* ── Companion insights ───────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Companion insights" open={companionInsightsOpen} onToggle={toggleCompanionInsightsOpen} />
                    {companionInsightsOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">Control how often Imotara generates your emotional arc, companion letter, and open-loop prompts.</p>

                    {/* G-1: Emotional arc cadence — gated: Imotara Plus (GROWTH_ARC) */}
                    {growthArcGate.allowed ? (
                    <div className="mt-4">
                        <div className="flex items-center gap-2 mb-1">
                            <p className="text-xs font-medium text-zinc-400">Emotional arc — every</p>
                            {growthArcGate.nudge && (
                                <Link href="/upgrade" className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition">Plus</Link>
                            )}
                        </div>
                        <p className="mb-2 text-[11px] text-zinc-500">How many days between narrative summaries of your emotional journey</p>
                        <div className="flex flex-wrap gap-2">
                            {[7, 14, 30, 60].map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => handleWebArcCadenceChange(d)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        webArcCadenceDays === d
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    {d} days
                                </button>
                            ))}
                        </div>
                    </div>
                    ) : (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-2.5 opacity-60">
                        <div>
                            <p className="text-xs font-medium text-zinc-300">Emotional arc cadence</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">{growthArcGate.reason}</p>
                        </div>
                        <Link href="/upgrade" className="shrink-0 rounded-full bg-indigo-500/20 px-2.5 py-1 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/30 transition">Upgrade →</Link>
                    </div>
                    )}

                    {/* G-2: Companion letter cadence — gated: Imotara Plus (COMPANION_LETTER) */}
                    {companionLetterGate.allowed ? (
                    <div className="mt-4">
                        <div className="flex items-center gap-2 mb-1">
                            <p className="text-xs font-medium text-zinc-400">Companion letter — every</p>
                            {companionLetterGate.nudge && (
                                <Link href="/upgrade" className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition">Plus</Link>
                            )}
                        </div>
                        <p className="mb-2 text-[11px] text-zinc-500">How many days between personal letters from your companion</p>
                        <div className="flex flex-wrap gap-2">
                            {[7, 14, 30, 60].map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => handleWebLetterCadenceChange(d)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        webLetterCadenceDays === d
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    {d} days
                                </button>
                            ))}
                        </div>
                    </div>
                    ) : (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-2.5 opacity-60">
                        <div>
                            <p className="text-xs font-medium text-zinc-300">Companion letter cadence</p>
                            <p className="mt-0.5 text-[11px] text-zinc-500">{companionLetterGate.reason}</p>
                        </div>
                        <Link href="/upgrade" className="shrink-0 rounded-full bg-indigo-500/20 px-2.5 py-1 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/30 transition">Upgrade →</Link>
                    </div>
                    )}

                    {/* Letters from Imotara — archive with TTS, reactions, replies */}
                    {letterArchive.length > 0 && (
                    <div className="mt-6">
                        <div className="flex items-center justify-between mb-3">
                            <div>
                                <p className="text-xs font-semibold text-zinc-300">💌 Letters from Imotara</p>
                                <p className="text-[11px] text-zinc-500 mt-0.5">{letterArchive.length} letter{letterArchive.length !== 1 ? "s" : ""} saved — react, reply, or listen</p>
                            </div>
                        </div>
                        <div className="space-y-3">
                            {letterArchive.map((letter) => {
                                const isOpen = expandedLetterId === letter.id;
                                const isSpeaking = speakingLetterId === letter.id;
                                const date = new Date(letter.generatedAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
                                return (
                                    <div key={letter.id} className="rounded-2xl border border-violet-400/20 bg-violet-500/5 overflow-hidden">
                                        {/* Header */}
                                        <button
                                            type="button"
                                            onClick={() => setExpandedLetterId(isOpen ? null : letter.id)}
                                            className="w-full flex items-center justify-between px-4 py-3 text-start hover:bg-white/5 transition"
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="text-lg">💌</span>
                                                <div>
                                                    <p className="text-xs font-semibold text-zinc-200">From {letter.companionName}</p>
                                                    <p className="text-[11px] text-zinc-500">{date}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {letter.reaction && <span className="text-sm">{letter.reaction}</span>}
                                                {letter.reply && <span className="text-[10px] text-indigo-400">replied</span>}
                                                <span className="text-zinc-600 text-xs">{isOpen ? "▲" : "▼"}</span>
                                            </div>
                                        </button>

                                        {isOpen && (
                                            <div className="border-t border-white/8">
                                                {/* Letter body */}
                                                <div className="px-4 py-3 max-h-64 overflow-y-auto">
                                                    <p className="text-sm text-zinc-300 leading-7 whitespace-pre-wrap">{letter.body}</p>
                                                </div>

                                                {/* Actions */}
                                                <div className="flex gap-2 px-4 py-3 border-t border-white/8">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleLetterTTS(letter)}
                                                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${isSpeaking ? "border-indigo-400/40 bg-indigo-500/15 text-indigo-300" : "border-white/15 bg-white/5 text-zinc-400 hover:bg-white/10"}`}
                                                    >
                                                        <span>{isSpeaking ? "⏹" : "🔊"}</span>
                                                        {isSpeaking ? "Stop" : "Listen"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setExpandedLetterId(`${letter.id}-react`)}
                                                        className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:bg-white/10 transition"
                                                    >
                                                        <span>{letter.reaction ?? "🤍"}</span> React
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setExpandedLetterId(`${letter.id}-reply`)}
                                                        className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:bg-white/10 transition"
                                                    >
                                                        ↩ {letter.reply ? "Edit reply" : "Write reply"}
                                                    </button>
                                                </div>

                                                {/* Reaction picker */}
                                                {expandedLetterId === `${letter.id}-react` && (
                                                    <div className="px-4 pb-3 flex flex-wrap gap-2">
                                                        {LETTER_EMOJIS.map((emoji) => (
                                                            <button
                                                                key={emoji}
                                                                type="button"
                                                                onClick={() => {
                                                                    const next = letter.reaction === emoji ? undefined : emoji;
                                                                    updateLetterInState(letter.id, { reaction: next });
                                                                    setExpandedLetterId(letter.id);
                                                                }}
                                                                className={`text-xl p-1.5 rounded-lg transition ${letter.reaction === emoji ? "bg-indigo-500/20 ring-1 ring-indigo-400/40" : "hover:bg-white/8"}`}
                                                            >
                                                                {emoji}
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}

                                                {/* Reply box */}
                                                {expandedLetterId === `${letter.id}-reply` && (
                                                    <div className="px-4 pb-4 space-y-2">
                                                        <p className="text-[11px] text-zinc-500">Your reply to {letter.companionName}:</p>
                                                        <textarea
                                                            value={letterReplyDraft[letter.id] ?? letter.reply ?? ""}
                                                            onChange={(e) => setLetterReplyDraft((prev) => ({ ...prev, [letter.id]: e.target.value }))}
                                                            placeholder={`Write back to ${letter.companionName}…`}
                                                            rows={4}
                                                            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-zinc-200 placeholder-zinc-600 resize-none focus:outline-none focus:border-indigo-400/40"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const text = (letterReplyDraft[letter.id] ?? "").trim();
                                                                if (!text) return;
                                                                updateLetterInState(letter.id, { reply: text, replyAt: Date.now() });
                                                                setExpandedLetterId(letter.id);
                                                            }}
                                                            disabled={!(letterReplyDraft[letter.id] ?? "").trim()}
                                                            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-white transition"
                                                        >
                                                            Save reply
                                                        </button>
                                                        {letter.reply && (
                                                            <p className="text-[10px] text-zinc-600">
                                                                ✓ Replied {letter.replyAt ? new Date(letter.replyAt).toLocaleDateString() : ""}
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    )}

                    {/* G-3: Open-loop thresholds */}
                    <div className="mt-4 rounded-xl border border-white/8 bg-white/4 px-3 py-3 space-y-3">
                        <p className="text-xs font-medium text-zinc-200">Open-loop detection</p>
                        <div className="space-y-1">
                            <p className="mb-1 text-[11px] text-zinc-400">Minimum threads before showing a prompt</p>
                            <div className="flex flex-wrap gap-2">
                                {[2, 3, 5, 8].map((n) => (
                                    <button
                                        key={n}
                                        type="button"
                                        onClick={() => handleWebOpenLoopThreadsChange(n)}
                                        className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                            webOpenLoopThreads === n
                                                ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                                : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                        }`}
                                    >
                                        {n}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-1">
                            <p className="mb-1 text-[11px] text-zinc-400">Minimum days since last mention</p>
                            <div className="flex flex-wrap gap-2">
                                {[7, 14, 21, 30].map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => handleWebOpenLoopAgeChange(d)}
                                        className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                            webOpenLoopAgeDays === d
                                                ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                                : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                        }`}
                                    >
                                        {d}d
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                    </>)}
                </section>

                {/* ── History management ───────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="History management" open={historyMgmtOpen} onToggle={toggleHistoryMgmtOpen} />
                    {historyMgmtOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">Auto-delete emotion history older than a chosen threshold to manage storage.</p>

                    {/* M-2: Auto-cleanup */}
                    <div className="mt-4">
                        <p className="mb-2 text-xs font-medium text-zinc-400">Auto-delete records older than</p>
                        <div className="flex flex-wrap gap-2">
                            {AUTO_CLEANUP_OPTIONS.map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => handleAutoCleanupChange(d)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        autoCleanupDays === d
                                            ? "border-sky-400/60 bg-sky-500/12 text-sky-200"
                                            : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                                    }`}
                                >
                                    {d === 0 ? "Never" : `${d} days`}
                                </button>
                            ))}
                        </div>
                        {autoCleanupDays > 0 && (
                            <p className="mt-2 text-[11px] text-zinc-500">Records older than {autoCleanupDays} days will be removed when you open this page.</p>
                        )}
                    </div>
                    </>)}
                </section>

                {/* ── Tips, tours & notices ────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Tips & tours" open={tipsToursOpen} onToggle={toggleTipsToursOpen} />
                    {tipsToursOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">Reset in-app tips and feature discovery cards.</p>
                    <div className="mt-4 space-y-3">
                        {/* O-1: Discovery reset + O-1b: visibility toggle */}
                        <div className="rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <p className="text-xs font-medium text-zinc-200">Feature discovery cards</p>
                                    <p className="mt-0.5 text-[11px] text-zinc-500">Cards that introduce Trends, Offline mode, Companion, and more</p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={showDiscoveryCards}
                                    onClick={() => handleDiscoveryCardsToggle(!showDiscoveryCards)}
                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${showDiscoveryCards ? "bg-sky-500" : "bg-zinc-600"}`}
                                >
                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${showDiscoveryCards ? "translate-x-4" : "translate-x-0"}`} />
                                </button>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/8 pt-3">
                                <p className="text-[11px] text-zinc-500">Already dismissed a card? Reset to see them again.</p>
                                <button
                                    type="button"
                                    onClick={handleDiscoveryReset}
                                    className="shrink-0 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10"
                                >
                                    Reset
                                </button>
                            </div>
                        </div>
                        {discoveryResetMsg && <p className="text-[11px] text-sky-400">{discoveryResetMsg}</p>}

                        {/* O-3: First-message tip reset */}
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                            <div>
                                <p className="text-xs font-medium text-zinc-200">Welcome tip</p>
                                <p className="mt-0.5 text-[11px] text-zinc-500">The starter prompt shown when you open Chat for the first time</p>
                            </div>
                            <button
                                type="button"
                                onClick={handleFirstMsgReset}
                                className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10"
                            >
                                Reset
                            </button>
                        </div>
                        {firstMsgResetMsg && <p className="text-[11px] text-sky-400">{firstMsgResetMsg}</p>}

                        {/* O-2: Restart onboarding */}
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                            <div>
                                <p className="text-xs font-medium text-zinc-200">Restart onboarding</p>
                                <p className="mt-0.5 text-[11px] text-zinc-500">Walk through the intro flow again. Your data, history, and settings are not affected.</p>
                            </div>
                            <button
                                type="button"
                                onClick={handleRestartOnboarding}
                                className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10"
                            >
                                Restart
                            </button>
                        </div>
                        {onboardingResetMsg && <p className="text-[11px] text-sky-400">{onboardingResetMsg}</p>}
                    </div>
                    </>)}
                </section>

                {/* ── Data dashboard ──────────────────────────────────── */}
                <DataDashboard getStorageSummary={getStorageSummary} />

                {/* ── Emotional fingerprint ────────────────────────────── */}
                {fingerprintShow && (
                    <div className="relative">
                        <EmotionalFingerprint />
                        <button
                            type="button"
                            onClick={() => handleFingerprintShowToggle(false)}
                            title="Hide emotional fingerprint"
                            className="absolute end-3 top-3 rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-[10px] text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
                        >
                            Hide
                        </button>
                    </div>
                )}

                {/* ── Companion memory viewer ──────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                            <SectionToggleHeader title="Companion memory" open={companionMemoryOpen} onToggle={toggleCompanionMemoryOpen} />
                            {companionMemoryOpen && (
                            <p className="mt-0.5 text-xs text-zinc-500">
                                Things Imotara has learned about you — used to personalise responses.
                            </p>
                            )}
                        </div>
                        {companionMemoryOpen && (
                        <button
                            type="button"
                            onClick={loadMemories}
                            disabled={memoriesLoading}
                            className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:bg-white/10 disabled:opacity-50"
                        >
                            {memoriesLoading ? "Loading…" : "Refresh"}
                        </button>
                        )}
                    </div>

                    {companionMemoryOpen && (<>
                    {memories.length === 0 && !memoriesLoading && (
                        <p className="mt-3 text-xs text-zinc-500 italic">
                            No memories yet — Imotara will pick up facts as you chat.
                        </p>
                    )}

                    {memories.length > 0 && (
                        <ul className="mt-3 space-y-2">
                            {memories.map((m) => (
                                <li
                                    key={m.id}
                                    className="flex items-start justify-between gap-3 rounded-xl border border-white/8 bg-white/5 px-3 py-2"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs text-zinc-100">{m.value}</p>
                                        <p className="mt-0.5 text-[10px] text-zinc-500">
                                            {m.type} · {m.key} · {Math.round(m.confidence * 100)}% confidence
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => deleteMemory(m.id)}
                                        disabled={memoriesDeletingId === m.id}
                                        aria-label="Forget this memory"
                                        className="shrink-0 rounded-md px-2 py-0.5 text-[10px] text-zinc-500 transition hover:bg-red-500/20 hover:text-red-400 disabled:opacity-40"
                                    >
                                        {memoriesDeletingId === m.id ? "…" : "Forget"}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {/* M-1: Memory cap */}
                    <div className="mt-4">
                        <p className="text-xs font-medium text-zinc-300">Memory cap</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">Maximum number of facts Imotara retains about you</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {(MEMORY_MAX_OPTIONS as readonly number[]).map((n) => (
                                <button key={n} type="button" onClick={() => handleMemoryMaxItemsChange(n)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${memoryMaxItems === n ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}>
                                    {n} items
                                </button>
                            ))}
                        </div>
                    </div>
                    </>)}
                </section>

                {/* NF-3: Family Emotional Snapshot */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <div className="mb-3">
                        <SectionToggleHeader title="Family Snapshot" open={familySnapshotOpen} onToggle={toggleFamilySnapshotOpen} />
                        {familySnapshotOpen && (
                        <p className="mt-1 text-xs text-zinc-400">
                            Share a private link showing your week&apos;s emotional tone. No account needed — it&apos;s encoded in the link.
                        </p>
                        )}
                    </div>
                    {familySnapshotOpen && (<>
                    <button
                        type="button"
                        onClick={generateFamilySnapshot}
                        className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                        Generate snapshot link
                    </button>
                    {familySnapUrl && (
                        <div className="mt-3 space-y-2 animate-fade-in">
                            <p className="break-all rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-zinc-400 select-all">
                                {familySnapUrl}
                            </p>
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={copyFamilySnapUrl}
                                    className="text-[11px] text-indigo-400 underline underline-offset-2 hover:text-indigo-300 transition"
                                >
                                    {familySnapCopied ? "Copied ✓" : "Copy link"}
                                </button>
                                <a
                                    href={familySnapUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] text-zinc-500 hover:text-zinc-300 transition underline underline-offset-2"
                                >
                                    Preview →
                                </a>
                            </div>
                            <p className="text-[10px] text-zinc-600">This link encodes your data locally — nothing is sent to a server.</p>
                        </div>
                    )}
                    </>)}
                </section>

                {/* B-5: How It Works — prominent card (mirrors mobile HowItWorksModal) */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <div className="mb-3">
                        <SectionToggleHeader
                            title={
                                <span className="inline-flex items-center gap-2">
                                    <span className="text-base">ℹ️</span>
                                    How to use Imotara
                                </span>
                            }
                            open={howToUseOpen}
                            onToggle={toggleHowToUseOpen}
                        />
                    </div>
                    {howToUseOpen && (<>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {([
                            { icon: "💬", title: "Just talk", body: "Share what's on your mind — worries, stress, or how your day went. No right way to start. Imotara listens without judgement." },
                            { icon: "🌐", title: "Works everywhere", body: "Online? Imotara crafts thoughtful replies. Offline? Local mode keeps conversations going — no interruptions." },
                            { icon: "🎨", title: "Make it yours", body: "Choose your companion's name, tone, language, and response style. Adjust accent colour and text size in Appearance above." },
                            { icon: "🔒", title: "Your data, your control", body: "Everything stays on this device unless you choose to sync. Nothing is sold. Export or delete your history anytime from Settings." },
                        ] as { icon: string; title: string; body: string }[]).map((step) => (
                            <div key={step.title} className="flex items-start gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-3">
                                <span className="mt-0.5 text-xl shrink-0">{step.icon}</span>
                                <div>
                                    <p className="text-xs font-semibold text-zinc-100">{step.title}</p>
                                    <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">{step.body}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                            href="/guide"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-4 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/20"
                        >
                            Full guide →
                        </Link>
                        <Link
                            href="/privacy"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-zinc-300 transition hover:bg-white/10"
                        >
                            Privacy policy
                        </Link>
                        <Link
                            href="/terms"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-zinc-300 transition hover:bg-white/10"
                        >
                            Terms
                        </Link>
                    </div>
                    </>)}
                </section>

                {/* ── Network ──────────────────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Network" open={networkOpen} onToggle={toggleNetworkOpen} />
                    {networkOpen && (<>
                    <p className="mt-1 text-xs text-zinc-400">Fine-tune how Imotara communicates with its backend.</p>

                    {/* M-3: Status poll interval */}
                    <div className="mt-4">
                        <p className="text-xs font-medium text-zinc-300">Online status poll interval</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">How often to check connection status (seconds)</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {(STATUS_POLL_OPTIONS as readonly number[]).map((s) => (
                                <button key={s} type="button" onClick={() => handleStatusPollChange(s)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${statusPollInterval === s ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}>
                                    {s}s
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* G-M11: API timeout */}
                    <div className="mt-4">
                        <p className="text-xs font-medium text-zinc-300">API request timeout</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">Maximum wait time before a request is considered failed</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {(API_TIMEOUT_OPTIONS as readonly number[]).map((s) => (
                                <button key={s} type="button" onClick={() => handleApiTimeoutChange(s)}
                                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${apiTimeoutSecs === s ? "border-sky-400/60 bg-sky-500/12 text-sky-200" : "border-white/15 bg-white/4 text-zinc-400 hover:border-white/25 hover:text-zinc-200"}`}>
                                    {s}s
                                </button>
                            ))}
                        </div>
                    </div>
                    </>)}
                </section>

                {/* Data & privacy copy */}
                <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Data & privacy" open={dataPrivacyOpen} onToggle={toggleDataPrivacyOpen} />
                    {dataPrivacyOpen && (<>
                    <p className="mt-1 text-xs leading-6 text-zinc-400 sm:text-sm">
                        Your conversations are kept in this browser. Cloud backup is off unless
                        you switch it on (see Cloud backup above). To reply, messages go to our service providers.
                        No ads, nothing sold — and you can delete your account and everything
                        in it below.
                    </p>

{orgMember && !reportConsentApplicable && (
                        <p className="mt-4 rounded-xl border border-white/10 bg-white/4 px-4 py-3 text-[11px] leading-5 text-zinc-400">
                            {reportConsentOrg ?? "Your organisation"} sees only weekly totals of how its teams feel, for groups of
                            10 or more people — never your words, and never your own mood.
                        </p>
                    )}

{reportConsentApplicable && (
                        <div className="mt-4 flex items-start justify-between rounded-xl border border-sky-500/20 bg-sky-500/6 px-4 py-3">
                            <div className="min-w-0 pe-4">
                                <p className="text-sm font-medium text-sky-200">Share my individual wellbeing trends</p>
                                <p className="mt-0.5 text-[11px] text-zinc-400">
                                    {reportConsentOrg ? `${reportConsentOrg}'s` : "Your organisation's"} admin can see your own
                                    mood trends alongside other members.
                                </p>
                                <p className="mt-1 text-[11px] text-zinc-500">
                                    Turn this off and they will see <strong className="text-zinc-400">no information about you
                                    specifically</strong>. Your conversations still count towards the organisation&apos;s overall
                                    figures, anonymously — so turning it off never makes you look absent.
                                </p>
                                <p className="mt-1 text-[11px] text-zinc-500">Imotara never shows anyone the contents of your conversations.</p>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={reportConsent}
                                aria-label="Share my individual wellbeing trends with my organisation"
                                disabled={reportConsentSaving}
                                onClick={toggleReportConsent}
                                className={`relative ms-4 mt-1 inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-60 ${reportConsent ? "bg-sky-500" : "bg-zinc-600"}`}
                            >
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${reportConsent ? "translate-x-4" : "translate-x-0"}`} />
                            </button>
                        </div>
                    )}

                    <p className="mt-3 text-xs text-zinc-500">
                        For full details, see our{" "}
                        <Link href="/privacy" className="underline underline-offset-2 hover:text-zinc-300">Privacy</Link>{" "}
                        and{" "}
                        <Link href="/terms" className="underline underline-offset-2 hover:text-zinc-300">Terms</Link>{" "}
                        pages.
                    </p>
                    </>)}
                </section>

                {/* ── Delete Account ───────────────────────────────────── */}
                <section className="imotara-glass-soft rounded-2xl border border-rose-500/15 px-4 py-4 sm:px-5 sm:py-5">
                    <SectionToggleHeader title="Delete account" open={deleteAccountOpen} onToggle={toggleDeleteAccountOpen} titleClassName="text-sm font-semibold text-rose-300 sm:text-base" />
                    {deleteAccountOpen && (<>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                        {sbEmail
                            ? "Permanently delete your Imotara account and all associated cloud data — conversations, memories, and settings. This cannot be undone."
                            : "Clear all Imotara data from this device — conversations, memories, and settings. If you have a cloud account on another device, sign in first to delete it there too."}
                    </p>
                    <button
                        type="button"
                        onClick={handleDeleteAccount}
                        disabled={deletingAccount}
                        className="mt-3 rounded-xl border border-rose-500/40 bg-rose-600/15 px-4 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-600/25 disabled:opacity-50"
                    >
                        {deletingAccount ? "Deleting…" : sbEmail ? "Delete my account" : "Clear all local data"}
                    </button>
                    {deleteAccountMsg && (
                        <p className={`mt-2 text-[11px] ${deleteAccountMsg.startsWith("Could not") ? "text-rose-400" : "text-zinc-400"}`}>{deleteAccountMsg}</p>
                    )}
                    </>)}
                </section>

                {/* Version footer intentionally removed (global footer already shows version) */}
            </div>
        </main>
    );
}

// ── Cancel Subscription Panel ─────────────────────────────────────────────────
function CancelSubscriptionPanel({ tierLabel }: { tierLabel: string }) {
    const [show, setShow] = React.useState(false);
    const [cancelling, setCancelling] = React.useState(false);
    const [msg, setMsg] = React.useState("");

    async function handleCancel() {
        if (!confirm(`Cancel your ${tierLabel} subscription? You'll keep access until the end of your billing period.`)) return;
        setCancelling(true);
        try {
            const r = await fetch("/api/subscription/cancel", { method: "POST", credentials: "same-origin" });
            const j = await r.json();
            if (r.ok) { setMsg(j.message ?? "Subscription cancelled."); setShow(false); }
            else { setMsg(j.error ?? "Failed to cancel."); }
        } finally { setCancelling(false); }
    }

    return (
        <div className="mt-4 border-t border-white/8 pt-3">
            {!show ? (
                <button onClick={() => setShow(true)} className="text-xs text-zinc-600 hover:text-zinc-400 transition underline underline-offset-2">
                    Cancel subscription
                </button>
            ) : (
                <div className="space-y-2">
                    <p className="text-xs text-zinc-400">You will keep access to {tierLabel} until the end of your current billing period. After that, your plan reverts to Free.</p>
                    {msg && <p className="text-xs text-emerald-400">{msg}</p>}
                    <div className="flex gap-2">
                        <button onClick={handleCancel} disabled={cancelling}
                            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-50">
                            {cancelling ? "Cancelling…" : "Confirm cancel"}
                        </button>
                        <button onClick={() => setShow(false)} className="text-xs text-zinc-500 hover:text-zinc-300 transition">Keep subscription</button>
                    </div>
                </div>
            )}
        </div>
    );
}

// ── Payment History Panel ─────────────────────────────────────────────────────
function PaymentHistoryPanel() {
    interface Invoice { id: string; invoice_number: string; description: string; amount_paise: number; currency: string; payment_gateway: string; status: string; issued_at: string; tier: string | null }
    const [invoices, setInvoices] = React.useState<Invoice[]>([]);
    const [loading, setLoading] = React.useState(false);
    const [show, setShow] = React.useState(false);

    async function load() {
        if (invoices.length > 0) return;
        setLoading(true);
        try {
            const r = await fetch("/api/invoice", { credentials: "same-origin" });
            if (r.ok) setInvoices((await r.json()).invoices ?? []);
        } finally { setLoading(false); }
    }

    function formatAmt(smallestUnit: number, currency: string) {
        if (smallestUnit === 0) return "—";
        try {
            return new Intl.NumberFormat("en", {
                style: "currency", currency,
                minimumFractionDigits: 2, maximumFractionDigits: 2,
            }).format(smallestUnit / 100);
        } catch {
            return `${(smallestUnit / 100).toFixed(2)} ${currency}`;
        }
    }

    const GATEWAY: Record<string, string> = { razorpay:"Card / UPI", apple:"Apple", google_play:"Google Play", stripe:"Card" };

    return (
        <section className="imotara-glass-soft rounded-2xl px-4 py-4 sm:px-5 sm:py-5">
            <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-50 sm:text-base">Payment history</h2>
                <button onClick={() => { setShow((v) => !v); if (!show) load(); }}
                    className="text-xs text-zinc-500 hover:text-zinc-300 transition">
                    {show ? "Hide" : "View"}
                </button>
            </div>
            {show && (
                loading ? <p className="mt-3 text-xs text-zinc-500">Loading…</p>
                : invoices.length === 0 ? <p className="mt-3 text-xs text-zinc-500">No payment records found.</p>
                : (
                    <div className="mt-3 space-y-2">
                        {invoices.map((inv) => (
                            <div key={inv.id} className="flex items-center justify-between rounded-xl border border-white/8 bg-white/4 px-3 py-2">
                                <div className="min-w-0">
                                    <p className="text-xs font-medium text-zinc-200 truncate">{inv.description}</p>
                                    <p className="text-[10px] text-zinc-500">{new Date(inv.issued_at).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" })} · {GATEWAY[inv.payment_gateway] ?? inv.payment_gateway}</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 ms-2">
                                    <span className="text-xs font-semibold text-zinc-200">{formatAmt(inv.amount_paise, inv.currency)}</span>
                                    <a href={`/api/invoice/${inv.id}?download=1`} target="_blank" rel="noopener noreferrer"
                                        className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-zinc-400 hover:text-zinc-200 transition">
                                        Receipt
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                )
            )}
        </section>
    );
}
