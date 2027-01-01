// src/app/chat/page.tsx
"use client";

import { detectLatinLang, looksEnglish } from "@/lib/lang/latinLang";
import StatusLine, { useStatusText, useSteps } from "@/components/imotara/StatusLine";
import { occupationFrom, occupationFact, placeFact } from "@/lib/memory/memoryFacts";
import Link from "next/link";
import Image from "next/image";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  MessageSquare,
  Plus,
  Send,
  Trash2,
  Download,
  Eraser,
  RefreshCw,
  Mic,
  MicOff,
  Keyboard,
  AudioLines,
  X,
  Search,
  X as XIcon,
  Star,
  Wind,
  Copy,
  Check as CheckIcon,
  Volume2,
  VolumeX,
  Pencil,
  ChevronDown,
  Heart,
  MoreVertical,
} from "lucide-react";
import Toast, { type ToastType } from "@/components/imotara/Toast";
import dynamic from "next/dynamic";

// P2-22 (code_review_audit_2026_08_14): only ever rendered when the user
// explicitly opens it (showBreathing toggle below) — never visible on
// initial mount, so there's no reason for its code to be part of the
// initial chat/page.tsx bundle. ssr:false since it's pure client interaction
// (animation timers) with nothing meaningful to server-render.
const BreathingWidget = dynamic(() => import("@/components/imotara/BreathingWidget"), { ssr: false });
import MoodSummaryCard from "@/components/imotara/MoodSummaryCard";
import type { AppMessage } from "@/lib/imotara/useAnalysis";
import { syncHistory } from "@/lib/imotara/syncHistoryAdapter";
import ConflictReviewButton from "@/components/imotara/ConflictReviewButton";
import AnalysisConsentToggle from "@/components/imotara/AnalysisConsentToggle";
import { useAnalysisConsent } from "@/hooks/useAnalysisConsent";
import type { AnalysisResult } from "@/types/analysis";
import { runLocalAnalysis } from "@/lib/imotara/runLocalAnalysis";
import { runAnalysisWithConsent } from "@/lib/imotara/runAnalysisWithConsent";
import { runRespondWithConsent } from "@/lib/imotara/runRespondWithConsent";
import { detectLangFromRomanHints } from "@/lib/imotara/respondRemote";
import { detectReplyLatinLang } from "@/lib/lang/replyLatinLang";
import { webTranscriptionLangHint } from "@/lib/voice/transcriptionLangHint";
import { nextSpokenState, spokenFields, type SpokenState } from "@/lib/imotara/spokenTurn";
import { saveSample } from "@/lib/imotara/history";
import { warmWelcomeBody } from "@/lib/imotara/warmWelcome";

/** ⛔ "auto" is not a language — before anything is typed it means the browser's own. */
function welcomeLang(preferred?: string | null): string {
  if (preferred && preferred !== "auto") return preferred;
  try {
    return (typeof navigator !== "undefined" && navigator.language ? navigator.language : "en").split(/[-_]/)[0];
  } catch {
    return "en";
  }
}
import type { Emotion } from "@/types/history";
import { getUserScopeId as getSharedScopeId } from "@/lib/imotara/userScope";
import { isCloudBackupOn } from "@/lib/imotara/cloudBackup";
import { buildTeenInsight } from "@/lib/imotara/buildTeenInsight";
import ReplyOriginBadge from "@/components/imotara/ReplyOriginBadge";
import { getChatToneCopy } from "@/lib/imotara/chatTone";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { isWithinLaunchOffer } from "@/lib/imotara/license";
import CheckInInviteCard from "@/components/imotara/CheckInInviteCard";
import ExitQuestionCard from "@/components/imotara/ExitQuestionCard";
import { EXIT_Q_KEY, isGoodbye, shouldAskExitQuestion } from "@/lib/imotara/exitQuestionStrings";
import { DIFFERENT_TIP_KEY, FEELING_HINT_KEY, getDifferentStrings, parseDifferentTipState, pickDifferentTip, shouldShowFeelingHint } from "@/lib/imotara/imotaraDifferentStrings";
import { analysisLang } from "@/lib/imotara/analysisLines";
import { MOOD_HEADLINES, moodHeadlineText } from "@/lib/imotara/moodHeadlines";
import { shouldShowWelcomeBack, welcomeBackText, isSessionTopic, type LastSession, type SessionTopic } from "@/lib/imotara/welcomeBackTopic";
import { getInviteState, setInviteState, shouldOfferInvite } from "@/lib/imotara/checkInInviteStrings";
import { emailInviteOfferable } from "@/lib/imotara/checkInEmailStrings";
import { isUnder18 } from "@/lib/checkinEmail/rules";
import { isRtlLang } from "@/lib/lang/rtlLangs";
import VoiceStatusStrip, { voicePhaseOf } from "@/components/imotara/VoiceStatusStrip";
import SideSlot, { SIDE_SLOT_ID } from "@/components/imotara/SideSlot";
import { capsuleThemeName, fillCapsule, getCapsuleStrings } from "@/lib/imotara/capsuleStrings";
import { composerLangOf, getComposerStrings } from "@/lib/imotara/composerStrings";
import { CapsuleBell, CapsuleHubContext, isPhoneNow, usePhoneWidth, useCapsuleHub } from "@/components/imotara/CapsuleHub";
import { isPastFirstDay, sideCapsuleFor } from "@/lib/imotara/sideCapsules";
import { AUTO_MIC_PARAM, TERMS_ACCEPTED_EVENT, autoMicStep, dropAutoMicParam, readHasBeenActive, readTermsAccepted } from "@/lib/imotara/autoMic";
import { getVoiceStatusStrings } from "@/lib/imotara/voiceStatusStrings";
import { readGuidance, writeGuidance, GUIDANCE_EVENT, readVoiceStatusOn, writeVoiceStatus, VOICE_STATUS_EVENT } from "@/lib/imotara/guidance";
import { getVoiceFirstStrings, initialInputMode, INPUT_MODE_KEY, VOICE_READ_ALOUD_KEY, voiceReadAloudOn, type InputMode, VOICE_LANG_ASKED_KEY, LANG_NATIVE_NAMES, needsVoiceLangChoice } from "@/lib/imotara/voiceFirstStrings";
import { alreadySubscribed, pushPossible } from "@/lib/imotara/enableDailyCheckIn";
import { existingGuestChatToken, signedInCookiePresent } from "@/lib/imotara/guestChatIdentity";
import useLicense from "@/hooks/useLicense";
import { useTokenStatus, welcomeCardKind } from "@/hooks/useTokenStatus";
import { useChangesNotice, noticeDismissKey } from "@/hooks/useChangesNotice";
import { useTokenText } from "@/lib/imotara/tokenText";
import { fmt as fmtText, fmtNodes } from "@/lib/lang/pageText";
import TokenChatLine from "@/components/imotara/TokenChatLine";
import { openSignIn } from "@/lib/auth/signInOptions";
import { adaptReflectionTone } from "@/lib/imotara/reflectionTone";
import { getReflectionSeedCard } from "@/lib/imotara/reflectionSeedContract";
import type { ReflectionSeed } from "@/lib/ai/response/responseBlueprint";
import {
  detectAndUpdateOpenLoops,
  loadOpenLoops,
  dismissLoop,
  deferLoop,
  getActiveLoop,
  type OpenLoop,
} from "@/lib/imotara/openLoops";
import OpenLoopCard from "@/components/imotara/OpenLoopCard";
import CompanionInsightCard from "@/components/imotara/CompanionInsightCard";
import UnsentLetterModal, { buildUnsentLetterSystemPrompt, type UnsentLetterSetup } from "@/components/imotara/UnsentLetterModal";
import { isLetterDue, loadStoredLetter, generateCompanionLetter, getConversationDepth } from "@/lib/imotara/companionLetter";
import { isArcDue, loadStoredArc, generateEmotionalArc } from "@/lib/imotara/emotionalArc";
import {
  getImotaraProfile,
  isCompanionContextEnabled,
  type ImotaraProfileV1,
  type SupportedLang,
} from "@/lib/imotara/profile";
import { deriveResponseToneFromToneContext, buildEmotionMemorySummary } from "@/lib/imotara/promptProfile";
import {
  debugDetectEmotion,
  BN_ANGER_REGEX,
  detectPositiveText,
  CONFUSED_EN_REGEX,
  isConfusedText,
  isSadText,
  isStressText,
  isCrisisTier2,
  anyApostrophe,
  straightApostrophes,
  EN_FELT_HEAVY_RE,
  EN_FELT_A_LOT_RE,
  HI_ANGER_REGEX, TA_ANGER_REGEX, TE_ANGER_REGEX, GU_ANGER_REGEX, KN_ANGER_REGEX, ML_ANGER_REGEX,
  PA_ANGER_REGEX, OR_ANGER_REGEX, MR_ANGER_REGEX, JP_ANGER_REGEX, HE_ANGER_REGEX, AR_ANGER_REGEX, DE_ANGER_REGEX,
} from "@/lib/emotion/keywordMaps";
import { returningFeeling, returningLangOf, returningLine, type FeelingDetectors } from "@/lib/imotara/returningLine";
import { detectAdultContent, buildAdultSafetyRefusal } from "@/lib/safety/adultContentGuard";
import { firstVisitDay, localDay, noteMessageSent, tallyFunnel } from "@/lib/analytics/visitTallyClient";
import { SHARE_LINE_KEY, isThanks, shareCopy, shareImotara, shouldOfferShare } from "@/lib/growth/shareImotara";
import { readShowConnect } from "@/lib/imotara/connectVisibility";
// Web → app handoff (owner 21 Nov 2026, options A + B). Store links match the
// site's structured data (lib/broadcast/markup.ts) minus the /in/ storefront,
// because public pages are read worldwide.
const HANDOFF_APPSTORE_URL = "https://apps.apple.com/app/imotara/id6756697569";
const HANDOFF_PLAY_URL = "https://play.google.com/store/apps/details?id=com.imotara.imotara";
const HANDOFF_SEEN_KEY = "imotara.appHandoff.v1";
import { takeLandingDraft } from "@/lib/imotara/landingDraft";
import { TERMS_ACCEPTANCE_KEY, hasAcceptedCurrentTerms, parseAcceptance } from "@/lib/legal/termsVersion";
import { noteFirstMessageForGa } from "@/lib/analytics/gaEvent";
import { moodStarter } from "@/lib/imotara/homeMoods";
import BillingIssueBanner from "@/components/imotara/BillingIssueBanner";
import { CRISIS_BANNER_BY_LANG } from "@/lib/safety/crisisCopy";
import { isSoftDistress22 } from "@/lib/safety/softDistress22";
import { ttsLangWithPunjabi } from "@/lib/azure-tts/punjabiRomanVoice"; // #205
import { earlySpeechBlocker, finishedSentenceEnd, nextChunkEnd } from "@/lib/azure-tts/earlySpeech"; // Option A
import { textForSpeech } from "@/lib/azure-tts/speechText"; // 13 Dec: emoji are never read aloud
import { MOOD_GLIMPSE, moodGlimpseLabel, moodGlimpseText, type MoodGlimpseKey } from "@/lib/imotara/moodGlimpse"; // #205 // #222: the gentle card in all 22 languages
import { detectCountryCode } from "@/lib/safety/detectCountry";
import { getCrisisResourcesForCountry } from "@/lib/safety/crisisResources";
import { buildCrisisShownReport, crisisShownKey, sendCrisisShownReport } from "@/lib/safety/reportCrisisShown";
import { getOrCreateAnonId } from "@/lib/legal/anonId";
import { guestChatToken } from "@/lib/imotara/guestChatIdentity";
import { type ChatNextStep, contentWithOffer, fetchNextStep, nextStepEnabled, saveStarsDraft, withinMs } from "@/lib/imotara/nextStepClient";
import { nextStepStrings } from "@/lib/imotara/nextStepStrings";
import { hapticTap, hapticEmotion } from "@/lib/imotara/haptic";
import { createSentenceGatherer, finalPiecesFrom, interimTextFrom, VOICE_MODE_SEND_PAUSE_MS, type SentenceGatherer } from "@/lib/imotara/handsfreeSentence";
import { isStopPhrase, voiceStopStrings } from "@/lib/imotara/voiceStop";
import { serverVoiceTurnsSupported, startVoiceTurnRecorder, type VoiceTurnRecorder } from "@/lib/imotara/voiceTurnRecorder";
import { isMinorAgeRange, softwareNoticeBefore, softwareNoticeIsRtl, softwareNoticeText } from "@/lib/legal/softwareNotice";
import { REENTRY_ID_PREFIX, dropBackToBackRepeats, endsWithUnansweredGreeting } from "@/lib/imotara/repeatedGreeting";

// #344 (owner 28 Dec 2026, mock-up A; Washington ESHB 2225 from 1 Jan 2027): a quiet grey line —
// "ⓘ Just so you know: Imotara isn't a person. …" (option B, 29 Dec) — above the first message of each visit and again
// after 3 hours of continued chat (1 hour if the person said 13–17). Positions come from the shown
// messages' times, so nothing is stored and every device agrees.
const softwareNoticeCache = new WeakMap<object, { minor: boolean; at: Set<number> }>();
function withSoftwareNotice(
  id: string,
  index: number,
  shown: readonly { createdAt: number }[],
  lang: string,
  text: string,
  minor: boolean,
  node: ReactNode,
): ReactNode {
  let hit = softwareNoticeCache.get(shown);
  if (!hit || hit.minor !== minor) {
    hit = { minor, at: softwareNoticeBefore(shown.map((x) => x.createdAt), minor) };
    softwareNoticeCache.set(shown, hit);
  }
  if (!hit.at.has(index)) return node;
  const rtl = softwareNoticeIsRtl(lang);
  return (
    <Fragment key={id}>
      <p data-testid="software-notice" dir={rtl ? "rtl" : "ltr"} className="px-3 py-1 text-center text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
        <span aria-hidden="true" className="me-1">ⓘ</span>
        {text}
      </p>
      {node}
    </Fragment>
  );
}

type Role = "user" | "assistant" | "system";
type DebugEmotionSource = "analysis" | "fallback" | "unknown";

type Message = {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  sessionId?: string;
  debugEmotion?: string;
  debugEmotionSource?: DebugEmotionSource;
  replySource?: "openai" | "fallback";

  // ✅ NEW: parity response metadata (from /api/respond)
  reflectionSeed?: ReflectionSeed;
  followUp?: string;

  // ✅ Debug/diagnostics metadata (optional; report-only)
  meta?: {
    compatibility?: any;
    analysisSource?: "local" | "cloud";
  };
  isQuotaNotice?: boolean;
  // #335: the next step shown under this reply (offer + 2 questions + rarely one link), kept with the chat.
  nextStep?: ChatNextStep;
};

type Thread = {
  id: string;
  title: string;
  createdAt: number;
  messages: Message[];
};

const LEGACY_CHAT_KEY = "imotara.chat.v1";

// ✅ Scope per local user/profile
const PROFILE_KEY = "imotara.profile.v1";
const LOCAL_USER_KEY = "imotara.localUserId.v1";

// ✅ Remote consent key (shared with Settings)
const CONSENT_KEY = "imotara.consent.v1";

// ✅ Optional “Link Key” for cross-device continuity (same person on web + mobile)
// If present, this becomes the remote user scope.
// (We’ll add UI for this later; for now it’s just a storage hook.)
const CHAT_LINK_KEY = "imotara.linkKey.v1";
const LAST_SENT_KEY = "imotara.lastSentTs.v1";
const CHAT_USER_HEADER = "x-imotara-user";

function getAllowRemote(): boolean {
  if (typeof window === "undefined") return false;

  // 1) New mirror key (if present)
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.allowRemote === "boolean") return parsed.allowRemote;
    }
  } catch {
    // ignore
  }

  // 2) Primary key used by your app today
  try {
    const raw = window.localStorage.getItem("imotara.analysisConsent.v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      // Supports either { mode: "allow-remote" | ... } OR { allowRemote: boolean }
      if (typeof parsed?.allowRemote === "boolean") return parsed.allowRemote;
      if (typeof parsed?.mode === "string")
        return parsed.mode !== "local-only";
    }
  } catch {
    // ignore
  }

  // 3) Legacy/simple flag
  try {
    const raw = window.localStorage.getItem("imotara:allow-remote-analysis");
    if (raw != null) {
      const v = raw.trim().toLowerCase();
      if (v === "true" || v === "1" || v === "yes" || v === "on") return true;
      if (v === "false" || v === "0" || v === "no" || v === "off") return false;
      // If someone stored JSON boolean
      if (v === "null" || v === "undefined" || v === "") return false;
    }
  } catch {
    // ignore
  }

  return false;
}

function safeParseJSON<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function getUserScopeId(): string {
  return getSharedScopeId();
}

function getLocalChatKey(): string {
  if (typeof window === "undefined") return LEGACY_CHAT_KEY;
  const uid = getUserScopeId(); // profile id if present, else local user id
  return `imotara.chat.v1.${uid}`;
}

function getChatRemoteScope(): string {
  if (typeof window === "undefined") return "";
  if (!getAllowRemote()) return "";
  try {
    const link = (window.localStorage.getItem(CHAT_LINK_KEY) ?? "").trim();
    if (link) return link.slice(0, 80); // keep consistent with server sanitization
  } catch {
    // ignore
  }
  // Fallback: local profile/local id (device scoped)
  return getUserScopeId();
}

async function pushChatMessageToRemote(args: {
  id: string;
  threadId: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAtMs: number;
  meta?: any;
}): Promise<void> {
  const scope = getChatRemoteScope();
  if (!scope) return;

  try {
    const iso = new Date(args.createdAtMs).toISOString();
    await fetch("/api/chat/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [CHAT_USER_HEADER]: scope,
      },
      body: JSON.stringify({
        messages: [
          {
            id: args.id,
            thread_id: args.threadId,
            role: args.role,
            content: args.content,
            created_at: iso,
            updated_at: iso,
            meta: args.meta ?? {},
          },
        ],
      }),
    });
  } catch {
    // fire-and-forget: never block UI
  }
}

type RemoteChatRow = {
  id?: string;
  thread_id?: string;
  threadId?: string;
  role?: "user" | "assistant" | "system" | string;
  content?: string;
  created_at?: string;
  createdAt?: string;
  meta?: any;
};

async function fetchRemoteChatMessages(): Promise<RemoteChatRow[]> {
  const scope = getChatRemoteScope();
  if (!scope) return [];

  try {
    const res = await fetch("/api/chat/messages", {
      method: "GET",
      headers: { "x-imotara-user": scope },
    });
    if (!res.ok) return [];

    const data: any = await res.json();

    // Support: array OR { items: [...] } OR { records: [...] }
    if (Array.isArray(data)) return data as RemoteChatRow[];
    if (data && typeof data === "object") {
      if (Array.isArray(data.items)) return data.items as RemoteChatRow[];
      if (Array.isArray(data.records)) return data.records as RemoteChatRow[];
    }
    return [];
  } catch {
    return [];
  }
}

function toMs(ts: unknown): number {
  if (ts === null || ts === undefined) return Date.now();
  if (typeof ts === "number") return ts < 1e12 ? ts * 1000 : ts;
  const s = String(ts);
  const d = new Date(s);
  const ms = d.getTime();
  return Number.isFinite(ms) ? ms : Date.now();
}

function mergeRemoteChatIntoThreads(
  current: Thread[],
  remoteRows: RemoteChatRow[],
): Thread[] {
  // Normalize rows -> Message, grouped by threadId
  const byThread = new Map<string, Message[]>();

  for (const r of remoteRows) {
    const id = (r.id ?? "").toString().trim();
    const threadId = (r.thread_id ?? r.threadId ?? "").toString().trim();
    const role = (r.role ?? "user") as any;
    const content = (r.content ?? "").toString();
    if (!id || !threadId || !content) continue;

    const createdAt = toMs(r.created_at ?? r.createdAt);

    const msg: Message = {
      id,
      role: role === "assistant" || role === "system" ? role : "user",
      content,
      createdAt,
      sessionId: threadId,
      meta: r.meta,
    };

    const list = byThread.get(threadId) ?? [];
    list.push(msg);
    byThread.set(threadId, list);
  }

  // Build a fast lookup of existing message ids per thread
  const existingByThread = new Map<string, Set<string>>();
  for (const t of current) {
    existingByThread.set(t.id, new Set(t.messages.map((m) => m.id)));
  }

  // Merge
  const merged: Thread[] = [...current];

  for (const [threadId, incoming] of byThread.entries()) {
    incoming.sort((a, b) => a.createdAt - b.createdAt);

    const idx = merged.findIndex((t) => t.id === threadId);

    if (idx === -1) {
      // New thread from remote
      const firstUser = incoming.find((m) => m.role === "user");
      const titleBase = (firstUser?.content ?? "Conversation").trim();
      const title = titleBase.slice(0, 40) + (titleBase.length > 40 ? "…" : "");

      merged.push({
        id: threadId,
        title,
        createdAt: incoming[0]?.createdAt ?? Date.now(),
        messages: incoming,
      });
      continue;
    }

    // Existing thread: add only missing messages
    const seen = existingByThread.get(threadId) ?? new Set<string>();
    const toAdd = incoming.filter((m) => !seen.has(m.id));

    if (toAdd.length) {
      const next = [...merged[idx].messages, ...toAdd].sort(
        (a, b) => a.createdAt - b.createdAt,
      );
      merged[idx] = { ...merged[idx], messages: next };
    }
  }

  // Keep newest threads first (optional)
  merged.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

  return merged;
}

// Public release: remote sync controls are enabled during the launch offer.
// Launch offer is controlled via NEXT_PUBLIC_IMOTARA_LAUNCH_DATE / NEXT_PUBLIC_IMOTARA_FREE_DAYS.
const ENABLE_REMOTE_SYNC =
  process.env.NEXT_PUBLIC_IMOTARA_LAUNCH_DATE
    ? isWithinLaunchOffer()
    : true;

// Build-time analysis implementation mode
const ANALYSIS_IMPL: "local" | "api" =
  (process.env.NEXT_PUBLIC_IMOTARA_ANALYSIS as "local" | "api") === "api"
    ? "api"
    : "local";

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function emotionGlowClass(e?: string | null): string {
  const k = (e ?? "").toLowerCase().trim();

  // Subtle emotion-aware glow for Aurora Calm theme
  if (["joy", "happy", "happiness"].includes(k))
    return "ring-1 ring-emerald-300/25 shadow-[0_0_0_1px_rgba(16,185,129,0.10),0_18px_40px_rgba(16,185,129,0.08)]";

  if (["sad", "sadness", "lonely", "isolation"].includes(k))
    return "ring-1 ring-sky-300/25 shadow-[0_0_0_1px_rgba(56,189,248,0.10),0_18px_40px_rgba(56,189,248,0.08)]";

  if (["anger", "angry"].includes(k))
    return "ring-1 ring-rose-300/25 shadow-[0_0_0_1px_rgba(244,63,94,0.10),0_18px_40px_rgba(244,63,94,0.08)]";

  if (["fear", "anxious", "anxiety", "stress", "stressed"].includes(k))
    return "ring-1 ring-amber-300/25 shadow-[0_0_0_1px_rgba(251,191,36,0.10),0_18px_40px_rgba(251,191,36,0.08)]";

  if (["surprise"].includes(k))
    return "ring-1 ring-violet-300/25 shadow-[0_0_0_1px_rgba(167,139,250,0.10),0_18px_40px_rgba(167,139,250,0.08)]";

  // neutral / mixed / unknown
  return "ring-1 ring-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_18px_40px_rgba(2,6,23,0.35)]";
}

function DateText({ ts }: { ts: number }) {
  const text = useMemo(() => {
    try {
      const fmt = new Intl.DateTimeFormat("en-GB", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        // Important: use user's local timezone (do NOT force UTC)
      });
      return fmt.format(new Date(ts));
    } catch {
      return "";
    }
  }, [ts]);
  return <span suppressHydrationWarning>{text}</span>;
}

function isAppMessage(m: Message): m is AppMessage {
  return m.role === "user" || m.role === "assistant";
}

// #20: Tiered crisis detection — English
const CRISIS_TIER1_RE_RAW =
  /\b(hopeless|helpless|worthless|nothing matters|give up|can'?t take (it|this) anymore|breaking down|falling apart|no one cares|all alone|empty inside|numbing|numb(ing)?|disappear|feel like a burden|i'?m a burden|everyone (would be )?better off without me|don'?t deserve to (live|be here|exist)|trapped|feel(ing)? trapped|no way out|no escape|can'?t see a future|no future for me|thinking about (death|ending|disappearing)|thoughts of (death|ending it)|pointless|life is pointless)\b/i;
const CRISIS_TIER1_RE = anyApostrophe(CRISIS_TIER1_RE_RAW); // ’ = ' (iPhone Smart Punctuation)

// #20: Indian language crisis signals — Unicode script (hi/mr Devanagari, bn, ta, te, kn, ml, gu, pa)

// #20: Indian language crisis signals — romanised (very common in Indian chat)

// #20: Indian language tier-1 (distress but not immediate crisis) — Unicode
const CRISIS_INDIC_TIER1_RE_RAW = new RegExp(
  [
    // Hindi
    "उम्मीद नहीं","बेकार हूं","निराश हूं","थक गया","थक गई","कोई परवाह नहीं","सब बेकार है",
    // Marathi
    "आशा नाही","निराश आहे","थकलोय","कोणाला काही देणं नाही",
    // Bengali
    "আশা নেই","হতাশ","একা","কেউ নেই",
    // Tamil
    "நம்பிக்கையில்லை","பயனில்லை","தனிமை","யாரும் இல்லை",
    // Telugu
    "ఆశ లేదు","నిరాశగా","ఒంటరిగా","ఎవరూ లేరు",
    // Kannada
    "ಆಶೆ ಇಲ್ಲ","ನಿರಾಶೆ","ಒಂಟಿ","ಯಾರೂ ಇಲ್ಲ",
    // Malayalam
    "പ്രതീക്ഷ ഇല്ല","നിരാശ","ഒറ്റയ്ക്ക്",
    // Gujarati
    "આશા નથી","નિરાશ","એકલા",
    // Punjabi
    "ਉਮੀਦ ਨਹੀਂ","ਨਿਰਾਸ਼","ਇਕੱਲਾ",
    // Hindi additions
    "मैं बोझ हूं","मैं बेकार हूं","कोई रास्ता नहीं",
    // Bengali additions
    "আমি বোঝা","কোনো পথ নেই",
  ].join("|"),
);
const CRISIS_INDIC_TIER1_RE = anyApostrophe(CRISIS_INDIC_TIER1_RE_RAW); // ’ = ' (iPhone Smart Punctuation)

// #20: Romanised Indian tier-1
const CRISIS_ROMAN_INDIC_TIER1_RE_RAW =
  /umeed\s+nahi|bekaar\s+hoon|nirash\s+hoon|thak\s+gay[ao]|koi\s+parwah\s+nahi|asha\s+nahi|hotas\s+hoon|ekla\s+hoon|akela\s+hoon|akeli\s+hoon/i;
const CRISIS_ROMAN_INDIC_TIER1_RE = anyApostrophe(CRISIS_ROMAN_INDIC_TIER1_RE_RAW); // ’ = ' (iPhone Smart Punctuation)

// #4: Localized crisis banner texts (EN + 10 Indian languages)

// #11: Composer sentiment seeds — quick-tap mood hint chips
const SENTIMENT_SEEDS_BY_LANG: Record<string, [string, string, string]> = {
  en: ["Feeling heavy", "Need to vent", "Just thinking out loud"],
  hi: ["मन भारी है", "मन की भड़ास निकालनी है", "बस सोच रहा/रही हूँ"],
  mr: ["मन जड आहे", "मन मोकळं करायचंय", "विचार करतोय/करतेय"],
  bn: ["মন ভারী", "মনের কথা বলতে চাই", "শুধু ভাবছি"],
  ta: ["மனம் கனமாக இருக்கிறது", "மனசு காலி செய்யணும்", "யோசிக்கிறேன்"],
  te: ["మనసు భారంగా ఉంది", "మనసు తేలిక చేసుకోవాలి", "ఆలోచిస్తున్నాను"],
  kn: ["ಮನಸ್ಸು ಭಾರ", "ಮನಸ್ಸು ಹಗುರ ಮಾಡಬೇಕು", "ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ"],
  ml: ["മനസ്സ് ഭാരം", "മനസ്സ് ഒഴിക്കണം", "ആലോചിക്കുന്നു"],
  gu: ["મન ભારે છે", "મન ઠાળવવું છે", "વિચારી રહ્યો/રહી છું"],
  pa: ["ਮਨ ਭਾਰਾ ਹੈ", "ਮਨ ਹੌਲਾ ਕਰਨਾ ਹੈ", "ਸੋਚ ਰਿਹਾ/ਰਹੀ ਹਾਂ"],
  or: ["ମନ ଭାରୀ ଅଛି", "ମନ ହାଲୁକା କରିବାକୁ ଚାହୁଁଛି", "ଭାବୁଛି"],
  he: ["מרגיש כבד", "צריך להוציא את זה", "רק חושב בקול"],
  ar: ["أشعر بثقل", "أحتاج للتعبير", "أفكر بصوت عالٍ"],
  de: ["Fühle mich schwer", "Muss mal reden", "Denke laut nach"],
  ja: ["気持ちが重い", "話を聞いてほしい", "ただ考えを整理したい"],
  // #48 (27 Nov 2026): these 7 showed the chips in English. Gender-neutral wording.
  es: ["Siento un peso encima", "Necesito desahogarme", "Solo pienso en voz alta"],
  fr: ["J'ai le cœur lourd", "Besoin de vider mon sac", "Je réfléchis à voix haute"],
  pt: ["Sinto um peso", "Preciso desabafar", "Só pensando em voz alta"],
  ru: ["На душе тяжело", "Нужно выговориться", "Просто думаю вслух"],
  id: ["Rasanya berat", "Perlu curhat", "Cuma lagi mikir-mikir"],
  ur: ["دل بھاری ہے", "دل کی بات کہنی ہے", "بس سوچ رہا/رہی ہوں"],
  zh: ["心里很沉重", "想倾诉一下", "只是自言自语"],
};

// Mood glimpse — local emotion hint from latest user message text.
// #205 (29 Nov 2026): returns a KEY; the line is shown in the person's language (lib/imotara/moodGlimpse.ts).
export function getLocalMoodHint(text: string): MoodGlimpseKey | null {
  const raw = String(text ?? "");
  const lower = raw.toLowerCase();

  const emojiHappy = ["😀","😃","😄","😁","😊","🙂","☺️","😍","🥰","😎","🥳","🎉","✨","😂","🤣","💚","💙","💛","❤️","🙌","👏"];
  const emojiSad = ["😢","😭","😞","😔","😟","🙁","☹️","💔","🥺"];
  const emojiAnxious = ["😰","😨","😱","😬","😮‍💨","🫠"];
  const emojiAngry = ["😡","😠","🤬","👿"];
  const emojiStuck = ["🤔","😕","😵‍💫","😶‍🌫️","🫤"];
  const containsEmoji = (arr: string[]) => arr.some((e) => raw.includes(e));
  const emojiSignals = {
    sad: containsEmoji(emojiSad), anxious: containsEmoji(emojiAnxious),
    angry: containsEmoji(emojiAngry), stuck: containsEmoji(emojiStuck), happy: containsEmoji(emojiHappy),
  };

  if (isConfusedText(raw) || CONFUSED_EN_REGEX.test(lower) ||
      /\b(stuck|lost|confused|don't know|dont know|no idea|numb|not sure what to do)\b/.test(lower))
    return "stuck";
  if (isSadText(raw) || EN_FELT_HEAVY_RE.test(raw) ||
      /\b(sad|down|lonely|tired|upset|hurt|empty|depressed|blue|cry|crying|hopeless)\b/.test(lower))
    return "low";
  if (isStressText(raw) || EN_FELT_A_LOT_RE.test(raw) ||
      /\b(worry|worried|anxious|scared|panic|nervous|stressed|overwhelmed|afraid|fear)\b/.test(lower))
    return "tense";
  if (BN_ANGER_REGEX.test(raw) || /\b(angry|mad|frustrated|annoyed|irritated|furious|rage|hate)\b/.test(lower))
    return "upset";
  // Positive states — multilingual, and never negated. This branch was English
  // only outside gratitude, so খুশি / खुश / 开心 / feliz matched nothing, and
  // "I'm not happy" landed here as light-and-hope. See detectPositiveText.
  const positive = detectPositiveText(raw);
  // #205 (29 Nov 2026): "Estoy sola y sin esperanza" (alone and WITHOUT hope) read "esperanza" as hope ⇒ the card
  // said "I notice a little light or hope". ⛔ A message with crisis / soft-distress words never gets joy / hope.
  const distressed = isCrisisTier2(raw) || CRISIS_TIER1_RE.test(raw) || CRISIS_INDIC_TIER1_RE.test(raw) ||
    CRISIS_ROMAN_INDIC_TIER1_RE.test(raw) || isSoftDistress22(raw);
  if (positive && distressed) return "low";
  if (positive === "joy")
    return "joy";
  if (positive)
    return "light";

  if (emojiSignals.sad) return "low";
  if (emojiSignals.anxious) return "tense";
  if (emojiSignals.angry) return "upset";
  if (emojiSignals.stuck) return "stuck";
  if (emojiSignals.happy) return distressed ? "low" : "light";

  // #205: distress words the feeling lists don't know (e.g. Arabic بالوحدة) still get the gentle "low" line.
  if (distressed) return "low";
  return null;
}

// #6: Weekly mood recap text — localised
function getWeeklyRecapText(topEmotion: string, count: number, lang: string): string {
  const RECAP: Record<string, (e: string, c: number) => string> = {
    en: (e, c) => `Last 7 days: "${e}" was your most frequent feeling (${c} times). Want to reflect on what's been driving it?`,
    hi: (e, c) => `पिछले 7 दिन: "${e}" सबसे ज़्यादा महसूस हुआ (${c} बार)। इसके पीछे क्या है, इस पर सोचें?`,
    mr: (e, c) => `गेले 7 दिवस: "${e}" सर्वाधिक जाणवलं (${c} वेळा). यामागे काय आहे यावर विचार करायचा आहे का?`,
    bn: (e, c) => `গত ৭ দিন: "${e}" সবচেয়ে বেশি অনুভব হয়েছে (${c} বার)। এর পেছনে কী আছে ভাবতে চাও?`,
    ta: (e, c) => `கடந்த 7 நாட்கள்: "${e}" அதிகமாக உணர்ந்தீர்கள் (${c} முறை). இதற்கு பின்னால் என்ன என்று சிந்திக்க விரும்புகிறீர்களா?`,
    te: (e, c) => `గత 7 రోజులు: "${e}" అత్యధికంగా అనిపించింది (${c} సార్లు). దీని వెనక ఏముందో ఆలోచించాలనుకుంటున్నారా?`,
    kn: (e, c) => `ಕಳೆದ 7 ದಿನಗಳು: "${e}" ಅತ್ಯಧಿಕ ಅನಿಸಿತು (${c} ಬಾರಿ). ಇದರ ಹಿಂದೆ ಏನಿದೆ ಎಂದು ಯೋಚಿಸಬೇಕಾ?`,
    ml: (e, c) => `കഴിഞ്ഞ 7 ദിവസം: "${e}" ഏറ്റവും കൂടുതൽ (${c} തവണ). ഇതിന് പിന്നിൽ എന്തുണ്ടെന്ന് ചിന്തിക്കാൻ ആഗ്രഹിക്കുന്നോ?`,
    gu: (e, c) => `છેલ્લા 7 દિવસ: "${e}" સૌથી વધુ (${c} વખત). આ પાછળ શું છે, વિચારવું છે?`,
    pa: (e, c) => `ਪਿਛਲੇ 7 ਦਿਨ: "${e}" ਸਭ ਤੋਂ ਵੱਧ (${c} ਵਾਰ). ਇਸ ਪਿੱਛੇ ਕੀ ਹੈ, ਸੋਚਣਾ ਚਾਹੋਗੇ?`,
    or: (e, c) => `ଗତ 7 ଦିନ: "${e}" ସବୁଠୁ ଅଧିକ (${c} ଥର). ଏହା ପଛରେ କ'ଣ ଅଛି ଭାବିବାକୁ ଚାହୁଁଛ?`,
    // #48 (27 Nov 2026): these 11 showed the weekly recap in English.
    es: (e, c) => `Últimos 7 días: "${e}" fue tu sentimiento más frecuente (${c} veces). ¿Quieres pensar en qué lo ha provocado?`,
    fr: (e, c) => `Ces 7 derniers jours : « ${e} » a été votre ressenti le plus fréquent (${c} fois). Voulez-vous réfléchir à ce qui le nourrit ?`,
    de: (e, c) => `Letzte 7 Tage: „${e}“ war dein häufigstes Gefühl (${c}-mal). Magst du darüber nachdenken, was dahintersteckt?`,
    pt: (e, c) => `Últimos 7 dias: "${e}" foi o sentimento mais frequente (${c} vezes). Quer refletir sobre o que tem causado isso?`,
    ru: (e, c) => `Последние 7 дней: ваше самое частое чувство — «${e}» (отмечено: ${c}). Хотите подумать, что за этим стоит?`,
    id: (e, c) => `7 hari terakhir: "${e}" adalah perasaan yang paling sering kamu rasakan (${c} kali). Mau merenungkan apa penyebabnya?`,
    ar: (e, c) => `آخر 7 أيام: كان "${e}" الشعور الأكثر تكرارًا لديك (${c} مرات). هل تريد أن تتأمل في ما يقف وراءه؟`,
    he: (e, c) => `7 הימים האחרונים: "${e}" היה הרגש השכיח ביותר שלך (${c} פעמים). רוצה לחשוב מה עומד מאחוריו?`,
    ur: (e, c) => `پچھلے 7 دن: "${e}" تمہارا سب سے زیادہ محسوس ہونے والا احساس رہا (${c} بار)۔ کیا اس کے پیچھے کی وجہ پر سوچنا چاہو گے؟`,
    zh: (e, c) => `过去7天：「${e}」是您最常出现的感受（${c}次）。想聊聊背后的原因吗？`,
    ja: (e, c) => `この7日間：「${e}」が一番多かった気持ちでした（${c}回）。その背景を少し振り返ってみませんか？`,
  };
  return (RECAP[lang] ?? RECAP.en)(topEmotion, count);
}

type CrisisTier = 0 | 1 | 2;

// Companion memory — extract structured facts from a single user message
const NAME_RE     = /\b(?:my name is|i(?:'m| am) called|call me) ([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\b/i;
// Job and place: see src/lib/memory/memoryFacts.ts — "I'm stressed" was saved as a JOB (26 Nov 2026).
const EVENT_RE    = /\b(?:i have|i've got|i have a) ([\w ]{2,25}) (?:(?:coming )?up|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week))\b/i;
const REL_RE      = /\bmy (wife|husband|partner|boyfriend|girlfriend|mom|dad|mother|father|sister|brother|son|daughter|friend)\b(?:'s| is| are| has| have)? ?(\w[^.!?]{0,40})?/i;

function detectMemories(text: string): string[] {
  const facts: string[] = [];
  const t = text.trim();
  const nameMatch = t.match(NAME_RE);
  if (nameMatch) facts.push(`User's name is ${nameMatch[1]}`);
  const job = occupationFrom(t);
  if (job) facts.push(occupationFact(job));
  const place = placeFact(t);
  if (place) facts.push(place);
  const eventMatch = t.match(EVENT_RE);
  if (eventMatch) facts.push(`User has an upcoming ${eventMatch[1].trim()}`);
  const relMatch = t.match(REL_RE);
  if (relMatch) {
    const detail = relMatch[2]?.trim();
    facts.push(detail ? `User's ${relMatch[1]} ${detail}` : `User has a ${relMatch[1]}`);
  }
  return facts;
}

function detectCrisisTier(messages: Message[]): CrisisTier {
  const recentUser = messages
    .filter((m) => m.role === "user")
    .slice(-4)
    .map((m) => m.content ?? "");

  for (const text of recentUser) {
    // 🔴 ONE shared decision — see isCrisisTier2. These three regexes used to
    // live here, and because mobile used a different set this page covered
    // 9 of 22 languages while the phone covered 22.
    if (isCrisisTier2(text)) return 2;
  }

  const tier1Count = recentUser.filter(
    (t) =>
      CRISIS_TIER1_RE.test(t) ||
      CRISIS_INDIC_TIER1_RE.test(t) ||
      CRISIS_ROMAN_INDIC_TIER1_RE.test(t) || isSoftDistress22(t),
  ).length;
  if (tier1Count >= 2) return 2;
  if (tier1Count >= 1) return 1;
  return 0;
}

/**
 * Fetch remote history for sync.
 * Supports:
 *   • raw array              -> [ ...records ]
 *   • { items: [...] }       -> { items }
 *   • { records: [...] }     -> { records, syncToken, ... }  (new envelope)
 */
async function fetchRemoteHistory(): Promise<unknown[]> {
  // #94: with backup off there is no cloud copy of this user's to pull.
  if (!isCloudBackupOn()) return [];
  try {
    const res = await fetch("/api/history", {
      method: "GET",
      headers: { "x-imotara-user": getUserScopeId() },
    });

    if (!res.ok) return [];
    const data: unknown = await res.json();

    if (Array.isArray(data)) return data;

    if (data && typeof data === "object") {
      const obj = data as Record<string, unknown>;
      if (Array.isArray(obj.records)) return obj.records as unknown[];
      if (Array.isArray(obj.items)) return obj.items as unknown[];
    }

    return [];
  } catch {
    return [];
  }
}

async function persistMergedHistory(merged: unknown): Promise<void> {
  try {
    const mod: Record<string, unknown> = await import("@/lib/imotara/history");
    const setHistory = mod.setHistory as
      | ((items: unknown) => Promise<void> | void)
      | undefined;
    const saveLocalHistory = mod.saveLocalHistory as
      | ((items: unknown) => Promise<void> | void)
      | undefined;
    const saveHistory = mod.saveHistory as
      | ((items: unknown) => Promise<void> | void)
      | undefined;

    if (typeof setHistory === "function")
      return void (await setHistory(merged));
    if (typeof saveLocalHistory === "function")
      return void (await saveLocalHistory(merged));
    if (typeof saveHistory === "function")
      return void (await saveHistory(merged));
  } catch {
    // ignore
  }
}

// Emotion logging helpers
type HistoryEmotionOptions = {
  emotion?: Emotion;
  intensity?: number;
};

/** Map short API emotionLabel → canonical Emotion union value. */
function toCanonicalEmotion(label: string): Emotion {
  const map: Record<string, Emotion> = {
    sad: "sadness",
    sadness: "sadness",
    anxious: "fear",
    anxiety: "fear",
    fear: "fear",
    angry: "anger",
    anger: "anger",
    joy: "joy",
    happy: "joy",
    disgust: "disgust",
    surprise: "surprise",
    gratitude: "gratitude",
  };
  return map[label.toLowerCase()] ?? "neutral";
}

/**
 * Push a minimal EmotionRecord to the backend /api/history store.
 * This is additive and does not replace any existing local logging.
 */
async function pushToRemoteHistory(entry: {
  id: string;
  message: string;
  emotion: Emotion;
  intensity: number;
  createdAt: number;
  updatedAt: number;
  source: "user" | "assistant";
}): Promise<void> {
  // #94: nothing leaves this browser unless the user switched backup on.
  if (!isCloudBackupOn()) return;
  try {
    await fetch("/api/history", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-imotara-user": getUserScopeId(),
      },
      body: JSON.stringify([entry]),
    });
  } catch (err) {
     
    console.warn("[imotara] pushToRemoteHistory failed:", err);
  }
}

async function logUserMessageToHistory(
  msg: Message,
  opts?: HistoryEmotionOptions,
): Promise<void> {
  try {
    const text = msg.content.trim();
    if (!text) return;

    let emotion: Emotion = opts?.emotion ?? "neutral";
    let intensity: number =
      typeof opts?.intensity === "number" ? opts.intensity : 0.3;

    if (!opts) {
      try {
        const res = (await runLocalAnalysis([msg] as any, 1)) as any;
        // 🔴 Until 25 Oct 2026 this read `summary.primaryEmotion` — a field the
        // analyser's MoodSummary never had (it is { headline, details }). So
        // EVERY web message was saved to History as neutral since 14 Nov 2025:
        // Trends, the radar and the emotional-history summary saw nothing.
        // The answer lives on the per-message dominant tag.
        const dominant = res?.perMessage?.[0]?.dominant ?? null;
        // History's palette has no "anxiety" (the analyser's does) — fear is its
        // nearest bucket, so map it rather than store a label no chart knows.
        const analysed = dominant?.emotion === "anxiety" ? "fear" : dominant?.emotion;
        const inferredEmotion: Emotion | null =
          analysed && analysed !== "neutral" ? (analysed as Emotion) : null;

        if (inferredEmotion) {
          emotion = inferredEmotion;
          if (typeof dominant?.intensity === "number") intensity = dominant.intensity;
        } else if (EN_FELT_HEAVY_RE.test(text)) {
          // The analyser matches single words, so a felt PHRASE never reaches it.
          emotion = "sadness";
          intensity = 0.6;
        } else if (EN_FELT_A_LOT_RE.test(text)) {
          emotion = "fear";
          intensity = 0.6;
        }
      } catch (e) {
        console.warn(
          "[imotara] local analysis for history logging failed, using neutral:",
          e,
        );
      }
    }

    const payload: any = {
      message: text,
      emotion,
      intensity,
      source: "local",
      createdAt: msg.createdAt,
      updatedAt: msg.createdAt,
      sessionId: msg.sessionId,
      messageId: msg.id,
      entryKind: "user",
    };

    // Existing local / history.ts logging (unchanged)
    await saveSample(payload);

    // NEW: push a normalized EmotionRecord to backend store
    await pushToRemoteHistory({
      id: msg.id,
      message: text,
      emotion,
      intensity,
      createdAt: msg.createdAt,
      updatedAt: msg.createdAt,
      source: "user",
    });
  } catch (err) {
    console.error("[imotara] failed to log chat message to history:", err);
  }
}

async function logAssistantMessageToHistory(
  msg: Message,
  emotionRaw = "neutral",
  intensity = 0,
): Promise<void> {
  try {
    const text = msg.content.trim();
    if (!text) return;

    const emotion = toCanonicalEmotion(emotionRaw);

    const payload: any = {
      message: text,
      emotion,
      intensity,
      source: "local",
      createdAt: msg.createdAt,
      updatedAt: msg.createdAt,
      sessionId: msg.sessionId,
      messageId: msg.id,
      entryKind: "assistant",
      replySource: msg.replySource ?? "fallback",
    };

    // Existing local / history.ts logging (unchanged)
    await saveSample(payload);

    // NEW: push a normalized EmotionRecord to backend store
    await pushToRemoteHistory({
      id: msg.id,
      message: text,
      emotion,
      intensity,
      createdAt: msg.createdAt,
      updatedAt: msg.createdAt,
      source: "assistant",
    });
  } catch (err) {
    console.error("[imotara] failed to log assistant message to history:", err);
  }
}

/**
 * What to say when the natural voice has been rationed.
 *
 * 🔴 Owner, 2026-10-10: "imotara should request to login for better voice
 * assistance." An ANONYMOUS identity has a daily allowance for the neural
 * voice; past it /api/tts answers 429 and playback silently drops to the
 * browser voice — experienced as the product breaking, with nothing saying
 * why or that signing in removes the limit.
 *
 * ⚖️ Says what happened AND what fixes it. Kept identical in wording to
 * mobile's VOICE_QUOTA_NUDGE: the same situation should not read as two
 * different problems on two devices.
 */
const VOICE_QUOTA_NUDGE =
  "Daily limit for the natural voice reached — using your device voice. Sign in for unlimited voice.";

// 🌿 #16 C — what the device keeps about the last conversation (a topic key, never words).
const WELCOME_BACK_LAST_KEY = "imotara.welcomeBack.last.v1";
const WELCOME_BACK_DISMISSED_KEY = "imotara.welcomeBack.dismissed.v1";
function readLastSession(): LastSession | null {
  try {
    const raw = localStorage.getItem(WELCOME_BACK_LAST_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LastSession>;
    if (typeof v.threadId !== "string" || typeof v.at !== "number") return null;
    return {
      threadId: v.threadId, at: v.at, crisis: Boolean(v.crisis),
      userMessages: typeof v.userMessages === "number" ? v.userMessages : 0,
      topic: isSessionTopic(v.topic) ? v.topic : null,
    };
  } catch { return null; }
}
function writeLastSession(s: LastSession) {
  try { localStorage.setItem(WELCOME_BACK_LAST_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export default function ChatPage() {
  const searchParams = useSearchParams();
  const urlSessionId = (searchParams?.get("sessionId") ?? "").trim();
  const urlMessageId = (searchParams?.get("messageId") ?? "").trim();
  // #91 (7 Nov 2026): a mood tapped on the home page ⇒ /chat?mood=sad.
  const urlMood = (searchParams?.get("mood") ?? "").trim();
  const fromLandingSend = (searchParams?.get("src") ?? "") === "landing";

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // First-time onboarding hint — shown until user sends their first ever message
  const [showFirstTimeTip, setShowFirstTimeTip] = useState(false);
  const [showUnsentHint, setShowUnsentHint] = useState(false);
  const unsentHintShownRef = useRef(false);
  useEffect(() => {
    if (!mounted) return;
    try {
      if (!localStorage.getItem("imotara.onboarding.firstMsgSeen.v1")) {
        setShowFirstTimeTip(true);
      }
    } catch { /* ignore */ }
  }, [mounted]);

  // NF-5: Anonymous Collective Pulse state
  const [collectivePulse, setCollectivePulse] = useState<{ heavyPercent: number } | null>(null);
  const [pulseDismissed, setPulseDismissed] = useState(false);
  useEffect(() => {
    if (!mounted) return;
    fetch("/api/pulse").then((r) => r.json()).then((data) => {
      if (data.available && data.heavyPercent >= 15) setCollectivePulse({ heavyPercent: data.heavyPercent });
    }).catch(() => {});
  }, [mounted]);

  // NF-1: Milestone celebration state — set when an open loop transitions to "closed"
  const [milestoneLoop, setMilestoneLoop] = useState<{ themeName: string } | null>(null);

  // P1/P3/P5/P4 state — effects wired after threads is declared below
  const [activeOpenLoop, setActiveOpenLoop] = useState<OpenLoop | null>(null);
  const openLoopCheckedRef = useRef(false);
  const [companionInsight, setCompanionInsight] = useState<{
    variant: "letter" | "arc";
    title: string;
    body: string;
  } | null>(null);
  const insightCheckedRef = useRef(false);
  const [unsentLetterModalOpen, setUnsentLetterModalOpen] = useState(false);
  const [unsentLetterSetup, setUnsentLetterSetup] = useState<UnsentLetterSetup | null>(null);

  // NF-2: Grief & Loss dedicated space
  const [griefMode, setGriefMode] = useState(false);

  // Feature discovery cards — state and helpers (effect wired after activeThread is declared)
  type DiscoveryCardId = "trends" | "companion" | "offline" | "unsent_letter" | "connect_translation";
  const DISCOVERY_CARD_ORDER: DiscoveryCardId[] = ["trends", "companion", "offline", "unsent_letter", "connect_translation"];
  const DISCOVERY_CARDS_KEY = "imotara.onboarding.discovery.v1";
  const DISCOVERY_CARDS_ENABLED_KEY = "imotara.onboarding.discovery.enabled.v1";
  const [discoveryCard, setDiscoveryCard] = useState<DiscoveryCardId | null>(null);
  const discoveryShownRef = useRef(false);

  function dismissDiscoveryCard() {
    if (!discoveryCard) return;
    const id = discoveryCard;
    setDiscoveryCard(null);
    try {
      const dismissed: DiscoveryCardId[] = JSON.parse(localStorage.getItem(DISCOVERY_CARDS_KEY) ?? "[]");
      if (!dismissed.includes(id)) {
        localStorage.setItem(DISCOVERY_CARDS_KEY, JSON.stringify([...dismissed, id]));
      }
    } catch { /* ignore */ }
  }

  const isOnline = useOnlineStatus();
  const license = useLicense();

  // Trial countdown banner — shown once per day when ≤14 days remain on trial
  const [showTrialBanner, setShowTrialBanner] = useState(false);
  // Quota-hit card — shown once per session when cloud daily limit is reached
  const [quotaCardShown, setQuotaCardShown] = useState(false);
  // #163: true while replies are simpler because today's free replies are used.
  const [quotaLimited, setQuotaLimited] = useState(false);
  // #361 step 24: "Tomorrow is fine" on the tokens card hides its buttons (the card's words stay).
  const [quotaDismissed, setQuotaDismissed] = useState<Set<string>>(() => new Set());
  // A: one quiet "on your phone" line under the reply after the visitor's 3rd
  // message — once per visitor (localStorage), dismissible. B: header "App" link.
  const [handoffMsgId, setHandoffMsgId] = useState<string | null>(null);
  const [showAppLinks, setShowAppLinks] = useState(false);
  // 🌙 The one-time check-in invite ⇒ lib/imotara/checkInInviteStrings. Its language when shown.
  const [inviteLang, setInviteLang] = useState<string | null>(null);
  // #184: how the invite can reach them — push (this browser can notify) and/or email (signed in).
  const [inviteWays, setInviteWays] = useState<{ push: boolean; email: boolean }>({ push: true, email: false });
  // #299 (owner 21 Dec 2026): "About: <topic>" under the invite question — the conversation's topic
  // from the closed list. It often arrives after the card (the topic is asked after the 2nd message),
  // so the open card picks it up then. ⛔ Cleared for good on any crisis signal in that conversation.
  const [inviteTopic, setInviteTopic] = useState<SessionTopic | null>(null);
  const inviteThreadRef = useRef<string | null>(null);
  // 🌿 #16 C: the "Welcome back" card for this visit (decided once, on arrival).
  const [welcomeBack, setWelcomeBack] = useState<LastSession | null>(null);
  const isPhone = usePhoneWidth(); // below 640 px: no left panel — owner 18 Dec 2026 phone rules (CapsuleHub.tsx)
  // #196 (owner, 1 Dec 2026): "Share Imotara" — one quiet line under a reply after ❤️ or a thank-you.
  const [shareLine, setShareLine] = useState<{ lang: string; msgId: string } | null>(null);
  const offerShareRef = useRef<(msgId: string) => void>(() => {});

  // #214 ② (owner, 29 Nov 2026): "Why Imotara is different" — one tip, decided in code
  // (lib/imotara/imotaraDifferentStrings): never on the first day, at most once a day, every 3 days
  // after the first round of six. Counted as shown only when it is actually on screen.
  const [differentTip, setDifferentTip] = useState<{ idx: number; lang: string } | null>(null);
  const [differentTipClosed, setDifferentTipClosed] = useState(false);
  const differentTipRecordedRef = useRef(false);
  useEffect(() => {
    try {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const state = parseDifferentTipState(localStorage.getItem(DIFFERENT_TIP_KEY));
      if (!state) { localStorage.setItem(DIFFERENT_TIP_KEY, JSON.stringify({ first: today, last: "", shown: 0 })); return; }
      const idx = pickDifferentTip(state, today);
      if (idx === null) return;
      const pref = getImotaraProfile()?.user?.preferredLang;
      setDifferentTip({ idx, lang: welcomeLang(pref ? String(pref) : null) });
    } catch { /* no storage ⇒ could not keep "once a day" ⇒ never */ }
  }, []);
  // #129: a check-in reminder was tapped — the service worker opens /chat?src=checkin.
  useEffect(() => { try { if (new URLSearchParams(window.location.search).get("src") === "checkin") tallyFunnel("checkin_opened"); } catch { /* ignore */ } }, []);
  // #129: anonymous funnel count — the card was shown (once per device per day).
  useEffect(() => { if (welcomeBack) tallyFunnel("welcome_shown"); }, [welcomeBack]);
  useEffect(() => {
    try {
      const last = readLastSession();
      const dismissed = localStorage.getItem(WELCOME_BACK_DISMISSED_KEY);
      if (shouldShowWelcomeBack(last, Date.now(), dismissed)) setWelcomeBack(last);
    } catch { /* storage unavailable ⇒ no card */ }
  }, []);
  function dismissWelcomeBack(s: LastSession) {
    try { localStorage.setItem(WELCOME_BACK_DISMISSED_KEY, `${s.threadId}:${s.at}`); } catch { /* ignore */ }
    setWelcomeBack(null);
  }
  const inviteOfferedRef = useRef(false);

  /**
   * Offer "Shall I check in with you tomorrow?" under this reply — once ever,
   * after a real exchange, NEVER if any message in the conversation shows a
   * distress signal, only for someone signed in whose browser can push.
   * ⛔ A card under the reply; the reply itself is untouched.
   */
  /**
   * #16 C (owner, 10 Nov 2026): remember WHAT the last conversation was about —
   * one topic key from a closed list, never any words — for the "Welcome back"
   * card on the next visit ⇒ lib/imotara/welcomeBackTopic. ⛔ Separate from the
   * reply; a crisis signal anywhere in the conversation ⇒ no card, ever.
   */
  function noteSessionForWelcomeBack(threadId: string, msgs: Message[]) {
    try {
      setWelcomeBack(null); // they are talking again — the card has done its job
      const userTexts = msgs.filter((m) => m.role === "user").map((m) => m.content ?? "");
      const crisis = userTexts.some((t) =>
        isCrisisTier2(t) || CRISIS_TIER1_RE.test(t) || CRISIS_INDIC_TIER1_RE.test(t) || CRISIS_ROMAN_INDIC_TIER1_RE.test(t) || isSoftDistress22(t));
      const prev = readLastSession();
      const keepTopic = prev && prev.threadId === threadId && !crisis ? prev.topic : null;
      const saved: LastSession = { threadId, topic: keepTopic, at: Date.now(), userMessages: userTexts.length, crisis };
      writeLastSession(saved);
      if (inviteThreadRef.current === threadId) setInviteTopic(crisis ? null : keepTopic);
      const n = userTexts.length;
      if (crisis || n < 2 || !(n === 2 || n % 4 === 2)) return;
      void fetch("/api/session-topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: userTexts.slice(-6) }),
      }).then((r) => r.json()).then((j: { topic?: unknown }) => {
        const now = readLastSession();
        if (now && now.threadId === threadId && !now.crisis) {
          writeLastSession({ ...now, topic: isSessionTopic(j?.topic) ? (j.topic as SessionTopic) : now.topic });
          if (inviteThreadRef.current === threadId && isSessionTopic(j?.topic)) setInviteTopic(j.topic as SessionTopic);
        }
      }).catch(() => { /* never let this touch the conversation */ });
    } catch { /* storage unavailable — no card, nothing else changes */ }
  }

  async function maybeOfferInvite(msgs: Message[], quotaHit: boolean, threadId?: string) {
    if (quotaHit || inviteOfferedRef.current) return;
    // Owner 18 Dec 2026 (C): no cards on a phone on the first day — it waits (only marked "seen" when shown).
    if (isPhoneNow() && !isPastFirstDay(firstVisitDay(), localDay(Date.now()))) return;
    // #344 ⑤ (WA ESHB 2225, owner 28 Dec): no come-back invitations (daily reminder / email) to anyone under 18.
    if (isUnder18(getImotaraProfile()?.user?.ageRange)) return;
    try {
      const userTexts = msgs.filter((m) => m.role === "user").map((m) => m.content ?? "");
      const crisisInThread = userTexts.some((t) =>
        isCrisisTier2(t) || CRISIS_TIER1_RE.test(t) || CRISIS_INDIC_TIER1_RE.test(t) || CRISIS_ROMAN_INDIC_TIER1_RE.test(t) || isSoftDistress22(t));
      const state = getInviteState();
      // #16 A: a guest counts too, when their anonymous identity can be found.
      const hasIdentity = signedInCookiePresent(document.cookie) || Boolean(await guestChatToken());
      const canPush = pushPossible();
      const offer = shouldOfferInvite({ state, userMessageCount: userTexts.length, crisisInThread, hasIdentity, pushPossible: canPush });
      // #184: email is offered only to a SIGNED-IN person (not a guest), 18+ or age not given, never asked
      // before. The server has the last word (guest, already said yes, unsubscribed, table missing).
      const emailPossible = async () => signedInCookiePresent(document.cookie)
        && !isUnder18(getImotaraProfile()?.user?.ageRange) && (await emailInviteOfferable());
      let emailOk = false;
      if (!offer) {
        // #182 'measure first': would have been offered but cannot be — count why (anonymous, once a day).
        if (shouldOfferInvite({ state, userMessageCount: userTexts.length, crisisInThread, hasIdentity: true, pushPossible: true })) {
          tallyFunnel(!canPush ? "invite_no_push" : "invite_no_identity");
        }
        // #184: no notifications on this browser, but signed in ⇒ the card offers email only.
        // Same rule as the invite itself (unseen, no crisis, a message sent) — only push is missing.
        if (canPush || !shouldOfferInvite({ state, userMessageCount: userTexts.length, crisisInThread, hasIdentity: true, pushPossible: true })) return;
        emailOk = await emailPossible();
        if (!emailOk) return;
      } else {
        // Already receiving it on this browser — nothing to invite them to.
        if (await alreadySubscribed()) { tallyFunnel("invite_already_on"); setInviteState("accepted"); return; }
        emailOk = await emailPossible();
      }
      inviteOfferedRef.current = true;
      // #299: the topic already known for THIS conversation (none after a crisis — the
      // invite itself is never offered then).
      inviteThreadRef.current = threadId ?? null;
      const last = threadId ? readLastSession() : null;
      setInviteTopic(last && last.threadId === threadId && !last.crisis ? last.topic : null);
      setInviteWays({ push: Boolean(offer), email: emailOk });
      if (emailOk) tallyFunnel("invite_email_offered");
      const pref = getImotaraProfile()?.user?.preferredLang;
      setInviteLang(pref && String(pref) !== "auto" ? String(pref) : (detectScriptLang(userTexts[userTexts.length - 1] ?? "") ?? "en"));
    } catch { /* never let the invite get in the way of a reply */ }
  }

  // EN-3 — Daily micro check-in
  const DAILY_CHECKIN_KEY = "imotara.dailycheckin.lastDate.v1";
  const [showDailyCheckin, setShowDailyCheckin] = useState(false);
  useEffect(() => {
    if (!mounted) return;
    try {
      const stored = localStorage.getItem(DAILY_CHECKIN_KEY);
      const today = new Date().toISOString().slice(0, 10);
      // 🔑 Owner, 18 Dec 2026 ("a clean first screen"): never on the person's first day (no first day
      // known yet = first visit), and gone once they have written today (see sendMessage).
      const first = firstVisitDay();
      if (stored !== today && first && first !== localDay(Date.now())) setShowDailyCheckin(true);
    } catch {}
  }, [mounted]);

  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  // UX-4 state — effect wired after activeThread is declared
  const [sessionGreeting, setSessionGreeting] = useState<string | null>(null);
  const greetingCheckedForRef = useRef<string | null>(null);

  // P1 — Emotional Open Loops effect + NF-1 milestone celebration
  useEffect(() => {
    if (!mounted || openLoopCheckedRef.current || threads.length < 3) return;
    const totalUserMessages = threads.reduce(
      (sum, t) => sum + t.messages.filter((m) => m.role === "user").length,
      0
    );
    if (totalUserMessages < 10) return;
    openLoopCheckedRef.current = true;
    // NF-1: capture state before update to detect newly-closed loops
    const prevLoops = loadOpenLoops();
    const loops = detectAndUpdateOpenLoops(threads);
    // NF-1: find any loop that just transitioned to "closed"
    const newlyClosed = loops.find(
      (l) => l.status === "closed" &&
        prevLoops.some((p) => p.id === l.id && p.status !== "closed")
    );
    if (newlyClosed) setMilestoneLoop({ themeName: newlyClosed.themeName });
    setActiveOpenLoop(getActiveLoop(loops));
  }, [mounted, threads.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // P3/P5 — Companion insight effect
  useEffect(() => {
    if (!mounted || insightCheckedRef.current || threads.length < 2) return;
    insightCheckedRef.current = true;
    (async () => {
      if (isLetterDue()) {
        const stored = loadStoredLetter();
        if (stored) {
          setCompanionInsight({ variant: "letter", title: `A letter from ${stored.companionName}`, body: stored.body });
          return;
        }
        const profile = (await import("@/lib/imotara/profile")).getImotaraProfile();
        const letter = await generateCompanionLetter(threads, profile).catch(() => null);
        if (letter) {
          setCompanionInsight({ variant: "letter", title: `A letter from ${letter.companionName}`, body: letter.body });
          return;
        }
      }
      if (isArcDue()) {
        const stored = loadStoredArc();
        if (stored) {
          setCompanionInsight({ variant: "arc", title: `Your ${stored.periodLabel}`, body: stored.narrative });
          return;
        }
        const profile = (await import("@/lib/imotara/profile")).getImotaraProfile();
        const userName = profile?.user?.name ?? "you";
        const arc = await generateEmotionalArc(threads, userName).catch(() => null);
        if (arc) {
          setCompanionInsight({ variant: "arc", title: `Your ${arc.periodLabel}`, body: arc.narrative });
        }
      }
    })();
  }, [mounted, threads.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const listRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const messageTargetRef = useRef<HTMLDivElement | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);
  const usedMessageIdRef = useRef<string | null>(null);

  // 🔒 Idempotency guard: remember last user message we replied to
  const lastReplyKeyRef = useRef<string | null>(null);

  // 🔒 Idempotency guard: prevent duplicate analysis calls for the same last-user message
  const lastAnalysisKeyRef = useRef<string | null>(null);

  // #3: Track which thread IDs have already received a re-entry message this session
  const reentryShownRef = useRef<Set<string>>(new Set());

  // #18: Message undo — undo button shows immediately, abort cancels in-flight request
  const [pendingUndo, setPendingUndo] = useState<{ messageId: string; threadId: string } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoAbortRef = useRef<AbortController | null>(null);

  // #19: Voice input
  const [isListening, setIsListening] = useState(false);

  // Hands-free mode: voice auto-submits + replies auto-speak
  const HANDSFREE_KEY = "imotara:handsfree.v1";
  const [handsfree, setHandsfree] = useState(false);
  const handsfreeRef = useRef(false);
  useEffect(() => {
    const load = () => {
      const val = localStorage.getItem(HANDSFREE_KEY) === "1";
      setHandsfree(val);
      handsfreeRef.current = val;
    };
    load();
    window.addEventListener("imotara:handsfreeChanged", load);
    return () => window.removeEventListener("imotara:handsfreeChanged", load);
  }, []);

  // 🎤 #185 Voice first (owner, 28 Nov 2026) ⇒ lib/imotara/voiceFirstStrings. The message box opens in
  // VOICE mode where speech can work (big "Tap to talk"); the person can switch to typing, and the
  // choice is remembered. ⛔ Nothing records until they tap. Replies are read aloud in voice mode
  // unless the speaker switch is off. Hands-free and every other voice setting are unchanged.
  const [inputMode, setInputModeState] = useState<InputMode>("type");
  // Owner 18 Dec 2026: arriving from the home "Speak" ⇒ start listening without a second tap. ⇒ lib/imotara/autoMic.ts
  const autoMicRef = useRef(false);
  const [micNudge, setMicNudge] = useState(false); // could not start by itself ⇒ the mic glows, the status says "tap"
  const inputModeRef = useRef<InputMode>("type");
  const [voiceReadAloud, setVoiceReadAloud] = useState(true);
  const voiceReadAloudRef = useRef(true);
  const [speechSupported, setSpeechSupported] = useState(false);
  useEffect(() => {
    try {
      const sr = Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
      setSpeechSupported(sr);
      // Owner 18 Dec 2026: the home page's "Speak" mic opens /chat?voice=1 — that tap IS the choice of voice.
      const fromHomeMic = sr && new URLSearchParams(window.location.search).get(AUTO_MIC_PARAM) === "1";
      if (fromHomeMic) { localStorage.setItem(INPUT_MODE_KEY, "voice"); autoMicRef.current = true; dropAutoMicParam(); }
      const mode = fromHomeMic ? "voice" : initialInputMode({ saved: localStorage.getItem(INPUT_MODE_KEY), speechSupported: sr, lang: getImotaraProfile()?.user?.preferredLang ?? null });
      setInputModeState(mode); inputModeRef.current = mode;
      const ra = voiceReadAloudOn(localStorage.getItem(VOICE_READ_ALOUD_KEY));
      setVoiceReadAloud(ra); voiceReadAloudRef.current = ra;
    } catch { /* storage unavailable — typing, as before */ }
  }, []);
  function chooseInputMode(m: InputMode) {
    setInputModeState(m); inputModeRef.current = m;
    try { localStorage.setItem(INPUT_MODE_KEY, m); } catch { /* private mode */ }
    tallyFunnel(m === "voice" ? "input_mode_voice" : "input_mode_type");
    // Cursor into the box on desktop only: on a phone, focusing it makes iOS Safari zoom the page
    // (seen 28 Nov in the iPhone simulator) — there the person taps the box themselves, as before.
    if (m === "type") { try { if (!window.matchMedia("(pointer: coarse)").matches) setTimeout(() => composerRef.current?.focus(), 0); } catch { /* no matchMedia */ } }
  }
  // 🔑 Owner, 29 Nov 2026: ask ONCE, at the first mic tap with no language chosen, which language will be
  // spoken — with "Auto" the recogniser was told to expect English (en-US) and the app's model guessed between
  // similar Indian languages. The answer becomes the person's language (profile.user.preferredLang).
  const [askVoiceLang, setAskVoiceLang] = useState(false);
  function pickVoiceLang(code: string | null) {
    try {
      if (code) {
        const prof = (getImotaraProfile() ?? {}) as ImotaraProfileV1;
        const next = { ...prof, user: { ...(prof.user ?? {}), preferredLang: code as SupportedLang } } as ImotaraProfileV1;
        localStorage.setItem("imotara.profile.v1", JSON.stringify(next));
        window.dispatchEvent(new CustomEvent("imotara:profile-updated", { detail: next }));
      }
      localStorage.setItem(VOICE_LANG_ASKED_KEY, "1");
    } catch { /* private mode: still start listening */ }
    setAskVoiceLang(false);
    toggleVoice(); // same tap: Safari only opens the microphone from a user gesture
  }
  function toggleVoiceReadAloud() {
    const v = !voiceReadAloudRef.current;
    setVoiceReadAloud(v); voiceReadAloudRef.current = v;
    try { localStorage.setItem(VOICE_READ_ALOUD_KEY, v ? "1" : "0"); } catch { /* private mode */ }
  }
  // Labels: the chosen language; with none, the browser's (if we have it), else English.
  const voiceUiLang = (() => {
    const pref = mounted ? getImotaraProfile()?.user?.preferredLang : null;
    if (pref && String(pref) !== "auto") return String(pref);
    try { return mounted ? (navigator.language || "en").split("-")[0] : "en"; } catch { return "en"; }
  })();
  const voiceUi = getVoiceFirstStrings(voiceUiLang);
  // Voice panel only while the box is empty: text carried in (landing page, starter, draft) shows the text box.
  const voicePanelShown = mounted && speechSupported && inputMode === "voice" && !draft.trim();

  // Re-read feature-flag settings when the Settings page writes them (same-tab)
  useEffect(() => {
    const handler = () => {
      setSentimentChipsEnabled(localStorage.getItem("imotara.sentiment.chips.enabled.v1") !== "0");
      setWeeklyRecapSettingEnabled(localStorage.getItem("imotara.weekly.recap.enabled.v1") !== "0");
      setUndoSettingEnabled(localStorage.getItem("imotara.undo.enabled.v1") !== "0");
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const recognitionRef = useRef<any>(null);
  // Stop mic on unmount — prevents microphone staying active after navigation
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      if (voiceAutoStopTimerRef.current) clearTimeout(voiceAutoStopTimerRef.current);
    };
  }, []);

  // W-4: on thread switch, stop any live recognition session AND clear pending
  // transcript — otherwise a result arriving after the switch inserts into the
  // wrong thread (onresult has no thread context guard).
  useEffect(() => {
    setPendingVoiceTranscript(null);
    if (isListening) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setIsListening(false);
      if (voiceAutoStopTimerRef.current) { clearTimeout(voiceAutoStopTimerRef.current); voiceAutoStopTimerRef.current = null; }
    }
  // isListening intentionally omitted — we only want this on thread change, not every listen toggle
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // Clear undo timer on unmount — prevents generateAssistantReply firing after navigation
  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  // #10: Message reactions — local emoji stamps (messageId → emoji)
  const [reactions, setReactions] = useState<Record<string, string>>({});

  // Bookmarks — starred message IDs
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());

  // Breathing widget visibility
  const [showBreathing, setShowBreathing] = useState(false);
  // #363 (owner 31 Dec 2026): the ☰ menu's "Breathing" tile opens /chat?breathe=1 ⇒ the breathing exercise, open.
  useEffect(() => {
    const id = window.setTimeout(() => {
      try { if (new URLSearchParams(window.location.search).get("breathe") === "1") setShowBreathing(true); } catch { /* ignore */ }
    }, 0);
    const open = () => setShowBreathing(true);
    window.addEventListener("imotara:open-breathing", open);
    return () => { window.clearTimeout(id); window.removeEventListener("imotara:open-breathing", open); };
  }, []);
  // #8: Grow nudge dismissed flag (also reads permanent Settings key)
  const [growNudgeDismissed, setGrowNudgeDismissed] = useState(() => {
    if (typeof localStorage === "undefined") return false;
    return localStorage.getItem("imotara.grow.nudge.perm.v1") === "1";
  });
  // L-2: post-session tone reflection card dismissed
  const [sessionToneCardDismissed, setSessionToneCardDismissed] = useState(false);
  // #6: Weekly recap text (computed once on mount)
  const [weeklyRecap, setWeeklyRecap] = useState<string | null>(null);
  const [weeklyRecapDismissed, setWeeklyRecapDismissed] = useState(false);

  // Settings-controlled feature flags (read once on mount)
  const [sentimentChipsEnabled, setSentimentChipsEnabled] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.sentiment.chips.enabled.v1") !== "0";
  });
  const [sentimentChipsDismissedSession, setSentimentChipsDismissedSession] = useState(false);
  const MOOD_GLIMPSE_KEY = "imotara.mood.glimpse.show.v1";
  const [moodGlimpseEnabled, setMoodGlimpseEnabled] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.mood.glimpse.show.v1") !== "0";
  });
  const [moodGlimpseDismissedSession, setMoodGlimpseDismissedSession] = useState(false);
  const [weeklyRecapSettingEnabled, setWeeklyRecapSettingEnabled] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.weekly.recap.enabled.v1") !== "0";
  });
  const [undoSettingEnabled, setUndoSettingEnabled] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.undo.enabled.v1") === "1";
  });

  // Permanent capsule visibility flags — written "0" by "Dismiss forever", re-enabled from Settings
  const [dailyCheckinShow, setDailyCheckinShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.daily.checkin.show.v1") !== "0";
  });
  const [collectivePulseShow, setCollectivePulseShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.collective.pulse.show.v1") !== "0";
  });
  const [milestoneShow, setMilestoneShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.milestone.show.v1") !== "0";
  });
  const [returnGreetingShow, setReturnGreetingShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.return.greeting.show.v1") !== "0";
  });
  const [toneReflectionShow, setToneReflectionShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    // Migrate from old key (imotara.tone.reflect.show.v1 → imotara.tone.reflection.show.v1)
    const newVal = localStorage.getItem("imotara.tone.reflection.show.v1");
    if (newVal !== null) return newVal !== "0";
    const oldVal = localStorage.getItem("imotara.tone.reflect.show.v1");
    if (oldVal !== null) {
      try { localStorage.setItem("imotara.tone.reflection.show.v1", oldVal); localStorage.removeItem("imotara.tone.reflect.show.v1"); } catch {}
      return oldVal !== "0";
    }
    return true;
  });
  const [unsentHintShow, setUnsentHintShow] = useState(() => {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem("imotara.unsent.hint.show.v1") !== "0";
  });
  // Capsule ⋮ menu — tracks which capsule's dropdown is open
  const [openCapsuleMenu, setOpenCapsuleMenu] = useState<string | null>(null);

  // Return check-in banner (shown after >24h since last message)
  const [showReturnGreeting, setShowReturnGreeting] = useState(false);

  // Search
  // Sidebar takes 288px to list, typically, two conversations. Collapsing hands
  // that width to the conversation — which is the whole point of the screen —
  // and the choice is remembered, because re-collapsing it every visit would be
  // its own annoyance.
  const SIDEBAR_KEY = "imotara.chat.sidebarOpen.v1";
  const [sidebarOpen, setSidebarOpen] = useState(true);
  useEffect(() => {
    try {
      const v = localStorage.getItem(SIDEBAR_KEY);
      if (v === "0") setSidebarOpen(false);
    } catch { /* private mode — keep the default */ }
  }, []);
  const toggleSidebar = useCallback(() => {
    setSidebarOpen((open) => {
      const next = !open;
      try { localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0"); } catch {}
      return next;
    });
  }, []);

  const [showSearch, setShowSearch] = useState(false);
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Soft clear confirm (replaces window.confirm)
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Confirm before deleting a thread
  const [deleteThreadConfirmId, setDeleteThreadConfirmId] = useState<string | null>(null);

  // Toast
  const [chatToast, setChatToast] = useState<{ message: string; type?: ToastType } | null>(null);

  const [syncing, setSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [syncedCount, setSyncedCount] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  // W-2: ref mirrors analyzing so the SpeechRecognition onresult closure always
  // reads the live value without a stale capture.
  // The ref is also set synchronously alongside every setAnalyzing() call below
  // to eliminate the one-render-paint lag that useEffect would introduce.
  const analyzingRef = useRef(false);
  // sendMessage is a plain function (not useCallback) that closes over threads,
  // activeId, analyzing, draft, and many other state values. In handsfree/continuous
  // mode the onresult closure is created at toggleVoice() call time and can be
  // seconds or minutes old by the time the user speaks. Using a ref guarantees
  // onresult always calls the latest sendMessage with fresh state.
  const sendMessageRef = useRef<(override?: string) => void>(() => {});
  // #229 (owner, 5 Dec 2026): set by the mic / hands-free paths just before they send, read
  // once by sendMessage ⇒ the server keeps the first replies of a SPOKEN conversation short.
  const pendingSpokenRef = useRef(false);
  const spokenStateRef = useRef<SpokenState | null>(null);
  // no dep array — update the ref after every render so it's always current
  useEffect(() => { sendMessageRef.current = sendMessage; });
  const [streamingReply, setStreamingReply] = useState<string>("");
  // #200 (28 Nov 2026): the streamed reply is redrawn once per screen frame. A redraw still queued
  // when the reply finishes used to fire AFTER the "finished" clear and put the text back — leaving
  // Send locked (disabled while streamingReply is non-empty). Each reply gets a run number; a clear
  // moves the number on, so a late redraw from a finished reply is ignored.
  const streamRunRef = useRef(0);
  const clearStreamingReply = useCallback(() => { streamRunRef.current++; setStreamingReply(""); }, []);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");

  // ✅ NEW: header details toggle (collapses long header content by default)
  const [showHeader, setShowHeader] = useState(false);
  const [showHeaderDetails, setShowHeaderDetails] = useState(false);

  // Reactive companion name — shown in chat header, updates when profile changes
  const [companionDisplayName, setCompanionDisplayName] = useState<string | null>(null);
  // Avatar pins — user (top) and companion (bottom) of the chat body
  const [userAvatarData, setUserAvatarData] = useState<{ src: string; name: string } | null>(null);
  const [compAvatarData, setCompAvatarData] = useState<{ src: string; name: string } | null>(null);
  const [avatarPlaying, setAvatarPlaying] = useState<"user" | "comp" | null>(null);
  const avatarAudioRef = useRef<HTMLAudioElement | null>(null);
  // SSR-safe preferred language — always "en" on server, real value after mount
  const [preferredLang, setPreferredLang] = useState<string>("en");
  // #222 (owner, 29 Nov 2026): the language the person actually CHOSE — null when they chose none.
  // ⛔ Never `preferredLang` for the crisis card: its "en" default read as a stated choice, so every
  // person who never picked a language got the card in English, whatever they wrote.
  const [statedLang, setStatedLang] = useState<string | null>(null);
  useEffect(() => {
    function syncName(p?: ImotaraProfileV1 | null) {
      const c = p?.companion;
      if (c?.enabled && c.name?.trim()) {
        setCompanionDisplayName(c.name.trim());
      } else {
        setCompanionDisplayName(null);
      }
      setPreferredLang(p?.user?.preferredLang ?? "en");
      setStatedLang(p?.user?.preferredLang ?? null);

      // User avatar pin
      const uGender = p?.user?.gender;
      const uAge = p?.user?.avatarAge;
      if ((uGender === "male" || uGender === "female") && typeof uAge === "number") {
        setUserAvatarData({ src: `/avatars/${uGender}/${uAge}.webp`, name: p?.user?.name?.trim() ?? "" });
      } else {
        setUserAvatarData(null);
      }

      // Companion avatar pin
      const cGender = c?.gender;
      const cAge = c?.avatarAge;
      if (c?.enabled && (cGender === "male" || cGender === "female") && typeof cAge === "number") {
        setCompAvatarData({ src: `/avatars/${cGender}/${cAge}.webp`, name: c?.name?.trim() ?? "" });
      } else {
        setCompAvatarData(null);
      }
    }
    syncName(getImotaraProfile());
    const handler = (e: Event) => syncName((e as CustomEvent).detail as ImotaraProfileV1 | null);
    window.addEventListener("imotara:profile-updated", handler);
    return () => window.removeEventListener("imotara:profile-updated", handler);
  }, []);

  function playAvatarPreview(role: "user" | "comp") {
    const p = getImotaraProfile();
    const lang = p?.user?.preferredLang ?? "en";
    const rawGender = role === "user" ? (p?.user?.gender ?? "female") : (p?.companion?.gender ?? "female");
    const genderFile: "male" | "female" = rawGender === "male" ? "male" : "female";

    const stopAll = () => {
      avatarAudioRef.current?.pause();
      avatarAudioRef.current = null;
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };

    if (avatarPlaying === role) { stopAll(); setAvatarPlaying(null); return; }
    stopAll();
    setAvatarPlaying(role);

    if (lang !== "en") {
      const audio = new Audio(`/tts-preview/${lang}-${genderFile}.mp3`);
      audio.playbackRate = 0.95;
      avatarAudioRef.current = audio;
      const done = () => { avatarAudioRef.current = null; setAvatarPlaying(null); };
      audio.onended = done;
      audio.onerror = done;
      audio.play().catch(done);
      return;
    }

    if (typeof window === "undefined" || !window.speechSynthesis) { setAvatarPlaying(null); return; }
    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    const MALE_PAT = /\b(male|man|alex|tom|daniel|liam|david|james|mark|aaron|evan|reed|bruce|fred|gordon|lee|rishi|aarav|hemant|kabir)\b/i;
    const FEMALE_PAT = /\b(female|woman|samantha|karen|victoria|veena|kanya|kate|susan|fiona|alice|moira|tessa|lekha|damayanti)\b/i;
    const pool = voices.filter(v => v.lang === "en-US" || v.lang.startsWith("en-") || v.lang === "en");
    const src = pool.length > 0 ? pool : voices;
    const isMaleV = (v: SpeechSynthesisVoice) => MALE_PAT.test(v.name.toLowerCase());
    const isFemV = (v: SpeechSynthesisVoice) => FEMALE_PAT.test(v.name.toLowerCase());
    const voice = genderFile === "male"
      ? (src.find(isMaleV) ?? src.find(v => !isFemV(v)) ?? src[0])
      : (src.find(isFemV) ?? src.find(v => !isMaleV(v)) ?? src[0]);
    const effectiveName = role === "comp"
      ? (p?.companion?.name?.trim() || "Imotara")
      : (p?.user?.name?.trim() || "");
    const greeting = effectiveName
      ? `Hi, I'm ${effectiveName}. I'm here with you.`
      : "Hi, I'm right here with you.";
    const utter = new SpeechSynthesisUtterance(greeting);
    if (voice) utter.voice = voice;
    utter.lang = "en-US";
    try {
      const savedRate = parseFloat(localStorage.getItem("imotara.tts.rate.v1") ?? "0.95");
      const savedPitch = parseFloat(localStorage.getItem("imotara.tts.pitch.v1") ?? "1.0");
      utter.rate = isFinite(savedRate) ? savedRate : 0.95;
      utter.pitch = isFinite(savedPitch) ? savedPitch : 1.0;
    } catch { utter.rate = 0.95; utter.pitch = 1.0; }
    utter.onend = () => setAvatarPlaying(null);
    utter.onerror = () => setAvatarPlaying(null);
    synth.speak(utter);
  }

  // Return check-in: show banner if user hasn't chatted in >24h
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(LAST_SENT_KEY);
      if (!raw) return; // first-time user — skip
      const lastTs = Number(raw);
      if (!Number.isFinite(lastTs) || lastTs <= 0) return;
      const gapMs = Date.now() - lastTs;
      const savedHours = parseInt(localStorage.getItem("imotara.return.greeting.hours.v1") ?? "24", 10);
      const greetingMs = (isFinite(savedHours) && savedHours > 0 ? savedHours : 24) * 60 * 60 * 1000;
      if (gapMs > greetingMs) {
        setShowReturnGreeting(true);
      }
    } catch {
      // ignore
    }
  }, []);

  // Trial countdown: show once per day when ≤14 days remain on free trial
  useEffect(() => {
    if (license.loading || license.status !== "trial" || !license.expiresAt) return;
    const msLeft = new Date(license.expiresAt).getTime() - Date.now();
    const daysLeft = Math.ceil(msLeft / 86_400_000);
    if (daysLeft <= 0 || daysLeft > 14) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      // imotara.trial.banner.show.v1 = "0" means permanently dismissed (matches mobile key)
      const newKey = typeof window !== "undefined" ? localStorage.getItem("imotara.trial.banner.show.v1") : null;
      const legacyKey = typeof window !== "undefined" ? localStorage.getItem("imotara.trial.bannerDismissed.v1") : null;
      const dismissed = newKey === "0" || legacyKey === "never" || legacyKey === today;
      if (!dismissed) setShowTrialBanner(true);
    } catch { /* ignore */ }
  }, [license.loading, license.status, license.expiresAt]);

  const { mode } = useAnalysisConsent();
  const remoteAllowed = mode !== "local-only";
  const consentLabel =
    mode === "allow-remote" ? "Remote analysis allowed"
    : mode === "auto" ? "Auto (smart routing)"
    : "On-device only";
  // ✅ SSR-stable placeholder to avoid hydration mismatch
  // Server render must NOT depend on localStorage / client-only settings.
  const [composerPlaceholder, setComposerPlaceholder] = useState(
    "Write what’s on your mind… (Enter to send, Shift+Enter for newline)",
  );

  // #10: Load reactions from localStorage on mount
  useEffect(() => {
    if (!mounted) return;
    try {
      const raw = localStorage.getItem("imotara.reactions.v1");
      if (raw) setReactions(JSON.parse(raw));
    } catch { /* ignore */ }
  }, [mounted]);

  // #10: Persist reactions whenever they change
  useEffect(() => {
    if (!mounted) return;
    try { localStorage.setItem("imotara.reactions.v1", JSON.stringify(reactions)); } catch { /* ignore */ }
  }, [mounted, reactions]);

  // Bookmarks: load on mount
  useEffect(() => {
    if (!mounted) return;
    try {
      const raw = localStorage.getItem("imotara.bookmarks.v1");
      if (raw) setBookmarks(new Set(JSON.parse(raw)));
    } catch { /* ignore */ }
  }, [mounted]);

  // Bookmarks: persist on change
  useEffect(() => {
    if (!mounted) return;
    try { localStorage.setItem("imotara.bookmarks.v1", JSON.stringify([...bookmarks])); } catch { /* ignore */ }
  }, [mounted, bookmarks]);

  function syncMessageMetaToRemote(messageId: string, patch: { bookmarked?: boolean; reaction?: string | null }) {
    const msg = activeThread?.messages.find((m) => m.id === messageId);
    if (!msg || !activeThread) return;
    void pushChatMessageToRemote({
      id: msg.id,
      threadId: activeThread.id,
      role: msg.role,
      content: msg.content,
      createdAtMs: msg.createdAt,
      meta: {
        ...(msg.meta ?? {}),
        ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)),
      },
    });
  }

  function toggleBookmark(id: string) {
    hapticTap();
    const isAdding = !bookmarks.has(id);
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setChatToast({ message: isAdding ? "Bookmarked ✓" : "Bookmark removed" });
    syncMessageMetaToRemote(id, { bookmarked: isAdding });
  }

  function handleDeleteMessage(id: string) {
    if (!activeThread) return;
    const messages = activeThread.messages;
    const idx = messages.findIndex((m) => m.id === id);
    if (idx === -1) return;
    const msg = messages[idx];
    const isUserMsg = msg.role === "user";
    const pairedReply = isUserMsg ? messages[idx + 1] : null;
    const hasPair = pairedReply && pairedReply.role === "assistant";
    const confirmText = isUserMsg && hasPair
      ? "Delete this message and its paired reply?"
      : "Delete this message?";
    if (!window.confirm(confirmText)) return;
    const idsToRemove = new Set([id]);
    if (hasPair) idsToRemove.add(pairedReply.id);
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, messages: t.messages.filter((m) => !idsToRemove.has(m.id)) }
          : t,
      ),
    );
  }

  function handleReact(messageId: string, emoji: string) {
    let finalEmoji: string | null = null;
    setReactions((prev) => {
      const next = { ...prev };
      if (next[messageId] === emoji) { delete next[messageId]; }
      else { next[messageId] = emoji; finalEmoji = emoji; }
      return next;
    });
    syncMessageMetaToRemote(messageId, { reaction: finalEmoji });
    // #196 ①: a ❤️ on the newest reply ⇒ maybe the "Share Imotara" line under it (all the rules live in offerShare).
    if (finalEmoji === "❤️") offerShareRef.current(messageId);
  }

  // ── Companion auto-reactions (web) ────────────────────────────────────────
  const COMPANION_REACTIONS_KEY = "imotara.companionReactions.v1";
  const companionReactionsEnabled =
    typeof localStorage !== "undefined"
      ? localStorage.getItem(COMPANION_REACTIONS_KEY) !== "0"
      : true;

  const companionReactedBotIds = useRef<Set<string>>(new Set());

  function pickCompanionReactionWeb(emotion?: string): string | null {
    if (Math.random() > 0.50) return null;
    const hint = (emotion ?? "neutral").toLowerCase();
    const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
    if (hint.includes("joy") || hint.includes("happy") || hint.includes("excit"))
      return pick(["❤️", "🥰", "🌟", "🔥", "✨", "🎉", "💫", "🌈", "💛"]);
    if (hint.includes("hope") || hint.includes("optim"))
      return pick(["🌱", "✨", "🌟", "💫", "🌸", "🕊️", "🌈", "💚"]);
    if (hint.includes("gratit") || hint.includes("thankful"))
      return pick(["🙏", "❤️", "💛", "🌻", "✨", "💜"]);
    if (hint.includes("sad") || hint.includes("grief") || hint.includes("loss"))
      return pick(["🫂", "💙", "💜", "🤍", "🕊️", "❤️", "🌷"]);
    if (hint.includes("anxi") || hint.includes("worry") || hint.includes("fear"))
      return pick(["🫂", "💙", "🤍", "💜", "🌿", "🕊️"]);
    if (hint.includes("stress") || hint.includes("overwhelm"))
      return pick(["🫂", "💙", "💪", "🌿", "🤍", "💜"]);
    if (hint.includes("ang") || hint.includes("frustrat"))
      return pick(["🫂", "💙", "🌿", "🤍", "💜"]);
    if (hint.includes("lone") || hint.includes("isol"))
      return pick(["❤️", "🫂", "💜", "🌻", "🦋", "💕"]);
    if (hint.includes("tired") || hint.includes("exhaust") || hint.includes("burn"))
      return pick(["❤️", "🫂", "🌙", "💫", "🌿", "💜"]);
    if (hint.includes("proud") || hint.includes("achiev") || hint.includes("succe"))
      return pick(["🔥", "🌟", "💪", "🎉", "✨", "⭐"]);
    if (hint.includes("love") || hint.includes("care"))
      return pick(["❤️", "💕", "🥰", "💜", "🌸"]);
    if (hint.includes("calm") || hint.includes("peace"))
      return pick(["🌿", "🕊️", "✨", "🌸", "💫"]);
    return pick(["❤️", "🌟", "✨", "🫂", "💛", "🌸", "💫", "🌿", "💙", "🕊️"]);
  }

  // Companion auto-reactions effect is wired after activeThread is declared below.

  // #6: Compute weekly mood recap on mount
  useEffect(() => {
    if (!mounted) return;
    try {
      const raw = localStorage.getItem("imotara:history:v1");
      if (!raw) return;
      const all = JSON.parse(raw) as any[];
      if (!Array.isArray(all)) return;
      const now = Date.now();
      const weekMs = 7 * 86_400_000;
      const thisWeek = all.filter(
        (r) => !r.deleted && r.createdAt >= now - weekMs && r.emotion && r.emotion !== "neutral",
      );
      if (thisWeek.length < 5) return;
      const freq: Record<string, number> = {};
      for (const r of thisWeek) freq[r.emotion] = (freq[r.emotion] ?? 0) + 1;
      const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
      const lang = getImotaraProfile()?.user?.preferredLang ?? "en";
      setWeeklyRecap(getWeeklyRecapText(top[0], top[1], lang));
    } catch { /* ignore */ }
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    try {
      if (showFirstTimeTip) {
        setComposerPlaceholder("Try: 'I've been feeling anxious about work lately'");
        return;
      }
      const p = getChatToneCopy()?.placeholder;
      if (typeof p === "string" && p.trim().length > 0) {
        setComposerPlaceholder(p.trim());
      }
    } catch {
      // keep default
    }
  }, [mounted, showFirstTimeTip]);

  // Load threads (client only)
  useEffect(() => {
    if (!mounted) return;

    try {
      const key = getLocalChatKey();
      const raw =
        localStorage.getItem(key) ?? localStorage.getItem(LEGACY_CHAT_KEY);

      // One-time migrate legacy chats into the per-user key (keep legacy key for safety)
      if (!localStorage.getItem(key) && raw) {
        try {
          localStorage.setItem(key, raw);
        } catch {
          // ignore
        }
      }

      if (raw) {
        const parsed = JSON.parse(raw) as {
          threads: Thread[];
          activeId?: string | null;
        };
        const t = Array.isArray(parsed.threads) ? parsed.threads : [];

        // ✅ Timestamp hardening: normalize legacy seconds -> ms (10-digit -> 13-digit)
        const normalizeTs = (ts: unknown): number => {
          const n = typeof ts === "number" ? ts : Number(ts);
          if (!Number.isFinite(n)) return Date.now();
          return n < 1e12 ? n * 1000 : n;
        };

        const hardened = t.map((th) => ({
          ...th,
          createdAt: normalizeTs((th as any).createdAt),
          messages: Array.isArray((th as any).messages)
            ? (th as any).messages.map((m: any) => ({
              ...m,
              createdAt: normalizeTs(m?.createdAt),
            }))
            : [],
        }));

        // Normalize old data: if title is default but messages exist, derive a title
        const normalized = hardened.map((th) => {
          const title = (th?.title ?? "").trim();
          const isDefaultTitle =
            !title || title.toLowerCase() === "new conversation";
          const firstUser = (th?.messages ?? []).find(
            (m: any) => m?.role === "user",
          );
          const firstText = (firstUser?.content ?? "").trim();

          if (isDefaultTitle && firstText) {
            const clipped =
              firstText.slice(0, 40) + (firstText.length > 40 ? "…" : "");
            return { ...th, title: clipped };
          }

          return th;
        });

        const a = parsed.activeId ?? normalized[0]?.id ?? null;
        setThreads(normalized);
        setActiveId(a);
        return;
      }
    } catch {
      // ignore
    }

    const seedId = uid();
    const now = Date.now();
    const seed: Thread = {
      id: seedId,
      title: "First conversation",
      createdAt: now,
      messages: [
        {
          id: uid(),
          role: "assistant",
          content:
            `Hi, I’m ${(getImotaraProfile()?.companion?.enabled && getImotaraProfile()?.companion?.name?.trim()) || "Imotara"} — a quiet companion. Try sending me a message.`,
          createdAt: now,
          sessionId: seedId,
        },
      ],
    };
    setThreads([seed]);
    setActiveId(seedId);
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const found = threads.find((t) => t.id === activeId);
    if (!found && threads.length > 0) setActiveId(threads[0].id);
  }, [mounted, threads, activeId]);

  useEffect(() => {
    if (!mounted) return;
    if (!urlSessionId) return;
    const match = threads.find((t) => t.id === urlSessionId);
    if (match && match.id !== activeId) {
      setActiveId(match.id);
    }
  }, [mounted, urlSessionId, threads, activeId]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? null,
    [threads, activeId],
  );
  // #361 step 24: tokens line under the box + the tokens version of the out-of-free card. Switch off ⇒
  // enabled:false ⇒ nothing changes. Re-read after each new message (debounced inside the hook).
  const tokenStatus = useTokenStatus(activeThread?.messages?.length ?? 0);
  const tokensOn = tokenStatus?.enabled === true;
  const { t: tokT } = useTokenText();
  // #361 step 24 — mock-up screen 1: the welcome card, once per browser (welcome / guest kept apart).
  const [welcomeSeen, setWelcomeSeen] = useState<{ welcome: boolean; guest: boolean } | null>(null);
  useEffect(() => {
    try {
      setWelcomeSeen({ welcome: localStorage.getItem("imotara.tokens.welcomeCard.v1") === "1", guest: localStorage.getItem("imotara.tokens.guestCard.v1") === "1" });
    } catch { setWelcomeSeen({ welcome: true, guest: true }); }
  }, []);
  const welcomeKind = welcomeSeen ? welcomeCardKind(tokenStatus, welcomeSeen) : null;
  const dismissWelcome = (kind: "welcome" | "guest") => {
    try { localStorage.setItem(kind === "welcome" ? "imotara.tokens.welcomeCard.v1" : "imotara.tokens.guestCard.v1", "1"); } catch { /* private mode */ }
    setWelcomeSeen((v) => ({ ...(v ?? { welcome: false, guest: false }), [kind]: true }));
  };
  // #361 step 32 (owner pick A): the "What's changing" card at the top of the chat, once per browser
  // until "Got it" / "See what changes". Decided when the chat opens: it shows only while the person has
  // not written yet in this visit (never mid-conversation, so never beside the crisis card). Outside the
  // notice window the server says show:false and nothing renders.
  const changesNotice = useChangesNotice();
  const [noticeSeen, setNoticeSeen] = useState(true);
  const [noticeStartLen, setNoticeStartLen] = useState<number | null>(null);
  const threadLen = activeThread?.messages?.length ?? 0;
  useEffect(() => {
    if (!changesNotice) return;
    setNoticeStartLen((v) => v ?? threadLen);
    try { setNoticeSeen(localStorage.getItem(noticeDismissKey(changesNotice.version)) === "1"); } catch { setNoticeSeen(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changesNotice]);
  const showChangesCard = !!changesNotice && !noticeSeen && noticeStartLen !== null && threadLen <= noticeStartLen;
  const dismissChanges = () => {
    if (changesNotice) { try { localStorage.setItem(noticeDismissKey(changesNotice.version), "1"); } catch { /* private mode */ } }
    setNoticeSeen(true);
  };
  // #344: the software line's language (the person's chosen one, else their writing's script) and rhythm.
  const softwareNoticeLang = useMemo(() => {
    if (statedLang && statedLang !== "auto") return statedLang;
    const lastUser = [...(activeThread?.messages ?? [])].reverse().find((x) => x.role === "user")?.content ?? "";
    return detectScriptLang(lastUser) ?? "en";
  }, [statedLang, activeThread]);
  const softwareNoticeMinor = mounted && isMinorAgeRange(getImotaraProfile()?.user?.ageRange);
  // Owner 29 Dec (option B): "Just so you know: Imotara isn't a person. …" — or the person's own name for their companion.
  const softwareNoticeLine = softwareNoticeText(softwareNoticeLang, companionDisplayName);

  // Web → app handoff A: decide once, when the 3rd message has its reply.
  useEffect(() => {
    if (handoffMsgId || !activeThread) return;
    // Never stack invitations: while the check-in invite is on screen, wait for a later reply.
    if (inviteLang) return;
    const msgs = activeThread.messages ?? [];
    const userCount = msgs.filter((m) => m.role === "user").length;
    const last = msgs[msgs.length - 1];
    if (userCount < 3 || !last || last.role !== "assistant" || last.isQuotaNotice || !last.content) return;
    try {
      if (localStorage.getItem(HANDOFF_SEEN_KEY)) return;
      localStorage.setItem(HANDOFF_SEEN_KEY, new Date().toISOString().slice(0, 10));
    } catch { return; } // no storage ⇒ we could not keep "once", so do not show it at all
    setHandoffMsgId(last.id);
    tallyFunnel("app_handoff_shown");
  }, [activeThread, handoffMsgId, inviteLang]);

  // #191 (owner, 28 Nov 2026): one gentle question, once per device ⇒ lib/imotara/exitQuestionStrings.
  // On a goodbye, or from the person's 4th message — never after a crisis, never beside another card.
  const [exitQ, setExitQ] = useState<{ lang: string; msgId: string } | null>(null);
  // #214 ④: the exit question never lands under the reply that carries the feeling hint.
  const feelingHintMsgIdRef = useRef<string | null>(null);
  // Only right after a reply that arrived in THIS visit — never under yesterday's reply on reopening.
  const pageOpenedAtRef = useRef(Date.now());
  useEffect(() => {
    if (exitQ || !activeThread) return;
    const msgs = activeThread.messages ?? [];
    const last = msgs[msgs.length - 1];
    if (!last || last.role !== "assistant" || last.isQuotaNotice || !last.content) return;
    if (!last.createdAt || last.createdAt < pageOpenedAtRef.current) return;
    const userTexts = msgs.filter((m) => m.role === "user").map((m) => m.content ?? "");
    const crisisInThread = userTexts.some((t) =>
      isCrisisTier2(t) || CRISIS_TIER1_RE.test(t) || CRISIS_INDIC_TIER1_RE.test(t) || CRISIS_ROMAN_INDIC_TIER1_RE.test(t) || isSoftDistress22(t));
    let seen = true;
    try { seen = Boolean(localStorage.getItem(EXIT_Q_KEY)); } catch { seen = true; } // no storage ⇒ could not keep "once" ⇒ never
    // Owner 18 Dec 2026 (C): no cards on a phone on the first day — the survey waits for day 2.
    if (!seen && isPhoneNow() && !isPastFirstDay(firstVisitDay(), localDay(Date.now()))) return;
    const ask = shouldAskExitQuestion({
      seen,
      userMessageCount: userTexts.length,
      saidGoodbye: isGoodbye(userTexts[userTexts.length - 1] ?? ""),
      crisisInThread,
      otherCardShowing: Boolean(inviteLang) || handoffMsgId === last.id || Boolean(welcomeBack) || feelingHintMsgIdRef.current === last.id || shareLine?.msgId === last.id,
    });
    if (!ask) return;
    // The check-in invite is decided a moment AFTER a reply (it waits on a lookup) — give it that
    // moment, and if it appears, step aside: never two cards at once.
    const timer = setTimeout(() => {
      if (inviteLangRef.current) return;
      try { localStorage.setItem(EXIT_Q_KEY, new Date().toISOString().slice(0, 10)); } catch { return; }
      const pref = getImotaraProfile()?.user?.preferredLang;
      setExitQ({ lang: pref && String(pref) !== "auto" ? String(pref) : (detectScriptLang(userTexts[userTexts.length - 1] ?? "") ?? "en"), msgId: last.id });
    }, 1500);
    return () => clearTimeout(timer);
  }, [activeThread, exitQ, inviteLang, handoffMsgId, welcomeBack, shareLine]);
  const inviteLangRef = useRef<string | null>(null);
  useEffect(() => { inviteLangRef.current = inviteLang; }, [inviteLang]);

  // #214 ④ (owner, 29 Nov 2026): ONE grey line, once per device — only when a calm / happy feeling
  // was noticed ("Only when not distressed"); never after a crisis, never beside another card,
  // only under a reply from THIS visit. It waits behind the exit question and the check-in invite.
  const [feelingHint, setFeelingHint] = useState<{ lang: string; msgId: string } | null>(null);
  useEffect(() => {
    if (feelingHint || !activeThread) return;
    const msgs = activeThread.messages ?? [];
    const last = msgs[msgs.length - 1];
    if (!last || last.role !== "assistant" || last.isQuotaNotice || !last.content) return;
    if (!last.createdAt || last.createdAt < pageOpenedAtRef.current) return;
    const userTexts = msgs.filter((m) => m.role === "user").map((m) => m.content ?? "");
    const crisisInThread = userTexts.some((t) =>
      isCrisisTier2(t) || CRISIS_TIER1_RE.test(t) || CRISIS_INDIC_TIER1_RE.test(t) || CRISIS_ROMAN_INDIC_TIER1_RE.test(t) || isSoftDistress22(t));
    let seen = true;
    try { seen = Boolean(localStorage.getItem(FEELING_HINT_KEY)); } catch { seen = true; }
    const show = shouldShowFeelingHint({
      seen,
      emotion: last.debugEmotion,
      crisisInThread,
      otherCardShowing: Boolean(inviteLang) || handoffMsgId === last.id || Boolean(welcomeBack) || exitQ?.msgId === last.id || shareLine?.msgId === last.id,
      userMessageCount: userTexts.length,
    });
    if (!show) return;
    const timer = setTimeout(() => {
      if (inviteLangRef.current) return;
      try { localStorage.setItem(FEELING_HINT_KEY, new Date().toISOString().slice(0, 10)); } catch { return; }
      const pref = getImotaraProfile()?.user?.preferredLang;
      feelingHintMsgIdRef.current = last.id;
      setFeelingHint({ lang: pref && String(pref) !== "auto" ? String(pref) : (detectScriptLang(userTexts[userTexts.length - 1] ?? "") ?? "en"), msgId: last.id });
      tallyFunnel("feeling_hint_shown");
    }, 2500);
    return () => clearTimeout(timer);
  }, [activeThread, feelingHint, inviteLang, handoffMsgId, welcomeBack, exitQ, shareLine]);

  // #91 (7 Nov 2026): a mood tapped on the home page arrives already written in
  // the box, in the person's language — they only press send. Never sent for
  // them, and never over anything they typed: it only fills an EMPTY box, or
  // replaces our own earlier fill when the saved language loads a moment later.
  const moodPrefillRef = useRef<string | null>(null);
  // "Empty" = the person has not written yet. A first visit already holds the
  // companion's own welcome line (seen live 7 Nov), so counting ALL messages
  // blocked the fill on exactly the visit it exists for.
  const activeIsEmpty = !activeThread || !activeThread.messages.some((m) => m.role === "user");
  useEffect(() => {
    if (!mounted || !urlMood || !activeIsEmpty) return;
    const starter = moodStarter(urlMood, preferredLang, MOOD_OPTIONS_BY_LANG);
    if (!starter) return;
    // First fill: only into an empty box. After that: only replace OUR text
    // (language loaded late) — if they cleared or edited it, leave it alone.
    if (moodPrefillRef.current === null ? draft !== "" : draft !== moodPrefillRef.current) return;
    if (draft === starter) return;
    moodPrefillRef.current = starter;
    setDraft(starter);
    composerRef.current?.focus();
  }, [mounted, urlMood, activeIsEmpty, preferredLang, draft]);

  // #130 D (11 Nov 2026): the first thing typed on a landing page arrives in the box —
  // from sessionStorage, read ONCE (never from the URL). Only into an EMPTY box, never sent
  // for them — they see it and press send themselves.
  // ⇒ lib/imotara/landingDraft.ts
  const landingDraftRef = useRef<string | null>(null);
  const landingTakenRef = useRef(false);
  useEffect(() => {
    if (!mounted || landingTakenRef.current) return;
    landingTakenRef.current = true;
    const t = takeLandingDraft();
    if (!t || draft.trim() !== "") return; // their own words: fine in an ongoing conversation too
    landingDraftRef.current = t;
    setDraft(t);
    composerRef.current?.focus();
    // Owner, 12 Nov 2026: they pressed SEND on the landing page — so send it. Filling the box
    // and waiting looked like nothing happened ("my text didn't appear, no reply"). Only for
    // the Send / Enter path (?src=landing); a mood or the menu still just fills the box.
    if (fromLandingSend) autoSendRef.current = t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // Send it once the chat is really ready: conversations loaded (activeId), no reply in flight,
  // the box still holds exactly their words (they did not change it), and the CURRENT terms
  // accepted — on a first visit the welcome screen comes first; we wait for it (up to a minute),
  // and if it is never accepted the words simply stay in the box, unsent.
  const autoSendRef = useRef<string | null>(null);
  useEffect(() => {
    if (!mounted || !autoSendRef.current) return;
    const pending = autoSendRef.current;
    const termsOk = () => {
      try { return hasAcceptedCurrentTerms(parseAcceptance(localStorage.getItem(TERMS_ACCEPTANCE_KEY))); } catch { return false; }
    };
    const trySend = () => {
      if (autoSendRef.current !== pending) return true;
      if (!activeId || analyzing || draft.trim() !== pending.trim()) return draft.trim() !== pending.trim();
      if (!termsOk()) return false;
      autoSendRef.current = null;
      sendMessage(pending);
      return true;
    };
    if (trySend()) return;
    let tries = 0;
    const timer = window.setInterval(() => { tries += 1; if (trySend() || tries > 60) window.clearInterval(timer); }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, activeId, analyzing, draft]);

  // Emotion-reactive ambient glow — derived from latest non-neutral emotion in current thread
  const latestEmotion = useMemo(() => {
    if (!activeThread?.messages?.length) return null;
    for (let i = activeThread.messages.length - 1; i >= 0; i--) {
      const m = activeThread.messages[i];
      if (m.debugEmotion && m.debugEmotion !== "neutral") return m.debugEmotion.toLowerCase();
    }
    return null;
  }, [activeThread?.messages]);

  const latestUserMessage = useMemo(() => {
    if (!activeThread?.messages?.length) return null;
    for (let i = activeThread.messages.length - 1; i >= 0; i--) {
      if (activeThread.messages[i].role === "user") return activeThread.messages[i];
    }
    return null;
  }, [activeThread?.messages]);

  const latestMoodHint = useMemo(() => {
    if (!latestUserMessage) return null;
    const key = getLocalMoodHint(latestUserMessage.content);
    if (!key) return null;
    // #205: the language the crisis card would use — stated choice, else what they wrote, else the browser's.
    const glimpseLang = crisisBannerLangFor(
      statedLang,
      [latestUserMessage.content ?? ""],
      (l) => Boolean(MOOD_GLIMPSE[l]),
      typeof navigator !== "undefined" ? navigator.language : null,
    );
    return { text: moodGlimpseText(key, glimpseLang, companionDisplayName || "Imotara"), label: moodGlimpseLabel(glimpseLang), lang: glimpseLang };
  }, [latestUserMessage, statedLang, companionDisplayName]);

  // ── Companion auto-reactions — fires when new bot messages arrive ────────────
  // Placed here (after activeThread) so activeThread can be a proper dependency.
  useEffect(() => {
    if (!companionReactionsEnabled || !mounted) return;
    const msgs = activeThread?.messages ?? [];
    const lastBot = [...msgs].reverse().find(
      (m) => m.role === "assistant" && !m.content.startsWith("__streaming"),
    );
    if (!lastBot || companionReactedBotIds.current.has(lastBot.id)) return;
    companionReactedBotIds.current.add(lastBot.id);

    const botIndex = msgs.findIndex((m) => m.id === lastBot.id);
    const userMsg = botIndex > 0
      ? [...msgs].slice(0, botIndex).reverse().find((m) => m.role === "user")
      : undefined;
    if (!userMsg) return;

    const emotion = (lastBot as any).emotion ?? (lastBot as any).moodHint ?? "neutral";
    const reaction = pickCompanionReactionWeb(emotion);
    if (!reaction) return;

    const delay = 1200 + Math.random() * 1300;
    const timer = setTimeout(() => {
      setReactions((prev) => {
        if (prev[userMsg.id]) return prev;
        return { ...prev, [userMsg.id]: reaction };
      });
    }, delay);
    return () => clearTimeout(timer);
   
  }, [activeThread, companionReactionsEnabled, mounted]);

  const EMOTION_GLOW_COLOR: Record<string, string> = {
    joy: "rgba(251,191,36,0.10)", happy: "rgba(251,191,36,0.10)", happiness: "rgba(251,191,36,0.10)",
    sad: "rgba(56,189,248,0.09)", sadness: "rgba(56,189,248,0.09)", lonely: "rgba(56,189,248,0.09)",
    angry: "rgba(244,63,94,0.09)", anger: "rgba(244,63,94,0.09)",
    anxious: "rgba(245,158,11,0.09)", anxiety: "rgba(245,158,11,0.09)", stressed: "rgba(245,158,11,0.09)", stress: "rgba(245,158,11,0.09)",
    fear: "rgba(167,139,250,0.09)",
    surprise: "rgba(240,171,252,0.09)",
  };
  const emotionGlowColor = latestEmotion ? (EMOTION_GLOW_COLOR[latestEmotion] ?? null) : null;

  // UX-4 + EN-2 — emotion continuation greeting + topic-specific re-opener
  useEffect(() => {
    if (!activeId || !activeThread || greetingCheckedForRef.current === activeId) return;
    greetingCheckedForRef.current = activeId;
    setSessionGreeting(null);
    try { if (localStorage.getItem("imotara.session.greeting.show.v1") === "0") return; } catch { /* ignore */ }
    const msgs = activeThread.messages;
    if (msgs.length < 2) return;
    const lastMsg = [...msgs].sort((a, b) => b.createdAt - a.createdAt)[0];
    const gapHours = (Date.now() - (lastMsg?.createdAt ?? Date.now())) / 3_600_000;
    if (gapHours < 2) return;

    // EN-2: attempt topic-specific re-opener from last user messages
    const EN2_TOPICS: Array<{ pattern: RegExp; reOpener: string }> = [
      { pattern: /\b(work|job|boss|deadline|career|burnout|workload|promotion|fired|manager|office|salary)\b/i,
        reOpener: "Last time you were navigating some work stress. How has that been since we spoke?" },
      { pattern: /\b(lonely|loneliness|alone|isolated|no friends|disconnected|left out|no one cares)\b/i,
        reOpener: "Last time you were feeling a bit lonely. How are you doing today?" },
      { pattern: /\b(anxious|anxiety|worry|worried|nervous|panic|overwhelmed|overthinking|dread)\b/i,
        reOpener: "Last time you were carrying some anxiety. How is that sitting with you now?" },
      { pattern: /\b(grief|grieving|loss|lost someone|died|death|passed away|miss them|mourning)\b/i,
        reOpener: "Last time you were sitting with some grief. How have you been holding up?" },
      { pattern: /\b(relationship|partner|boyfriend|girlfriend|husband|wife|breakup|broke up|divorce|fight|conflict)\b/i,
        reOpener: "Last time there was some relationship tension on your mind. How have things been?" },
      { pattern: /\b(can'?t sleep|insomnia|sleepless|exhausted|no energy|fatigue|nightmares|awake all night)\b/i,
        reOpener: "Last time you were struggling with sleep. Has that improved at all?" },
      { pattern: /\b(worthless|not good enough|failure|shame|hate myself|self.hate|inadequate|imposter|don'?t deserve)\b/i,
        reOpener: "Last time some questions of self-worth were coming up for you. How are you feeling today?" },
      { pattern: /\b(family|parents?|toxic|controlling|expectations|family pressure|family conflict)\b/i,
        reOpener: "Last time there was some family tension weighing on you. How has that been?" },
    ];

    const recentUserText = msgs
      .filter((m) => m.role === "user")
      .slice(-4)
      .map((m) => m.content)
      .join(" ");

    const matched = EN2_TOPICS.find((t) => t.pattern.test(recentUserText));
    if (matched) {
      setSessionGreeting(matched.reOpener);
      return;
    }

    // UX-4 fallback: generic heavy-emotion greeting
    const heavyPattern = /low|tense|worried|upset|frustrated|stuck|sad|anxious|overwhelmed|hurt|difficult|hard time|heavy/i;
    const lastBotMsgs = msgs.filter((m) => m.role === "assistant").slice(-3);
    const isHeavy = lastBotMsgs.some((m) => heavyPattern.test(m.content));
    if (isHeavy) {
      const h = new Date().getHours();
      const timeGreet = h < 12 ? "Good morning." : h < 17 ? "Good afternoon." : "Good evening.";
      setSessionGreeting(`${timeGreet} Last time you were carrying something heavy. How are you feeling now?`);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, activeThread?.messages.length]);

  // Feature discovery card trigger — needs activeThread, so placed after its declaration
  const userMessageCount = activeThread?.messages.filter((m) => m.role === "user").length ?? 0;
  useEffect(() => {
    if (!mounted || userMessageCount < 3 || discoveryShownRef.current || discoveryCard) return;
    try {
      if (localStorage.getItem(DISCOVERY_CARDS_ENABLED_KEY) === "0") return;
      // 🔑 Owner 18 Dec 2026: "Your mood over time" (and the other feature tips) — not on the person's first day.
      if (!isPastFirstDay(firstVisitDay(), localDay(Date.now()))) return;
      const dismissed: DiscoveryCardId[] = JSON.parse(localStorage.getItem(DISCOVERY_CARDS_KEY) ?? "[]");
      // #108: no tip pointing at Connect unless the person switched Connect on (Settings → Appearance).
      const next = DISCOVERY_CARD_ORDER.find((id) => !dismissed.includes(id) && (id !== "connect_translation" || readShowConnect())) ?? null;
      if (next) {
        setDiscoveryCard(next);
        discoveryShownRef.current = true;
      }
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, userMessageCount]);

  useEffect(() => {
    if (!mounted) return;
    if (!urlMessageId) return;
    if (!activeThread) return;
    if (usedMessageIdRef.current === urlMessageId) return;

    const exists = activeThread.messages.some((m) => m.id === urlMessageId);
    if (!exists) return;

    usedMessageIdRef.current = urlMessageId;
    setHighlightedMessageId(urlMessageId);

    setTimeout(() => {
      const el = messageTargetRef.current;
      if (el && listRef.current) {
        const reduced = typeof localStorage !== "undefined" && localStorage.getItem("imotara.reduced.motion.v1") === "1";
        el.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" });
      }
    }, 50);
  }, [mounted, urlMessageId, activeThread]);

  useEffect(() => {
    if (!highlightedMessageId) return;
    const t = window.setTimeout(() => setHighlightedMessageId(null), 4000);
    return () => window.clearTimeout(t);
  }, [highlightedMessageId]);

  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(
        getLocalChatKey(),
        JSON.stringify({ threads, activeId }),
      );
    } catch (e: any) {
      if (e?.name === "QuotaExceededError" || e?.code === 22) {
        setChatToast({ message: "Storage full — export your data to free up space.", type: "error" });
      }
    }
  }, [mounted, threads, activeId]);

  const appMessages: AppMessage[] = useMemo(() => {
    const msgs = activeThread?.messages ?? [];
    return msgs.filter(isAppMessage);
  }, [activeThread?.messages]);

  // Owner 18 Dec 2026: the transcriber gets the conversation's language (from the person's last message)
  // and the tidy-up gets the companion's last line as context — read from a ref, because the recorder's
  // callbacks outlive renders. See lib/voice/transcriptionLangHint.ts and transcriptTidy.ts.
  const lastTurnsRef = useRef<{ user: string; assistant: string }>({ user: "", assistant: "" });
  useEffect(() => {
    let user = "", assistant = "";
    for (let i = appMessages.length - 1; i >= 0 && (!user || !assistant); i--) {
      const m = appMessages[i];
      if (!user && m.role === "user") user = String(m.content ?? "");
      if (!assistant && m.role === "assistant") assistant = String(m.content ?? "");
    }
    lastTurnsRef.current = { user, assistant };
  }, [appMessages]);

  // #20: Tiered crisis detection — recompute whenever messages change
  const crisisTier = useMemo(
    () => detectCrisisTier(activeThread?.messages ?? []),
    [activeThread?.messages],
  );

  // #M-6: Geo-aware crisis resources — respects manual override from Settings (P-3)
  // 🔑 25 Oct 2026: the browser's locale is a preference, not a location — a
  //    Bengali-locale laptop in London was shown Indian numbers. The edge's country
  //    (/api/geo/country) replaces the guess once it answers; the card never waits
  //    for it, and an explicit Settings choice still wins over both.
  const [edgeCountry, setEdgeCountry] = useState<string | null>(null);
  useEffect(() => {
    let cached: string | null = null;
    try { cached = sessionStorage.getItem("imotara.edge.country.v1"); } catch { /* private mode */ }
    if (cached) { setEdgeCountry(cached); return; }
    let cancelled = false;
    fetch("/api/geo/country", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { country?: string | null } | null) => {
        if (cancelled || !j?.country) return;
        setEdgeCountry(j.country);
        try { sessionStorage.setItem("imotara.edge.country.v1", j.country); } catch { /* private mode */ }
      })
      .catch(() => { /* keep the locale guess */ });
    return () => { cancelled = true; };
  }, []);
  const crisisCountryResources = useMemo(() => {
    const override = typeof localStorage !== "undefined" ? localStorage.getItem("imotara.crisis.country.v1") : null;
    const code = (override && override !== "auto") ? override : (edgeCountry ?? detectCountryCode());
    return getCrisisResourcesForCountry(code);
  }, [edgeCountry]);

  // #4/#105: whether the crisis card shows, and in which language. ONE value
  // used by both the render and the report below — so the record says exactly
  // what was on screen, never a second guess at it.
  // 🔴 NOT `preferredLang` on its own — that rendered the card in ENGLISH for
  // 12 of 12 languages measured. See crisisBannerLangFor.
  const crisisTierRef = useRef(0);
  useEffect(() => { crisisTierRef.current = crisisTier; }, [crisisTier]);
  const crisisCard = useMemo((): { lang: string } | null => {
    const setting = typeof localStorage !== "undefined" ? (localStorage.getItem("imotara.crisis.threshold.v1") ?? "standard") : "standard";
    const minTier = setting === "conservative" ? 2 : 1;
    if (crisisTier < minTier) return null;
    const lang = crisisBannerLangFor(
      statedLang,
      (activeThread?.messages ?? [])
        .filter(isAppMessage)
        .filter((m) => m.role === "user")
        .slice(-4)
        .map((m) => m.content ?? ""),
      (l) => Boolean(CRISIS_BANNER_BY_LANG[l]),
      typeof navigator !== "undefined" ? navigator.language : null,
    );
    return { lang };
  }, [crisisTier, statedLang, activeThread?.messages]);

  // #105: report what the card showed (language, tier, country, line ids) —
  // once per conversation per tier/language/country. ⛔ Never message text.
  const crisisReportedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!crisisCard) return;
    const report = buildCrisisShownReport({
      tier: crisisTier,
      cardLang: crisisCard.lang,
      resources: crisisCountryResources,
      anonId: getOrCreateAnonId(),
    });
    if (!report) return;
    const key = crisisShownKey(activeId, report);
    if (crisisReportedRef.current.has(key)) return;
    crisisReportedRef.current.add(key);
    sendCrisisShownReport(report, guestChatToken);
  }, [crisisCard, crisisTier, crisisCountryResources, activeId]);

  // 🔑 Owner, 29 Nov 2026: a LONG-PRESS (phones) or RIGHT-CLICK (computers) anywhere on a capsule opens the
  // same menu as its ⋮. Hold 450 ms; moving the finger (a scroll) cancels. The click that follows a hold is
  // swallowed, so a hold on a chip/button inside opens the menu INSTEAD of pressing it, and the click-away
  // closer below does not shut the menu that just opened. ⛔ Not on the Undo strip (a slow Undo must undo).
  const capsuleHoldRef = useRef<{ t: ReturnType<typeof setTimeout> | null; x: number; y: number; firedAt: number }>({ t: null, x: 0, y: 0, firedAt: 0 });
  const cancelCapsuleHold = () => {
    if (capsuleHoldRef.current.t) clearTimeout(capsuleHoldRef.current.t);
    capsuleHoldRef.current.t = null;
  };
  const capsuleHold = (key: string) => ({
    // iOS Safari would otherwise select the word under the finger and show Copy / Look Up on the hold.
    style: { WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none" } as React.CSSProperties,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      cancelCapsuleHold();
      capsuleHoldRef.current.firedAt = Date.now();
      setOpenCapsuleMenu(key);
    },
    onTouchStart: (e: React.TouchEvent) => {
      cancelCapsuleHold();
      const t = e.touches[0];
      capsuleHoldRef.current.x = t?.clientX ?? 0;
      capsuleHoldRef.current.y = t?.clientY ?? 0;
      capsuleHoldRef.current.t = setTimeout(() => {
        capsuleHoldRef.current.t = null;
        capsuleHoldRef.current.firedAt = Date.now();
        setOpenCapsuleMenu(key);
        try { navigator.vibrate?.(10); } catch { /* not supported */ }
      }, 450);
    },
    onTouchMove: (e: React.TouchEvent) => {
      const t = e.touches[0];
      if (t && (Math.abs(t.clientX - capsuleHoldRef.current.x) > 10 || Math.abs(t.clientY - capsuleHoldRef.current.y) > 10)) cancelCapsuleHold();
    },
    onTouchEnd: cancelCapsuleHold,
    onTouchCancel: cancelCapsuleHold,
    onClickCapture: (e: React.MouseEvent) => {
      if (Date.now() - capsuleHoldRef.current.firedAt < 700) { e.preventDefault(); e.stopPropagation(); }
    },
  });

  // Close open capsule menu on click-away
  useEffect(() => {
    if (!openCapsuleMenu) return;
    const close = () => setOpenCapsuleMenu(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openCapsuleMenu]);

  // Banner priority queue — max 1 Tier-2 banner visible at once
  const activeTier2Banner = useMemo((): "returnGreeting" | "dailyCheckin" | "trialCountdown" | "sessionGreeting" | "differentTip" | "milestoneLoop" | "weeklyRecap" | "collectivePulse" | "growNudge" | null => {
    // Owner 18 Dec 2026 (D): phones get ONE welcome back (the 22-language card) — not these two English lines.
    if (showReturnGreeting && returnGreetingShow && !isPhone) return "returnGreeting";
    if (showDailyCheckin && dailyCheckinShow) return "dailyCheckin";
    if (showTrialBanner && license.expiresAt) return "trialCountdown";
    if (sessionGreeting && !isPhone) return "sessionGreeting";
    // #214 ②: ⛔ never beside the crisis card
    if (differentTip && !differentTipClosed && !crisisCard) return "differentTip";
    if (milestoneLoop && milestoneShow) return "milestoneLoop";
    if (weeklyRecap && !weeklyRecapDismissed && weeklyRecapSettingEnabled) return "weeklyRecap";
    if (collectivePulse && !pulseDismissed && collectivePulseShow) return "collectivePulse";
    // Owner 18 Dec 2026: the Grow nudge moved to the left panel — see sideCapsule.
    return null;
  }, [showReturnGreeting, returnGreetingShow, showDailyCheckin, dailyCheckinShow, showTrialBanner, license.expiresAt, sessionGreeting, milestoneLoop, milestoneShow, weeklyRecap, weeklyRecapDismissed, weeklyRecapSettingEnabled, collectivePulse, pulseDismissed, collectivePulseShow, growNudgeDismissed, activeThread?.messages, analyzing, differentTip, differentTipClosed, crisisCard, isPhone]);

  // 🔑 Owner 18 Dec 2026: "Tone Reflection" and "Grow" came too soon and opened right where the replies and the
  // typing are — cluttered, irritating. Now: ⛔ never on the person's first day, and they open SMALL at the top of
  // the left panel (not shown on phones, where that panel is hidden). ⇒ lib/imotara/sideCapsules.ts
  const [pastFirstDay, setPastFirstDay] = useState(false);
  useEffect(() => {
    if (!mounted) return;
    try { setPastFirstDay(isPastFirstDay(firstVisitDay(), localDay(Date.now()))); } catch { /* unknown ⇒ first day */ }
  }, [mounted]);
  const sideCapsule = useMemo(() => sideCapsuleFor({
    pastFirstDay,
    userMsgCount: activeThread?.messages.filter((m) => m.role === "user").length ?? 0,
    analyzing,
    toneOn: toneReflectionShow && !sessionToneCardDismissed && Boolean(analysis?.summary?.headline),
    growOn: !growNudgeDismissed,
  }), [pastFirstDay, activeThread?.messages, analyzing, toneReflectionShow, sessionToneCardDismissed, analysis?.summary?.headline, growNudgeDismissed]);

  // #196 "Share Imotara" (owner, 1 Dec 2026: ① ❤️ or ② thank-you, whichever first) ⇒ lib/growth/shareImotara.
  // Under the NEWEST reply only, from THIS visit; ⛔ crisis anywhere in the conversation, first day, beside another
  // card (invite, app handoff, welcome-back, exit question, feeling hint, the "different" tip); once per 30 days.
  offerShareRef.current = (msgId: string) => {
    try {
      if (shareLine) return;
      const msgs = activeThread?.messages ?? [];
      const last = msgs[msgs.length - 1];
      if (!last || last.id !== msgId || last.role !== "assistant" || last.isQuotaNotice || !last.content) return;
      if (!last.createdAt || last.createdAt < pageOpenedAtRef.current) return;
      const userTexts = msgs.filter((m) => m.role === "user").map((m) => m.content ?? "");
      const crisisInThread = userTexts.some((t) =>
        isCrisisTier2(t) || CRISIS_TIER1_RE.test(t) || CRISIS_INDIC_TIER1_RE.test(t) || CRISIS_ROMAN_INDIC_TIER1_RE.test(t) || isSoftDistress22(t));
      let lastShownDay: string | null = null;
      try { lastShownDay = localStorage.getItem(SHARE_LINE_KEY); } catch { return; } // no storage ⇒ cannot keep "30 days" ⇒ never
      const offer = shouldOfferShare({
        lastShownDay,
        firstDay: firstVisitDay(),
        today: localDay(Date.now()),
        crisisInThread: crisisInThread || Boolean(crisisCard),
        otherCardShowing: Boolean(inviteLangRef.current) || handoffMsgId === msgId || Boolean(welcomeBack)
          || exitQ?.msgId === msgId || feelingHint?.msgId === msgId || activeTier2Banner === "differentTip",
      });
      if (!offer) return;
      localStorage.setItem(SHARE_LINE_KEY, localDay(Date.now()));
      const pref = getImotaraProfile()?.user?.preferredLang;
      setShareLine({ lang: pref && String(pref) !== "auto" ? String(pref) : (detectScriptLang(userTexts[userTexts.length - 1] ?? "") ?? "en"), msgId });
      tallyFunnel("share_shown");
    } catch { /* never in the way of the conversation */ }
  };
  // ② a thank-you: once its reply has arrived. Waits like the other lines, so the check-in invite can claim the spot first.
  useEffect(() => {
    if (shareLine || !activeThread) return;
    const msgs = activeThread.messages ?? [];
    const last = msgs[msgs.length - 1];
    const prev = msgs[msgs.length - 2];
    if (!last || last.role !== "assistant" || !prev || prev.role !== "user" || !isThanks(prev.content)) return;
    const timer = setTimeout(() => offerShareRef.current(last.id), 3000);
    return () => clearTimeout(timer);
  }, [activeThread, shareLine]);

  // #214 ②: record the tip only once it has STAYED on screen (1.5 s). Seen 29 Nov: it won the queue
  // for a moment before the daily check-in loaded and took the slot — and that moment counted.
  // A loser in the queue keeps its turn.
  useEffect(() => {
    if (!mounted || activeTier2Banner !== "differentTip" || differentTipRecordedRef.current) return;
    const timer = setTimeout(() => {
      differentTipRecordedRef.current = true;
      try {
        const state = parseDifferentTipState(localStorage.getItem(DIFFERENT_TIP_KEY));
        if (!state) return;
        const d = new Date();
        const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        localStorage.setItem(DIFFERENT_TIP_KEY, JSON.stringify({ ...state, last: today, shown: state.shown + 1 }));
        tallyFunnel("different_tip_shown");
      } catch { /* ignore */ }
    }, 1500);
    return () => clearTimeout(timer);
  }, [activeTier2Banner, mounted]);

  /**
   * One card above the composer, at most (UX-22).
   *
   * `activeTier2Banner` above already makes eight banners compete for a single
   * slot. Eight further things rendered with no mutual exclusion at all, so
   * they stacked — and the person who triggered the most of them was the
   * engaged returning user, the one you least want to bury.
   *
   * Budget agreed with the owner: one tier-2 banner PLUS at most one card.
   * Order is crisis first, then time-sensitive, then evergreen.
   *
   * Four things sit OUTSIDE this budget on purpose:
   *   · the crisis banner — always shown, never suppressed, not counted;
   *   · the undo toast and the voice-transcript confirm — direct responses to
   *     something the person just did, so hiding them would break the action
   *     rather than tidy the screen;
   *   · the sentiment seed chips — an input aid shown only when the composer
   *     is empty, not a card competing for attention;
   *   · the breathing widget — it only appears when explicitly opened.
   *
   * Losers are not marked as seen, so nothing here consumes a card's one
   * chance: they simply reappear in a later session. Mood glimpse is the
   * exception by design, being about the message just sent — its state is
   * session-scoped, so it lapses rather than queues.
   */
  const activeCard = useMemo((): "toneReflection" | "moodGlimpse" | "openLoop" | "companionInsight" | "discovery" | null => {
    // Time-sensitive: about what was just said, or a thread left hanging.
    // Owner 18 Dec 2026: Tone Reflection no longer opens in the chat column — see sideCapsule (left panel).
    if (moodGlimpseEnabled && !moodGlimpseDismissedSession && latestMoodHint) return "moodGlimpse";
    if (activeOpenLoop) return "openLoop";

    // Evergreen: true today, equally true next week.
    if (companionInsight) return "companionInsight";
    if (discoveryCard) return "discovery";
    return null;
  }, [moodGlimpseEnabled, moodGlimpseDismissedSession, latestMoodHint,
      activeOpenLoop, companionInsight, discoveryCard]);

  // analysis side-effect (AnalysisResult stays on analysis pipeline)
  useEffect(() => {
    if (!mounted) return;
    const msgs = activeThread?.messages ?? [];

    if (msgs.length === 0) {
      setAnalysis(null);
      lastAnalysisKeyRef.current = null;
      return;
    }

    const last = msgs[msgs.length - 1];

    // ✅ Key idea: only run analysis when the *user* has just spoken.
    // This avoids the "double-trigger" (user message → assistant message) that can
    // cause aborted signals even though the server returns 200 OK.
    if (!last || last.role !== "user") return;

    const key = [
      String((last as any)?.id ?? ""),
      String((last as any)?.createdAt ?? ""),
      String((last as any)?.content ?? "").slice(0, 120),
      `len=${msgs.length}`,
    ].join("|");

    if (lastAnalysisKeyRef.current === key) return;
    lastAnalysisKeyRef.current = key;

    let cancelled = false;
    (async () => {
      try {
        const res = (await runAnalysisWithConsent(
          msgs,
          10,
        )) as AnalysisResult | null;

        if (!cancelled) {
          setAnalysis(res);
          if (res?.snapshot?.dominant && res.snapshot.dominant !== "neutral") hapticEmotion();
        }
      } catch (err) {
        console.error("[imotara] analysis failed:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mounted, activeThread?.messages]);

  useEffect(() => {
    if (!mounted) return;
    if (listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [mounted, activeThread?.messages?.length]);

  // #3: Session continuity — soft re-entry message when returning after ≥1 hour
  useEffect(() => {
    if (!mounted) return;
    if (!activeThread) return;
    if (reentryShownRef.current.has(activeThread.id)) return;

    const msgs = activeThread.messages;
    if (msgs.length < 2) return; // too few messages to be a real returning session

    const lastMsg = msgs[msgs.length - 1];
    if (lastMsg?.role !== "assistant") return; // user left mid-reply — don't interrupt

    const elapsedMs = Date.now() - (lastMsg.createdAt ?? 0);
    const hourMs = 3_600_000;
    if (elapsedMs < hourMs) return; // same-hour session — no re-entry needed

    reentryShownRef.current.add(activeThread.id);

    const profile = getImotaraProfile();
    const firstName = profile?.user?.name?.trim().split(/\s+/)[0] ?? "";
    // #77c: "auto" used to fall through to English. Their chosen language,
    // else the language of what they last wrote, else English.
    const userTexts = msgs.filter((m) => m.role === "user").map((m) => m.content ?? "");
    const lastUserText = userTexts[userTexts.length - 1] ?? "";
    const scriptLang = detectScriptLang(lastUserText);
    const lang = returningLangOf(profile?.user?.preferredLang) ?? returningLangOf(scriptLang) ?? "en";
    const feeling = returningFeeling(userTexts, RETURNING_DETECTORS);

    // #3: Language-aware re-entry messages
    // Slot 0 = short gap (<6h), 1 = next-day, 2 = within week, 3 = longer
    type ReentrySet = [string, string, string, string];
    const REENTRY: Record<string, ReentrySet> = {
      hi: [
        "{name}वापस आ गए। मैं यहाँ हूँ — कोई जल्दी नहीं।",
        "{name}अच्छा लगा वापस देखकर। जहाँ छोड़ा था वहाँ से शुरू करें, या कुछ नया।",
        "थोड़ा वक्त हो गया था। वापसी पर स्वागत है — जब भी तैयार हो।",
        "काफी वक्त बाद आए। वापसी पर स्वागत है। अपना समय लो — मैं सुन रहा/रही हूँ।",
      ],
      mr: [
        "{name}परत आलात. मी इथेच आहे — घाई नाही.",
        "{name}परत भेटून बरं वाटलं. जिथे सोडलं होतं तिथून सुरू करू, किंवा नवीन काही.",
        "थोडा वेळ गेला होता. स्वागत आहे — तयार असाल तेव्हा बोला.",
        "बराच वेळ झाला होता. परत आलात, बरं वाटलं. वेळ घ्या — मी ऐकतोय.",
      ],
      bn: [
        "{name}ফিরে এলে। আমি এখানেই আছি — তাড়া নেই।",
        "{name}আবার দেখে ভালো লাগলো। যেখানে ছিলে সেখান থেকে শুরু করো, বা নতুন কিছু।",
        "একটু সময় হয়ে গিয়েছিল। স্বাগতম — যখন প্রস্তুত থাকবে বলো।",
        "অনেক দিন পরে এলে। স্বাগতম। সময় নাও — আমি শুনছি।",
      ],
      ta: [
        "{name}திரும்பி வந்தீர்கள். நான் இங்கே இருக்கிறேன் — அவசரமில்லை।",
        "{name}மீண்டும் வந்தது மகிழ்ச்சி. நிறுத்தினதிலிருந்து தொடரலாம் அல்லது புதிதாக துவங்கலாம்.",
        "சிறிது நேரம் ஆனது. வரவேற்கிறேன் — தயாரானதும் பேசுங்கள்.",
        "நீண்ட நாளாகிவிட்டது. வரவேற்கிறேன். நேரம் எடுங்கள் — கேட்கிறேன்.",
      ],
      te: [
        "{name}తిరిగి వచ్చారు. నేను ఇక్కడే ఉన్నాను — తొందర లేదు।",
        "{name}మళ్ళీ కలిశారు, చాలా సంతోషం. ఆగిన చోటి నుండి మొదలుపెట్టవచ్చు లేదా కొత్తగా.",
        "కొంచెం సమయం అయింది. స్వాగతం — మీరు సిద్ధంగా ఉన్నప్పుడు మాట్లాడండి.",
        "చాలా రోజులయింది. స్వాగతం. సమయం తీసుకోండి — వింటున్నాను.",
      ],
      kn: [
        "{name}ಮರಳಿ ಬಂದಿರಿ. ನಾನು ಇಲ್ಲಿದ್ದೇನೆ — ಅವಸರವಿಲ್ಲ.",
        "{name}ಮತ್ತೆ ಭೇಟಿ ಸಂತೋಷ. ನಿಲ್ಲಿಸಿದ ಕಡೆಯಿಂದ ಮುಂದುವರಿಯೋಣ ಅಥವಾ ಹೊಸದಾಗಿ.",
        "ಸ್ವಲ್ಪ ಸಮಯ ಆಯಿತು. ಸ್ವಾಗತ — ತಯಾರಾದಾಗ ಹೇಳಿ.",
        "ತುಂಬಾ ದಿನಗಳಾಯಿತು. ಸ್ವಾಗತ. ಸಮಯ ತೆಗೆದುಕೊಳ್ಳಿ — ಕೇಳುತ್ತಿದ್ದೇನೆ.",
      ],
      ml: [
        "{name}തിരിച്ചെത്തി. ഞാൻ ഇവിടെ ഉണ്ട് — ധൃതി വേണ്ട.",
        "{name}വീണ്ടും കണ്ടതിൽ സന്തോഷം. നിർത്തിയ ഇടത്തു നിന്ന് തുടരാം അല്ലെങ്കിൽ പുതുതായി.",
        "കുറച്ചു സമയം ആയി. സ്വാഗതം — തയ്യാറാകുമ്പോൾ പറയൂ.",
        "വളരെ നാളായി. സ്വാഗതം. സമയം എടുക്കൂ — ഞാൻ കേൾക്കുന്നു.",
      ],
      gu: [
        "{name}પાછા આવ્યા. હું અહીં છું — કોઈ ઉતાવળ નથી.",
        "{name}ફરી મળ્યા, ખૂબ ખુશી. જ્યાં છોડ્યું ત્યાંથી શરૂ કરીએ અથવા નવું.",
        "થોડો સમય થઈ ગયો. સ્વાગત — તૈયાર હો ત્યારે જણાવો.",
        "ઘણો સમય થઈ ગયો. સ્વાગત. સમય લો — સાંભળું છું.",
      ],
      pa: [
        "{name}ਵਾਪਸ ਆ ਗਏ। ਮੈਂ ਇੱਥੇ ਹਾਂ — ਕੋਈ ਕਾਹਲੀ ਨਹੀਂ।",
        "{name}ਫਿਰ ਮਿਲ ਕੇ ਚੰਗਾ ਲੱਗਾ। ਜਿੱਥੇ ਛੱਡਿਆ ਸੀ ਉੱਥੋਂ ਸ਼ੁਰੂ ਕਰੀਏ ਜਾਂ ਕੁਝ ਨਵਾਂ।",
        "ਥੋੜਾ ਸਮਾਂ ਹੋ ਗਿਆ। ਜੀ ਆਇਆਂ — ਜਦੋਂ ਤਿਆਰ ਹੋਵੋ ਦੱਸੋ।",
        "ਕਾਫ਼ੀ ਸਮਾਂ ਹੋ ਗਿਆ। ਜੀ ਆਇਆਂ। ਸਮਾਂ ਲਓ — ਸੁਣ ਰਿਹਾ ਹਾਂ।",
      ],
      or: [
        "{name}ଫେରିଆସିଲ। ମୁଁ ଏଠି ଅଛି — ଅସୁବିଧା ନାହିଁ।",
        "{name}ପୁଣି ଦେଖି ଭଲ ଲାଗିଲା। ଯେଉଁଠି ଛାଡ଼ିଥିଲ ସେଠୁ ଆରମ୍ଭ କରିବା।",
        "ଟିକେ ସମୟ ହୋଇଗଲା। ସ୍ୱାଗତ — ପ୍ରସ୍ତୁତ ହେଲେ କୁହ।",
        "ବହୁ ସମୟ ହୋଇଗଲା। ସ୍ୱାଗତ। ସମୟ ନିଅ — ଶୁଣୁଛି।",
      ],
    };

    const dayMs = 86_400_000;
    const slotIndex =
      elapsedMs < 6 * hourMs ? 0 :
      elapsedMs < 2 * dayMs ? 1 :
      elapsedMs < 7 * dayMs ? 2 : 3;

    const nameToken = firstName ? `${firstName}, ` : "";
    const set = REENTRY[lang] ?? null;
    let reentryText: string;

    if (feeling !== "plain") {
      // 🔑 #77c: how they were last time, in their language. ⛔ After a crisis
      // only "I'm glad you're back" — no feeling, no topic.
      reentryText = returningLine(feeling, lang);
    } else if (set) {
      reentryText = set[slotIndex].replace("{name}", nameToken);
    } else if (lang !== "en") {
      // The 10 languages the time-of-gap lines never covered.
      reentryText = returningLine("plain", lang);
    } else {
      // English fallback
      const EN: ReentrySet = [
        `${nameToken}you're back. I'm still here — no rush.`,
        `${nameToken}good to have you back. We can pick up where we left off, or start something new.`,
        "It's been a little while. Welcome back — I'm here whenever you're ready.",
        "It's been a while. Welcome back. Take your time — I'm listening.",
      ];
      reentryText = EN[slotIndex];
    }

    // Capitalise first letter (for English fallback)
    reentryText = reentryText.charAt(0).toUpperCase() + reentryText.slice(1);

    // #370: never a second copy of an unanswered welcome-back greeting
    if (endsWithUnansweredGreeting(msgs, reentryText)) return;

    const reentryMsg: Message = {
      id: `${REENTRY_ID_PREFIX}${uid()}`,
      role: "assistant",
      content: reentryText,
      createdAt: Date.now(),
      sessionId: activeThread.id,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, messages: [...t.messages, reentryMsg] }
          : t,
      ),
    );
  }, [mounted, activeThread]);

  useEffect(() => {
    if (!mounted) return;
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "0px";
    // + the border (offsetHeight − clientHeight): without it the box was 2px short of its own text and showed a
    // scrollbar on a one-line message (seen 29 Nov with the mic inside the box).
    el.style.height = Math.min(200, el.scrollHeight + (el.offsetHeight - el.clientHeight)) + "px";
  }, [mounted, draft]);

  const runSync = useCallback(async () => {
    setSyncing(true);
    setSyncError(null);
    try {
      const remoteRaw = await fetchRemoteHistory();
      const merged = await syncHistory(remoteRaw);
      await persistMergedHistory(merged);
      setSyncedCount(Array.isArray(merged) ? merged.length : null);
      setLastSyncAt(Date.now());
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Sync failed";
      setSyncError(msg);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (mounted) void runSync();
  }, [mounted, runSync]);

  const pulledRemoteChatRef = useRef(false);

  useEffect(() => {
    if (!mounted) return;
    if (pulledRemoteChatRef.current) return;
    pulledRemoteChatRef.current = true;

    // ✅ Respect user consent: only pull remote chat when allowRemote is ON
    if (!getAllowRemote()) return;

    (async () => {
      const remote = await fetchRemoteChatMessages();
      if (!remote.length) return;

      setThreads((prev) => mergeRemoteChatIntoThreads(prev, remote));
    })();
  }, [mounted]);

  async function triggerAnalyze() {
    if (!activeThread?.messages?.length) return;
    analyzingRef.current = true; setAnalyzing(true);
    try {
      const res = (await runAnalysisWithConsent(
        activeThread.messages,
        10,
      )) as AnalysisResult | null;

      setAnalysis(res);
    } catch (err) {
      console.error("[imotara] manual analysis failed:", err);
    } finally {
      analyzingRef.current = false; setAnalyzing(false);
    }
  }

  function deriveEmotionFromSummaryAndText(
    summary: any,
    msgsForAnalysis: Message[],
  ): { emotion: string; source: DebugEmotionSource } {
    const rawFromSummary =
      summary?.primaryEmotion ?? summary?.emotion ?? summary?.tag ?? "";

    let emotion = String(rawFromSummary || "")
      .toLowerCase()
      .trim();
    let source: DebugEmotionSource = "unknown";

    const aliasMap: Record<string, string> = {
      down: "sad",
      depressed: "sad",
      joy: "happy",
      joyful: "happy",
      excited: "happy",
      optimistic: "happy",
      worried: "anxious",
      nervous: "anxious",
      furious: "angry",
      irritated: "angry",
      frustrated: "angry",
      overwhelmed: "stressed",
      "burnt out": "stressed",
      "burned out": "stressed",
      isolated: "lonely",
    };
    if (emotion && aliasMap[emotion]) {
      emotion = aliasMap[emotion];
    }

    const neutralish = new Set([
      "",
      "neutral",
      "mixed",
      "balanced",
      "even",
      "even and steady",
      "steady",
      "ok",
      "fine",
      "normal",
    ]);

    const lastUser = [...msgsForAnalysis]
      .slice()
      .reverse()
      .find((m) => m.role === "user");
    const text = (lastUser?.content ?? "").toLowerCase();

    if (emotion && !neutralish.has(emotion)) {
      source = "analysis";
      return { emotion, source };
    }

    return deriveEmotionFromUserText(text);
  }

  function deriveEmotionFromUserText(
    rawText: string,
  ): { emotion: string; source: DebugEmotionSource } {
    const raw = String(rawText || "").trim();
    const text = raw.toLowerCase();

    if (!text) {
      return { emotion: "neutral", source: "unknown" };
    }

    const shared = debugDetectEmotion(text);
    if (shared === "sad") {
      return { emotion: "sad", source: "fallback" };
    }
    if (shared === "stressed") {
      return { emotion: "stressed", source: "fallback" };
    }
    if (shared === "confused") {
      return { emotion: "confused", source: "fallback" };
    }

    // Telugu / Gujarati / Kannada / Odia conservative fallback cues
    if (
      /chaala pressure|pressure ga undi|naaku chaala kashtam|kashtam ga undi|bharam ga undi|ಒತ್ತಡ|ತುಂಬ ಒತ್ತಡ|ಖುಬ್ ಒತ್ತಡ|ତଣାବ|ଖୁବ ତଣାବ|ତଣାପୋଡ଼|તણાવ|બહુ તણાવ/.test(
        text,
      )
    ) {
      return { emotion: "stressed", source: "fallback" };
    }

    if (
      /baadha|chaala bhaaram|ಖರಾಪ|ଖରାପ ଲାଗୁଛି|મને ખોટું લાગે છે|બહુ ખરાબ લાગે છે|kashtam ga undi|kashtama irukku|bharam laga undi/.test(
        text,
      )
    ) {
      return { emotion: "sad", source: "fallback" };
    }

    if (
      /lonely|alone|isolated|nobody cares|no one cares|eka lagche|ekla|akele|akela/.test(
        text,
      )
    ) {
      return { emotion: "lonely", source: "fallback" };
    }

    if (
      /angry|furious|rage|irritated|annoyed|frustrated|pissed|gussa|rag|rosh/.test(
        text,
      )
    ) {
      return { emotion: "angry", source: "fallback" };
    }

    if (
      /happy|excited|joy|joyful|glad|grateful|thankful|optimistic|hopeful|thrilled|khushi|khush|bhalo lagche|valo lagche|ভালো লাগছে/.test(
        text,
      )
    ) {
      return { emotion: "happy", source: "fallback" };
    }

    return { emotion: "neutral", source: "unknown" };
  }

  const teenModeEnabled = useMemo(() => {
    try { return window.localStorage.getItem("imotara.teen_mode.v1") === "true"; } catch { return false; }
  }, []);

  // #220 (owner, 29 Nov 2026): the header pill + tone card show a MOOD line in the person's language
  // (same language choice as the Teen Insight lines, #218) — not "Captured N message(s)".
  const moodPill = useMemo(() => {
    const msgs = activeThread?.messages ?? [];
    const lastUser = [...msgs].reverse().find((m) => m.role === "user")?.content ?? "";
    const lang = analysisLang(lastUser, mounted ? getImotaraProfile()?.user?.preferredLang : null);
    const sum = analysis?.summary as { headline?: string; headlineKey?: string } | undefined;
    return {
      headline: sum?.headline ? moodHeadlineText(sum.headlineKey, lang, sum.headline) : "",
      none: MOOD_HEADLINES[lang].none,
    };
  }, [analysis, activeThread?.messages, mounted]);

  const teenInsight = useMemo(() => {
    if (!teenModeEnabled) return null;
    if (!analysis?.summary) return null;
    const summary: any = analysis.summary;
    const msgs = activeThread?.messages ?? [];
    if (!msgs.length) return null;

    const lastUser = [...msgs]
      .slice()
      .reverse()
      .find((m) => m.role === "user");
    if (!lastUser) return null;

    const derived = deriveEmotionFromSummaryAndText(summary, msgs);
    const emotion = derived.emotion;

    const reflectionRaw =
      summary.reflection ??
      summary.explanation ??
      summary.coachingTip ??
      summary.nextStep ??
      summary.adviceLong ??
      summary.adviceShort ??
      "";

    const reflection = String(reflectionRaw || "").trim();
    if (!emotion || !reflection) return null;

    return buildTeenInsight({
      message: lastUser.content,
      emotion,
      reflection,
    });
  }, [analysis, activeThread?.messages]);

  // Cross-thread context: compact breadcrumb of what the user talked about in past threads.
  // Zero latency — built from localStorage thread titles + last user messages, no LLM.
  // Keeps the AI aware of long-term topics without sending full past conversations.
  function buildCrossThreadContext(): string {
    const pastThreads = threads
      .filter((t) => t.id !== activeId && t.messages.length > 0)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 5);
    if (pastThreads.length === 0) return "";
    const lines = pastThreads.map((t) => {
      const daysAgo = Math.round((Date.now() - t.createdAt) / (1000 * 60 * 60 * 24));
      const when = daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo}d ago`;
      const lastUserMsgs = t.messages
        .filter((m) => m.role === "user")
        .slice(-2)
        .map((m) => String(m.content).slice(0, 100).trim())
        .filter(Boolean)
        .join(" / ");
      const title = (t.title || "").slice(0, 40);
      return `• [${when}] ${title}${lastUserMsgs ? ` — ${lastUserMsgs}` : ""}`;
    });
    return lines.join("\n");
  }

  // Assistant reply generator
  async function generateAssistantReply(
    threadId: string,
    msgsForAnalysis: Message[],
    userMessageId: string,
    abortCtrl?: AbortController,
    spokenExtra: { spoken?: true; spokenTurn?: number } = {}, // #229
  ) {
    const replyKey = `${threadId}:${userMessageId}`;
    if (lastReplyKeyRef.current === replyKey) {
      return;
    }
    lastReplyKeyRef.current = replyKey;

    // ── Adult content safety gate ─────────────────────────────────────────
    const lastUserText = msgsForAnalysis[msgsForAnalysis.length - 1]?.content ?? "";
    const contentGuardMode = typeof localStorage !== "undefined" ? (localStorage.getItem("imotara.content.guard.v1") ?? "standard") : "standard";
    if (contentGuardMode !== "relaxed" && detectAdultContent(lastUserText)) {
      tallyFunnel("content_guard_refused");
      const profile = getImotaraProfile();
      const lang = profile?.user?.preferredLang ?? "en";
      const userAge = profile?.user?.ageRange ?? undefined;
      const safetyMsg: Message = {
        id: uid(),
        role: "assistant",
        content: buildAdultSafetyRefusal(lang, userAge),
        createdAt: Date.now(),
        sessionId: threadId,
        replySource: "fallback",
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? { ...t, messages: [...t.messages, safetyMsg] }
            : t,
        ),
      );
      analyzingRef.current = false; setAnalyzing(false);
      return;
    }
    // ─────────────────────────────────────────────────────────────────────

    analyzingRef.current = true; setAnalyzing(true);
    try {
      let debugEmotion: string | undefined;
      let debugEmotionSource: DebugEmotionSource = "unknown";

      // Kick off analysis in parallel with the reply request below instead of
      // awaiting it first — its result is only needed after the reply
      // resolves (as metadata on the assistant message), never sent to
      // /api/chat-reply itself, so serializing it ahead of the much slower
      // LLM call was pure added latency for no benefit. Awaited just before
      // its result is first used, further down. On the local-fallback path
      // (cloud reply unavailable), this result is never awaited at all —
      // that path derives its own emotion synchronously from the user text.
      const analysisPromise = (async (): Promise<{ emotion: string | undefined; source: DebugEmotionSource }> => {
        try {
          const res = (await runAnalysisWithConsent(
            msgsForAnalysis,
            10,
          )) as AnalysisResult | null;
          const derived = deriveEmotionFromSummaryAndText(
            res?.summary ?? {},
            msgsForAnalysis,
          );
          return { emotion: derived.emotion, source: derived.source };
        } catch (err) {
          console.error("[imotara] reply analysis failed:", err);
          return { emotion: undefined, source: "unknown" };
        }
      })();
      let aiReply: string | null = null;
      let aiMetaFrom: string | null = null;
      let liveSpeech: StreamingAutoSpeech | null = null; // Option A: the reply spoken while it streams
      let reflectionSeed: ReflectionSeed | undefined;
      let followUp: string | undefined;
      let cloudQuotaHit = false;

      // ✅ MUST be declared before ANY conditional usage
      let analysisSource: "local" | "cloud" | null = null;
      let respEmotionLabel = "neutral";
      let respEmotionIntensity = 0;

      // Optional diagnostics (report-only)
      let compatibility: any | undefined;

      if (remoteAllowed && ANALYSIS_IMPL === "api") {
        try {
          // P4 — Unsent Letter: prepend role-play context so AI responds in recipient's voice
          // NF-2 — Grief & Loss: prepend grief-aware system context
          const lastUserContent = msgsForAnalysis[msgsForAnalysis.length - 1]?.content ?? "";
          const griefSystemPrompt = `You are holding a dedicated Grief & Loss space. The user has chosen to open this space intentionally. Your role is to be fully present with their grief — not to fix, reframe, or rush toward healing. DO NOT say "they are in a better place", "time heals", "at least...", or any forward-looking reassurance unless the user explicitly asks for it. DO: sit in the weight of the loss with them. DO: name what was lost if they've shared it. DO: acknowledge the specific, irreplaceable nature of who or what they've lost. Speak slowly, softly, and with care. This is sacred ground.`;
          const aiMessageContent = unsentLetterSetup
            ? `${buildUnsentLetterSystemPrompt(unsentLetterSetup)}\n\nThe user's letter:\n${lastUserContent}`
            : griefMode
            ? `${griefSystemPrompt}\n\n${lastUserContent}`
            : lastUserContent;

          // 🗣️ Option A (13 Dec 2026): if this reply will be read aloud, start speaking its finished
          // sentences while it streams (same rule as the read-aloud call below; mic shut the same way).
          if (readRepliesAloud()) {
            liveSpeech = startStreamingAutoSpeech({
              emotionP: analysisPromise.then((r) => mapDebugEmotionForTTS(r.emotion)),
              userText: lastUserContent,
            });
            const l = liveSpeech;
            void speakWithMicShut(() => l.done);
          }
          const resp = await runRespondWithConsent(
            aiMessageContent,
            remoteAllowed,
            {
              threadId,

              // Send last 12 turns (matches MAX_TURNS on server)
              recentMessages: msgsForAnalysis.slice(-12).map((m) => ({
                role: m.role === "user" ? "user" : "assistant",
                // #335: the offer shown under a reply is part of what the person answered ("Yes").
                content: contentWithOffer(m.content, m.nextStep),
              })),

              // Rolling context: compact breadcrumb of user messages older than the 12-turn window
              // Works for all languages — no LLM summarization, zero latency overhead
              ...(msgsForAnalysis.length > 12 ? {
                olderContext: msgsForAnalysis
                  .slice(0, -12)
                  .filter((m) => m.role === "user")
                  .slice(-6)
                  .map((m) => String(m.content).slice(0, 150).trim())
                  .filter(Boolean)
                  .join(" | "),
              } : {}),

              // Cross-thread memory: compact summary of past conversation threads
              ...((() => { const c = buildCrossThreadContext(); return c ? { crossThreadContext: c } : {}; })()),

              // #229: spoken + spokenTurn, only for a message from the mic / hands-free
              ...spokenExtra,
            } as any,
            (() => {
              // RAF-throttle: update at most once per animation frame (~60fps)
              // instead of on every token, which would cause ~80 re-renders/sec.
              // Also dismiss undo on first token (too late to undo once reply starts).
              let rafId: ReturnType<typeof requestAnimationFrame> | null = null;
              let firstToken = true;
              const myRun = ++streamRunRef.current;
              return (partial: string) => {
                if (firstToken && partial) {
                  firstToken = false;
                  if (undoTimerRef.current) { clearTimeout(undoTimerRef.current); undoTimerRef.current = null; }
                  if (undoAbortRef.current === abortCtrl) { setPendingUndo(null); undoAbortRef.current = null; }
                }
                if (rafId !== null) cancelAnimationFrame(rafId);
                rafId = requestAnimationFrame(() => { rafId = null; if (streamRunRef.current === myRun) setStreamingReply(partial); });
                if (streamRunRef.current === myRun) liveSpeech?.update(partial.trimStart());
              };
            })(),
          );
          // Do NOT clear streamingReply here — it still holds the fully-streamed
          // text, and clearing it now (before the real message is committed
          // below) makes the bubble flash empty and fall back to the bouncing-
          // dots animation for no reason. It's cleared right before setThreads
          // commits the real message (same tick, batched, zero visible gap) on
          // the success path, or explicitly below on the fallback path.

          const text = (resp?.message ?? "").toString().trim();
          if (text) {
            aiReply = text;
            liveSpeech?.finish(text); // = assistantMsg.content below
            reflectionSeed = resp.reflectionSeed;
            followUp = resp.followUp;

            // ✅ Compatibility Gate (report-only): capture meta if present
            compatibility =
              (resp as any)?.meta?.compatibility ??
              (resp as any)?.response?.meta?.compatibility;

            analysisSource = ((resp as any)?.meta?.analysisSource ??
              (resp as any)?.response?.meta?.analysisSource ??
              null) as "local" | "cloud" | null;

            // The reply stream has already finished by this point, so the
            // parallel analysis call (kicked off before it) is almost always
            // already resolved — this await adds effectively zero wait.
            const analysisResult = await analysisPromise;
            debugEmotion = analysisResult.emotion;
            debugEmotionSource = analysisResult.source;

            respEmotionLabel = (resp as any)?.meta?.emotionLabel ?? debugEmotion ?? "neutral";
            respEmotionIntensity = (resp as any)?.meta?.emotion?.intensity ?? 0;

            aiMetaFrom = "openai";
            setQuotaLimited(false); // #163: a full reply came back
          } else if ((resp as any)?.meta?.from === "quota_exceeded") {
            cloudQuotaHit = true;
            setQuotaLimited(true); // #163
            tallyFunnel("quota_hit"); // #129 anonymous funnel count
          }
        } catch (err) {
          clearStreamingReply();
          console.warn("[imotara] /api/respond failed, falling back:", err);
        }
      }
      // Not this reply after all (failed, quota, empty) ⇒ nothing spoken from it; the fallback below
      // is read aloud exactly as before.
      if (!aiReply) { liveSpeech?.abandon(); liveSpeech = null; }

      if (aiReply) {
        const assistantMsg: Message = {
          id: uid(),
          role: "assistant",
          content: aiReply,
          createdAt: Date.now(),
          sessionId: threadId,
          debugEmotion,
          debugEmotionSource,
          replySource:
            analysisSource === "local"
              ? "fallback"
              : aiMetaFrom === "openai"
                ? "openai"
                : "fallback",

          // ✅ NEW: parity metadata from /api/respond
          reflectionSeed,
          followUp,

          // ✅ Debug/diagnostics metadata (optional; report-only)
          meta:
            compatibility || analysisSource
              ? {
                ...(compatibility ? { compatibility } : {}),
                ...(analysisSource !== null ? { analysisSource } : {}),
              }
              : undefined,
        };

        // If user pressed Undo — discard reply silently
        if (abortCtrl?.signal.aborted) { liveSpeech?.abandon(); return; }

        // Previously there was an artificial 1.5s pacing delay here for heavy
        // emotions, paired with clearing streamingReply right after the stream
        // finished (see the comment above) — the combination made the reply
        // visibly vanish and get replaced by bouncing dots for 1.5s before
        // reappearing. Streaming itself already provides pacing (the reply
        // arrives gradually, not all at once), so the delay is removed rather
        // than reworked. The streamed text simply becomes the committed
        // message in place, with no gap between the two state updates.
        clearStreamingReply();
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? { ...t, messages: [...t.messages, assistantMsg] }
              : t,
          ),
        );
        void maybeOfferInvite(msgsForAnalysis, false, threadId);
        noteSessionForWelcomeBack(threadId, msgsForAnalysis);
        // #335: the next step, AFTER the reply (the reply itself is untouched). Never on the first message,
        // never in an unsent letter, never while the crisis card is up; the server checks distress again.
        if (
          aiMetaFrom === "openai" && !unsentLetterSetup && nextStepEnabled() &&
          msgsForAnalysis.filter((m) => m.role === "user").length >= 2
        ) {
          const earlier = msgsForAnalysis.filter((m) => m.role === "assistant" && m.nextStep);
          const stepP = (async () => {
            const guest = await guestChatToken();
            const step = await fetchNextStep({
              lang: analysisLang(lastUserContentForStep(msgsForAnalysis), getImotaraProfile()?.user?.preferredLang ?? null),
              userText: lastUserContentForStep(msgsForAnalysis),
              reply: assistantMsg.content,
              prior: earlier.map((m) => m.nextStep!.offer).filter(Boolean).slice(-6),
              crisis: crisisTierRef.current > 0,
              linkUsed: griefMode || earlier.some((m) => m.nextStep!.link),
              connectShown: readShowConnect(),
              headers: guest ? { "x-imotara-guest-token": guest } : undefined,
            });
            if (step) {
              setThreads((prev) => prev.map((t) => t.id === threadId
                ? { ...t, messages: t.messages.map((x) => (x.id === assistantMsg.id ? { ...x, nextStep: step } : x)) }
                : t));
            }
            return step;
          })();
          pendingOfferRef.current = { msgId: assistantMsg.id, at: Date.now(), promise: stepP };
        }

        void pushChatMessageToRemote({
          id: assistantMsg.id,
          threadId,
          role: "assistant",
          content: assistantMsg.content,
          createdAtMs: assistantMsg.createdAt,
          meta: { replySource: assistantMsg.replySource ?? "fallback" },
        });

        // Option A: already being spoken (finish() got this same text) — otherwise read aloud as before.
        if (!liveSpeech && readRepliesAloud()) void speakReplyWithMicShut(assistantMsg.content, mapDebugEmotionForTTS(assistantMsg.debugEmotion));

        void logAssistantMessageToHistory(assistantMsg, respEmotionLabel, respEmotionIntensity);

        // Auto-focus composer when assistant reply arrives
        setTimeout(() => composerRef.current?.focus(), 0);

        return;
      }

      let fallbackReply: string | null = null;

      try {
        // ✅ derive user message safely from msgsForAnalysis
        const lastUser = [...msgsForAnalysis]
          .slice()
          .reverse()
          .find((m) => m.role === "user");

        const userText = (lastUser?.content ?? "").trim();

        const profile = getImotaraProfile();
        const companion = profile?.companion;

        const userAgeForLocal = profile?.user?.ageRange ?? undefined;
        const userGenderForLocal = profile?.user?.gender ?? undefined;
        const userNameForLocal = profile?.user?.name?.trim() || undefined;
        const responseStyleForLocal = profile?.user?.responseStyle ?? undefined; // #16

        // #9: count user turns in this thread so each turn gets a different seed offset
        const sessionTurn = msgsForAnalysis.filter((m) => m.role === "user").length;

        const localToneContext =
          profile && companion && isCompanionContextEnabled(profile)
            ? {
              companion: {
                name: companion.name?.trim() || "Imotara",
                relationship: companion.relationship ?? undefined,
                gender: companion.gender ?? undefined,
                ageRange: companion.ageRange ?? undefined,
                tone: deriveResponseToneFromToneContext({
                  companion: {
                    enabled: !!companion.enabled,
                    name: companion.name ?? undefined,
                    ageRange: companion.ageRange ?? undefined,
                    gender: companion.gender ?? undefined,
                    relationship: companion.relationship ?? undefined,
                  },
                }),
              },
              userName: userNameForLocal,
              userAge: userAgeForLocal,
              userGender: userGenderForLocal,
              sessionTurn,
              preferredResponseStyle: responseStyleForLocal,
            }
            : (userAgeForLocal || userGenderForLocal || userNameForLocal || responseStyleForLocal)
              ? { userName: userNameForLocal, userAge: userAgeForLocal, userGender: userGenderForLocal, sessionTurn, preferredResponseStyle: responseStyleForLocal }
              : { sessionTurn };

        // #1: Expand context window — pass last 8 user texts (excluding current) for language smoothing + follow-up memory
        const recentUserTexts = msgsForAnalysis
          .filter((m) => m.role === "user")
          .map((m) => m.content?.trim() ?? "")
          .filter(Boolean)
          .slice(-9, -1); // up to 8 prior user turns

        // #1: Also pass recent assistant texts for follow-up memory
        const recentAssistantTexts = msgsForAnalysis
          .filter((m) => m.role === "assistant")
          .map((m) => m.content?.trim() ?? "")
          .filter(Boolean)
          .slice(-4);

        // #12: Language smoothing — derive the last detected language from recent user messages
        const lastDetectedLanguage = recentUserTexts.length > 0
          ? (() => {
              const last = recentUserTexts[recentUserTexts.length - 1] ?? "";
              if (/[\u0980-\u09ff]/.test(last)) return "bn";
              if (/[\u0900-\u097f]/.test(last)) return "hi";
              if (/[\u0B80-\u0BFF]/.test(last)) return "ta";
              if (/[\u0C00-\u0C7F]/.test(last)) return "te";
              if (/[\u0A80-\u0AFF]/.test(last)) return "gu";
              if (/[\u0A00-\u0A7F]/.test(last)) return "pa";
              if (/[\u0C80-\u0CFF]/.test(last)) return "kn";
              if (/[\u0D00-\u0D7F]/.test(last)) return "ml";
              if (/[\u0B00-\u0B7F]/.test(last)) return "or";
              return undefined;
            })()
          : undefined;

        // P2-22 (code_review_audit_2026_08_14): localReplyEngine.ts is ~5300
        // lines — the single largest module this page pulled in, previously
        // bundled into every page load even though it's only ever CALLED
        // when the cloud path fails/is skipped, not on the common happy
        // path. Dynamic import keeps it out of the initial chat/page.tsx
        // chunk entirely.
        const { buildLocalReply } = await import("@/lib/ai/local/localReplyEngine");
        const local = buildLocalReply(userText, localToneContext, {
          recentUserTexts,
          recentAssistantTexts,
          lastDetectedLanguage,
          emotionMemory: buildEmotionMemorySummary(30),
          preferredLang: profile?.user?.preferredLang ?? undefined,
        });

        fallbackReply = local.message;

        const localDerived = deriveEmotionFromUserText(userText);
        debugEmotion = localDerived.emotion;
        debugEmotionSource = localDerived.source;

        // ✅ ensure ReflectionSeed type safety
        reflectionSeed = local.reflectionSeed
          ? {
            intent: local.reflectionSeed.intent,
            title: local.reflectionSeed.title ?? "",
            prompt: local.reflectionSeed.prompt,
          }
          : undefined;

        analysisSource = "local";
      } catch (err) {
        console.error("[imotara] local fallback reply failed:", err);
      }

      const safeReply =
        (fallbackReply && fallbackReply.trim()) ||
        "I hear you. I may not have the perfect words yet, but I’m here to stay with you and keep listening.";

      // Reaching this fallback path means the cloud reply is being replaced by
      // a different reply source (local template) — any partial text left
      // over from a stream that didn't produce a usable final message (e.g.
      // empty response, no exception thrown) should not linger in the bubble.
      clearStreamingReply();

      const assistantMsg: Message = {
        id: uid(),
        role: "assistant",
        content: safeReply,
        createdAt: Date.now(),
        sessionId: threadId,
        debugEmotion,
        debugEmotionSource,
        replySource: "fallback",
      };

      // Pacing delay removed — see the identical note on the cloud-reply
      // success path above.

      const extraMessages: Message[] = [];
      if (cloudQuotaHit && !quotaCardShown) {
        setQuotaCardShown(true);
        extraMessages.push({
          id: uid(),
          role: "assistant",
          content: "",
          createdAt: Date.now() - 1,
          sessionId: threadId,
          isQuotaNotice: true,
        });
      }
      void maybeOfferInvite(msgsForAnalysis, cloudQuotaHit, threadId);
      noteSessionForWelcomeBack(threadId, msgsForAnalysis);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? { ...t, messages: [...t.messages, ...extraMessages, assistantMsg] }
            : t,
        ),
      );

      void pushChatMessageToRemote({
        id: assistantMsg.id,
        threadId,
        role: "assistant",
        content: assistantMsg.content,
        createdAtMs: assistantMsg.createdAt,
        meta: { replySource: assistantMsg.replySource ?? "fallback" },
      });

      if (readRepliesAloud()) void speakReplyWithMicShut(assistantMsg.content, mapDebugEmotionForTTS(assistantMsg.debugEmotion));

      void logAssistantMessageToHistory(assistantMsg, debugEmotion ?? "neutral", 0);

      // Focus when fallback reply is shown
      setTimeout(() => composerRef.current?.focus(), 0);
    } finally {
      analyzingRef.current = false; setAnalyzing(false);
    }
  }

  function newThread() {
    const createdAt = Date.now();

    const th = {
      id: crypto.randomUUID(),
      title: `Conversation — ${new Date(createdAt).toLocaleString()}`,
      messages: [],
      createdAt,
    };

    // Prepend new thread to the existing list
    setThreads((prev) => [th, ...prev]);

    // Make it active
    setActiveId(th.id);

    // Clear draft input
    setDraft("");
  }

  function deleteThread(id: string) {
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (activeId === id) {
      const remaining = threads.filter((t) => t.id !== id);
      setActiveId(remaining[0]?.id ?? null);
    }
    setDeleteThreadConfirmId(null);
  }

  function renameActive(title: string): boolean {
    if (!activeThread) return false;
    const isDuplicate = threads.some(
      (t) => t.id !== activeThread.id && t.title.trim().toLowerCase() === title.trim().toLowerCase()
    );
    if (isDuplicate) {
      setRenameError("A conversation with this name already exists.");
      return false;
    }
    setRenameError("");
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? { ...t, title } : t)),
    );
    return true;
  }

  function sendMessage(override?: string) {
    // #229: read the "spoken" mark ONCE and clear it before any early return, so it can
    // never stick to a later typed message.
    const spokenNow = pendingSpokenRef.current;
    pendingSpokenRef.current = false;
    // ✅ Guard: don't allow sending a new user message while assistant reply is generating
    if (analyzing) return;

    // #204 (29 Nov 2026): ’ ‘ ʼ ＇ → ' ONCE, where the message enters. iPhone/Mac Smart Punctuation types
    // "I’m lonely", and ~90 feeling / tone / local-reply patterns were written with a plain ' — so the
    // feeling was missed. Crisis patterns accept both (#201); everything else now sees the plain form.
    const text = straightApostrophes((override ?? draft).trim());
    if (!text) return;
    if (text.length > 2000) return; // enforced by UI counter; silently block
    capsuleHub.noteSend(); // owner 18 Dec 2026 (B): the phone card shown while they wrote is done for this visit
    // #229: spoken messages in a row (a typed one or a 30-min pause starts over).
    spokenStateRef.current = nextSpokenState(spokenStateRef.current, spokenNow, Date.now());
    const spokenExtra = spokenFields(spokenStateRef.current, spokenNow);

    // Anonymous "messages per visit" tally — a count only, never the text
    // ⇒ lib/analytics/visitTallyClient.ts (owner, 31 Oct 2026).
    noteMessageSent();
    noteFirstMessageForGa(); // GA key event, once per device ⇒ lib/analytics/gaEvent.ts
    if (landingDraftRef.current !== null) { landingDraftRef.current = null; tallyFunnel("landing_sent"); } // #130 D count only

    let targetId = activeId;
    let createdNewThread = false;

    if (!targetId) {
      const t: Thread = {
        id: uid(),
        title: "New conversation",
        createdAt: Date.now(),
        messages: [],
      };
      setThreads((prev) => [t, ...prev]);
      setActiveId(t.id);
      targetId = t.id;
      createdNewThread = true;
    }

    if (!targetId) return;

    const now = Date.now();

    const userMsg: Message = {
      id: uid(),
      role: "user",
      content: text,
      createdAt: now,
      sessionId: targetId,
    };

    let existingThread: Thread | undefined;
    if (!createdNewThread && targetId) {
      existingThread = threads.find((t) => t.id === targetId);
    }
    const baseMessages = existingThread?.messages ?? [];
    const msgsForAnalysis = [...baseMessages, userMsg];

    setThreads((prev) =>
      prev.map((t) =>
        t.id === targetId
          ? {
            ...t,
            title:
              t.messages.length === 0
                ? text.slice(0, 40) + (text.length > 40 ? "…" : "")
                : t.title,
            messages: [...t.messages, userMsg],
          }
          : t,
      ),
    );

    void pushChatMessageToRemote({
      id: userMsg.id,
      threadId: targetId,
      role: "user",
      content: userMsg.content,
      createdAtMs: userMsg.createdAt,
      meta: { sessionId: userMsg.sessionId ?? targetId },
    });

    void logUserMessageToHistory(userMsg);

    // Companion memory auto-capture — fire-and-forget, never blocks send
    try {
      if (localStorage.getItem("imotara.memory.capture.enabled.v1") !== "0") {
        const facts = detectMemories(text);
        for (const fact of facts) {
          fetch("/api/memory", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: fact, source: text.slice(0, 80) }),
          }).catch(() => {});
        }
      }
    } catch { /* ignore */ }

    // Track last-sent time for return check-in detection
    try { localStorage.setItem(LAST_SENT_KEY, String(Date.now())); } catch { /* ignore */ }
    setShowReturnGreeting(false);
    // Owner, 18 Dec 2026: the "How are you right now?" bar has done its job once they are talking.
    if (showDailyCheckin) {
      setShowDailyCheckin(false);
      try { localStorage.setItem(DAILY_CHECKIN_KEY, new Date().toISOString().slice(0, 10)); } catch { /* ignore */ }
    }

    // Dismiss first-time onboarding hint on first send
    if (showFirstTimeTip) {
      setShowFirstTimeTip(false);
      try { localStorage.setItem("imotara.onboarding.firstMsgSeen.v1", "1"); } catch { /* ignore */ }
    }

    // UX-3 — contextual unsent-letter hint
    if (!unsentHintShownRef.current && !unsentLetterModalOpen) {
      const relKeywords = /\b(can't say|never told|wish i could tell|unsent|dear |letter to|miss you|hurt me|forgive|goodbye|i love you|you left|you never|i need you to know|i wanted to say|never got to)\b/i;
      if (relKeywords.test(text)) {
        try {
          if (!localStorage.getItem("imotara.unsent_letter.tried.v1")) {
            unsentHintShownRef.current = true;
            setShowUnsentHint(true);
          }
        } catch {}
      }
    }

    // #18: Undo button shows immediately; 5s dismiss timer runs concurrently with reply
    undoAbortRef.current?.abort();
    const undoAbortCtrl = new AbortController();
    undoAbortRef.current = undoAbortCtrl;

    if (undoSettingEnabled) {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      setPendingUndo({ messageId: userMsg.id, threadId: targetId });
      undoTimerRef.current = setTimeout(() => {
        setPendingUndo(null);
        undoTimerRef.current = null;
        if (undoAbortRef.current === undoAbortCtrl) undoAbortRef.current = null;
      }, 5000);
    }

    void generateAssistantReply(targetId!, msgsForAnalysis, userMsg.id, undoAbortCtrl, spokenExtra);

    setDraft("");
  }

  // EN-3 — complete the daily check-in ritual
  function handleDailyCheckin(label: string) {
    try { localStorage.setItem(DAILY_CHECKIN_KEY, new Date().toISOString().slice(0, 10)); } catch {}
    setShowDailyCheckin(false);
    // Owner 18 Dec 2026 (22 languages): the person's message in their own language (English unchanged).
    const key = label.toLowerCase().replace("somewhere here", "somewhere") as keyof typeof capsuleUi.moods;
    const shown = capsuleUi.moods[key] ?? label;
    // after the colon, a small first letter reads right in these (German nouns keep theirs)
    const lower = ["es", "pt", "fr", "ru", "id"].includes(voiceStatusLang) ? shown.charAt(0).toLocaleLowerCase() + shown.slice(1) : shown;
    sendMessage(fillCapsule(capsuleUi.checkinSay, { mood: voiceStatusLang === "en" ? label.toLowerCase() : lower }));
  }

  const voiceAutoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // True while a reply is being spoken aloud.
  //
  // The web had no equivalent of this and it cost us the bug the owner
  // reported on 2026-09-15: with hands-free on, `rec.continuous` holds the
  // microphone open, Chrome's silence timeout re-opens it automatically, and
  // anything heard is auto-sent — so Imotara heard its own reply through the
  // speakers, sent it as the person's words, and answered it. Forever, until
  // the durSecs cap ended the session.
  //
  // Mobile has never had this because it holds exactly this invariant: the
  // microphone is not listening while the app is talking. Measured on a real
  // A27 (2026-09-13): play=1 rec=0 for the whole of playback.
  const speakingRef = useRef(false);

  // #249 (12 Dec 2026): hands-free gathers a sentence's pieces and sends them TOGETHER after a
  // short pause — Chrome can finish "I" on its own, and sending that at once lost the rest.
  // The same two rules are checked at SEND time: never while we are talking (our own voice),
  // never while a reply is in flight (W-2). ⇒ handsfreeWholeSentence.test.ts
  // Owner 26 Dec 2026: saying "stop" / "that's all for today" / "থামো" … (the WHOLE short sentence, clear stop
  // words only — never "I'm done"/"enough", which can mean despair and must get a reply) ends the voice
  // conversation: mic closed, nothing sent, a one-line goodbye. ⇒ lib/imotara/voiceStop.ts
  const spokenStopLangRef = useRef("en");
  const spokenStopRef = useRef<(text: string) => boolean>(() => false);
  useEffect(() => { spokenStopRef.current = (text: string) => {
    if (!isStopPhrase(text, "chat")) return false;
    const rec = recognitionRef.current;
    recognitionRef.current = null; // before stop(): the hands-free restart guard then stays quiet
    try { rec?.stop(); } catch { /* already stopped */ }
    handsfreeGatherRef.current?.cancel();
    voiceGatherRef.current?.cancel();
    stopTranscriberConversation();
    conversationRef.current = false;
    stopAutoSpeech();
    setVoiceLiveText("");
    setIsListening(false);
    setChatToast({ message: voiceStopStrings(spokenStopLangRef.current).bye, type: "info" });
    return true;
  }; });
  const handsfreeGatherRef = useRef<SentenceGatherer | null>(null);
  if (handsfreeGatherRef.current === null) {
    handsfreeGatherRef.current = createSentenceGatherer((text) => {
      if (speakingRef.current) return;
      if (spokenStopRef.current(text)) return;
      pendingSpokenRef.current = !analyzingRef.current; // #229: marked only when it really sends
      if (!analyzingRef.current) sendMessageRef.current(text);
    });
  }
  // Voice conversation (owner, 13 Dec 2026, "ChatGPT-like"): the big mic button. One tap starts
  // a conversation — the person's words show live, are sent after ~2 s of quiet
  // (VOICE_MODE_SEND_PAUSE_MS), and the mic opens again after each reply. Before, #185 voice mode
  // was ONE-SHOT: Chrome ended at the first short pause and that fragment was sent ("sent after
  // the first word"), and every turn needed another tap. Same send rules as hands-free.
  const conversationRef = useRef(false);
  // Last time something happened in the conversation (words heard, a message sent, a reply finished):
  // the quiet limit counts from HERE — not from Chrome's own ~8 s restarts, which would reset it forever.
  const voiceLastActivityRef = useRef(0);
  const [voiceLiveText, setVoiceLiveText] = useState("");
  // 13 Dec 2026 (owner): the conversation's speech goes to OUR transcriber (the phones' one), which
  // detects the language itself — Chrome's recogniser cannot, and misheard local words.
  const voiceRecorderRef = useRef<VoiceTurnRecorder | null>(null);
  useEffect(() => () => { voiceRecorderRef.current?.stop(); voiceRecorderRef.current = null; }, []); // leaving the page closes the mic
  const voiceTranscribingRef = useRef(false);
  const [voiceTranscribing, setVoiceTranscribing] = useState(false);
  const voiceLevelBarRef = useRef<HTMLDivElement | null>(null);
  const [voiceMicShut, setVoiceMicShut] = useState(false);   // a reply is being read (or about to be): mic shut
  const [voiceSpeaking, setVoiceSpeaking] = useState(false); // …and its sound has started
  useEffect(() => {
    autoSpeechSoundListener = () => { if (speakingRef.current) setVoiceSpeaking(true); };
    return () => { autoSpeechSoundListener = null; };
  }, []);
  // #371: what the reply is doing, in words (look A): understanding → writing, until the first words stream in.
  const statusT = useStatusText();
  const replyStep = useSteps(analyzing && !streamingReply, [statusT.understanding, statusT.writingReply], 1500);
  const voiceStatus = !isListening ? voiceUi.tap
    : voiceSpeaking ? voiceUi.speaking
    : (analyzing || voiceMicShut || voiceTranscribing) ? voiceUi.thinking
    : voiceUi.listening;
  // Owner 18 Dec 2026: the big status strip — what the companion is doing, in the person's language:
  // English at first, then the language they write or speak in (their chosen language if they set one).
  const voicePhase = voicePhaseOf({ isListening, voiceSpeaking, voiceTranscribing, analyzing, voiceMicShut });
  const voiceStatusLang = (() => {
    const pref = mounted ? getImotaraProfile()?.user?.preferredLang : null;
    if (pref && String(pref) !== "auto") return String(pref);
    let lastUser = "";
    for (let i = appMessages.length - 1; i >= 0; i--) {
      if (appMessages[i].role === "user") { lastUser = String(appMessages[i].content ?? ""); break; }
    }
    return (detectScriptLang(lastUser) ?? detectLatinLang(lastUser) ?? "en").split("-")[0];
  })();
  const voiceStatusUi = getVoiceStatusStrings(voiceStatusLang);
  useEffect(() => { spokenStopLangRef.current = voiceStatusLang; }, [voiceStatusLang]);
  // Owner 18 Dec 2026 (phones A–G): one card in the chat, the rest behind the 🔔 — see CapsuleHub.tsx.
  const capsuleUi = getCapsuleStrings(voiceStatusLang); // tips + "keeps coming up" in the person's language
  // Owner 18 Dec 2026: the chat box hint in the person's language. English keeps its tone-based wording (chatTone.ts).
  const composerUi = getComposerStrings(voiceStatusLang);
  // Owner 19 Dec 2026: when the mic is in the box, the hint says you can type OR speak (every language, English too).
  const composerMicShown = mounted && typeof window !== "undefined" && Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  const composerHint = composerMicShown
    ? (showFirstTimeTip ? composerUi.tryExampleVoice : composerUi.placeholderVoice)
    : composerLangOf(voiceStatusLang) === "en"
    ? composerPlaceholder
    : (showFirstTimeTip ? composerUi.tryExample : composerUi.placeholder);
  const capsuleHub = useCapsuleHub({ phone: isPhone, pastFirstDay, drafting: draft.trim().length > 0, lang: voiceStatusLang });
  const [voiceGuideOn, setVoiceGuideOn] = useState(true);
  useEffect(() => {
    setVoiceGuideOn(readGuidance());
    const on = (e: Event) => setVoiceGuideOn(Boolean((e as CustomEvent).detail));
    window.addEventListener(GUIDANCE_EVENT, on);
    return () => window.removeEventListener(GUIDANCE_EVENT, on);
  }, []);
  // Owner 18 Dec 2026: the strip's ⋮ menu — hide for this visit, or for good (Settings → "Show voice status").
  const [voiceStatusOn, setVoiceStatusOn] = useState(true);
  const [voiceStatusHiddenNow, setVoiceStatusHiddenNow] = useState(false);
  useEffect(() => {
    setVoiceStatusOn(readVoiceStatusOn());
    const on = (e: Event) => setVoiceStatusOn(Boolean((e as CustomEvent).detail));
    window.addEventListener(VOICE_STATUS_EVENT, on);
    return () => window.removeEventListener(VOICE_STATUS_EVENT, on);
  }, []);
  const voiceStripShown = voiceStatusOn && !voiceStatusHiddenNow && mounted && speechSupported && inputMode === "voice" && (voicePanelShown || isListening || analyzing || voiceMicShut || voiceSpeaking);
  const toggleVoiceRef = useRef<() => void>(() => {});
  useEffect(() => { toggleVoiceRef.current = toggleVoice; });
  useEffect(() => {
    if (!mounted || !speechSupported || inputMode !== "voice" || !autoMicRef.current) return;
    let done = false;
    const go = (justAccepted: boolean) => {
      if (done || !autoMicRef.current) return;
      const step = autoMicStep({ termsAccepted: justAccepted || readTermsAccepted(), hasBeenActive: justAccepted ? true : readHasBeenActive() });
      if (step === "waitTerms") return; // the terms screen is up: its accept tap starts the mic
      done = true; autoMicRef.current = false;
      if (step === "start") toggleVoiceRef.current();
      else setMicNudge(true);
    };
    const onAccepted = () => { window.setTimeout(() => go(true), 250); }; // after the terms screen closes
    window.addEventListener(TERMS_ACCEPTED_EVENT, onAccepted);
    const t = window.setTimeout(() => go(false), 400);
    return () => { window.clearTimeout(t); window.removeEventListener(TERMS_ACCEPTED_EVENT, onAccepted); };
  }, [mounted, speechSupported, inputMode]);
  const voiceGatherRef = useRef<SentenceGatherer | null>(null);
  if (voiceGatherRef.current === null) {
    voiceGatherRef.current = createSentenceGatherer((text) => {
      setVoiceLiveText("");
      voiceLastActivityRef.current = Date.now();
      if (speakingRef.current) return;
      if (spokenStopRef.current(text)) return;
      pendingSpokenRef.current = !analyzingRef.current; // #229: marked only when it really sends
      if (!analyzingRef.current) sendMessageRef.current(text);
    }, { pauseMs: VOICE_MODE_SEND_PAUSE_MS });
  }
  useEffect(() => () => { handsfreeGatherRef.current?.cancel(); voiceGatherRef.current?.cancel(); }, []);

  // Set by toggleVoice for the live session: restarts recognition AND re-arms
  // the durSecs cap with the remaining time. Held in a ref because the speech
  // wrapper below runs outside toggleVoice and cannot see its locals.
  const restartSessionRef = useRef<(() => void) | null>(null);

  /**
   * Speak a reply with the microphone SHUT, then hand it back in hands-free.
   *
   * This is the whole fix. autoSpeakText only plays audio — it has no idea a
   * recogniser exists (it is module-level and cannot reach one), so the guard
   * has to live here, at the call site, where the refs are.
   */
  // ONE read-aloud rule for every automatic path (13 Dec 2026: it was written out twice; Option A's
  // early speech would have made it three). Hands-free, #185 voice mode with the speaker on, or auto-read.
  const readRepliesAloud = (): boolean =>
    handsfreeRef.current || (inputModeRef.current === "voice" && voiceReadAloudRef.current) || (() => { try { return localStorage.getItem("imotara.tts.autoRead.v1") === "1"; } catch { return false; } })();
  const speakReplyWithMicShut = (text: string, emotion?: string) => speakWithMicShut(() => autoSpeakText(text, emotion));
  // Option A (13 Dec 2026): the same mic-shut guarantee for a reply spoken WHILE it streams.
  // #254 (18 Dec 2026): only the NEWEST reading may reopen the mic. When a new reply's reading stops the
  // previous one, the old reading ends first — without this it marked "not speaking" while the new one
  // was still talking, and the conversation mic could record our own voice.
  const micShutGenRef = useRef(0);
  const pendingOfferRef = useRef<{ msgId: string; at: number; promise: Promise<ChatNextStep | null> } | null>(null);
  const speakWithMicShut = async (speakReply: () => Promise<void>) => {
    const gen = ++micShutGenRef.current;
    // #335: read the next step's offer too, BEFORE the mic reopens — so "yes" can be said straight back.
    // Only the newest reading, only a fresh offer, never waiting more than a few seconds for it
    // (autoSpeakText always settles, so this cannot hold the mic shut either).
    const speak = async () => {
      await speakReply();
      const po = pendingOfferRef.current;
      if (po && gen === micShutGenRef.current && Date.now() - po.at < 90_000) {
        pendingOfferRef.current = null;
        const step = await withinMs(po.promise, 6000);
        if (step?.offer && gen === micShutGenRef.current) await autoSpeakText(step.offer);
      }
    };
    const rec = recognitionRef.current;
    speakingRef.current = true;
    setVoiceMicShut(true);
    try {
      // onend will fire for this; its restart guard checks speakingRef and so
      // leaves the session alone until we are done talking.
      if (rec) { try { rec.stop(); } catch { /* already stopped */ } }
      await speak();
    } finally {
      // In a finally so a TTS failure cannot wedge the microphone shut and
      // silently end hands-free.
      // A newer reading took over: it owns the mic now, and its own finally reopens it.
      const latest = gen === micShutGenRef.current;
      if (latest) {
      speakingRef.current = false;
      setVoiceMicShut(false);
      setVoiceSpeaking(false);
      // Resume only if this is still the live session and hands-free is still
      // on — an explicit stop (toggleVoice nulls the ref) must win.
      //
      // Deliberately NOT resumed for a manual (non-hands-free) session: if
      // someone tapped the mic and a reply began speaking over them, that
      // session was feeding our own voice into their draft box. Stopping it is
      // the fix; silently restarting a mic the person opened by hand, without
      // them asking, is not something this should do on its own.
      // The voice conversation (big mic button, 13 Dec 2026) resumes too: the person started a
      // conversation with one tap and asked for the mic to reopen after each reply.
      if (rec && recognitionRef.current === rec && (handsfreeRef.current || conversationRef.current)) {
        voiceLastActivityRef.current = Date.now(); // the reply just finished: their turn, full quiet window
        restartSessionRef.current?.();
      }
      }
    }
  };
  const [pendingVoiceTranscript, setPendingVoiceTranscript] = useState<string | null>(null);

  /** One spoken turn → our transcriber → sent like a typed message. */
  // #254 (owner, 18 Dec 2026: "Auto by default — don't make people pick a language"): EVERY mic uses
  // our transcriber where the browser can record — it finds the language itself, so nobody is asked.
  // What a heard turn becomes: sent (conversation / hands-free / voice mode), put in the draft
  // (typing-mode mic, as before), or shown for confirmation ("confirm what I said" setting).
  const voiceTurnModeRef = useRef<"send" | "draft" | "confirm">("send");
  // A dictation stopped while the mic is still opening (no recorder yet) must not start listening after.
  const dictationCancelRef = useRef<(() => void) | null>(null);
  async function transcribeVoiceTurn(blob: Blob) {
    if (blob.size < 1200) return; // a click, not speech
    voiceTranscribingRef.current = true;
    setVoiceTranscribing(true);
    try {
      const fd = new FormData();
      fd.append("file", blob, "voice");
      // A language the person CHOSE is passed on; with none (or "Auto") the transcriber
      // detects it — measured exact for 19 of 22 languages with no language given.
      const stated = String(getImotaraProfile()?.user?.preferredLang ?? "").trim().toLowerCase();
      // Owner 18 Dec 2026: on Auto, the conversation's language when the last message's script names
      // exactly one (Bengali script ⇒ bn …) — bare detection is worst on short Indian-language turns.
      const langHint = webTranscriptionLangHint(stated, lastTurnsRef.current.user);
      if (langHint) fd.append("lang", langHint);
      // Context for the server's tidy-up only (never given to the transcriber itself).
      const ctx = lastTurnsRef.current.assistant.trim();
      if (ctx) fd.append("context", ctx.slice(0, 300));
      const headers: Record<string, string> = {};
      const guest = await guestChatToken(); // null when signed in (the cookie identifies them)
      if (guest) headers["x-imotara-guest-token"] = guest;
      const res = await fetch("/api/voice/transcribe", { method: "POST", body: fd, headers });
      if (!res.ok) {
        const j = await res.json().catch(() => ({} as any));
        const quota = res.status === 503 && j?.error === "quota_exceeded";
        setChatToast({ message: quota ? "Voice limit reached for today — you can still type." : "Couldn't hear that clearly — please try again.", type: "error" });
        if (quota || res.status === 401) stopTranscriberConversation();
        return;
      }
      const j = await res.json().catch(() => ({} as any));
      const text = String(j?.text ?? "").trim();
      if (text && voiceTurnModeRef.current === "draft") {
        setDraft((prev) => (prev.trim() ? `${prev} ${text}` : text));
        return;
      }
      if (text && voiceTurnModeRef.current === "confirm") {
        setPendingVoiceTranscript(text);
        return;
      }
      // Sent even if they tapped stop meanwhile — words already said are sent (as on the Chrome path).
      if (!text || speakingRef.current) return;
      if (spokenStopRef.current(text)) return;
      voiceLastActivityRef.current = Date.now();
      pendingSpokenRef.current = !analyzingRef.current; // #229: marked only when it really sends
      if (!analyzingRef.current) sendMessageRef.current(text);
    } catch {
      setChatToast({ message: "Voice input needs an internet connection. Please check your network and try again.", type: "error" });
    } finally {
      voiceTranscribingRef.current = false;
      setVoiceTranscribing(false);
    }
  }

  function stopTranscriberConversation() {
    const r = voiceRecorderRef.current;
    voiceRecorderRef.current = null;
    conversationRef.current = false;
    r?.stop();
    setIsListening(false);
    if (voiceAutoStopTimerRef.current) { clearTimeout(voiceAutoStopTimerRef.current); voiceAutoStopTimerRef.current = null; }
  }

  /** Typing-mode mic / "confirm what I said": ONE spoken turn, through our transcriber (any language). */
  function startTranscriberDictation(mode: "draft" | "confirm") {
    voiceTurnModeRef.current = mode;
    conversationRef.current = false;
    let open = true;
    let heard = false;
    let capTimer: ReturnType<typeof setTimeout> | null = null;
    dictationCancelRef.current = () => { open = false; };
    const finish = () => {
      open = false;
      dictationCancelRef.current = null;
      if (capTimer) { clearTimeout(capTimer); capTimer = null; }
      const r = voiceRecorderRef.current;
      voiceRecorderRef.current = null;
      r?.stop();
      setIsListening(false);
      if (voiceAutoStopTimerRef.current) { clearTimeout(voiceAutoStopTimerRef.current); voiceAutoStopTimerRef.current = null; }
    };
    setIsListening(true);
    startVoiceTurnRecorder({
      shouldListen: () => open && !speakingRef.current,
      onSpeechStart: () => { heard = true; },
      onTurn: (blob) => { finish(); void transcribeVoiceTurn(blob); },
      onLevel: (lv) => {
        const el = voiceLevelBarRef.current;
        if (el) el.style.transform = `scaleX(${Math.min(1, lv * 12).toFixed(3)})`;
      },
    }).then((r) => {
      if (!open) { r.stop(); return; } // stopped while the mic was opening
      voiceRecorderRef.current = r;
      // Longest single turn, as the "max duration" setting: what was said so far is kept.
      const durSecs = parseInt(localStorage.getItem("imotara.voice.maxDuration.v1") ?? "60", 10);
      if (isFinite(durSecs) && durSecs > 0) {
        capTimer = setTimeout(() => {
          capTimer = null;
          if (!open || voiceRecorderRef.current !== r) return;
          open = false;
          dictationCancelRef.current = null;
          voiceRecorderRef.current = null;
          r.stop({ sendWhatWasSaid: true });
          setIsListening(false);
        }, durSecs * 1000);
      }
      // Nothing said for 10 s: stop, as the browser recogniser did ("no-speech").
      voiceAutoStopTimerRef.current = setTimeout(() => {
        voiceAutoStopTimerRef.current = null;
        if (!open || heard) return;
        finish();
        setChatToast({ message: "No speech detected — try speaking closer to your microphone.", type: "error" });
      }, 10_000);
    }).catch(() => {
      open = false;
      dictationCancelRef.current = null;
      setIsListening(false);
      setChatToast({ message: "Microphone access denied — allow it in your browser settings.", type: "error" });
    });
  }

  function startTranscriberConversation() {
    const durSecs = parseInt(localStorage.getItem("imotara.voice.maxDuration.v1") ?? "60", 10);
    voiceTurnModeRef.current = "send";
    conversationRef.current = true;
    voiceLastActivityRef.current = Date.now();
    setVoiceLiveText("");
    // The duration setting counts QUIET since the last activity, as on the Chrome path.
    const armQuiet = () => {
      if (!(isFinite(durSecs) && durSecs > 0)) return;
      if (voiceAutoStopTimerRef.current) clearTimeout(voiceAutoStopTimerRef.current);
      const busy = speakingRef.current || analyzingRef.current || voiceTranscribingRef.current;
      const left = busy ? durSecs * 1000 : durSecs * 1000 - (Date.now() - voiceLastActivityRef.current);
      if (busy) voiceLastActivityRef.current = Date.now();
      voiceAutoStopTimerRef.current = setTimeout(() => {
        voiceAutoStopTimerRef.current = null;
        if (!voiceRecorderRef.current) return;
        if (speakingRef.current || analyzingRef.current || voiceTranscribingRef.current) { armQuiet(); return; }
        if (Date.now() - voiceLastActivityRef.current < durSecs * 1000) { armQuiet(); return; }
        stopTranscriberConversation();
        setChatToast({ message: `Voice conversation paused after ${durSecs}s of quiet. Tap the mic to continue.`, type: "info" });
      }, Math.max(0, left));
    };
    setIsListening(true);
    startVoiceTurnRecorder({
      // Nothing is recorded while we talk or while a reply is on its way (never hear ourselves).
      shouldListen: () => conversationRef.current && !speakingRef.current && !analyzingRef.current && !voiceTranscribingRef.current,
      onSpeechStart: () => { voiceLastActivityRef.current = Date.now(); armQuiet(); },
      onTurn: (blob) => { void transcribeVoiceTurn(blob); },
      onLevel: (lv) => {
        const el = voiceLevelBarRef.current; // drawn directly — no page re-render 20×/s
        if (el) el.style.transform = `scaleX(${Math.min(1, lv * 12).toFixed(3)})`;
      },
    }).then((r) => {
      if (!conversationRef.current) { r.stop(); return; } // stopped while the mic was opening
      voiceRecorderRef.current = r;
      armQuiet();
    }).catch(() => {
      conversationRef.current = false;
      setIsListening(false);
      setChatToast({ message: "Microphone access denied — allow it in your browser settings.", type: "error" });
    });
  }

  function toggleVoice() {
    setMicNudge(false); // the person found the mic — stop the glow
    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
        : null;
    if (!SpeechRecognition) return;

    // Voice conversation: a tap while the reply is being read cuts the reading short and goes
    // straight back to listening ("Speaking… tap to interrupt") — the conversation goes on.
    if (isListening && conversationRef.current && speakingRef.current) {
      stopAutoSpeech();
      return;
    }

    if (isListening && voiceRecorderRef.current) {
      // Transcriber conversation: words already said are still sent, as on the Chrome path.
      dictationCancelRef.current = null;
      const r = voiceRecorderRef.current;
      voiceRecorderRef.current = null;
      conversationRef.current = false;
      r.stop({ sendWhatWasSaid: true });
      setIsListening(false);
      if (voiceAutoStopTimerRef.current) { clearTimeout(voiceAutoStopTimerRef.current); voiceAutoStopTimerRef.current = null; }
      return;
    }

    if (isListening) {
      // Null the ref BEFORE calling stop() so that onend's handsfree-restart
      // guard (recognitionRef.current === rec) evaluates false and the session
      // does not silently restart after an explicit user stop.
      const stopping = recognitionRef.current;
      recognitionRef.current = null;
      stopping?.stop();
      // #249: words already said are still sent at once, as before the pause was added.
      handsfreeGatherRef.current?.flush();
      voiceGatherRef.current?.flush();
      conversationRef.current = false;
      dictationCancelRef.current?.(); // a transcriber dictation still opening the mic
      dictationCancelRef.current = null;
      setVoiceLiveText("");
      setIsListening(false);
      setPendingVoiceTranscript(null); // dismiss any lingering confirm banner
      if (voiceAutoStopTimerRef.current) { clearTimeout(voiceAutoStopTimerRef.current); voiceAutoStopTimerRef.current = null; }
      return;
    }

    // Every mic uses OUR transcriber where the browser can record (it finds the language itself).
    // Only a browser that cannot record falls back to the browser recogniser (and its language ask).
    let useTranscriber = false;
    let transcriberMode: "conversation" | "draft" | "confirm" = "conversation";
    try {
      const confirmOn = localStorage.getItem("imotara.voice.confirmTranscription.v1") === "1";
      // #254 (owner 18 Dec): every mic, not only the conversation — no language question anywhere.
      useTranscriber = serverVoiceTurnsSupported();
      transcriberMode = handsfreeRef.current || (inputModeRef.current === "voice" && !confirmOn)
        ? "conversation"
        : confirmOn ? "confirm" : "draft";
    } catch { /* private mode: the browser recogniser, as before */ }

    // First mic tap with no language chosen: ask which language will be spoken (once; see pickVoiceLang).
    // 🔑 Owner, 13 Dec 2026: "Auto by default — never ask." Our transcriber finds the language itself
    // (22-language test, same day), so the conversation never asks. The browser recogniser cannot — it
    // hears English when told "auto" — so ITS paths still ask, exactly as since 29 Nov.
    if (!askVoiceLang && !useTranscriber) {
      let asked: string | null = null;
      try { asked = localStorage.getItem(VOICE_LANG_ASKED_KEY); } catch { asked = "1"; }
      if (needsVoiceLangChoice(getImotaraProfile()?.user?.preferredLang ?? "", asked)) { setAskVoiceLang(true); return; }
    }

    // #185: a tap while a reply is being read means "let me speak" — stop the reading first,
    // so this session is not muted by speakingRef (which would drop every word they say).
    if (speakingRef.current && stopAutoSpeech()) speakingRef.current = false;

    if (useTranscriber) {
      if (transcriberMode === "conversation") startTranscriberConversation();
      else startTranscriberDictation(transcriberMode);
      return;
    }

    const rec = new SpeechRecognition();
    // Read voice settings from localStorage at start time
    const durSecs = parseInt(localStorage.getItem("imotara.voice.maxDuration.v1") ?? "60", 10);
    const voiceConfirmEnabled = localStorage.getItem("imotara.voice.confirmTranscription.v1") === "1";
    // The big mic button (voice mode) is a CONVERSATION (13 Dec 2026). Not when the person turned
    // on "confirm what I said" — they asked to check each sentence first; that stays one-shot.
    const conversational = !handsfreeRef.current && inputModeRef.current === "voice" && !voiceConfirmEnabled;
    conversationRef.current = conversational;
    voiceGatherRef.current?.cancel();
    setVoiceLiveText("");
    // In handsfree mode the user expects speak → auto-send → speak again without
    // re-tapping the mic. continuous=true keeps the session alive between utterances.
    // The voice conversation does the same, and also hears words AS they are said
    // (interimResults) — shown live, and a pause mid-sentence does not send the sentence.
    // Typing mode's mic: one utterance into the draft, as before.
    rec.continuous = handsfreeRef.current || conversational;
    rec.interimResults = conversational;
    // W-3: use the module-level LANG_TO_BCP47 which covers all supported languages
    // (the previous local copy was missing fr, zh, es, pt, ru, id, ja, ur).
    const profileLang = getImotaraProfile()?.user?.preferredLang ?? "";
    // 🔴 NOT `LANG_TO_BCP47[profileLang] ?? "en-US"` — that resolved "auto"
    // and an unset preference to en-US, so the recogniser was told to expect
    // English and returned English words for Bengali speech (reported
    // 2026-10-10 on mobile; this path had the same defect).
    rec.lang = recognitionLangFor(
      profileLang,
      (activeThread?.messages ?? []).slice(-6).map((m) => m.content),
    );
    recognitionRef.current = rec;
    // Capture the wall-clock start of this session so the onend restart path
    // can compute remaining time rather than resetting to the full durSecs.
    const sessionStartMs = Date.now();
    // BUG-12A: track whether onresult fired this session. In continuous=false mode,
    // onend fires immediately after onresult (session auto-ends after one utterance).
    // React batches the setPendingVoiceTranscript(transcript) from onresult with
    // the setPendingVoiceTranscript(null) from onend — null wins, clearing the banner
    // before the user can tap "Use". Only clear in onend when no result was received.
    let resultReceivedThisSession = false;

    // Voice conversation: the duration limit counts QUIET, not the whole conversation — a talk
    // is not cut off mid-way at 60 s; it pauses after durSecs with nothing said.
    const endConversationForQuiet = () => {
      voiceAutoStopTimerRef.current = null;
      recognitionRef.current = null; // before stop(): onend must not restart it
      conversationRef.current = false;
      try { rec.stop(); } catch { /* already stopped */ }
      voiceGatherRef.current?.flush(); // words already said are still sent
      setVoiceLiveText("");
      setChatToast({ message: `Voice conversation paused after ${durSecs}s of quiet. Tap the mic to continue.`, type: "info" });
    };
    voiceLastActivityRef.current = Date.now();
    const armQuietLimit = () => {
      if (!(isFinite(durSecs) && durSecs > 0)) return;
      if (voiceAutoStopTimerRef.current) clearTimeout(voiceAutoStopTimerRef.current);
      const left = durSecs * 1000 - (Date.now() - voiceLastActivityRef.current);
      voiceAutoStopTimerRef.current = setTimeout(endConversationForQuiet, Math.max(0, left));
    };

    rec.onresult = (e: any) => {
      // In continuous mode the ResultList grows — e.resultIndex points to the
      // newly-finalized utterance. Using [0] would re-send the first utterance
      // on every subsequent speak in handsfree mode.
      // Nothing the microphone picks up while WE are talking may be treated as
      // the person's words. speakReplyWithMicShut already shuts the mic, so
      // this should never fire — it is the second layer, so that a regression
      // in either guard above degrades to "a turn is dropped" rather than to
      // "the app starts conversing with itself and storing it as the user's".
      if (speakingRef.current) return;
      if (conversational) {
        // Their words were sent and the reply is on its way ("Thinking…"): nothing is taken now,
        // as in hands-free (W-2) — never a second message on top of the first.
        if (analyzingRef.current) return;
        const finished = finalPiecesFrom(e.results, e.resultIndex);
        const hearing = interimTextFrom(e.results, e.resultIndex);
        if (!finished.length && !hearing) return;
        resultReceivedThisSession = true;
        voiceLastActivityRef.current = Date.now();
        armQuietLimit();
        const g = voiceGatherRef.current;
        for (const p of finished) g?.add(p);
        if (hearing) g?.touch(); // still talking — hold the send back
        setVoiceLiveText(`${g?.pending() ?? ""} ${hearing}`.trim());
        return;
      }
      const transcript: string = e.results[e.resultIndex]?.[0]?.transcript ?? "";
      // #249: hands-free keeps EVERY finished piece of this event, not only the first.
      const pieces = handsfreeRef.current ? finalPiecesFrom(e.results, e.resultIndex) : [];
      if (!transcript.trim() && !pieces.length) return;
      resultReceivedThisSession = true;
      // W-5: handsfree takes precedence over voiceConfirm (matches mobile behaviour).
      // W-2: guard with analyzingRef.current so we don't double-send while a reply
      // is already in flight — checked when the gathered sentence is sent (handsfreeGatherRef).
      if (handsfreeRef.current) {
        for (const p of pieces) handsfreeGatherRef.current?.add(p);
      } else if (voiceConfirmEnabled) {
        // Show confirmation banner before inserting into draft
        setPendingVoiceTranscript(transcript.trim());
      } else if (inputModeRef.current === "voice") {
        // #185: in voice mode, speaking IS sending (as hands-free does for one turn).
        pendingSpokenRef.current = !analyzingRef.current; // #229: marked only when it really sends
        if (!analyzingRef.current) sendMessageRef.current(transcript.trim());
      } else {
        setDraft((prev) => (prev.trim() ? `${prev} ${transcript.trim()}` : transcript.trim()));
      }
    };
    rec.onerror = (e: any) => {
      // Voice conversation: a stretch of quiet is not a failure — Chrome reports "no-speech"
      // and ends; onend opens the mic again (the quiet limit above ends it for good).
      if (conversational && e?.error === "no-speech" && recognitionRef.current === rec) return;
      if (recognitionRef.current === rec) { conversationRef.current = false; voiceGatherRef.current?.cancel(); setVoiceLiveText(""); }
      setIsListening(false);
      recognitionRef.current = null; // prevent stale callbacks firing into a new session
      setPendingVoiceTranscript(null); // BUG-11C: dismiss confirm banner on error (contradictory UI state)
      if (voiceAutoStopTimerRef.current) { clearTimeout(voiceAutoStopTimerRef.current); voiceAutoStopTimerRef.current = null; }
      const err: string = e?.error ?? "";
      if (err === "not-allowed" || err === "service-not-allowed") {
        const httpsMsg = typeof window !== "undefined" && window.location.protocol !== "https:" && window.location.hostname !== "localhost"
          ? "Voice input requires HTTPS. Please use the secure version of the site."
          : "Microphone access denied — allow it in your browser settings.";
        setChatToast({ message: httpsMsg, type: "error" });
      } else if (err === "network") {
        setChatToast({ message: "Voice input needs an internet connection. Please check your network and try again.", type: "error" });
      } else if (err === "audio-capture") {
        setChatToast({ message: "No microphone found. Please connect one and try again.", type: "error" });
      } else if (err === "no-speech") {
        setChatToast({ message: "No speech detected — try speaking closer to your microphone.", type: "error" });
      } else if (err === "language-not-supported") {
        setChatToast({ message: "Voice input isn't available in your current language. Try switching to English in Settings.", type: "error" });
      }
      // "aborted" is intentional (user clicked stop) — no toast needed
    };
    // Restart recognition AND re-arm the durSecs cap with the time REMAINING.
    //
    // Extracted because two paths now need it: Chrome's silence timeout
    // (rec.onend, below) and the resume after a spoken reply
    // (speakReplyWithMicShut). Sharing one function is what keeps BUG-10A
    // fixed on both — using durSecs * 1000 on every restart let the timer be
    // cleared and reset indefinitely, so the limit never fired.
    const restartRecognitionSession = () => {
      try {
        rec.start();
        // setIsListening stays true — no visual flicker
        if (conversational) {
          armQuietLimit();
        } else if (isFinite(durSecs) && durSecs > 0) {
          const elapsed = Date.now() - sessionStartMs;
          const remaining = durSecs * 1000 - elapsed;
          if (remaining > 0) {
            voiceAutoStopTimerRef.current = setTimeout(() => {
              // Null ref before stop() so onend's restart guard evaluates false.
              recognitionRef.current = null;
              rec.stop();
              voiceAutoStopTimerRef.current = null;
              setChatToast({ message: `Voice session ended after ${durSecs}s. Tap the mic to continue.`, type: "info" });
            }, remaining);
          } else {
            // Session has already overrun — stop immediately without re-starting.
            recognitionRef.current = null;
            rec.stop();
            setChatToast({ message: `Voice session ended after ${durSecs}s. Tap the mic to continue.`, type: "info" });
          }
        }
      } catch {
        setIsListening(false);
        recognitionRef.current = null;
        conversationRef.current = false;
        setVoiceLiveText("");
      }
    };
    restartSessionRef.current = restartRecognitionSession;

    rec.onend = () => {
      if (voiceAutoStopTimerRef.current) { clearTimeout(voiceAutoStopTimerRef.current); voiceAutoStopTimerRef.current = null; }
      // In handsfree continuous mode Chrome silently ends the session after a
      // silence period (~7s). If the user didn't explicitly stop (recognitionRef
      // still points to this rec object) restart silently so the session
      // continues without requiring a manual mic tap.
      //
      // ⚠️ NOT while we are speaking. speakReplyWithMicShut stops the recogniser
      // on purpose before a reply is read aloud, and this handler fires for
      // that stop too. Restarting here would re-open the microphone into our
      // own voice — the echo loop. The wrapper restarts it when speech ends.
      if ((handsfreeRef.current || conversational) && recognitionRef.current === rec && !speakingRef.current) {
        restartRecognitionSession();
      } else if (speakingRef.current) {
        // Deliberately idle: the mic is shut because we are talking.
      } else {
        setIsListening(false);
        // BUG-11B / BUG-12A: only clear confirm banner when no result was received
        // this session. If onresult already set a pending transcript, leave it so
        // the user can tap "Use" — onend fires in the same React flush in
        // continuous=false mode, so clearing here would race and win over the set.
        if (!resultReceivedThisSession) {
          setPendingVoiceTranscript(null);
        }
      }
    };

    // W-1: start() can throw synchronously in Safari before onerror fires.
    // Move setIsListening(true) to after a successful start to avoid leaving
    // isListening stuck as true with no recognition session running.
    try {
      rec.start();
      setIsListening(true);
    } catch (err) {
      console.warn("[voice] rec.start() threw:", err);
      recognitionRef.current = null;
      setChatToast({ message: "Could not start voice input. Please try again.", type: "error" });
      return;
    }

    // Auto-stop after max duration (V-1 setting) — for the voice conversation, after that much quiet.
    if (conversational) {
      armQuietLimit();
    } else if (isFinite(durSecs) && durSecs > 0) {
      voiceAutoStopTimerRef.current = setTimeout(() => {
        // Null ref before stop() so onend's restart guard evaluates false —
        // the durSecs limit must end the session, not restart it.
        recognitionRef.current = null;
        rec.stop();
        voiceAutoStopTimerRef.current = null;
        // Notify the user when the duration limit ends the session, especially
        // in handsfree mode where the stop is otherwise completely silent.
        setChatToast({ message: `Voice session ended after ${durSecs}s. Tap the mic to continue.`, type: "info" });
      }, durSecs * 1000);
    }
  }

  function handleUndo() {
    if (!pendingUndo) return;
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    // Abort in-flight reply so it isn't added after the user message is removed
    undoAbortRef.current?.abort();
    undoAbortRef.current = null;
    clearStreamingReply();
    const { messageId, threadId } = pendingUndo;
    setPendingUndo(null);
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? { ...t, messages: t.messages.filter((m) => m.id !== messageId) }
          : t,
      ),
    );
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function clearChat() {
    if (!activeThread) return;
    setShowClearConfirm(true);
  }

  function confirmClear() {
    if (!activeThread) return;
    setShowClearConfirm(false);
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? { ...t, messages: [] } : t)),
    );
    setChatToast({ message: "Conversation cleared", type: "info" });
  }

  // #22 + #23: Full data export — chat + reflections + history + profile
  function exportJSON() {
    const safeRead = (key: string) => {
      try { return JSON.parse(window.localStorage.getItem(key) ?? "null"); } catch { return null; }
    };
    const exportData = {
      exportedAt: new Date().toISOString(),
      version: "1.0",
      chat: { threads },
      reflections: safeRead("imotara.reflections.v1") ?? [],
      emotionHistory: safeRead("imotara:history:v1") ?? safeRead("imotara.history.v1") ?? [],
      profile: safeRead("imotara.profile.v1") ?? null,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json; charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `imotara_export_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setChatToast({ message: "Export downloaded ✓" });
  }

  return (
    <CapsuleHubContext.Provider value={capsuleHub.value}>
      {chatToast && (
        <Toast message={chatToast.message} type={chatToast.type} onDismiss={() => setChatToast(null)} />
      )}
      {/* The page had no heading element at all — TopBar rendered a <span>.
          Visually hidden because the design communicates context through the
          highlighted nav item, but a screen reader still needs an h1. */}
      <h1 className="sr-only">Chat</h1>

      {!isOnline && (
        <div className="mx-auto w-full max-w-7xl">
          <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
            <span className="shrink-0">⚠</span>
            <span>No internet connection — messages will be queued and sent when you&apos;re back online.</span>
          </div>
        </div>
      )}

      {/* Fill the screen, minus the sticky header (h-14 = 3.5rem in SiteHeader).
          This used to subtract a hardcoded 200px, which on a 1366x768 laptop
          spent 26% of the display before a single message rendered — the
          conversation got 452px of 768. dvh, not vh, so mobile browser chrome
          collapsing does not leave a gap.

          The -1px is SiteHeader's border-b. Without it the page is exactly one
          pixel too tall (56 header + 1 border + 712 shell = 769 on a 768
          viewport) and the browser shows a scrollbar for that single pixel,
          which is the whole thing this height is trying to avoid. */}
      <div className="mx-auto flex h-[calc(100dvh-3.5rem-1px)] w-full max-w-7xl overflow-hidden text-zinc-100">
        {/* Sidebar */}
        <aside className={`${sidebarOpen ? "hidden sm:flex" : "hidden"} w-56 flex-col gap-3 p-3 md:w-60 xl:w-72 xl:p-4 imotara-glass-card`}>
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
              Conversations
            </h2>
            <button
              onClick={() => { setUnsentLetterSetup(null); newThread(); }}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-400/25 bg-gradient-to-r from-indigo-500/20 via-sky-500/15 to-emerald-400/15 px-3 py-1.5 text-xs text-zinc-100 shadow-sm backdrop-blur-sm transition hover:brightness-110 hover:-translate-y-0.5 hover:shadow-md duration-150 sm:text-sm"
              aria-label="New conversation"
            >
              <Plus className="h-4 w-4" /> New
            </button>
          </div>

          {/* L-2 Tone Reflection — owner 18 Dec 2026: small, in the left panel, not on day one */}
          <SideSlot name="toneReflection" panelOpen={sidebarOpen}>{sideCapsule === "toneReflection" && analysis?.summary?.headline && (() => {
              const EMOTION_EMOJI_MAP: Record<string, string> = {
                joy: "😄", happiness: "😄", gratitude: "🙏", hopeful: "💚",
                sadness: "💙", sad: "💙", grief: "💜", loss: "💜",
                anxiety: "😰", anxious: "😰", stressed: "💛", stress: "💛",
                anger: "❤️", angry: "❤️", fear: "😨", confused: "🟣",
                lonely: "🫂", surprise: "✨", disgust: "😶", neutral: "💭",
              };
              const dominant = analysis.snapshot?.dominant ?? "neutral";
              const emoji = EMOTION_EMOJI_MAP[dominant] ?? "💭";
              const emotionLabel = dominant.charAt(0).toUpperCase() + dominant.slice(1);
              return (
                <div {...capsuleHold("toneReflection")} data-testid="side-capsule-tone" className="animate-fade-in rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/10 via-sky-500/7 to-emerald-500/7 px-3 py-2">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400/70">
                      Tone Reflection
                    </p>
                    <div className="relative">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "toneReflection" ? null : "toneReflection"); }} className="text-zinc-600 hover:text-zinc-400 transition p-0.5" aria-label="More options">
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                      {openCapsuleMenu === "toneReflection" && (
                        <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => { setToneReflectionShow(false); try { localStorage.setItem("imotara.tone.reflection.show.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                          <button type="button" onClick={() => { setSessionToneCardDismissed(true); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                          <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-base">{emoji}</span>
                    <span className="text-[11px] font-medium text-indigo-300">{emotionLabel}</span>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-snug line-clamp-3">{moodPill.headline}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <a href="/grow" className="text-[11px] text-indigo-400/80 underline underline-offset-2 hover:text-indigo-300 transition">
                      Reflect on this →
                    </a>
                  </div>
                </div>
              );
            })()
          }</SideSlot>

          {/* #8 Grow nudge — owner 18 Dec 2026: small, in the left panel, not on day one */}
          <SideSlot name="growNudge" panelOpen={sidebarOpen}>{sideCapsule === "growNudge" && (
            <div {...capsuleHold("growNudge")} data-testid="side-capsule-grow" className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/15 bg-emerald-500/8 px-3 py-2 text-[11px] leading-snug text-emerald-300">
              <span>{capsuleUi.growLine}</span>
              <div className="flex shrink-0 items-center gap-2">
                <a href="/grow" className="font-semibold underline underline-offset-2 hover:text-emerald-200 transition">
                  {capsuleUi.growLink}
                </a>
                <div className="relative">
                  <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "growNudge" ? null : "growNudge"); }} className="opacity-50 hover:opacity-100 transition" aria-label="More options">
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                  {openCapsuleMenu === "growNudge" && (
                    <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => { setGrowNudgeDismissed(true); try { localStorage.setItem("imotara.grow.nudge.perm.v1", "1"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                      <button type="button" onClick={() => { setGrowNudgeDismissed(true); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                      <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}</SideSlot>

          {/* User avatar card — top of sidebar */}
          {mounted && userAvatarData && (
            <div
              role="button"
              tabIndex={0}
              title="Preview your voice"
              onClick={() => playAvatarPreview("user")}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); playAvatarPreview("user"); } }}
              className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2 cursor-pointer transition duration-150 select-none ${avatarPlaying === "user" ? "border-sky-400/60 bg-sky-500/10 shadow-md" : "border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20"}`}
            >
              <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-xl">
                <Image src={userAvatarData.src} alt={userAvatarData.name || "You"} width={40} height={40} className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-zinc-200">{userAvatarData.name || "You"}</p>
                {/* "You" under a name clarifies whose avatar this is. Under the
                    fallback title it just said "You" twice. Kept short because
                    the sidebar is 224px between sm and md, which leaves this
                    line 98px — "Tap to hear your voice" truncated there. */}
                <p className="truncate text-[10px] text-zinc-500">
                  {userAvatarData.name ? "You" : "Your voice"}
                </p>
              </div>
              {avatarPlaying === "user"
                ? <Volume2 className="h-3.5 w-3.5 flex-shrink-0 text-sky-400 animate-pulse" />
                : <Volume2 className="h-3.5 w-3.5 flex-shrink-0 text-zinc-600 opacity-0 group-hover:opacity-100" />
              }
            </div>
          )}

          <div className="flex-1 space-y-1 overflow-auto pe-1">
            {!mounted ? (
              <div className="space-y-1.5" suppressHydrationWarning aria-label="Loading conversations">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-9 animate-pulse rounded-xl bg-white/5" style={{ opacity: 1 - i * 0.18 }} />
                ))}
              </div>
            ) : threads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/20 bg-white/5 p-5 text-center">
                <p className="mb-1 text-xs text-indigo-300/80 italic">When you&apos;re ready to talk, I&apos;m here.</p>
                <p className="mb-3 text-[10px] text-zinc-600">Your conversations stay private.</p>
                <button
                  onClick={() => { setUnsentLetterSetup(null); newThread(); }}
                  className="rounded-full bg-indigo-500/20 border border-indigo-500/40 px-4 py-1.5 text-xs text-indigo-300 transition hover:bg-indigo-500/30"
                >
                  Begin →
                </button>
              </div>
            ) : (
              threads.map((t) => {
                const isActive = t.id === activeId;
                return (
                  <div
                    key={t.id}
                    role="button"
                    tabIndex={0}
                    aria-label={t.title || "Conversation thread"}
                    onClick={() => { if (renamingId !== t.id) setActiveId(t.id); }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (renamingId !== t.id) setActiveId(t.id);
                      }
                    }}
                    className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-start transition ${isActive
                      ? "bg-white/10 shadow-md"
                      : "hover:bg-white/5 hover:-translate-y-0.5 hover:shadow-sm duration-150"
                      }`}
                  >
                    <div className="min-w-0 flex-1">
                      {/* Conversation title — inline editable */}
                      {renamingId === t.id ? (
                        <div onClick={(e) => e.stopPropagation()}>
                          <input
                            autoFocus
                            className={`w-full rounded-md bg-white/10 px-1.5 py-0.5 text-sm font-medium text-zinc-50 outline-none ring-1 ${renameError ? "ring-rose-400/70" : "ring-indigo-400/60 focus:ring-indigo-400"}`}
                            value={renameValue}
                            onChange={(e) => { setRenameValue(e.target.value); setRenameError(""); }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                const trimmed = renameValue.trim();
                                if (trimmed && renameActive(trimmed)) {
                                  setRenamingId(null);
                                  setRenameError("");
                                }
                              } else if (e.key === "Escape") {
                                setRenamingId(null);
                                setRenameError("");
                              }
                            }}
                            onBlur={() => {
                              const trimmed = renameValue.trim();
                              // On blur: silently revert if duplicate; save if valid
                              if (trimmed) renameActive(trimmed);
                              setRenamingId(null);
                              setRenameError("");
                            }}
                            maxLength={60}
                          />
                          {renameError && (
                            <p className="mt-0.5 text-[10px] text-rose-400 leading-tight">{renameError}</p>
                          )}
                        </div>
                      ) : (
                        <p
                          className={`truncate text-sm font-medium ${isActive ? "text-zinc-50" : "text-zinc-100"}`}
                          title={t.title}
                        >
                          {t.title || "Conversation"}
                        </p>
                      )}

                      {/* Meta row: date */}
                      <div className="mt-0.5 flex items-center gap-2">
                        <p className="line-clamp-1 text-xs text-zinc-500">
                          <DateText ts={t.createdAt} />
                        </p>
                      </div>
                    </div>
                    <div className="ms-2 hidden shrink-0 items-center gap-0.5 group-hover:flex">
                      <button
                        className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 transition duration-150"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingId(t.id);
                          setRenameValue(t.title || "");
                          setRenameError("");
                        }}
                        aria-label="Rename"
                        title="Rename"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        className="rounded-lg p-1 text-zinc-400 hover:text-red-400 hover:bg-white/10 transition duration-150"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteThreadConfirmId(t.id);
                        }}
                        aria-label="Delete thread"
                        title="Delete thread"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Companion avatar card — bottom of sidebar */}
          {mounted && compAvatarData && (
            <div
              role="button"
              tabIndex={0}
              title="Preview companion voice"
              onClick={() => playAvatarPreview("comp")}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); playAvatarPreview("comp"); } }}
              className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2 cursor-pointer transition duration-150 select-none ${avatarPlaying === "comp" ? "border-indigo-400/60 bg-indigo-500/10 shadow-md" : "border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20"}`}
            >
              <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-xl">
                <Image src={compAvatarData.src} alt={compAvatarData.name || "Companion"} width={40} height={40} className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-zinc-200">{compAvatarData.name || "Companion"}</p>
                <p className="text-[10px] text-zinc-500">Companion</p>
              </div>
              {avatarPlaying === "comp"
                ? <Volume2 className="h-3.5 w-3.5 flex-shrink-0 text-indigo-400 animate-pulse" />
                : <Volume2 className="h-3.5 w-3.5 flex-shrink-0 text-zinc-600 opacity-0 group-hover:opacity-100" />
              }
            </div>
          )}

          {/* 🔑 Owner 18 Dec 2026: every capsule opens HERE, small, under Conversations — not in the chat. ⇒ components/imotara/SideSlot.tsx */}
          <div id={SIDE_SLOT_ID} data-testid="side-capsules" className="mt-auto flex shrink-0 flex-col gap-2 empty:hidden" />

          {/* Delete-thread confirmation inline panel */}
          {deleteThreadConfirmId && (
            <div className="mx-2 mb-2 rounded-xl border border-red-400/30 bg-red-950/60 px-3 py-2 text-xs text-red-200 backdrop-blur-md">
              <p className="mb-2 font-medium">Delete this conversation?</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => deleteThread(deleteThreadConfirmId)}
                  className="rounded-full bg-red-500/80 px-3 py-1 font-medium text-white transition hover:bg-red-500"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteThreadConfirmId(null)}
                  className="rounded-full border border-white/10 px-3 py-1 text-zinc-300 transition hover:bg-white/10"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Main */}
        <main className="flex flex-1 flex-col min-w-0">
          {/* HEADER — 3-level collapsible */}
          <header className="relative z-40 px-3 pt-2 sm:px-4 sm:pt-3">
            <div className="imotara-glass-card px-3 py-2">

              {/* ── LEVEL 0: always-visible slim bar ── */}
              <div className="flex items-center gap-2">
                {/* Sidebar toggle — desktop only; below sm the sidebar is
                    already hidden and conversations live behind the tab bar. */}
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-expanded={sidebarOpen}
                  aria-label={sidebarOpen ? "Hide conversation list" : "Show conversation list"}
                  title={sidebarOpen ? "Hide conversation list" : "Show conversation list"}
                  className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-white/10 hover:text-zinc-200 sm:flex"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
                    <line x1="6" y1="2.5" x2="6" y2="13.5" />
                    {!sidebarOpen && <line x1="9" y1="8" x2="12.5" y2="8" />}
                  </svg>
                </button>
                {/* Status dot — shows current analysis mode at a glance */}
                <div
                  className={`h-2 w-2 shrink-0 rounded-full ${mode === "allow-remote" ? "bg-emerald-400" : mode === "auto" ? "bg-violet-400" : "bg-zinc-500"}`}
                  title={mode === "allow-remote" ? "Remote allowed" : mode === "auto" ? "Auto routing" : "Local only"}
                />
                {/* Companion name */}
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-100">
                  <span suppressHydrationWarning>{mounted ? (companionDisplayName || "Imotara") : ""}</span>
                </p>
                {/* Web → app handoff B — a quiet "App" link; opens the two store links. */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowAppLinks((v) => !v)}
                    aria-expanded={showAppLinks}
                    title="Get the app"
                    className="inline-flex h-7 shrink-0 items-center rounded-xl border border-white/10 bg-white/5 px-2 text-[11px] font-medium text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
                  >
                    App
                  </button>
                  {showAppLinks && (
                    <div className="absolute end-0 top-full z-50 mt-1 min-w-[170px] rounded-xl border py-1 shadow-xl" style={{ backgroundColor: "#ffffff", borderColor: "rgba(0,0,0,0.12)", color: "#27272a" }}>
                      <a href={HANDOFF_APPSTORE_URL} target="_blank" rel="noopener noreferrer" onClick={() => { tallyFunnel("app_header_click"); setShowAppLinks(false); }} className="block w-full px-3 py-2 text-start text-xs transition hover:bg-black/5" style={{ color: "#27272a" }}>iPhone (App Store)</a>
                      <a href={HANDOFF_PLAY_URL} target="_blank" rel="noopener noreferrer" onClick={() => { tallyFunnel("app_header_click"); setShowAppLinks(false); }} className="block w-full px-3 py-2 text-start text-xs transition hover:bg-black/5" style={{ color: "#27272a" }}>Android (Google Play)</a>
                    </div>
                  )}
                </div>
                {/* 🔔 phones only — tips and updates tucked away from the chat (owner 18 Dec 2026, E) */}
                <CapsuleBell hub={capsuleHub} />
                {/* Search */}
                <button
                  type="button"
                  onClick={() => { setShowSearch((v) => !v); setSearchQuery(""); }}
                  title="Search messages"
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border transition ${
                    showSearch
                      ? "border-indigo-400/50 bg-indigo-500/20 text-indigo-300"
                      : "border-white/10 bg-white/5 text-zinc-500 hover:bg-white/10 hover:text-zinc-200"
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
                {/* Bookmarks filter */}
                <button
                  type="button"
                  onClick={() => setShowBookmarksOnly((v) => !v)}
                  title={showBookmarksOnly ? "Show all messages" : "Show bookmarks"}
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border transition ${
                    showBookmarksOnly
                      ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                      : "border-white/10 bg-white/5 text-zinc-500 hover:bg-white/10 hover:text-zinc-200"
                  }`}
                >
                  <Star className="h-3.5 w-3.5" fill={showBookmarksOnly ? "currentColor" : "none"} />
                </button>
                {/* New conversation */}
                <button
                  type="button"
                  onClick={() => { setUnsentLetterSetup(null); newThread(); }}
                  title="New conversation"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-indigo-400/25 bg-gradient-to-r from-indigo-500/15 via-sky-500/10 to-emerald-400/10 text-zinc-200 transition hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                {/* Expand toggle */}
                <button
                  type="button"
                  onClick={() => { setShowHeader((v) => !v); if (showHeader) setShowHeaderDetails(false); }}
                  title={showHeader ? "Collapse header" : "Expand header"}
                  aria-expanded={showHeader}
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border transition hover:bg-white/10 hover:text-zinc-200 ${
                    showHeader ? "border-white/20 bg-white/10 text-zinc-200" : "border-white/10 bg-white/5 text-zinc-500"
                  }`}
                >
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${showHeader ? "rotate-180" : ""}`} />
                </button>
              </div>

              {/* ── LEVEL 1: full tile (matches original layout) ── */}
              {showHeader && (
                <div className="mt-2 space-y-3 border-t border-white/10 pt-2">

                  {/* Title + description + sync/mode chips */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-50">
                        <span suppressHydrationWarning>{mounted ? (activeThread?.title ?? "Conversation") : ""}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {companionDisplayName && (
                          <><span className="font-medium text-zinc-300">{companionDisplayName}</span> · </>
                        )}
                        A calm space to talk about your feelings. Analysis and replies respect your consent settings.
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {ENABLE_REMOTE_SYNC ? (
                        <button
                          onClick={runSync}
                          disabled={syncing}
                          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-indigo-400/25 bg-gradient-to-r from-indigo-500/15 via-sky-500/10 to-emerald-400/10 px-3 text-xs font-medium text-white backdrop-blur-sm transition hover:brightness-110 disabled:opacity-60"
                          type="button"
                        >
                          <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
                          Back up now
                        </button>
                      ) : (
                        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/15 bg-black/25 px-3 text-xs text-white/60" title="Cross-device access coming soon">
                          <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                          Cloud (Soon)
                        </span>
                      )}
                      <div className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs ${
                        mode === "allow-remote"
                          ? "border-emerald-300/50 bg-emerald-500/10 text-emerald-200"
                          : mode === "auto"
                          ? "border-violet-300/50 bg-violet-500/10 text-violet-200"
                          : "border-white/15 bg-black/25 text-white/90"
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${mode === "allow-remote" ? "bg-emerald-400" : mode === "auto" ? "bg-violet-400" : "bg-zinc-400"}`} />
                        {mode === "allow-remote" ? "Remote allowed" : mode === "auto" ? "Auto routing" : "Local only"}
                      </div>
                    </div>
                  </div>

                  {/* Analysis controls + action buttons */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    {/* Left: analysis mode controls */}
                    <div className="flex flex-col gap-2 sm:w-[300px] sm:flex-none">
                      <p className="text-xs font-medium text-zinc-400">Emotion analysis mode</p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowHeaderDetails((v) => !v)}
                          aria-expanded={showHeaderDetails}
                          className="inline-flex h-7 flex-1 items-center justify-center rounded-full border border-white/15 bg-white/5 px-3 text-xs text-white/90 transition hover:bg-white/10"
                        >
                          {showHeaderDetails ? "Hide details" : "Show details"}
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowSearch((v) => !v); setSearchQuery(""); }}
                          title="Search messages"
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                            showSearch
                              ? "border-indigo-400/50 bg-indigo-500/20 text-indigo-300"
                              : "border-white/15 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
                          }`}
                        >
                          <Search className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowBookmarksOnly((v) => !v)}
                          title={showBookmarksOnly ? "Show all messages" : "Show bookmarks"}
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                            showBookmarksOnly
                              ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                              : "border-white/15 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
                          }`}
                        >
                          <Star className="h-3.5 w-3.5" fill={showBookmarksOnly ? "currentColor" : "none"} />
                        </button>
                      </div>
                      {analysis?.summary?.headline ? (
                        <span
                          className="inline-flex h-7 w-full max-w-[300px] items-center overflow-hidden rounded-full border border-white/15 bg-white/5 px-3 text-xs text-zinc-100"
                          title={moodPill.headline}
                        >
                          <span className="w-full truncate text-center">{moodPill.headline}</span>
                        </span>
                      ) : (
                        <span className="inline-flex h-7 w-full max-w-[300px] items-center justify-center rounded-full border border-dashed border-white/20 bg-black/30 px-3 text-xs text-zinc-400">
                          {moodPill.none}
                        </span>
                      )}
                      <div className="h-9 w-full max-w-[300px]">
                        <AnalysisConsentToggle showHelp={showHeaderDetails} />
                      </div>
                    </div>

                    {/* Right: action buttons grid */}
                    <div className="grid grid-cols-3 gap-2 sm:w-[300px] sm:flex-none">
                      {([
                        <Link
                          key="history"
                          href={activeThread ? `/history?sessionId=${encodeURIComponent(activeThread.id)}${urlMessageId ? `&messageId=${encodeURIComponent(urlMessageId)}` : ""}` : "/history"}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/25 bg-gradient-to-r from-indigo-500/15 via-sky-500/10 to-emerald-400/10 text-sm font-medium text-white shadow-[0_10px_30px_rgba(15,23,42,0.55)] backdrop-blur-sm transition hover:brightness-110"
                        >History</Link>,
                        <button
                          key="reanalyze"
                          type="button"
                          onClick={triggerAnalyze}
                          disabled={analyzing || !activeThread?.messages?.length}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/25 bg-gradient-to-r from-indigo-500/15 via-sky-500/10 to-emerald-400/10 text-sm font-medium text-white shadow-[0_10px_30px_rgba(15,23,42,0.55)] backdrop-blur-sm transition hover:brightness-110 disabled:opacity-60"
                        >
                          {analyzing && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                          Re-analyze
                        </button>,
                        <Link
                          key="privacy"
                          href="/privacy"
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/25 bg-gradient-to-r from-indigo-500/15 via-sky-500/10 to-emerald-400/10 text-sm font-medium text-white shadow-[0_10px_30px_rgba(15,23,42,0.55)] backdrop-blur-sm transition hover:brightness-110"
                        >Privacy</Link>,
                        showClearConfirm ? (
                          <div key="clear-confirm" className="col-span-3 flex items-center gap-2 rounded-2xl border border-red-400/30 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                            <span className="flex-1 font-medium">Clear all messages?</span>
                            <button type="button" onClick={confirmClear} className="rounded-full bg-red-500/80 px-3 py-1 font-medium text-white transition hover:bg-red-500">Clear</button>
                            <button type="button" onClick={() => setShowClearConfirm(false)} className="rounded-full border border-white/10 px-3 py-1 text-zinc-300 transition hover:bg-white/10">Cancel</button>
                          </div>
                        ) : (
                          <button
                            key="clear"
                            type="button"
                            onClick={clearChat}
                            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/25 bg-gradient-to-r from-indigo-500/15 via-sky-500/10 to-emerald-400/10 text-sm font-medium text-white shadow-[0_10px_30px_rgba(15,23,42,0.55)] backdrop-blur-sm transition hover:brightness-110"
                          >
                            <Eraser className="h-3.5 w-3.5" /> Clear
                          </button>
                        ),
                        <button
                          key="export"
                          type="button"
                          onClick={exportJSON}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/25 bg-gradient-to-r from-indigo-500/15 via-sky-500/10 to-emerald-400/10 text-sm font-medium text-white shadow-[0_10px_30px_rgba(15,23,42,0.55)] backdrop-blur-sm transition hover:brightness-110"
                        >
                          <Download className="h-3.5 w-3.5" /> Export
                        </button>,
                        <button
                          key="new"
                          type="button"
                          onClick={() => { setUnsentLetterSetup(null); newThread(); }}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/25 bg-gradient-to-r from-indigo-500/25 via-sky-500/20 to-emerald-400/20 text-sm font-medium text-white shadow-[0_12px_34px_rgba(15,23,42,0.65)] backdrop-blur-sm transition hover:brightness-110"
                        >
                          <Plus className="h-3.5 w-3.5" /> New
                        </button>,
                      ] as React.ReactNode[])}
                    </div>
                  </div>

                  {/* ── LEVEL 2: show-details content ── */}
                  {showHeaderDetails && (
                    <div className="space-y-2 border-t border-white/10 pt-2">
                      {/* Teen insight */}
                      {teenInsight && (
                        <div className="rounded-2xl border border-violet-500/35 bg-violet-500/10 px-3 py-3 text-xs text-violet-50">
                          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-violet-200/90">Teen Insight</div>
                          <div className="whitespace-pre-line text-[12px] leading-relaxed text-violet-50/95">{teenInsight}</div>
                        </div>
                      )}
                      {/* Privacy / data notice */}
                      <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                        {/* #94 (owner, 7 Nov 2026): said "analyzes locally" whatever the mode was. */}
                        <p className="text-xs leading-5 text-zinc-300/90">
                          {remoteAllowed
                            ? "Your choice is stored only on this device. Right now, replies and emotion reading use our secure servers."
                            : "Your choice is stored only on this device. Right now, Imotara analyzes emotions locally in your browser."}
                        </p>
                        <p className="mt-2 text-xs leading-5 text-zinc-300/90">
                          {remoteAllowed
                            ? "Your history is kept in this browser — cloud backup is off unless you switch it on in Settings, where you can also choose on-device only. You can "
                            : "Your words stay on-device unless you explicitly allow remote. You can "}
                          <Link href="/privacy" className="underline decoration-indigo-400/60 underline-offset-2 hover:text-indigo-300">download or delete your data</Link>{" "}
                          anytime.
                        </p>
                        <p className="mt-2 text-xs leading-5 text-zinc-400">
                          Note: Private/Incognito windows may not keep messages after you close them.
                        </p>
                        {mounted && typeof window !== "undefined" && window.localStorage.getItem("imotaraQa") === "1" && (
                          <p className="mt-2 text-[11px] leading-5 text-zinc-400">
                            Tip: You can switch between on-device and remote analysis anytime using the toggle above.
                          </p>
                        )}
                      </div>
                      {/* Compatibility Gate (QA/debug) — only shown with ?debug=1 URL param */}
                      {(() => {
                        if (typeof window === "undefined") return null;
                        if (!new URLSearchParams(window.location.search).has("debug")) return null;
                        const compat =
                          (analysis as any)?.response?.meta?.compatibility ??
                          (analysis as any)?.meta?.compatibility;
                        if (!compat) return null;
                        const summary = typeof compat?.summary === "string" ? compat.summary : compat?.ok === true ? "OK" : "NOT OK";
                        return (
                          <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                            <div className="flex items-center justify-between gap-3 text-[11px]">
                              <span className="font-semibold uppercase tracking-wide text-zinc-300">Compatibility Gate</span>
                              <span className="text-zinc-200">{summary}</span>
                            </div>
                            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/30 p-3 text-[11px] text-zinc-200">
                              {JSON.stringify(compat, null, 2)}
                            </pre>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

            </div>
          </header>

          {/* BODY */}
          <div className="relative flex-1 min-h-0">
            {/* Emotion-reactive ambient glow — subtle radial tint that shifts with mood */}
            {emotionGlowColor && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-0 transition-all duration-[2000ms]"
                style={{
                  background: `radial-gradient(ellipse at 75% 12%, ${emotionGlowColor} 0%, transparent 55%)`,
                }}
              />
            )}
          <div
            ref={listRef}
            className="relative z-10 h-full overflow-y-auto px-4 py-4 sm:px-6"
          >
            {/* #214 ② "Why Imotara is different" — one tip, closable. Drawn OUTSIDE the message list so it also shows on an empty
                conversation (seen 29 Nov: inside the list it was counted but never drawn). */}
            <SideSlot name="differentTip" panelOpen={sidebarOpen} menu>{mounted && activeTier2Banner === "differentTip" && differentTip && (() => {
              const t = getDifferentStrings(differentTip.lang);
              return (
                <div dir={isRtlLang(differentTip.lang) ? "rtl" : "ltr"} className="animate-fade-in mx-auto mb-4 flex max-w-3xl items-start gap-3 rounded-2xl border border-indigo-400/20 bg-indigo-500/10 px-4 py-3 text-sm text-zinc-800 dark:text-zinc-100 backdrop-blur-sm" role="note">
                  <span className="mt-0.5 text-lg" aria-hidden="true">✨</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-indigo-700 dark:text-indigo-200">{t.tipTitle}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">{t.tips[differentTip.idx]}</p>
                  </div>
                  <button type="button" onClick={() => { setDifferentTipClosed(true); tallyFunnel("different_tip_close"); }} aria-label={t.close} className="shrink-0 p-0.5 text-zinc-500 transition hover:text-zinc-300">✕</button>
                </div>
              );
            })()}</SideSlot>

            {/* EN-3 — Daily micro check-in pulse (once per day) */}
            <SideSlot name="dailyCheckin" panelOpen={sidebarOpen}>{mounted && activeTier2Banner === "dailyCheckin" && (
              <div {...capsuleHold("dailyCheckin")} className="mx-auto mb-4 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-sky-400/20 bg-sky-900/10 px-4 py-3">
                  <span className="me-1 shrink-0 text-xs font-medium text-sky-300/80">{capsuleUi.checkinAsk}</span>
                  {[
                    { emoji: "😔", label: "Heavy", k: "heavy" }, { emoji: "😟", label: "Unsettled", k: "unsettled" }, { emoji: "😶", label: "Somewhere here", k: "somewhere" },
                    { emoji: "🌱", label: "Okay", k: "okay" }, { emoji: "🙂", label: "Good", k: "good" }, { emoji: "✨", label: "Bright", k: "bright" },
                  ].map(({ emoji, label, k }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleDailyCheckin(label)}
                      className="flex items-center gap-1 rounded-full border border-sky-400/20 bg-sky-900/20 px-2.5 py-1 text-xs text-sky-200 transition hover:bg-sky-500/20 hover:text-white"
                    >
                      <span>{emoji}</span><span>{capsuleUi.moods[k as keyof typeof capsuleUi.moods]}</span>
                    </button>
                  ))}
                  <div className="relative ms-auto">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "dailyCheckin" ? null : "dailyCheckin"); }}
                      className="text-zinc-600 hover:text-zinc-400 transition p-0.5"
                      aria-label="More options"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                    {openCapsuleMenu === "dailyCheckin" && (
                      <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => { setDailyCheckinShow(false); try { localStorage.setItem("imotara.daily.checkin.show.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                        <button type="button" onClick={() => { try { localStorage.setItem(DAILY_CHECKIN_KEY, new Date().toISOString().slice(0, 10)); } catch {} setShowDailyCheckin(false); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                        <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}</SideSlot>

            {!mounted ? (
              <div className="mx-auto max-w-3xl">
                <div
                  className="mt-8 rounded-2xl border border-dashed border-white/20 bg-black/30 p-8 text-center text-zinc-400"
                  suppressHydrationWarning
                >
                  <StatusLine text={statusT.openingImotara} testId="chat-open-status" />
                </div>
              </div>
            ) : !activeThread || activeThread.messages.length === 0 ? (
              <>
                {/* #344: an empty chat is the start of a conversation ⇒ the software line shows here too. */}
                <p data-testid="software-notice" dir={softwareNoticeIsRtl(softwareNoticeLang) ? "rtl" : "ltr"} className="px-3 pb-2 pt-1 text-center text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
                  <span aria-hidden="true" className="me-1">ⓘ</span>
                  {softwareNoticeLine}
                </p>
                <EmptyState
                  onChipSelect={(text) => { setDraft(text); }}
                  lang={preferredLang}
                  threads={threads}
                  skipIntake={!!moodStarter(urlMood, preferredLang, MOOD_OPTIONS_BY_LANG)}
                />
              </>
            ) : (
              <div className="mx-auto max-w-3xl space-y-4">
                {/* #21: Local mode indicator — shown when remote is off */}
                {!remoteAllowed && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs text-zinc-400">
                    <span>
                      <span className="me-1.5 inline-block h-1.5 w-1.5 rounded-full bg-zinc-500 align-middle" />
                      On-device mode — replies use local templates.
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHeaderDetails(true)}
                      className="shrink-0 text-indigo-400/80 underline underline-offset-2 hover:text-indigo-300 transition"
                    >
                      Enable cloud replies
                    </button>
                  </div>
                )}

                {/* Owner, 18 Dec 2026 ("a clean first screen"): only once there is something to sum up — 3 messages. */}
                {appMessages.filter((m) => m.role === "user").length >= 3 && (
                <div className="imotara-glass-card p-4">
                  <MoodSummaryCard
                    messages={appMessages}
                    windowSize={10}
                    mode="local"
                  />
                </div>
                )}

                {/* Reflection Seed Card (quiet prompts; optional) */}
                {analysis?.reflectionSeedCard?.prompts?.length ? (
                  <div className="imotara-glass-card p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-zinc-50">
                          Reflection seeds
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          If you want, pick one to reflect on — no pressure.
                        </p>
                      </div>

                      <span className="rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] text-zinc-300">
                        Optional
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {analysis.reflectionSeedCard.prompts.map((p, i) => (
                        <button
                          key={`${i}-${p}`}
                          type="button"
                          onClick={() => {
                            const next = p.trim();
                            if (!next) return;
                            setDraft((prev) =>
                              prev?.trim() ? `${prev}\n\n${next}` : next,
                            );
                            // keep it tiny: no auto-send, just helps start writing
                            setTimeout(() => composerRef.current?.focus(), 0);
                          }}
                          className="rounded-2xl border border-white/15 bg-white/5 px-3 py-2 text-start text-[12px] text-zinc-100 shadow-sm transition hover:bg-white/10 hover:brightness-110"
                          title="Add to composer"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Search bar */}
                {showSearch && (
                  <div className="mb-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-3 py-2">
                    <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                    <input
                      autoFocus
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Escape") { setShowSearch(false); setSearchQuery(""); } }}
                      placeholder="Search messages…"
                      aria-label="Search messages"
                      className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 outline-none"
                    />
                    {searchQuery && (
                      <button type="button" onClick={() => setSearchQuery("")} className="text-zinc-500 hover:text-zinc-300 transition">
                        <XIcon className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button type="button" onClick={() => { setShowSearch(false); setSearchQuery(""); }} className="text-zinc-500 hover:text-zinc-300 transition text-[11px]">
                      Close
                    </button>
                  </div>
                )}

                {/* Return check-in banner — shown after >24h since last message */}
                <SideSlot name="returnGreeting" panelOpen={sidebarOpen}>{activeTier2Banner === "returnGreeting" && (
                  <div {...capsuleHold("returnGreeting")} className="animate-fade-in mb-3 flex items-start gap-3 rounded-2xl border border-indigo-400/20 bg-indigo-500/10 px-4 py-3 text-sm text-zinc-100 backdrop-blur-sm">
                    <span className="mt-0.5 text-lg" aria-hidden="true">💙</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-indigo-200">Welcome back</p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        It&apos;s been a while. How are you feeling today? You can just type one word if you like.
                      </p>
                    </div>
                    <div className="relative shrink-0">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "returnGreeting" ? null : "returnGreeting"); }} className="text-zinc-500 hover:text-zinc-300 transition p-0.5" aria-label="More options">
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                      {openCapsuleMenu === "returnGreeting" && (
                        <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => { setReturnGreetingShow(false); try { localStorage.setItem("imotara.return.greeting.show.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                          <button type="button" onClick={() => { setShowReturnGreeting(false); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                          <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                        </div>
                      )}
                    </div>
                  </div>
                )}</SideSlot>

                {/* P4 — Unsent Letter mode banner */}
                {unsentLetterSetup && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-violet-500/25 bg-violet-500/8 px-3 py-2 text-xs text-violet-300">
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    <span className="flex-1">
                      Writing to <span className="font-semibold">{unsentLetterSetup.recipientName}</span> — {companionDisplayName || "Imotara"} will respond in their voice.
                    </span>
                    <button
                      onClick={() => setUnsentLetterSetup(null)}
                      className="text-zinc-500 hover:text-zinc-300 transition"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* NF-2 — Grief & Loss space banner */}
                {griefMode && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/8 px-3 py-2 text-xs text-rose-300">
                    <Heart className="h-3.5 w-3.5 shrink-0" />
                    <span className="flex-1">
                      Grief &amp; Loss space — {companionDisplayName || "Imotara"} will hold this with you, without rushing.
                    </span>
                    <button
                      onClick={() => setGriefMode(false)}
                      className="text-zinc-500 hover:text-zinc-300 transition"
                      type="button"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* #361 step 32 — card A: "What's new at Imotara" (30-day notice; renamed from "What's changing", owner 01 Jan). Once; gone after "Got it". */}
                {showChangesCard && changesNotice && (
                  <div dir={["ar", "he", "ur"].includes(changesNotice.lang) ? "rtl" : "ltr"} className="mx-auto mb-2 w-full max-w-3xl rounded-2xl border border-violet-500/30 bg-violet-50/90 px-4 py-3 text-sm text-zinc-700 dark:bg-violet-500/10 dark:text-zinc-200" data-testid="changes-notice-card">
                    <p className="font-semibold text-zinc-900 dark:text-white">{changesNotice.card.title}</p>
                    <p className="mt-1">{changesNotice.card.lead}</p>
                    <p className="mt-1">{changesNotice.card.free}</p>
                    {changesNotice.card.mine ? <p className="mt-2 rounded-xl bg-violet-100/80 px-3 py-2 dark:bg-violet-500/15">{changesNotice.card.mine}</p> : null}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <a href="/whats-new" onClick={dismissChanges} className="rounded-lg bg-violet-600 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-violet-500">{changesNotice.card.see}</a>
                      <button type="button" onClick={dismissChanges} className="rounded-lg border border-violet-500/50 px-3 py-1.5 text-[13px] font-semibold">{changesNotice.card.got}</button>
                    </div>
                  </div>
                )}

                {/* #361 step 24 — mock-up screen 1: welcome tokens (signed in) / sign in for them (guest). Once. */}
                {welcomeKind && !quotaLimited && (
                  <div className="mx-auto mb-2 w-full max-w-3xl rounded-2xl border border-violet-500/30 bg-violet-50/90 px-4 py-3 text-sm text-zinc-700 dark:bg-violet-500/10 dark:text-zinc-200" data-testid={`tokens-${welcomeKind}-card`}>
                    {welcomeKind === "welcome" ? (
                      <>
                        <p className="font-semibold">{tokT.welcomeTitle}</p>
                        <p className="mt-1 text-2xl font-extrabold">{fmtText(tokT.nTokens, { n: tokenStatus?.prices?.welcomeTokens ?? 60 })}</p>
                        <p className="mt-1">{fmtNodes(tokT.welcomeOnUs, { f: <b key="f">{tokenStatus?.dailyFreeReplies ?? tokenStatus?.prices?.freeRepliesPerDay ?? 6}</b> })}</p>
                        <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">{tokT.welcomeFree}</p>
                        <button type="button" onClick={() => { dismissWelcome("welcome"); composerRef.current?.focus(); }} className="mt-2 rounded-lg bg-violet-600 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-violet-500">{tokT.startTalking}</button>
                      </>
                    ) : (
                      <>
                        <p>{fmtText(tokT.signInForWelcome, { w: tokenStatus?.prices?.welcomeTokens ?? 60, f: tokenStatus?.prices?.freeRepliesPerDay ?? 6 })}</p>
                        <div className="mt-2 flex gap-2">
                          <button type="button" onClick={() => { dismissWelcome("guest"); openSignIn("/chat"); }} className="rounded-lg border border-violet-500/50 px-3 py-1.5 text-[13px] font-semibold">{tokT.signIn}</button>
                          <button type="button" onClick={() => dismissWelcome("guest")} className="rounded-lg px-3 py-1.5 text-[13px] text-zinc-500">{tokT.notNow}</button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* #163 (owner, 21 Nov 2026): while today's free replies are used up, say so where the person types. */}
                {quotaLimited && (
                  <div className="mx-auto mb-2 flex w-full max-w-3xl flex-wrap items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-50/90 px-3 py-2 text-[12px] text-zinc-600 dark:bg-violet-500/10 dark:text-zinc-300">
                    <span>Simpler replies until your free replies reset</span>
                    {tokensOn ? (
                      /* #361 step 24: tokens, not Plus */
                      <a href="/tokens" className="font-semibold text-violet-600 hover:underline dark:text-violet-300">{tokT.addTokens}</a>
                    ) : (
                      <>
                        <a href="/upgrade#credits" className="font-semibold text-violet-600 hover:underline dark:text-violet-300">Top up</a>
                        <span aria-hidden="true">·</span>
                        <a href="/upgrade" className="font-semibold text-violet-600 hover:underline dark:text-violet-300">Get Plus</a>
                      </>
                    )}
                  </div>
                )}

                {/* Trial countdown banner — once per day, ≤14 days before free trial ends */}
                <SideSlot name="trialCountdown" panelOpen={sidebarOpen}>{activeTier2Banner === "trialCountdown" && license.expiresAt && (() => {
                  const daysLeft = Math.ceil((new Date(license.expiresAt).getTime() - Date.now()) / 86_400_000);
                  if (daysLeft <= 0) return null;
                  return (
                    <div {...capsuleHold("trialCountdown")} className="animate-fade-in mb-3 flex items-start gap-3 rounded-2xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-sm text-zinc-100 backdrop-blur-sm">
                      <span className="mt-0.5 text-lg" aria-hidden="true">⏳</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-amber-200">
                          {daysLeft === 1 ? "Last day of your free trial" : `${daysLeft} days left in your free trial`}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          After your trial, {companionDisplayName || "Imotara"} continues to work — with on-device replies.{" "}
                          <a href="/upgrade" className="text-amber-300 underline underline-offset-2 hover:text-amber-200">
                            Explore plans →
                          </a>
                        </p>
                      </div>
                      <div className="relative shrink-0">
                        <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "trialCountdown" ? null : "trialCountdown"); }} className="text-zinc-500 hover:text-zinc-300 transition p-0.5" aria-label="More options">
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>
                        {openCapsuleMenu === "trialCountdown" && (
                          <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                            <button type="button" onClick={() => { setShowTrialBanner(false); try { localStorage.setItem("imotara.trial.banner.show.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                            <button type="button" onClick={() => { setShowTrialBanner(false); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                            <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}</SideSlot>

                {/* NF-1 — Emotional Milestone Celebration */}
                <SideSlot name="milestoneLoop" panelOpen={sidebarOpen}>{activeTier2Banner === "milestoneLoop" && milestoneLoop && (
                  <div {...capsuleHold("milestone")} className="flex justify-start animate-fade-in">
                    <div className="max-w-[82%] rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-emerald-900/40 to-teal-900/30 px-4 py-3 text-sm backdrop-blur-md">
                      <p className="text-emerald-300 font-medium mb-0.5">You closed a loop ✦</p>
                      <p className="text-zinc-300 text-xs leading-relaxed">
                        The theme of <span className="text-emerald-200 italic">{milestoneLoop.themeName}</span> that kept returning — it looks like you found some resolution. That&apos;s real growth.
                      </p>
                    </div>
                    <div className="relative ms-1 self-start">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "milestone" ? null : "milestone"); }} className="text-zinc-600 hover:text-zinc-400 transition p-0.5" aria-label="More options">
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                      {openCapsuleMenu === "milestone" && (
                        <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => { setMilestoneShow(false); try { localStorage.setItem("imotara.milestone.show.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                          <button type="button" onClick={() => { setMilestoneLoop(null); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                          <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                        </div>
                      )}
                    </div>
                  </div>
                )}</SideSlot>

                {/* NF-5 — Anonymous Collective Pulse */}
                <SideSlot name="collectivePulse" panelOpen={sidebarOpen}>{activeTier2Banner === "collectivePulse" && collectivePulse && (
                  <div {...capsuleHold("collectivePulse")} className="flex justify-start animate-fade-in">
                    <div className="im-inline-card max-w-[82%] rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-slate-800/60 to-indigo-950/40 px-4 py-2.5 text-xs backdrop-blur-md">
                      <p className="text-zinc-400 leading-relaxed">
                        <span className="text-indigo-300 font-medium">{collectivePulse.heavyPercent}% of people</span> are carrying something heavy today. You&apos;re not alone.
                      </p>
                    </div>
                    <div className="relative ms-1 self-start">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "collectivePulse" ? null : "collectivePulse"); }} className="text-zinc-600 hover:text-zinc-400 transition p-0.5" aria-label="More options">
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                      {openCapsuleMenu === "collectivePulse" && (
                        <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => { setCollectivePulseShow(false); try { localStorage.setItem("imotara.collective.pulse.show.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                          <button type="button" onClick={() => { setPulseDismissed(true); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                          <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                        </div>
                      )}
                    </div>
                  </div>
                )}</SideSlot>

                {/* UX-4 — emotion continuation greeting */}
                <SideSlot name="sessionGreeting" panelOpen={sidebarOpen}>{activeTier2Banner === "sessionGreeting" && sessionGreeting && (
                  <div {...capsuleHold("sessionGreeting")} className="flex justify-start animate-fade-in gap-1">
                    <div className="im-inline-card max-w-[82%] rounded-2xl bg-gradient-to-br from-slate-700/60 to-slate-800/60 px-4 py-3 text-sm text-zinc-200 border border-white/10">
                      {sessionGreeting}
                    </div>
                    <div className="relative self-start">
                      <button
                        type="button"
                        aria-label="Session greeting options"
                        onClick={() => setOpenCapsuleMenu(openCapsuleMenu === "sessionGreeting" ? null : "sessionGreeting")}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-500 transition hover:bg-white/10 hover:text-zinc-300"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                      {openCapsuleMenu === "sessionGreeting" && (
                        <div className="absolute start-0 top-8 z-50 min-w-[180px] overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-xl im-dropdown-menu">
                          <button type="button" onClick={() => { setSessionGreeting(null); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                          <button type="button" onClick={() => { try { localStorage.setItem("imotara.session.greeting.show.v1", "0"); } catch {} setSessionGreeting(null); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Don&apos;t show again</button>
                          <a href="/settings" className="block w-full px-3 py-2 text-start text-xs transition hover:bg-black/5" style={{ color: "#27272a" }}>Settings</a>
                        </div>
                      )}
                    </div>
                  </div>
                )}</SideSlot>

                {dropBackToBackRepeats(activeThread.messages)
                  .filter((m) =>
                    !m.isQuotaNotice && showBookmarksOnly ? bookmarks.has(m.id) : true
                  )
                  .filter((m) =>
                    m.isQuotaNotice ||
                    !searchQuery.trim() ||
                    m.content.toLowerCase().includes(searchQuery.toLowerCase()),
                  )
                  .map((m, mi, arr) => withSoftwareNotice(m.id, mi, arr, softwareNoticeLang, softwareNoticeLine, softwareNoticeMinor, m.isQuotaNotice ? (
                  <div key={m.id} className="flex justify-start animate-fade-in px-1">
                    {tokensOn ? (
                    /* #361 step 24 — mock-up screen 4: out of free replies AND tokens. */
                    <div className="im-quota-card w-full max-w-[82%] rounded-2xl border border-violet-500/25 bg-zinc-100 dark:bg-[#1e1028] p-4 shadow-lg" data-testid="tokens-out-card">
                      <p className="mb-1 text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
                        {fmtText(tokT.outTitle, { n: tokenStatus?.dailyFreeReplies ?? tokenStatus?.prices?.freeRepliesPerDay ?? 6 })}
                      </p>
                      <p className="mb-3 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {tokT.outBody}
                      </p>
                      {!quotaDismissed.has(m.id) && (
                        <div className="flex flex-wrap gap-2">
                          {tokenStatus?.signedIn && !tokenStatus?.guest ? (
                            <a href="/tokens" className="inline-flex items-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-[12px] font-semibold text-white transition hover:opacity-90">
                              {tokT.addTokens}
                            </a>
                          ) : (
                            <button type="button" onClick={() => openSignIn("/chat")} className="inline-flex items-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-[12px] font-semibold text-white transition hover:opacity-90">
                              {fmtText(tokT.signInGetWelcome, { w: tokenStatus?.prices?.welcomeTokens ?? 60 })}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setQuotaDismissed((prev) => new Set(prev).add(m.id))}
                            className="inline-flex items-center rounded-xl border border-violet-500/50 px-4 py-2 text-[12px] font-semibold text-zinc-800 transition hover:bg-violet-500/10 dark:text-zinc-100"
                          >
                            {tokT.tomorrowFine}
                          </button>
                        </div>
                      )}
                      <p className="mt-3 border-t border-dashed border-violet-500/25 pt-2 text-[11px] text-rose-600 dark:text-rose-300">
                        {fmtNodes(tokT.crisisHelp, { link: <a key="l" href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{tokT.seeCrisisLines}</a> })}
                      </p>
                    </div>
                    ) : (
                    <div className="im-quota-card w-full max-w-[82%] rounded-2xl border border-violet-500/25 bg-zinc-100 dark:bg-[#1e1028] p-4 shadow-lg">
                      <div className="mb-2 flex items-center gap-2">
                        <span aria-hidden="true">✨</span>
                        <span className="text-[13px] font-medium text-zinc-800 dark:text-zinc-200">You&apos;ve used today&apos;s 20 free replies</span>
                      </div>
                      <p className="mb-3 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                        I&apos;m still here, but until your free replies reset, my replies come from this browser and will be simpler. For full replies now, top up or try Plus.
                      </p>
                      {/* #163 (owner, 21 Nov 2026, option 1): both ways back, named plainly. */}
                      <div className="flex flex-wrap gap-2">
                        <a
                          href="/upgrade#credits"
                          className="inline-flex items-center rounded-xl border border-violet-500/50 px-4 py-2 text-[12px] font-semibold text-zinc-800 transition hover:bg-violet-500/10 dark:text-zinc-100"
                        >
                          Top up credits
                        </a>
                        <a
                          href="/upgrade"
                          className="inline-flex items-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-[12px] font-semibold text-white transition hover:opacity-90"
                        >
                          Get Plus
                        </a>
                      </div>
                    </div>
                    )}
                  </div>
                  ) : (
                  <Bubble
                    onNotice={(message) => setChatToast({ message, type: "info" })}
                    key={m.id}
                    id={m.id}
                    role={m.role}
                    content={m.content}
                    time={m.createdAt}
                    highlighted={m.id === highlightedMessageId}
                    sessionId={m.sessionId ?? activeThread.id}
                    debugEmotion={m.debugEmotion}
                    debugEmotionSource={m.debugEmotionSource}
                    replySource={m.replySource}
                    attachRef={
                      m.id === urlMessageId
                        ? (el) => {
                          if (el) {
                            messageTargetRef.current = el;
                          }
                        }
                        : undefined
                    }
                    reflectionSeed={m.reflectionSeed}
                    followUp={m.followUp}
                    meta={m.meta}
                    avatarSrc={m.role === "assistant" ? (compAvatarData?.src ?? undefined) : undefined}
                    reaction={reactions[m.id]}
                    onReact={(emoji) => handleReact(m.id, emoji)}
                    bookmarked={bookmarks.has(m.id)}
                    onBookmark={() => toggleBookmark(m.id)}
                    companionDisplayName={companionDisplayName ?? undefined}
                    onRetry={
                      m.role === "assistant" && m.replySource === "fallback"
                        ? () => {
                            const prev = arr[mi - 1];
                            if (!prev || prev.role !== "user") return;
                            setThreads((ts) =>
                              ts.map((t) =>
                                t.id === activeThread.id
                                  ? { ...t, messages: t.messages.filter((x) => x.id !== m.id) }
                                  : t,
                              ),
                            );
                            setDraft(prev.content);
                          }
                        : undefined
                    }
                    onDelete={() => handleDeleteMessage(m.id)}
                  />
                )))}

                {/* #335 The next step — under the NEWEST reply only, gone once the person answers or a crisis card shows. */}
                {(() => {
                  const msgs = activeThread?.messages ?? [];
                  const last = msgs[msgs.length - 1];
                  const step = last?.role === "assistant" ? last.nextStep : undefined;
                  if (!step || analyzing || crisisCard) return null;
                  const lang = analysisLang(lastUserContentForStep(msgs), preferredLang);
                  const ns = nextStepStrings(lang);
                  const chip = "rounded-full border border-violet-300 bg-white px-3 py-1.5 text-[12.5px] text-violet-800 transition hover:bg-violet-50 dark:bg-transparent dark:text-violet-300 dark:hover:bg-violet-500/10";
                  return (
                    <div data-testid="next-step" dir={isRtlLang(lang) ? "rtl" : "ltr"} className="animate-fade-in flex flex-col gap-2 px-1 ps-10">
                      {step.offer && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] leading-relaxed text-amber-700 dark:text-amber-300">{step.offer}</span>
                          <button type="button" data-testid="next-step-yes" onClick={() => sendMessageRef.current(ns.yes)}
                            className="rounded-full bg-violet-600 px-3 py-1.5 text-[13px] font-semibold text-white transition hover:bg-violet-500">✓ {ns.yes}</button>
                        </div>
                      )}
                      {(step.next.length > 0 || step.link) && (
                        <div className="flex flex-wrap gap-2">
                          {step.next.map((q) => (
                            <button key={q} type="button" data-testid="next-step-q" onClick={() => sendMessageRef.current(q)} className={chip}>{q}</button>
                          ))}
                          {step.link === "stars" && (
                            <a href="/stars" data-testid="next-step-stars" onClick={() => saveStarsDraft(lastUserContentForStep(msgs))}
                              className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1.5 text-[12.5px] font-semibold text-amber-800 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-200">✨ {ns.linkStars}</a>
                          )}
                          {step.link === "connect" && (
                            <a href="/connect" data-testid="next-step-connect"
                              className="rounded-full border border-teal-300 bg-teal-100 px-3 py-1.5 text-[12.5px] font-semibold text-teal-800 dark:border-teal-400/50 dark:bg-teal-400/15 dark:text-teal-200">🤝 {ns.linkConnect}</a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Web → app handoff A — under the reply it was offered for, until the next reply arrives. */}
                <SideSlot name="appHandoff" panelOpen={sidebarOpen} menu boxed>{handoffMsgId && activeThread?.messages?.[activeThread.messages.length - 1]?.id === handoffMsgId && (
                  <div className="flex items-center gap-2 px-1 ps-10 text-[12px] text-zinc-500 dark:text-zinc-400">
                    <span>{capsuleUi.handoffLine}</span>
                    <a href={HANDOFF_APPSTORE_URL} target="_blank" rel="noopener noreferrer" onClick={() => tallyFunnel("app_handoff_click")} className="font-medium text-indigo-500 hover:underline dark:text-indigo-300">iPhone</a>
                    <span aria-hidden="true">·</span>
                    <a href={HANDOFF_PLAY_URL} target="_blank" rel="noopener noreferrer" onClick={() => tallyFunnel("app_handoff_click")} className="font-medium text-indigo-500 hover:underline dark:text-indigo-300">Android</a>
                    <button type="button" onClick={() => setHandoffMsgId(null)} aria-label="Dismiss" className="ms-1 rounded px-1 text-zinc-400 hover:text-zinc-200">×</button>
                  </div>
                )}</SideSlot>

                {/* 🌙 One-time check-in invite — under the replies, never inside one */}
                <SideSlot name="checkinInvite" panelOpen={sidebarOpen} menu>{inviteLang && (
                  <CheckInInviteCard
                    lang={inviteLang}
                    push={inviteWays.push}
                    email={inviteWays.email}
                    topic={inviteTopic}
                    onDone={(toast) => { setInviteLang(null); inviteThreadRef.current = null; setInviteTopic(null); if (toast) setChatToast(toast); }}
                  />
                )}</SideSlot>

                {/* 💬 #191 One-time question — under the replies, never inside one; only while its reply is the last */}
                <SideSlot name="exitQuestion" panelOpen={sidebarOpen} menu>{exitQ && activeThread?.messages?.[activeThread.messages.length - 1]?.id === exitQ.msgId && (
                  <ExitQuestionCard
                    lang={exitQ.lang}
                    onDone={(thanks) => { setExitQ({ lang: exitQ.lang, msgId: "__done__" }); if (thanks) setChatToast({ message: thanks, type: "info" }); }}
                  />
                )}</SideSlot>

                {/* #214 ④ One-time line — under its reply, never inside one; only while that reply is the last */}
                <SideSlot name="feelingHint" panelOpen={sidebarOpen} menu boxed>{feelingHint && activeThread?.messages?.[activeThread.messages.length - 1]?.id === feelingHint.msgId && (
                  <p dir={isRtlLang(feelingHint.lang) ? "rtl" : "ltr"} className="animate-fade-in px-1 ps-10 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400" role="note">
                    {getDifferentStrings(feelingHint.lang).hint}
                  </p>
                )}</SideSlot>

                {/* #196 "Share Imotara" — one quiet line under its reply, only while that reply is the last */}
                <SideSlot name="shareLine" panelOpen={sidebarOpen} menu boxed>{shareLine && activeThread?.messages?.[activeThread.messages.length - 1]?.id === shareLine.msgId && (() => {
                  const sc = shareCopy(shareLine.lang);
                  return (
                    <div dir={sc.dir} lang={sc.lang} className="animate-fade-in flex flex-wrap items-center gap-x-2 gap-y-1 px-1 ps-10 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400" role="note">
                      <span>{sc.line}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          tallyFunnel("share_click");
                          const r = await shareImotara(sc.lang);
                          if (r === "copied") setChatToast({ message: sc.copied, type: "info" });
                        }}
                        className="font-medium text-indigo-500 hover:underline dark:text-indigo-300"
                      >
                        {sc.button}
                      </button>
                      <button type="button" onClick={() => setShareLine({ lang: shareLine.lang, msgId: "__done__" })} aria-label="Dismiss" className="rounded px-1 text-zinc-400 hover:text-zinc-200">×</button>
                    </div>
                  );
                })()}</SideSlot>

                {/* #9: Typing indicator — shows while Imotara is composing a reply */}
                {analyzing && !pendingUndo && (
                  <div className="flex justify-start ps-1">
                    <div className="im-inline-card rounded-2xl border border-indigo-400/30 bg-gradient-to-br from-slate-900/80 to-indigo-950/80 px-4 py-3 text-sm backdrop-blur-md max-w-[80%]">
                      {streamingReply ? (
                        <span className="text-zinc-200 leading-relaxed whitespace-pre-wrap">
                          {streamingReply}
                          <span className="inline-block w-0.5 h-3.5 ms-0.5 bg-indigo-400 animate-pulse align-middle" />
                        </span>
                      ) : (() => {
                        const tSpeed = typeof localStorage !== "undefined" ? (localStorage.getItem("imotara.typing.speed.v1") ?? "normal") : "normal";
                        const tDur = tSpeed === "slow" ? "1.6s" : tSpeed === "fast" ? "0.5s" : "1s";
                        const tDelays = tSpeed === "slow" ? ["0ms", "240ms", "480ms"] : tSpeed === "fast" ? ["0ms", "80ms", "160ms"] : ["0ms", "150ms", "300ms"];
                        return (
                          <span className="inline-flex items-center gap-1 text-zinc-400">
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400/70" style={{ animationDuration: tDur, animationDelay: tDelays[0] }} />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-400/70" style={{ animationDuration: tDur, animationDelay: tDelays[1] }} />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400/70" style={{ animationDuration: tDur, animationDelay: tDelays[2] }} />
                            {/* #371 (owner 01 Jan 2027, look A): the step in words, next to the dots (their speed setting kept) */}
                            {replyStep && <span role="status" aria-live="polite" data-testid="chat-reply-status" className="ms-2 text-[12.5px] text-indigo-200">{replyStep}</span>}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          </div>{/* end emotion-ambient wrapper */}

          {/* Mood glimpse — local emotion hint from latest user message */}
          <SideSlot name="moodGlimpse" panelOpen={sidebarOpen}>{activeCard === "moodGlimpse" && latestMoodHint && (
            <div {...capsuleHold("moodGlimpse")} className="mx-auto mb-1 max-w-3xl rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 backdrop-blur-md">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500" lang={latestMoodHint.lang} dir={crisisBannerDir(latestMoodHint.lang)}>{latestMoodHint.label}</p>
                <div className="relative">
                  <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "moodGlimpse" ? null : "moodGlimpse"); }} className="text-zinc-600 hover:text-zinc-400 transition p-0.5" aria-label="More options">
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                  {openCapsuleMenu === "moodGlimpse" && (
                    <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => { setMoodGlimpseEnabled(false); try { localStorage.setItem(MOOD_GLIMPSE_KEY, "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                      <button type="button" onClick={() => { setMoodGlimpseDismissedSession(true); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                      <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed" lang={latestMoodHint.lang} dir={crisisBannerDir(latestMoodHint.lang)}>{latestMoodHint.text}</p>
            </div>
          )}</SideSlot>

          {/* #6: Weekly mood recap banner */}
          <SideSlot name="weeklyRecap" panelOpen={sidebarOpen}>{activeTier2Banner === "weeklyRecap" && weeklyRecap && (
            <div {...capsuleHold("weeklyRecap")} className="mx-auto mb-1 flex max-w-3xl items-start justify-between gap-3 rounded-2xl border border-indigo-400/20 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200">
              <span>{weeklyRecap}</span>
              <div className="flex shrink-0 items-center gap-2">
                <a href="/grow" className="font-semibold underline underline-offset-2 hover:text-indigo-100 transition">
                  Reflect →
                </a>
                <div className="relative">
                  <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "weeklyRecap" ? null : "weeklyRecap"); }} className="opacity-50 hover:opacity-100 transition" aria-label="More options">
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                  {openCapsuleMenu === "weeklyRecap" && (
                    <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => { setWeeklyRecapSettingEnabled(false); try { localStorage.setItem("imotara.weekly.recap.enabled.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                      <button type="button" onClick={() => { setWeeklyRecapDismissed(true); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                      <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}</SideSlot>

          {/* #4: Crisis intervention banner — localized + geo-aware */}
          {crisisCard && (() => {
            // Language resolved once in `crisisCard` (shared with the #105 report).
            const bannerLang = crisisCard.lang;
            const txt = CRISIS_BANNER_BY_LANG[bannerLang] ?? CRISIS_BANNER_BY_LANG.en;
            // ⚠️ getCrisisResourcesForCountry never returns null and never
            // returns an empty `primary`, so this line always exists. That is
            // asserted in crisisResourcesNeverLeaveSomeoneWithNothing.test.ts.
            const primaryLine = crisisCountryResources.primary[0];
            return (
              <div
                dir={crisisBannerDir(bannerLang)}
                lang={bannerLang}
                className={`mx-auto mb-1 max-w-3xl rounded-2xl border px-4 py-3 text-sm ${
                crisisTier === 2
                  ? "border-rose-400/40 bg-rose-500/10 text-rose-200"
                  : "border-amber-400/30 bg-amber-500/10 text-amber-200"
              }`}>
                <p>
                  {crisisTier === 2 ? txt.tier2 : txt.tier1}
                  {/* #222: no space after Japanese / Chinese commas (、，) — a space there reads as a typo */}
                  {/[、，]$/.test(crisisTier === 2 ? txt.tier2 : txt.tier1) ? "" : " "}
                  {/* 🔴 A directory line (findahelpline.com, used for every
                      country without its own numbers) carries a `url`, and a
                      `tel:` built from it dials nothing. Never collapse these
                      two branches back into one.
                      ⚠️ Its visible text stays `txt.link` — the TRANSLATED
                      phrase — because "Find a Helpline" in English inside a
                      Bengali banner would be a step backwards from what this
                      branch already showed. */}
                  {primaryLine.url ? (
                    <a
                      href={primaryLine.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      {txt.link}
                    </a>
                  ) : (
                    <a
                      href={`tel:${primaryLine.contact.replace(/[^\d+]/g, "")}`}
                      // #222: isolate "Samaritans (116 123)" so an Arabic / Hebrew / Urdu card keeps the name,
                      // number and brackets in order (unisolated, the number and full stop drifted)
                      dir="auto"
                      className="font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      {primaryLine.label} ({primaryLine.contact})
                    </a>
                  )}
                  {/* #222 (29 Nov 2026): these closing words were ENGLISH in all 22 languages, and a link line
                      read "…support is available 24/7 can help." — now from the same language entry. */}
                  {crisisTier === 2 ? txt.stillHere : primaryLine.url ? txt.end : txt.canHelp}
                </p>
              </div>
            );
          })()}

          {/* #18: Undo toast with countdown drain bar */}
          {/* V-4: Voice confirmation banner */}
          {pendingVoiceTranscript && (
            <div className="mx-auto mb-1 max-w-3xl rounded-2xl border border-sky-400/30 bg-sky-500/10 text-xs text-sky-200 px-4 py-2.5">
              <p className="mb-2 font-medium text-sky-300">Use this transcription?</p>
              <p className="mb-2 italic text-sky-900 dark:text-sky-100 leading-5">&ldquo;{pendingVoiceTranscript}&rdquo;</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => { setDraft((prev) => prev.trim() ? `${prev} ${pendingVoiceTranscript}` : pendingVoiceTranscript!); setPendingVoiceTranscript(null); }}
                  className="font-semibold underline underline-offset-2 hover:text-sky-100 transition">Use</button>
                <button type="button" onClick={() => setPendingVoiceTranscript(null)}
                  className="opacity-60 hover:opacity-100 transition">Discard</button>
              </div>
            </div>
          )}

          {pendingUndo && (
            <div className="mx-auto mb-1 max-w-3xl overflow-hidden rounded-2xl border border-amber-400/30 bg-amber-500/10 text-xs text-amber-200">
              {/* Draining progress bar */}
              <div className="h-0.5 w-full bg-amber-900/40">
                <div className="h-0.5 bg-amber-400/70 animate-undo-drain" />
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2">
                <span>Sending in a moment…</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="font-semibold underline underline-offset-2 hover:text-amber-100 transition"
                  >
                    Undo
                  </button>
                  <div className="relative">
                    <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "messageUndo" ? null : "messageUndo"); }} className="opacity-50 hover:opacity-100 transition p-0.5" aria-label="More options">
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                    {openCapsuleMenu === "messageUndo" && (
                      <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => { setUndoSettingEnabled(false); try { localStorage.setItem("imotara.undo.enabled.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                        <button type="button" onClick={() => { setPendingUndo(null); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                        <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* COMPOSER */}
          <div className="border-t border-white/10 px-3 pb-1 pt-1 sm:px-4">
            {/* P3/P5 — Companion Insight Card */}
            <SideSlot name="companionInsight" panelOpen={sidebarOpen} menu>{activeCard === "companionInsight" && companionInsight && (
              <div className="mx-auto max-w-3xl">
                <CompanionInsightCard
                  variant={companionInsight.variant}
                  title={companionInsight.title}
                  body={companionInsight.body}
                  onDismiss={() => setCompanionInsight(null)}
                />
              </div>
            )}</SideSlot>

            {/* P1 — Open Loop Card */}
            <SideSlot name="openLoop" panelOpen={sidebarOpen} menu>{activeCard === "openLoop" && activeOpenLoop && (
              <div className="mx-auto max-w-3xl">
                <OpenLoopCard
                  loop={activeOpenLoop}
                  lang={voiceStatusLang}
                  onExplore={() => {
                    // the person's own first line, in their language (was an English companion line)
                    const seed = fillCapsule(capsuleUi.loopSeed, { theme: capsuleThemeName(voiceStatusLang, activeOpenLoop.themeKey, activeOpenLoop.themeName) });
                    const prompt = seed.charAt(0).toLocaleUpperCase() + seed.slice(1);
                    dismissLoop(activeOpenLoop.id);
                    setActiveOpenLoop(null);
                    setUnsentLetterSetup(null);
                    newThread();
                    setDraft(prompt);
                  }}
                  onDefer={() => {
                    deferLoop(activeOpenLoop.id);
                    setActiveOpenLoop(null);
                  }}
                  onDismiss={() => {
                    dismissLoop(activeOpenLoop.id);
                    setActiveOpenLoop(null);
                  }}
                />
              </div>
            )}</SideSlot>

            {/* Feature discovery card — one per session, after 3+ user messages */}
            <SideSlot name="discovery" panelOpen={sidebarOpen} menu>{activeCard === "discovery" && discoveryCard && (
              <div dir={isRtlLang(voiceStatusLang) ? "rtl" : "ltr"} className="mx-auto mb-2 max-w-3xl flex items-center gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/8 px-3.5 py-2 text-xs text-indigo-200/80">
                <span className="shrink-0 text-base">
                  {discoveryCard === "trends" ? "📊" : discoveryCard === "companion" ? "✨" : discoveryCard === "unsent_letter" ? "✉️" : discoveryCard === "connect_translation" ? "🌐" : "📡"}
                </span>
                <span className="flex-1 leading-snug">
                  {discoveryCard === "trends" && capsuleUi.tipTrends}
                  {discoveryCard === "companion" && capsuleUi.tipCompanion}
                  {discoveryCard === "offline" && fillCapsule(capsuleUi.tipOffline, { name: companionDisplayName || "Imotara" })}
                  {discoveryCard === "unsent_letter" && capsuleUi.tipUnsentLetter}
                  {discoveryCard === "connect_translation" && capsuleUi.tipConnect}
                  {(discoveryCard === "trends" || discoveryCard === "companion") && (
                    <a
                      href={discoveryCard === "trends" ? "/history" : "/settings"}
                      onClick={dismissDiscoveryCard}
                      className="ms-1 font-semibold text-indigo-300 underline underline-offset-2 hover:text-indigo-200 transition"
                    >
                      {discoveryCard === "trends" ? capsuleUi.linkTrends : capsuleUi.linkSettings}
                    </a>
                  )}
                  {discoveryCard === "unsent_letter" && (
                    <button
                      type="button"
                      onClick={() => { dismissDiscoveryCard(); setUnsentLetterModalOpen(true); }}
                      className="ms-1 font-semibold text-indigo-300 underline underline-offset-2 hover:text-indigo-200 transition"
                    >
                      {capsuleUi.linkTryIt}
                    </button>
                  )}
                  {discoveryCard === "connect_translation" && (
                    <a
                      href="/connect"
                      onClick={dismissDiscoveryCard}
                      className="ms-1 font-semibold text-indigo-300 underline underline-offset-2 hover:text-indigo-200 transition"
                    >
                      {capsuleUi.linkConnect}
                    </a>
                  )}
                </span>
                <button
                  type="button"
                  onClick={dismissDiscoveryCard}
                  aria-label={capsuleUi.dismissTip}
                  className="shrink-0 text-zinc-500 hover:text-zinc-300 transition"
                >
                  ✕
                </button>
              </div>
            )}</SideSlot>

            {/* 🌿 #16 C: "Welcome back. Last time we talked about: <topic>." — a card, never part of a reply */}
            <SideSlot name="welcomeBack" panelOpen={sidebarOpen} menu>{welcomeBack && (() => {
              const w = welcomeBackText(preferredLang, welcomeBack.topic);
              const wb = welcomeBack;
              return (
                <div className="mx-auto mb-3 max-w-3xl rounded-2xl border border-violet-400/30 bg-violet-500/10 px-4 py-3 text-sm text-zinc-100" role="status">
                  {w.lines.map((l, i) => <p key={i} className={i === 0 ? "font-semibold" : "mt-0.5 text-zinc-200"}>{l}</p>)}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                      onClick={() => { tallyFunnel("welcome_pick"); if (threads.some((t) => t.id === wb.threadId)) setActiveId(wb.threadId); dismissWelcomeBack(wb); }}>
                      {w.pick}
                    </button>
                    <button type="button" className="rounded-xl border border-violet-400/40 px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-white/5"
                      onClick={() => { tallyFunnel("welcome_fresh"); newThread(); dismissWelcomeBack(wb); }}>
                      {w.fresh}
                    </button>
                  </div>
                </div>
              );
            })()}</SideSlot>

            {/* "Your last payment didn't go through" — only while a store subscription is in grace (6 Nov 2026) */}
            <BillingIssueBanner lang={preferredLang} />

            {/* Breathing widget — shown above composer when toggled */}
            {showBreathing && (
              <div className="mx-auto mb-3 max-w-3xl">
                <BreathingWidget onClose={() => setShowBreathing(false)} />
              </div>
            )}
            {/* #11: Sentiment seed chips — quick-tap mood hints for active conversations */}
            {/* Owner, 18 Dec 2026 ("a clean first screen"): starters only — before the first message of a conversation. */}
            {sentimentChipsEnabled && !sentimentChipsDismissedSession && activeThread && activeThread.messages.length > 0 && !activeThread.messages.some((m) => m.role === "user") && !draft.trim() && (
              <div {...capsuleHold("sentimentChips")} className="mx-auto mb-2 flex max-w-3xl flex-wrap items-center gap-1.5">
                {(SENTIMENT_SEEDS_BY_LANG[preferredLang] ?? SENTIMENT_SEEDS_BY_LANG.en).map((seed) => (
                  <button
                    key={seed}
                    type="button"
                    onClick={() => { setDraft(seed); setTimeout(() => composerRef.current?.focus(), 0); }}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
                  >
                    {seed}
                  </button>
                ))}
                <div className="relative ms-auto">
                  <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "sentimentChips" ? null : "sentimentChips"); }} className="text-zinc-600 hover:text-zinc-400 transition p-0.5" aria-label="More options">
                    <MoreVertical className="h-3 w-3" />
                  </button>
                  {openCapsuleMenu === "sentimentChips" && (
                    <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => { setSentimentChipsEnabled(false); try { localStorage.setItem("imotara.sentiment.chips.enabled.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                      <button type="button" onClick={() => { setSentimentChipsDismissedSession(true); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                      <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                    </div>
                  )}
                </div>
              </div>
            )}
            {draft.length > 800 && (
              <div className={`mx-auto mb-1 flex max-w-3xl justify-end text-[10px] font-semibold ${draft.length >= 2000 ? "text-red-500" : draft.length > 1800 ? "text-red-400" : "text-amber-400"}`}>
                {draft.length >= 2000 ? "2000 / 2000 — limit reached" : `${draft.length} / 2000${draft.length > 1800 ? " — approaching limit" : ""}`}
              </div>
            )}
            {/* "Just talk — … listens without judgment." line removed (owner, 18 Dec 2026: a clean first screen);
                the box's own first-time hint (placeholder) stays, and the starter chips do the rest. */}
            {/* UX-3 — contextual unsent-letter hint */}
            {showUnsentHint && unsentHintShow && (
              <div {...capsuleHold("unsentHint")} className="mx-auto mb-2 max-w-3xl flex items-center gap-3 animate-fade-in rounded-xl border border-violet-500/25 bg-violet-500/8 px-3.5 py-2 text-xs text-violet-200/85">
                <span className="shrink-0">✉️</span>
                <span className="flex-1 leading-snug">
                  Sounds like there&apos;s something you might want to say to someone.{" "}
                  <button
                    type="button"
                    onClick={() => { setShowUnsentHint(false); setUnsentLetterModalOpen(true); try { localStorage.setItem("imotara.unsent_letter.tried.v1", "1"); } catch {} }}
                    className="font-semibold text-violet-300 underline underline-offset-2 hover:text-violet-200 transition"
                  >
                    Try the Unsent Letter →
                  </button>
                </span>
                <div className="relative shrink-0">
                  <button type="button" onClick={(e) => { e.stopPropagation(); setOpenCapsuleMenu(p => p === "unsentHint" ? null : "unsentHint"); }} className="text-zinc-500 hover:text-zinc-300 transition p-0.5" aria-label="More options">
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                  {openCapsuleMenu === "unsentHint" && (
                    <div className="absolute end-0 top-full z-50 mt-1 min-w-[150px] rounded-xl border border-white/10 bg-zinc-900 py-1 shadow-xl im-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => { setUnsentHintShow(false); try { localStorage.setItem("imotara.unsent.hint.show.v1", "0"); } catch {} setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-rose-400 hover:bg-white/5 transition">Dismiss forever</button>
                      <button type="button" onClick={() => { setShowUnsentHint(false); setOpenCapsuleMenu(null); }} className="w-full px-3 py-2 text-start text-xs text-zinc-300 hover:bg-white/5 transition">Dismiss for now</button>
                      <button type="button" onClick={() => setOpenCapsuleMenu(null)} className="w-full px-3 py-2 text-start text-xs text-zinc-400 hover:bg-white/5 transition">Cancel</button>
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="mx-auto max-w-3xl">
              {/* Mobile-only secondary button row — shown above textarea on small screens
                  (#185: on every screen size in voice mode, where the text row is replaced) */}
              <div className={`mb-2 flex items-center gap-2 ${voicePanelShown ? "" : "sm:hidden"}`}>
                <button
                  type="button"
                  onClick={() => setShowBreathing((v) => !v)}
                  title="Breathing exercise"
                  aria-label={showBreathing ? "Close breathing exercise" : "Open breathing exercise"}
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition ${
                    showBreathing
                      ? "border-sky-400/50 bg-sky-500/20 text-sky-300"
                      : "border-white/15 bg-white/5 text-zinc-400"
                  }`}
                >
                  <Wind className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setUnsentLetterModalOpen(true)}
                  title="Write an unsent letter"
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition ${
                    unsentLetterSetup
                      ? "border-violet-500/50 bg-violet-500/15 text-violet-300"
                      : "border-white/15 bg-white/5 text-zinc-400"
                  }`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setGriefMode((v) => !v)}
                  title={griefMode ? "Exit Grief & Loss space" : "Open Grief & Loss space"}
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition ${
                    griefMode
                      ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
                      : "border-white/15 bg-white/5 text-zinc-400"
                  }`}
                >
                  <Heart className="h-4 w-4" />
                </button>
              </div>

              {/* 🔑 Asked once — which language will be spoken (owner, 29 Nov 2026). */}
              {askVoiceLang && (
                <div className="mb-2 rounded-2xl border border-white/10 bg-black/40 p-3" dir={isRtlLang(voiceUiLang) ? "rtl" : undefined}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="flex-1 text-sm font-medium text-zinc-100">{voiceUi.whichLang}</span>
                    <button type="button" onClick={() => setAskVoiceLang(false)} aria-label="Close" className="rounded-full p-1 text-zinc-400 hover:bg-white/10">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {LANG_NATIVE_NAMES.map((l) => (
                      <button key={l.code} type="button" onClick={() => pickVoiceLang(l.code)}
                        className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-zinc-100 hover:bg-white/10">
                        {l.name}
                      </button>
                    ))}
                    <button type="button" onClick={() => pickVoiceLang(null)}
                      className="rounded-full border border-white/10 px-3 py-1 text-sm text-zinc-400 hover:bg-white/10">
                      {voiceUi.mixedLang}
                    </button>
                  </div>
                </div>
              )}

              {/* Owner 18 Dec 2026: what the companion is doing right now — big, with a picture, in their language. */}
              {voiceStripShown && (
                <VoiceStatusStrip
                  phase={voicePhase}
                  strings={voiceStatusUi}
                  showGuide={voiceGuideOn || micNudge}
                  onHideGuide={() => { writeGuidance(false); setVoiceGuideOn(false); }}
                  onHideForNow={() => setVoiceStatusHiddenNow(true)}
                  onHideForever={() => { writeVoiceStatus(false); setVoiceStatusOn(false); }}
                  rtl={isRtlLang(voiceStatusLang)}
                />
              )}

              {/* 🎤 #185 Voice first — replaces the text row in voice mode (only while the box is empty). */}
              {voicePanelShown && (
                // One compact row (owner, 29 Nov 2026: give the messages the room): type · big mic · speaker.
                <div className="flex items-center justify-center gap-8" dir={isRtlLang(voiceUiLang) ? "rtl" : undefined}>
                  <button
                    type="button"
                    onClick={() => { if (isListening) toggleVoice(); chooseInputMode("type"); }}
                    aria-label={voiceUi.typeInstead}
                    title={voiceUi.typeInstead}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10"
                  >
                    <Keyboard className="h-4 w-4" />
                  </button>
                  <div className="flex flex-col items-center">
                    <button
                      type="button"
                      onClick={toggleVoice}
                      disabled={analyzing && !isListening}
                      aria-label={voiceStatus}
                      className={`inline-flex h-14 w-14 items-center justify-center rounded-full border shadow-lg transition disabled:opacity-50 ${
                        isListening
                          ? "border-rose-400/60 bg-rose-500/25 text-rose-200 animate-pulse"
                          : "im-cta-bg border-white/20 text-white hover:brightness-110"
                      }${micNudge && !isListening ? " ring-4 ring-sky-400/70 motion-safe:animate-pulse" : ""}`}
                      data-testid="voice-big-mic"
                    >
                      {isListening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
                    </button>
                    {/* Owner 18 Dec 2026: while the status capsule above is showing, this line would only repeat it —
                        it comes back when the person hides the capsule. */}
                    {!voiceStripShown && <span className="mt-1 text-[11px] text-zinc-300" aria-live="polite" data-testid="voice-mic-status">{voiceStatus}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={toggleVoiceReadAloud}
                    aria-pressed={voiceReadAloud}
                    aria-label={voiceReadAloud ? voiceUi.speakerOn : voiceUi.speakerOff}
                    title={voiceReadAloud ? voiceUi.speakerOn : voiceUi.speakerOff}
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition ${
                      voiceReadAloud ? "border-violet-400/40 bg-violet-500/15 text-violet-200" : "border-white/15 bg-white/5 text-zinc-400"
                    }`}
                  >
                    {voiceReadAloud ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                  </button>
                </div>
              )}
              {/* Voice conversation: their words as they are heard — so they can see it is listening. */}
              {/* Transcriber conversation: a sound bar shows it is hearing them. */}
              {voicePanelShown && isListening && !voiceSpeaking && !voiceTranscribing && !analyzing && (
                <div className="mx-auto mt-1 h-1 w-28 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                  <div ref={voiceLevelBarRef} className="h-full w-full origin-left rounded-full bg-rose-300/80 transition-transform duration-75" style={{ transform: "scaleX(0)" }} />
                </div>
              )}
              {voicePanelShown && isListening && voiceLiveText && (
                <p className="mx-auto mt-1 max-w-md text-center text-sm text-zinc-100 line-clamp-3" dir="auto" aria-live="polite">
                  {voiceLiveText}
                </p>
              )}

              {/* Main composer row — textarea + desktop secondary buttons + send */}
              {!voicePanelShown && (
              <div className="flex items-end gap-2">
                <div className="relative flex-1">
                  <textarea
                    ref={composerRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder={composerHint}
                    aria-label={`Message ${companionDisplayName || "Imotara"}`}
                    suppressHydrationWarning
                    rows={1}
                    className="max-h-[200px] w-full resize-none rounded-2xl border border-white/15 bg-black/40 py-3 ps-4 pe-12 placeholder:truncate text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-indigo-400/70 focus:ring-1 focus:ring-indigo-500/60"
                  />
                  {/* Mic INSIDE the box (owner, 29 Nov 2026, layout A): it fills the box — speak, then edit. */}
                  {mounted && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) && (
                    <button
                      type="button"
                      onClick={toggleVoice}
                      title={isListening ? "Stop listening" : handsfree ? "Speak — will send automatically" : "Speak your message"}
                      aria-label={isListening ? "Stop voice input" : "Start voice input"}
                      className={`absolute bottom-1.5 end-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                        isListening
                          ? "bg-rose-500/20 text-rose-300 animate-pulse"
                          : handsfree
                            ? "bg-violet-500/20 text-violet-300 hover:bg-violet-500/30"
                            : "text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
                      }`}
                    >
                      {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </button>
                  )}
                </div>
                {/* Desktop-only: secondary buttons inline in composer row */}
                <button
                  type="button"
                  onClick={() => setShowBreathing((v) => !v)}
                  title="Breathing exercise"
                  aria-label={showBreathing ? "Close breathing exercise" : "Open breathing exercise"}
                  className={`hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-2xl border transition ${
                    showBreathing
                      ? "border-sky-400/50 bg-sky-500/20 text-sky-300"
                      : "border-white/15 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
                  }`}
                >
                  <Wind className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setUnsentLetterModalOpen(true)}
                  title="Write an unsent letter"
                  className={`hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-2xl border transition ${
                    unsentLetterSetup
                      ? "border-violet-500/50 bg-violet-500/15 text-violet-300"
                      : "border-white/15 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
                  }`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setGriefMode((v) => !v)}
                  title={griefMode ? "Exit Grief & Loss space" : "Open Grief & Loss space"}
                  className={`hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-2xl border transition ${
                    griefMode
                      ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
                      : "border-white/15 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
                  }`}
                >
                  <Heart className="h-4 w-4" />
                </button>
                {/* ONE round button (layout A, owner 29 Nov 2026): while the box is EMPTY in typing mode it is "talk
                    out loud" — switches to voice mode (waveform); with text it is Send (arrow). */}
                {mounted && speechSupported && inputMode === "type" && !draft.trim() && !isListening ? (
                  <button
                    onClick={() => chooseInputMode("voice")}
                    aria-label={voiceUi.useVoice}
                    title={voiceUi.useVoice}
                    className="im-cta-bg inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 text-white shadow-lg transition hover:brightness-110"
                    type="button"
                  >
                    <AudioLines className="h-5 w-5" />
                  </button>
                ) : (
                  <button
                    onClick={() => sendMessage()}
                    disabled={analyzing || !draft.trim() || streamingReply.length > 0}
                    aria-label="Send"
                    title="Send"
                    className="im-cta-bg inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
                    type="button"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </div>
              )}
            </div>
            <TokenChatLine status={tokenStatus} />
            {/* Crisis note — and who is replying. 🔑 Owner, 30 Oct 2026: Imotara is
                positioned as a "private companion" (the old wording is retired), so this
                line is where a reader learns that no person writes the replies. */}
            <p className="mx-auto mt-1.5 max-w-3xl text-center text-[10px] text-zinc-600">
              If you&apos;re in crisis or need immediate help, please reach out to a{" "}
              <a
                href="https://findahelpline.com"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-zinc-400"
              >
                crisis helpline
              </a>
              . Imotara is a reflection companion, not a substitute for professional support.
            </p>
          </div>
        </main>
      </div>

      {/* P4 — Unsent Letter modal */}
      <UnsentLetterModal
        visible={unsentLetterModalOpen}
        onStart={(setup) => {
          setUnsentLetterSetup(setup);
          setUnsentLetterModalOpen(false);
          newThread();
          setDraft(`Dear ${setup.recipientName},\n\n`);
        }}
        onCancel={() => setUnsentLetterModalOpen(false)}
      />
    </CapsuleHubContext.Provider>
  );
}

const STARTER_CHIPS = [
  "I'm feeling a bit overwhelmed today.",
  "Something good happened and I want to share it.",
  "I'm not sure how I feel right now.",
  "I've been anxious lately and can't pinpoint why.",
  "I had a tough conversation with someone I care about.",
];

// #17: Mood check-in options — per language
type MoodOption = { emoji: string; label: string; starter: string };

const MOOD_OPTIONS_BY_LANG: Record<string, MoodOption[]> = {
  en: [
    { emoji: "😊", label: "Good",       starter: "I'm feeling pretty good today." },
    { emoji: "😔", label: "Sad",        starter: "I've been feeling sad and I'm not sure why." },
    { emoji: "😰", label: "Stressed",   starter: "I've been feeling really stressed lately." },
    { emoji: "😤", label: "Frustrated", starter: "I'm frustrated and I need to let it out." },
    { emoji: "😟", label: "Anxious",    starter: "I've been feeling anxious and worried." },
    { emoji: "🌧️", label: "Lonely",     starter: "I feel kind of lonely right now." },
  ],
  hi: [
    { emoji: "😊", label: "अच्छा",      starter: "आज मैं काफी अच्छा/अच्छी महसूस कर रहा/रही हूँ।" },
    { emoji: "😔", label: "उदास",       starter: "पता नहीं क्यों, लेकिन आज मन उदास है।" },
    { emoji: "😰", label: "तनाव",       starter: "कुछ समय से बहुत तनाव में हूँ।" },
    { emoji: "😤", label: "गुस्सा",     starter: "बहुत गुस्सा है, बाहर निकालना है।" },
    { emoji: "😟", label: "चिंता",      starter: "काफी परेशान और चिंतित हूँ।" },
    { emoji: "🌧️", label: "अकेलापन",  starter: "अभी काफी अकेलापन महसूस हो रहा है।" },
  ],
  mr: [
    { emoji: "😊", label: "बरं",        starter: "आज मला खूप बरं वाटतंय।" },
    { emoji: "😔", label: "उदास",       starter: "का कोणास ठाऊक, मन उदास आहे।" },
    { emoji: "😰", label: "ताण",        starter: "बऱ्याच दिवसांपासून खूप ताण आहे।" },
    { emoji: "😤", label: "राग",        starter: "खूप राग आलाय, बोलायचंय।" },
    { emoji: "😟", label: "काळजी",     starter: "खूप काळजी वाटतेय।" },
    { emoji: "🌧️", label: "एकटं",      starter: "आत्ता खूप एकटं वाटतंय।" },
  ],
  bn: [
    { emoji: "😊", label: "ভালো",       starter: "আজ বেশ ভালো লাগছে।" },
    { emoji: "😔", label: "মন খারাপ",  starter: "কেন জানি না, মন খারাপ।" },
    { emoji: "😰", label: "চাপ",        starter: "অনেকদিন ধরে খুব চাপে আছি।" },
    { emoji: "😤", label: "রাগ",        starter: "রাগ জমে আছে, বলতে চাই।" },
    { emoji: "😟", label: "উদ্বেগ",    starter: "অনেক উদ্বিগ্ন আছি।" },
    { emoji: "🌧️", label: "একা",        starter: "এখন খুব একা একা লাগছে।" },
  ],
  ta: [
    { emoji: "😊", label: "நலம்",      starter: "இன்று நன்றாக உணர்கிறேன்।" },
    { emoji: "😔", label: "சோர்வு",    starter: "ஏனோ மனம் சோர்வாக இருக்கிறது।" },
    { emoji: "😰", label: "அழுத்தம்", starter: "சில நாட்களாக மிகவும் மன அழுத்தமாக இருக்கிறது।" },
    { emoji: "😤", label: "கோபம்",     starter: "மிகவும் கோபமாக இருக்கிறது, சொல்ல வேண்டும்।" },
    { emoji: "😟", label: "கவலை",     starter: "மிகவும் கவலையாகவும் பதட்டமாகவும் இருக்கிறேன்।" },
    { emoji: "🌧️", label: "தனிமை",   starter: "இப்போது மிகவும் தனிமையாக உணர்கிறேன்।" },
  ],
  te: [
    { emoji: "😊", label: "బాగుంది",  starter: "ఈరోజు చాలా బాగుంది అనిపిస్తోంది।" },
    { emoji: "😔", label: "విచారం",   starter: "ఎందుకో మనసు నిరాశగా ఉంది।" },
    { emoji: "😰", label: "ఒత్తిడి",  starter: "చాలా రోజులుగా చాలా ఒత్తిడిగా ఉంది।" },
    { emoji: "😤", label: "కోపం",     starter: "చాలా కోపంగా ఉంది, చెప్పాలని ఉంది।" },
    { emoji: "😟", label: "ఆందోళన",  starter: "చాలా ఆందోళనగా ఉంది।" },
    { emoji: "🌧️", label: "ఒంటరి",   starter: "ఇప్పుడు చాలా ఒంటరిగా అనిపిస్తోంది।" },
  ],
  kn: [
    { emoji: "😊", label: "ಚೆನ್ನಾಗಿದೆ", starter: "ಇಂದು ತುಂಬಾ ಚೆನ್ನಾಗಿ ಅನಿಸುತ್ತಿದೆ." },
    { emoji: "😔", label: "ದುಃಖ",       starter: "ಯಾಕೋ ಮನಸ್ಸು ನಿರಾಶವಾಗಿದೆ." },
    { emoji: "😰", label: "ಒತ್ತಡ",      starter: "ಕೆಲವು ದಿನಗಳಿಂದ ತುಂಬಾ ಒತ್ತಡ ಇದೆ." },
    { emoji: "😤", label: "ಕೋಪ",        starter: "ತುಂಬಾ ಕೋಪ ಬಂದಿದೆ, ಹೇಳಬೇಕು." },
    { emoji: "😟", label: "ಆತಂಕ",      starter: "ತುಂಬಾ ಆತಂಕ ಆಗುತ್ತಿದೆ." },
    { emoji: "🌧️", label: "ಒಂಟಿ",       starter: "ಈಗ ತುಂಬಾ ಒಂಟಿ ಅನಿಸುತ್ತಿದೆ." },
  ],
  ml: [
    { emoji: "😊", label: "നന്നായി",   starter: "ഇന്ന് വളരെ നന്നായി തോന്നുന്നു." },
    { emoji: "😔", label: "സങ്കടം",    starter: "എന്തുകൊണ്ടോ മനസ്സ് വിഷമത്തിലാണ്." },
    { emoji: "😰", label: "സമ്മർദ്ദം", starter: "കുറച്ച് ദിവസമായി വളരെ സമ്മർദ്ദം ഉണ്ട്." },
    { emoji: "😤", label: "ദേഷ്യം",    starter: "വളരെ ദേഷ്യം ഉണ്ട്, പറയണം." },
    { emoji: "😟", label: "ഉത്കണ്ഠ",  starter: "വളരെ ഉത്കണ്ഠ തോന്നുന്നു." },
    { emoji: "🌧️", label: "ഒറ്റപ്പെടൽ", starter: "ഇപ്പോൾ വളരെ ഒറ്റയ്ക്ക് തോന്നുന്നു." },
  ],
  gu: [
    { emoji: "😊", label: "સારું",     starter: "આજ ઘણું સારું લાગે છે." },
    { emoji: "😔", label: "ઉદાસ",      starter: "કેમ ખબર નહીં, મન ઉદાસ છે." },
    { emoji: "😰", label: "તણાવ",      starter: "ઘણા દિવસોથી ખૂબ તણાવ છે." },
    { emoji: "😤", label: "ગુસ્સો",    starter: "ખૂબ ગુસ્સો આવ્યો છે, કહેવું છે." },
    { emoji: "😟", label: "ચિંતા",     starter: "ઘણી ચિંતા થઈ રહી છે." },
    { emoji: "🌧️", label: "એકલાપણું", starter: "અત્યારે ઘણું એકલું લાગે છે." },
  ],
  pa: [
    { emoji: "😊", label: "ਚੰਗਾ",      starter: "ਅੱਜ ਬਹੁਤ ਚੰਗਾ ਲੱਗ ਰਿਹਾ ਹੈ।" },
    { emoji: "😔", label: "ਉਦਾਸ",      starter: "ਪਤਾ ਨਹੀਂ ਕਿਉਂ, ਮਨ ਉਦਾਸ ਹੈ।" },
    { emoji: "😰", label: "ਤਣਾਅ",      starter: "ਕੁਝ ਦਿਨਾਂ ਤੋਂ ਬਹੁਤ ਤਣਾਅ ਵਿੱਚ ਹਾਂ।" },
    { emoji: "😤", label: "ਗੁੱਸਾ",     starter: "ਬਹੁਤ ਗੁੱਸਾ ਹੈ, ਬਾਹਰ ਕੱਢਣਾ ਹੈ।" },
    { emoji: "😟", label: "ਚਿੰਤਾ",     starter: "ਬਹੁਤ ਚਿੰਤਾ ਹੋ ਰਹੀ ਹੈ।" },
    { emoji: "🌧️", label: "ਇਕੱਲਾਪਣ", starter: "ਹੁਣ ਬਹੁਤ ਇਕੱਲਾਪਣ ਮਹਿਸੂਸ ਹੋ ਰਿਹਾ ਹੈ।" },
  ],
  or: [
    { emoji: "😊", label: "ଭଲ",        starter: "ଆଜି ବେଶ ଭଲ ଲାଗୁଛି।" },
    { emoji: "😔", label: "ଦୁଃଖ",      starter: "କାହିଁକି ଜାଣି ନାହିଁ, ମନ ଖରାପ ଅଛି।" },
    { emoji: "😰", label: "ଚାପ",       starter: "କିଛି ଦିନ ଧରି ଖୁବ ଚାପ ଅନୁଭବ ହେଉଛି।" },
    { emoji: "😤", label: "ରାଗ",       starter: "ଖୁବ ରାଗ ହେଉଛି, ବାହାର କରିବାକୁ ଚାହୁଁଛି।" },
    { emoji: "😟", label: "ଚିନ୍ତା",   starter: "ଖୁବ ଚିନ୍ତା ଲାଗୁଛି।" },
    { emoji: "🌧️", label: "ଏକୁଟିଆ",   starter: "ଏବେ ଖୁବ ଏକୁଟିଆ ଲାଗୁଛି।" },
  ],
  he: [
    { emoji: "😊", label: "טוב",       starter: "אני מרגיש/ה די טוב היום." },
    { emoji: "😔", label: "עצוב",      starter: "לא יודע/ת למה, אבל אני מרגיש/ה עצוב/ה." },
    { emoji: "😟", label: "חרד",       starter: "אני מרגיש/ה חרדה וחשש." },
    { emoji: "😤", label: "כועס",      starter: "אני כועס/ת ורוצה לשחרר את זה." },
    { emoji: "😵", label: "מבולבל",    starter: "אני מבולבל/ת ולא יודע/ת מה לעשות." },
    { emoji: "😶", label: "קהה",       starter: "אני מרגיש/ה קהות, בלי רגשות." },
  ],
  ar: [
    { emoji: "😊", label: "بخير",      starter: "أشعر بخير اليوم نسبياً." },
    { emoji: "😔", label: "حزين",      starter: "لا أعرف لماذا، لكنني أشعر بالحزن." },
    { emoji: "😟", label: "قلق",       starter: "أشعر بالقلق والتوتر." },
    { emoji: "😤", label: "غاضب",      starter: "أنا غاضب/ة وأريد أن أعبر عن ذلك." },
    { emoji: "😵", label: "مرتبك",     starter: "أنا مرتبك/ة ولا أعرف ماذا أفعل." },
    { emoji: "😶", label: "خدر",       starter: "أشعر بالخدر، بدون مشاعر." },
  ],
  de: [
    { emoji: "😊", label: "Gut",       starter: "Heute fühle ich mich eigentlich ganz gut." },
    { emoji: "😔", label: "Traurig",   starter: "Ich weiß nicht warum, aber ich bin traurig." },
    { emoji: "😟", label: "Ängstlich", starter: "Ich fühle mich ängstlich und besorgt." },
    { emoji: "😤", label: "Wütend",    starter: "Ich bin wütend und muss das rauslassen." },
    { emoji: "😵", label: "Verwirrt",  starter: "Ich bin verwirrt und weiß nicht, was ich tun soll." },
    { emoji: "😶", label: "Gefühllos", starter: "Ich fühle mich gefühllos, wie betäubt." },
  ],
  ja: [
    { emoji: "😊", label: "元気",   starter: "今日は気分がいいです。" },
    { emoji: "😔", label: "悲しい", starter: "なぜか悲しい気持ちです。" },
    { emoji: "😰", label: "不安",   starter: "不安で落ち着かない気持ちです。" },
    { emoji: "😤", label: "怒り",   starter: "今、怒りを感じています。" },
    { emoji: "😕", label: "混乱",   starter: "頭が混乱していて、どうしたらいいかわかりません。" },
    { emoji: "😶", label: "無感覚", starter: "何も感じられない状態です。" },
  ],
  // #48 (27 Nov 2026): these 7 showed the mood check-in in English. Gender-neutral wording.
  es: [
    { emoji: "😊", label: "Bien",        starter: "Hoy me siento bastante bien." },
    { emoji: "😔", label: "Triste",      starter: "Me he sentido triste y no sé muy bien por qué." },
    { emoji: "😰", label: "Estrés",      starter: "Últimamente tengo mucho estrés." },
    { emoji: "😤", label: "Frustración", starter: "Tengo mucha frustración y necesito sacarla." },
    { emoji: "😟", label: "Ansiedad",    starter: "He sentido mucha ansiedad y preocupación." },
    { emoji: "🌧️", label: "Soledad",     starter: "Ahora mismo siento un poco de soledad." },
  ],
  fr: [
    { emoji: "😊", label: "Bien",        starter: "Je me sens plutôt bien aujourd'hui." },
    { emoji: "😔", label: "Triste",      starter: "Je me sens triste et je ne sais pas trop pourquoi." },
    { emoji: "😰", label: "Stress",      starter: "Je ressens beaucoup de stress ces derniers temps." },
    { emoji: "😤", label: "Frustration", starter: "J'ai de la frustration et j'ai besoin de la laisser sortir." },
    { emoji: "😟", label: "Anxiété",     starter: "Je ressens de l'anxiété et de l'inquiétude." },
    { emoji: "🌧️", label: "Solitude",    starter: "Je ressens un peu de solitude en ce moment." },
  ],
  pt: [
    { emoji: "😊", label: "Bem",         starter: "Hoje estou me sentindo muito bem." },
    { emoji: "😔", label: "Triste",      starter: "Tenho me sentido triste e não sei bem por quê." },
    { emoji: "😰", label: "Estresse",    starter: "Ando com muito estresse ultimamente." },
    { emoji: "😤", label: "Frustração",  starter: "Estou com muita frustração e preciso desabafar." },
    { emoji: "😟", label: "Ansiedade",   starter: "Tenho sentido ansiedade e preocupação." },
    { emoji: "🌧️", label: "Solidão",     starter: "Estou sentindo um pouco de solidão agora." },
  ],
  ru: [
    { emoji: "😊", label: "Хорошо",      starter: "Сегодня мне довольно хорошо." },
    { emoji: "😔", label: "Грустно",     starter: "Мне грустно, и я не совсем понимаю почему." },
    { emoji: "😰", label: "Стресс",      starter: "В последнее время у меня много стресса." },
    { emoji: "😤", label: "Злость",      starter: "Меня всё злит, хочу выговориться." },
    { emoji: "😟", label: "Тревога",     starter: "Мне тревожно, и я переживаю." },
    { emoji: "🌧️", label: "Одиноко",     starter: "Мне сейчас немного одиноко." },
  ],
  id: [
    { emoji: "😊", label: "Baik",        starter: "Hari ini aku merasa cukup baik." },
    { emoji: "😔", label: "Sedih",       starter: "Aku merasa sedih dan nggak tahu kenapa." },
    { emoji: "😰", label: "Stres",       starter: "Belakangan ini aku stres banget." },
    { emoji: "😤", label: "Kesal",       starter: "Aku kesal dan butuh melampiaskannya." },
    { emoji: "😟", label: "Cemas",       starter: "Aku merasa cemas dan khawatir." },
    { emoji: "🌧️", label: "Kesepian",    starter: "Aku merasa agak kesepian sekarang." },
  ],
  ur: [
    { emoji: "😊", label: "اچھا",        starter: "آج دل کافی اچھا ہے۔" },
    { emoji: "😔", label: "اداس",        starter: "پتا نہیں کیوں، مگر آج دل اداس ہے۔" },
    { emoji: "😰", label: "تناؤ",        starter: "کچھ عرصے سے بہت تناؤ ہے۔" },
    { emoji: "😤", label: "غصہ",         starter: "بہت غصہ ہے، باہر نکالنا ہے۔" },
    { emoji: "😟", label: "فکر",         starter: "کافی پریشانی اور فکر ہے۔" },
    { emoji: "🌧️", label: "تنہائی",      starter: "ابھی کافی تنہائی محسوس ہو رہی ہے۔" },
  ],
  zh: [
    { emoji: "😊", label: "不错",        starter: "我今天感觉还不错。" },
    { emoji: "😔", label: "难过",        starter: "我最近有点难过，也说不清为什么。" },
    { emoji: "😰", label: "压力",        starter: "最近压力真的很大。" },
    { emoji: "😤", label: "烦躁",        starter: "我很烦躁，想发泄一下。" },
    { emoji: "😟", label: "焦虑",        starter: "我一直感到焦虑和担心。" },
    { emoji: "🌧️", label: "孤单",        starter: "我现在觉得有点孤单。" },
  ],
};

// How are you feeling — localised header
const MOOD_HEADING: Record<string, string> = {
  en: "How are you feeling?",
  hi: "तुम्हें कैसा महसूस हो रहा है?",
  mr: "तुम्हाला कसं वाटतंय?",
  bn: "তোমার কেমন লাগছে?",
  ta: "நீங்கள் எப்படி உணர்கிறீர்கள்?",
  te: "మీరు ఎలా అనిపిస్తున్నారు?",
  kn: "ನೀವು ಹೇಗೆ ಅನಿಸುತ್ತಿದ್ದೀರಿ?",
  ml: "നിങ്ങൾക്ക് എങ്ങനെ തോന്നുന്നു?",
  gu: "તમને કેવું લાગે છે?",
  pa: "ਤੁਸੀਂ ਕਿਵੇਂ ਮਹਿਸੂਸ ਕਰ ਰਹੇ ਹੋ?",
  or: "ତୁମେ କିପରି ଅନୁଭବ କରୁଛ?",
  he: "איך אתה מרגיש?",
  ar: "كيف تشعر؟",
  de: "Wie fühlst du dich?",
  ja: "今の気持ちは？",
};

const OR_TYPE_BELOW: Record<string, string> = {
  en: "or start typing below",
  hi: "या नीचे लिखना शुरू करो",
  mr: "किंवा खाली टाइप करा",
  bn: "অথবা নিচে লেখো",
  ta: "அல்லது கீழே தட்டச்சு செய்யுங்கள்",
  te: "లేదా క్రింద టైప్ చేయండి",
  kn: "ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ",
  ml: "അല്ലെങ്കിൽ താഴെ ടൈപ്പ് ചെയ്യൂ",
  gu: "અથવા નીચે ટાઇપ કરો",
  pa: "ਜਾਂ ਹੇਠਾਂ ਟਾਈਪ ਕਰੋ",
  or: "ଅଥବା ତଳେ ଟାଇପ୍ କର",
  he: "או התחל להקליד למטה",
  ar: "أو ابدأ الكتابة أدناه",
  de: "oder unten eintippen",
  ja: "または下に入力してください",
};

const GREETING_BY_LANG: Record<string, { morning: string; afternoon: string; evening: string; night: string }> = {
  en: { morning: "Good morning 🌅", afternoon: "Good afternoon ☀️", evening: "Good evening 🌙", night: "Still up? 🌟" },
  hi: { morning: "शुभ प्रभात 🌅", afternoon: "शुभ दोपहर ☀️", evening: "शुभ संध्या 🌙", night: "अभी भी जाग रहे हो? 🌟" },
  mr: { morning: "शुभ सकाळ 🌅", afternoon: "शुभ दुपार ☀️", evening: "शुभ संध्याकाळ 🌙", night: "अजूनही जागे आहात? 🌟" },
  bn: { morning: "শুভ সকাল 🌅", afternoon: "শুভ বিকেল ☀️", evening: "শুভ সন্ধ্যা 🌙", night: "এখনও জেগে? 🌟" },
  ta: { morning: "காலை வணக்கம் 🌅", afternoon: "மதிய வணக்கம் ☀️", evening: "மாலை வணக்கம் 🌙", night: "இன்னும் விழித்திருக்கிறீர்களா? 🌟" },
  te: { morning: "శుభోదయం 🌅", afternoon: "శుభ మధ్యాహ్నం ☀️", evening: "శుభ సాయంత్రం 🌙", night: "ఇంకా మేల్కొని ఉన్నారా? 🌟" },
  kn: { morning: "ಶುಭ ಬೆಳಿಗ್ಗೆ 🌅", afternoon: "ಶುಭ ಮಧ್ಯಾಹ್ನ ☀️", evening: "ಶುಭ ಸಂಜೆ 🌙", night: "ಇನ್ನೂ ಎಚ್ಚರವಾಗಿದ್ದೀರಾ? 🌟" },
  ml: { morning: "ശുഭ പ്രഭാതം 🌅", afternoon: "ശുഭ ഉച്ചക്ക് ☀️", evening: "ശുഭ സന്ധ്യ 🌙", night: "ഇനിയും ഉണർന്നിരിക്കുന്നോ? 🌟" },
  gu: { morning: "શુભ સવાર 🌅", afternoon: "શુભ બપોર ☀️", evening: "શુભ સાંજ 🌙", night: "હજી જાગો છો? 🌟" },
  pa: { morning: "ਸ਼ੁਭ ਸਵੇਰ 🌅", afternoon: "ਸ਼ੁਭ ਦੁਪਹਿਰ ☀️", evening: "ਸ਼ੁਭ ਸ਼ਾਮ 🌙", night: "ਅਜੇ ਵੀ ਜਾਗ ਰਹੇ ਹੋ? 🌟" },
  or: { morning: "ଶୁଭ ସକାଳ 🌅", afternoon: "ଶୁଭ ଅପରାହ୍ନ ☀️", evening: "ଶୁଭ ସନ୍ଧ୍ୟା 🌙", night: "ଏখনও ଜାଗ୍ରତ? 🌟" },
  he: { morning: "בוקר טוב 🌅", afternoon: "צהריים טובים ☀️", evening: "ערב טוב 🌙", night: "עוד ער? 🌟" },
  ar: { morning: "صباح الخير 🌅", afternoon: "مساء الخير ☀️", evening: "مساء النور 🌙", night: "لا تزال مستيقظاً؟ 🌟" },
  de: { morning: "Guten Morgen 🌅", afternoon: "Guten Tag ☀️", evening: "Guten Abend 🌙", night: "Noch wach? 🌟" },
  ja: { morning: "おはようございます 🌅", afternoon: "こんにちは ☀️", evening: "こんばんは 🌙", night: "まだ起きていますか？ 🌟" },
};

function getGreeting(lang: string): string {
  const h = new Date().getHours();
  const g = GREETING_BY_LANG[lang] ?? GREETING_BY_LANG.en;
  if (h >= 5 && h < 12) return g.morning;
  if (h >= 12 && h < 17) return g.afternoon;
  if (h >= 17 && h < 21) return g.evening;
  return g.night;
}

const INTAKE_DONE_KEY = "imotara.intake.done.v1";

const INTAKE_QUESTIONS = [
  { q: "How are you feeling right now?", chips: ["Overwhelmed", "Anxious", "Low", "Okay", "Good", "Just exploring"] },
  { q: "What brings you here today?", chips: ["Something happened", "Processing something hard", "Wanting support", "Just checking in", "Curiosity"] },
  { q: "What would feel most helpful?", chips: ["Someone to listen", "Gentle guidance", "Space to reflect", "Just being heard"] },
];

const DEPTH_COMPANION_LINE: Record<0 | 1 | 2 | 3, string> = {
  0: "I'm here with you. How are you feeling right now?",
  1: "We've been talking for a while now — I'm glad you're here. How are you today?",
  2: "It's been good walking alongside you lately. What's on your heart today?",
  3: "You know I'm always here. How are you carrying things today?",
};

function EmptyState({ onChipSelect, lang = "en", threads = [], skipIntake = false }: { onChipSelect: (text: string) => void; lang?: string; threads?: Array<{ messages: Array<{ role: string }> }>; skipIntake?: boolean }) {
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("");
  const [intakeStep, setIntakeStep] = useState<0 | 1 | 2 | 3>(0);
  const [intakeAnswers, setIntakeAnswers] = useState<[string, string, string]>(["", "", ""]);

  // A first conversation hears the warm welcome in the person's own language
  // (the depth lines are English and the level-0 one repeated the step card's
  // question) ⇒ lib/imotara/warmWelcome, the same words as the phone.
  // Set after mount, like the greeting: welcomeLang reads navigator.language,
  // which the server pre-render does not have.
  const depthLevel = getConversationDepth(threads).level;
  const [welcomeLine, setWelcomeLine] = useState("");
  const depthLine = depthLevel === 0 ? welcomeLine : DEPTH_COMPANION_LINE[depthLevel];

  useEffect(() => { setGreeting(getGreeting(lang)); setWelcomeLine(warmWelcomeBody(welcomeLang(lang))); }, [lang]);

  useEffect(() => {
    try {
      // #91: someone who already told us their mood on the home page goes
      // straight to the box — three more questions first is where people left.
      if (skipIntake) return;
      if (!localStorage.getItem(INTAKE_DONE_KEY)) setIntakeStep(1);
    } catch {}
  }, [skipIntake]);

  const moodOptions = MOOD_OPTIONS_BY_LANG[lang] ?? MOOD_OPTIONS_BY_LANG.en;
  const moodHeading = MOOD_HEADING[lang] ?? MOOD_HEADING.en;
  const orTypeLine = OR_TYPE_BELOW[lang] ?? OR_TYPE_BELOW.en;

  function pickMood(starter: string, emoji: string) {
    setSelectedMood(emoji);
    onChipSelect(starter);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mt-8 rounded-2xl border border-dashed border-white/20 bg-black/30 p-8 text-center text-zinc-200">
        {greeting && (
          <p className="mb-1 text-lg font-semibold text-zinc-100 animate-fade-in" suppressHydrationWarning>
            {greeting}
          </p>
        )}
        <p className="mt-1 text-sm text-zinc-300 italic">{depthLine}</p>

        {/* UX-1 — first-chat intake arc */}
        {intakeStep > 0 && intakeStep <= 3 ? (
          <div className="mt-5 animate-fade-in">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              Step {intakeStep} of 3
            </p>
            <p className="mb-4 text-sm font-medium text-zinc-200">
              {INTAKE_QUESTIONS[intakeStep - 1].q}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {INTAKE_QUESTIONS[intakeStep - 1].chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    const updated = [...intakeAnswers] as [string, string, string];
                    updated[intakeStep - 1] = chip;
                    setIntakeAnswers(updated);
                    if (intakeStep < 3) {
                      setIntakeStep((intakeStep + 1) as 1 | 2 | 3);
                    } else {
                      const combined = `I'm feeling ${updated[0].toLowerCase()}. I'm here because: ${updated[1].toLowerCase()}. What I need most: ${updated[2].toLowerCase()}.`;
                      setIntakeStep(0);
                      try { localStorage.setItem(INTAKE_DONE_KEY, "1"); } catch {}
                      onChipSelect(combined);
                    }
                  }}
                  className="rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs text-indigo-200 transition hover:bg-indigo-500/20 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60"
                >
                  {chip}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setIntakeStep(0); try { localStorage.setItem(INTAKE_DONE_KEY, "1"); } catch {}}}
              className="mt-4 text-[11px] text-zinc-600 hover:text-zinc-400 transition"
            >
              Skip →
            </button>
          </div>
        ) : (
          <>
            {/* #17: Mood check-in row */}
            <div className="mt-5">
              <p className="mb-2.5 text-[11px] font-medium uppercase tracking-widest text-zinc-500">
                {moodHeading}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {moodOptions.map(({ emoji, label, starter }) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => pickMood(starter, emoji)}
                    title={label}
                    className={`flex flex-col items-center gap-0.5 rounded-2xl border px-3 py-2 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                      selectedMood === emoji
                        ? "border-indigo-400/60 bg-indigo-500/20 text-zinc-50"
                        : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-zinc-100"
                    }`}
                  >
                    <span className="text-xl">{emoji}</span>
                    <span className="text-[10px]">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-1 flex items-center gap-2">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[10px] text-zinc-600">{orTypeLine}</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {STARTER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  onClick={() => onChipSelect(chip)}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
                >
                  {chip}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const ALL_REACTION_EMOJIS = [
  // Love & warmth
  "❤️", "🥰", "💕", "💜", "💛",
  // Encouragement
  "🌟", "✨", "🔥", "💪", "🎉",
  // Empathy & support
  "🫂", "🤗", "🙏", "💙", "🤍",
  // Nature & calm
  "🌸", "🌿", "🌈", "🦋", "🕊️",
];
function getReactionEmojis(): string[] {
  try {
    const v = typeof localStorage !== "undefined" ? localStorage.getItem("imotara.reactions.set.v1") : null;
    if (v === "minimal") return ALL_REACTION_EMOJIS.slice(0, 3);
    if (v === "extended") return ALL_REACTION_EMOJIS;
  } catch { /* ignore */ }
  return ALL_REACTION_EMOJIS.slice(0, 5);
}

// BCP-47 tags for all languages supported in the user profile
const LANG_TO_BCP47: Record<string, string> = {
  // Indian languages
  en: "en-US", hi: "hi-IN", mr: "mr-IN", bn: "bn-IN",
  ta: "ta-IN", te: "te-IN", gu: "gu-IN", pa: "pa-IN",
  kn: "kn-IN", ml: "ml-IN", or: "or-IN", ur: "ur-PK",
  // Foreign languages
  ar: "ar-SA", zh: "zh-CN", es: "es-ES", fr: "fr-FR",
  pt: "pt-BR", ru: "ru-RU", id: "id-ID",
  he: "he-IL", de: "de-DE", ja: "ja-JP",
};

// Detect the dominant script from Unicode ranges — covers all Indic + CJK
/**
 * Called by hands-free mode after a reply arrives — speaks without any UI
 * state. `emotion`, if passed, should already be normalized to the canonical
 * Emotion vocabulary via mapDebugEmotionForTTS() — this function forwards it
 * as-is, it does not normalize.
 */
/**
 * 🔴 WEB TTS HAD NO TIMEOUTS AT ALL — mobile has had both for months.
 *
 *   mobileTTS.ts   TRANSLITERATE_TIMEOUT_MS = 7_000
 *                  CHUNK_FETCH_TIMEOUT_MS   = 20_000
 *   chat/page.tsx  (nothing)
 *
 * So a hung /api/tts could leave web silent indefinitely with no fallback
 * armed, while the same hang on mobile recovered in 20s. (U13 of the
 * 2026-10-09 audit.) The numbers are mobile's deliberately — one behaviour
 * across platforms, not two that drift.
 *
 * Gives each fetch its OWN controller, chained to the caller's signal so a
 * real user stop still propagates, and reports whether OUR timer was what
 * fired. Both properties matter:
 *
 *   · own controller → a slow chunk cannot poison every later chunk (mobile's U2)
 *   · timedOut flag  → a timeout is not mistaken for a user stop (mobile's D2)
 */
const TRANSLITERATE_TIMEOUT_MS = 7_000;
const CHUNK_FETCH_TIMEOUT_MS = 20_000;

function armedSignal(parent: AbortSignal, ms: number): {
  signal: AbortSignal;
  disarm: () => void;
  readonly timedOut: boolean;
} {
  const ctrl = new AbortController();
  let timedOut = false;
  const onParentAbort = () => ctrl.abort();
  if (parent.aborted) ctrl.abort();
  else parent.addEventListener("abort", onParentAbort, { once: true });
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, ms);
  return {
    signal: ctrl.signal,
    disarm: () => {
      clearTimeout(timer);
      parent.removeEventListener("abort", onParentAbort);
    },
    get timedOut() { return timedOut; },
  };
}

// #185 (28 Nov 2026): the reading in progress, so a tap on the mic can stop it ("barge in").
// Before this, tapping the mic while a reply was being read opened a session whose words were
// all dropped (onresult ignores everything while speakingRef is true) — the person's answer was lost.
let currentAutoSpeech: AbortController | null = null;
// Voice conversation label (13 Dec 2026): "Speaking…" only once sound REALLY plays — the reading is
// armed at send time (early speech), seconds before the first word is heard; until then "Thinking…".
let autoSpeechSoundListener: (() => void) | null = null;
function noteAutoSpeechSound() { try { autoSpeechSoundListener?.(); } catch { /* label only */ } }
function stopAutoSpeech(): boolean {
  const a = currentAutoSpeech;
  if (!a) return false;
  currentAutoSpeech = null;
  try { a.abort(); } catch { /* already stopped */ }
  return true;
}

// #254 preview 5 (owner, 18 Dec: "two companions reading the same reply at once"): a message's
// speaker button stopped only ITS OWN earlier reading — never the automatic one — and an automatic
// reading never stopped a speaker reading. 🔑 One reading at a time, anywhere on the page.
let currentBubbleSpeech: AbortController | null = null;
function stopBubbleSpeech(): void {
  const b = currentBubbleSpeech;
  currentBubbleSpeech = null;
  try { b?.abort(); } catch { /* already stopped */ }
}

/** #335: the person's newest message (what the next step answers). */
function lastUserContentForStep(msgs: Message[]): string {
  for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === "user") return String(msgs[i].content ?? "");
  return "";
}

async function autoSpeakText(text: string, emotion?: string): Promise<void> {
  stopBubbleSpeech();                  // one reading at a time (#254)
  // #254 (found in the 22-language test, 18 Dec 2026): a NEW reply's reading also stops the reading of
  // the previous reply still in progress — before, a message sent while a reply was being read gave
  // two voices at once (each reply starts exactly one automatic reading, so the old one is stale).
  stopAutoSpeech();
  const abort = new AbortController();
  currentAutoSpeech = abort;
  // 🔴 THIS USED TO BE ABLE TO HANG FOREVER, WEDGING HANDS-FREE SHUT.
  //
  //   await new Promise<void>((resolve) => {
  //     void playChunkedTTS(text, { signal: abort.signal, onDone: resolve });
  //   });
  //
  // The promise's ONLY resolve path was `onDone`, and playChunkedTTS returns
  // WITHOUT firing onDone on an AbortError. That needs no user action to
  // happen: `audio.play()` rejects with AbortError whenever playback is
  // interrupted. So the await never settled.
  //
  // ⚠️ And its caller's safety net could not help. speakReplyWithMicShut wraps
  // this in try/finally precisely so "a TTS failure cannot wedge the
  // microphone shut" — but a `finally` never runs if the awaited promise never
  // settles. speakingRef stayed true, the recogniser's restart guard kept
  // seeing it, and the mic never reopened. (U1 of the 2026-10-09 audit.)
  //
  // 🔑 playChunkedTTS is an async function that ALWAYS settles — it awaits
  // every playBlob and its catch returns rather than rethrowing — so awaiting
  // IT is both the accurate "speech finished" signal and one that cannot be
  // skipped. onDone was never needed here; it was a second, weaker channel for
  // the same event.
  //
  // ⛔ Deliberately NOT a timeout race: a long reply legitimately takes a long
  // time to speak, and cutting it off would degrade the thing we are fixing.
  try {
    await playChunkedTTS(text, { signal: abort.signal, emotion }).catch(() => {});
  } finally {
    if (currentAutoSpeech === abort) currentAutoSpeech = null;
  }
}

// ── Option A (owner, 13 Dec 2026): speak while the reply is still arriving ─────────────────────────
//
// Same rules as the app (earlySpeech.ts, mirrored): only FINISHED sentences, only while nothing so far
// is something the server's #197 repair could change; otherwise wait — the old path. The remainder is
// cut from the FINAL reply and handed to playChunkedTTS (its prefetch, fallback and quota handling),
// which starts fetching at once but plays only after the early sentences have finished.
// Nothing spoken early ⇒ finish() is exactly autoSpeakText(final, emotion).
// The tone is the one the finished reply would use: the parallel analysis result, awaited before the
// FIRST request (it is usually done long before the first sentence is).
type StreamingAutoSpeech = {
  update: (textSoFar: string) => void;
  finish: (finalText: string) => void;
  abandon: () => void;
  /** Settles when everything — early part and remainder — has been spoken, stopped or abandoned. */
  done: Promise<void>;
};

function chosenConcreteLang(): string {
  try {
    const saved = JSON.parse(localStorage.getItem("imotara.profile.v1") ?? "{}")?.user?.preferredLang;
    if (typeof saved === "string" && saved && saved !== "auto") return saved;
  } catch { /* ignore */ }
  return "en";
}

function startStreamingAutoSpeech(o: { emotionP: Promise<string | undefined>; userText?: string; onVoiceQuotaReached?: () => void }): StreamingAutoSpeech {
  const FIRST_MAX = 110;
  const REST_MAX = 240;
  stopBubbleSpeech();                  // one reading at a time (#254)
  stopAutoSpeech();                    // … and the previous reply's reading, if still going (see autoSpeakText)
  const abort = new AbortController();
  currentAutoSpeech = abort;           // barge-in (mic tap) and stop reach this like any reading
  const chosen = chosenConcreteLang();
  // The person's own message — tie-breaker for shared scripts (hi/mr, ar/ur, zh/ja).
  const userLang = o.userText ? resolveTTSLang(o.userText).split("-")[0] : undefined;
  const rate = getTTSRate();
  const gender = getTTSGenderPref();

  let text = "";
  let spokenEnd = 0;
  let playedEnd = 0;
  let blocked: string | null = null;
  let started = false;
  let finished = false;
  let abandoned = false;
  let failed = false;
  let bcp47: string | null = null;
  let emotion: string | undefined;
  let guestToken: string | null = null;
  let inFlight = false;
  let needMore = false;
  let index = 0;
  let starting: Promise<void> | null = null;
  type Item = { p: Promise<{ blob: Blob; speedApplied: boolean }>; end: number };
  const queue: Item[] = [];
  let wake: (() => void) | null = null;
  const signal = () => { const w = wake; wake = null; w?.(); };

  let resolveDone: () => void = () => {};
  const done = new Promise<void>((r) => { resolveDone = r; });
  let resolveEarlyPlayed: () => void = () => {};
  const earlyPlayed = new Promise<void>((r) => { resolveEarlyPlayed = r; });
  const end = () => { if (currentAutoSpeech === abort) currentAutoSpeech = null; resolveEarlyPlayed(); resolveDone(); };

  async function fetchOne(chunk: string, idx: number) {
    const a = armedSignal(abort.signal, CHUNK_FETCH_TIMEOUT_MS);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(guestToken ? { "x-imotara-guest-token": guestToken } : {}) },
        body: JSON.stringify({ text: chunk, lang: (bcp47 ?? "en-US").split("-")[0], gender, chunkIndex: idx, speed: rate, ...(emotion ? { emotion } : {}) }),
        signal: a.signal,
      });
      if (!res.ok) throw new Error(`TTS ${res.status}`);
      return { blob: await res.blob(), speedApplied: res.headers.get("x-imotara-speed") === "applied" };
    } catch (err) {
      if (a.timedOut) throw new Error(`TTS chunk timed out after ${CHUNK_FETCH_TIMEOUT_MS}ms`);
      throw err;
    } finally {
      a.disarm();
    }
  }

  function play(blob: Blob, playRate: number): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (abort.signal.aborted) { reject(new DOMException("aborted", "AbortError")); return; }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.playbackRate = playRate;
      const onAbort = () => { audio.pause(); settle(new DOMException("aborted", "AbortError")); };
      const settle = (err?: Error) => {
        URL.revokeObjectURL(url);
        abort.signal.removeEventListener("abort", onAbort);
        if (err) reject(err); else resolve();
      };
      abort.signal.addEventListener("abort", onAbort, { once: true });
      audio.onplaying = noteAutoSpeechSound;
      audio.onended = () => settle();
      audio.onerror = () => settle(new Error("audio playback failed"));
      audio.play().catch((err) => settle(err));
    });
  }

  function request(chunk: string, upTo: number) {
    const p = fetchOne(chunk, index++);
    inFlight = true;
    p.then(() => {}, () => {}).finally(() => { inFlight = false; pump(); });
    queue.push({ p, end: upTo });
    spokenEnd = upTo;
    needMore = false;
    signal();
  }

  function pump() {
    if (finished || abandoned || failed || blocked || abort.signal.aborted || starting) return;
    if (started && inFlight) return;
    const upTo = nextChunkEnd(text, spokenEnd, index === 0 ? FIRST_MAX : REST_MAX);
    if (upTo <= spokenEnd) return;
    if (index > 0 && !needMore && finishedSentenceEnd(text) - spokenEnd < REST_MAX) return;
    const prefix = text.slice(0, upTo);
    const detected = resolveTTSLang(prefix).split("-")[0];
    const why = earlySpeechBlocker(prefix, detected, chosen, userLang);
    if (why) { blocked = why; return; }
    const chunk = textForSpeech(stripMarkdown(text.slice(spokenEnd, upTo)));
    if (!started) {
      // First request: fix the voice, the tone and the guest identity for the whole reply.
      starting = (async () => {
        bcp47 = resolveTTSLang(prefix);
        emotion = await o.emotionP.catch(() => undefined);
        guestToken = await existingGuestChatToken();
      })();
      void starting.then(() => {
        starting = null;
        if (abandoned || abort.signal.aborted) return;
        started = true;
        void loop();
        if (finished) return;            // finish() came while we were waiting — it takes over
        // Re-cut: more text may have finished meanwhile; still one first chunk ≤ FIRST_MAX.
        const cut = nextChunkEnd(text, spokenEnd, FIRST_MAX);
        if (cut > spokenEnd) {
          const first = textForSpeech(stripMarkdown(text.slice(spokenEnd, cut)));
          if (first) request(first, cut); else { spokenEnd = cut; pump(); }
        }
      });
      return;
    }
    if (chunk) request(chunk, upTo); else { spokenEnd = upTo; pump(); }
  }

  async function loop() {
    try {
      for (;;) {
        if (abort.signal.aborted || abandoned) return;
        if (queue.length === 0) {
          if (finished) break;
          await new Promise<void>((r) => { wake = r; });
          continue;
        }
        const item = queue.shift()!;
        if (queue.length === 0) { needMore = true; pump(); }
        const { blob, speedApplied } = await item.p;
        if (abort.signal.aborted || abandoned) return;
        await play(blob, speedApplied ? 1.0 : rate);
        playedEnd = item.end;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") { end(); return; }
      // An ordinary failure: stop early speech; the remainder (from what was HEARD) goes through
      // playChunkedTTS at finish, which retries Azure and falls back to the browser voice itself.
      failed = true;
      if (err instanceof Error && /\bTTS 429\b/.test(err.message)) { try { o.onVoiceQuotaReached?.(); } catch { /* never block */ } }
    }
    resolveEarlyPlayed();
  }

  return {
    update(t: string) {
      if (finished || abandoned) return;
      text = t;
      pump();
    },
    finish(finalText: string) {
      if (finished || abandoned) return;
      finished = true;
      signal();
      void (async () => {
        if (starting) await starting;
        if (abandoned || abort.signal.aborted) { end(); return; }
        if (!started) {
          // Nothing spoken early — exactly autoSpeakText(final, emotion).
          const e = await o.emotionP.catch(() => undefined);
          await playChunkedTTS(finalText, { signal: abort.signal, emotion: e, onVoiceQuotaReached: o.onVoiceQuotaReached }).catch(() => {});
          end();
          return;
        }
        // The rest, from the FINAL text — fetched now, played after the early sentences.
        const restOpts = (sig: AbortSignal, after?: Promise<void>) => ({
          signal: sig, emotion, onVoiceQuotaReached: o.onVoiceQuotaReached,
          startAfter: after, chunkIndexBase: index, bcp47: bcp47 ?? undefined, firstMax: REST_MAX,
        });
        const speakFrom = (from: number, sig: AbortSignal, after?: Promise<void>) => {
          const rest = finalText.slice(from).trim();
          return rest ? playChunkedTTS(rest, restOpts(sig, after)).catch(() => {}) : Promise.resolve();
        };
        const restAbort = new AbortController();
        abort.signal.addEventListener("abort", () => restAbort.abort(), { once: true });
        const plannedFrom = failed ? playedEnd : spokenEnd;
        const restP = speakFrom(plannedFrom, restAbort.signal, earlyPlayed);
        await earlyPlayed;
        if (failed && playedEnd < plannedFrom && !abort.signal.aborted) {
          // An early clip failed AFTER the rest was planned: replan from what was actually HEARD,
          // so no sentence is skipped (playChunkedTTS falls back to the browser voice by itself).
          restAbort.abort();
          await restP;
          await speakFrom(playedEnd, abort.signal);
        } else {
          await restP;
        }
        end();
      })();
    },
    abandon() {
      if (abandoned) return;
      abandoned = true;
      try { abort.abort(); } catch { /* already stopped */ }
      signal();
      end();
    },
    done,
  };
}

// Normalizes this file's own local debug-emotion labels (from
// deriveEmotionFromSummaryAndText/deriveEmotionFromUserText — "sad",
// "stressed", "anxious", "angry", "happy", "lonely", "confused", "neutral",
// or an arbitrary raw analysis string) to the canonical 8-value Emotion
// vocabulary (src/types/history.ts) that voices.ts's EN_EMOTION_STYLE
// actually keys on. Without this, e.g. "stressed"/"happy" would silently
// miss that lookup and fall through to the default style — the same class of
// silent bug 2.1f found and fixed for the style config itself, and the same
// fix mobile's mapUserEmotionForTTS() applies for its own local vocabulary.
// Unrecognized values are passed through unchanged (safe no-op) rather than
// discarded.
function mapDebugEmotionForTTS(local?: string): string | undefined {
  if (!local) return undefined;
  const p = local.trim().toLowerCase();
  if (p === "sad") return "sadness";
  if (p === "stressed" || p === "anxious") return "fear";
  if (p === "angry") return "anger";
  if (p === "happy") return "joy";
  if (p === "lonely") return "sadness";
  if (p === "neutral") return "neutral";
  if (p === "confused") return undefined; // no reasonable canonical match — default style
  return local;
}

// Chrome/Safari can silently pause/stop a long SpeechSynthesisUtterance
// partway through (a well-documented browser bug, roughly 15s+) unless the
// engine is periodically nudged awake. Only engages when this fallback path
// is actually used (Azure TTS unavailable) — starts a resume() ping loop and
// returns a function to stop it once the utterance ends/errors/is cancelled.
function keepSpeechSynthesisAlive(synth: SpeechSynthesis): () => void {
  const interval = setInterval(() => {
    if (synth.speaking) synth.resume();
  }, 10_000);
  return () => clearInterval(interval);
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/gs, "$1")
    .replace(/\*(.+?)\*/gs,     "$1")
    .replace(/^#{1,6}\s+/gm,    "")
    .replace(/^[-*+]\s+/gm,     "")
    .replace(/`(.+?)`/gs,       "$1")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1")
    .replace(/\n{3,}/g,         "\n\n")
    .trim();
}

// Marathi shares Devanagari with Hindi (no character is Marathi-exclusive) \u2014
// only common function words distinguish it. Urdu shares the Arabic block
// with Arabic but adds a handful of extension letters Arabic doesn't use.
// Same hint patterns already proven correct on mobile (mobileTTS.ts).
const MARATHI_HINT = /\u0906\u0939\u0947|\u0928\u093E\u0939\u0940|\u092E\u093E\u091D[\u0947\u093E]|\u0924\u0941\u091D[\u0947\u093E]|\u0939\u094B\u0924[\u0947\u0940]|\u092E\u0940 |\u0924\u0941\u092E\u094D\u0939\u0940/;
const URDU_HINT    = /[\u0679\u0688\u0691\u06BA\u06D2]/;

// Mirrors TTS_TRANSLITERATION_LANGS in src/lib/azure-tts/transliterate.ts \u2014
// see that file for the full 2026-08-15 root-cause writeup. Kept in sync
// manually (server list is the source of truth; this is only used as a
// cheap client-side pre-check to skip the network call entirely for every
// language that doesn't need it).
const TTS_TRANSLITERATION_LANGS = new Set(["bn", "gu", "te", "kn", "ml", "ur", "or"]);

// #77c (7 Nov 2026): what the returning line may say ⇒ lib/imotara/returningLine.ts.
// ⛔ isCrisis is the SAME union the invite card uses — never narrower.
const ANGER_RES = [BN_ANGER_REGEX, HI_ANGER_REGEX, TA_ANGER_REGEX, TE_ANGER_REGEX, GU_ANGER_REGEX, KN_ANGER_REGEX,
  ML_ANGER_REGEX, PA_ANGER_REGEX, OR_ANGER_REGEX, MR_ANGER_REGEX, JP_ANGER_REGEX, HE_ANGER_REGEX, AR_ANGER_REGEX, DE_ANGER_REGEX];
const EN_ANGER_RE = /\b(angry|anger|furious|mad at|irritated|annoyed|rage|frustrated|pissed)\b/i;
const RETURNING_DETECTORS: FeelingDetectors = {
  isCrisis: (t) => isCrisisTier2(t) || CRISIS_TIER1_RE.test(t) || CRISIS_INDIC_TIER1_RE.test(t) || CRISIS_ROMAN_INDIC_TIER1_RE.test(t) || isSoftDistress22(t),
  isSad: (t) => isSadText(t),
  isStressed: (t) => isStressText(t) || /\b(anxious|anxiety|worried|worry|nervous|panic|stressed|overwhelmed|scared)\b/i.test(t),
  isAngry: (t) => EN_ANGER_RE.test(t) || ANGER_RES.some((re) => { re.lastIndex = 0; return re.test(t); }),
};

function detectScriptLang(text: string): string | null {
  if (/[\u0590-\u05FF]/.test(text)) return "he-IL";   // Hebrew
  // 🔴 NOT the whole Devanagari block. U+0964 DANDA (।) and U+0965 DOUBLE
  // DANDA live in it but are shared punctuation, used routinely in Bengali,
  // Punjabi, Odia and Gujarati — so testing \u0900-\u097F classified ANY
  // Bengali sentence ending in । as Hindi.
  //
  // ⚠️ Measured on the live site 2026-10-10: a Bengali reply whose ONLY
  // character in that range was U+0964 resolved to hi-IN. Because
  // resolveTTSLang shares this function, Bengali was being READ ALOUD IN A
  // HINDI VOICE, and the same held for Punjabi and Odia.
  //
  // 🔑 The mobile app already had this right — aiClient.detectLangFromScript
  // uses exactly this range and has done for some time. This is the second
  // copy of one decision, and only the first copy was ever fixed.
  if (/[\u0904-\u0939\u0958-\u0963\u0971-\u097F]/.test(text)) {
    return MARATHI_HINT.test(text) ? "mr-IN" : "hi-IN"; // Devanagari LETTERS
  }
  if (/[\u0980-\u09FF]/.test(text)) return "bn-IN";   // Bengali
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";   // Tamil
  if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN";   // Telugu
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu-IN";   // Gujarati
  if (/[\u0A00-\u0A7F]/.test(text)) return "pa-IN";   // Gurmukhi (Punjabi)
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn-IN";   // Kannada
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml-IN";   // Malayalam
  if (/[\u0B00-\u0B7F]/.test(text)) return "or-IN";   // Odia
  if (/[\u0600-\u06FF]/.test(text)) return URDU_HINT.test(text) ? "ur-PK" : "ar-SA"; // Arabic/Urdu
  // 🔴 KANA BEFORE KANJI — same reasoning as the danda above, different
  // scripts. Kana is unique to Japanese; the CJK ideographs are SHARED, and
  // ordinary Japanese mixes the two. Testing Chinese first classified
  // "今日は気分が悪い" as Chinese, which picked a Chinese TTS voice for it.
  // The mobile detector had the identical ordering and is fixed with it.
  if (/[\u3040-\u30FF]/.test(text)) return "ja-JP";   // Japanese (kana — unambiguous)
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh-CN";   // Chinese (CJK — shared)
  if (/[\uAC00-\uD7AF]/.test(text)) return "ko-KR";   // Korean
  // \U0001f534 CYRILLIC WAS MISSING ENTIRELY. Found 2026-10-10 while checking which
  // language the crisis banner speaks: Russian text returned null here, so it
  // was invisible to EVERY caller of this function \u2014 the banner fell back to
  // English, and resolveTTSLang fell through to the profile setting, which for
  // anyone who had not set one meant a Russian reply READ ALOUD IN AN ENGLISH
  // VOICE. Same shape as the Bengali-danda and kana-before-CJK bugs above:
  // one missing branch, silent everywhere it mattered.
  //
  // \u2696\ufe0f Strictly additive \u2014 these characters produced `null` before, so no
  // case that works today changes. Of the 22 supported languages only Russian
  // uses Cyrillic, so the mapping is unambiguous for this app.
  if (/[\u0400-\u04FF]/.test(text)) return "ru-RU";   // Cyrillic (Russian)
  return null;
}

/**
 * Which BCP-47 language to put the speech recogniser into.
 *
 * 🔴 Reported 2026-10-10 on mobile — spoke Bengali, got English text — and
 * the web path had the same root cause: `LANG_TO_BCP47[profileLang] ?? "en-US"`
 * resolves "auto", and an unset preference, to en-US. The recogniser was then
 * told to expect English, so Bengali speech came back as English words.
 *
 * ⚠️ The Web Speech API has no auto-detect — unlike Whisper on mobile, there
 * is no "just don't tell it" option here, so SOMETHING concrete must be
 * chosen. The conversation is the best evidence available: someone whose last
 * turns are in Bengali script is overwhelmingly likely to be speaking Bengali.
 *
 * ⚖️ Deliberately NOT falling back to navigator.language. A German-locale
 * browser whose owner is typing English would then get de-DE and English
 * speech would be recognised as German — a regression for a case that works
 * today. An English-looking conversation keeps en-US.
 */
export function recognitionLangFor(
    preferredLang: string | undefined | null,
    recentTexts: string[],
): string {
    // 1. A stated choice wins — they picked it.
    const stated = (preferredLang ?? "").trim().toLowerCase();
    if (stated && stated !== "auto" && LANG_TO_BCP47[stated]) return LANG_TO_BCP47[stated];

    // 2. No choice stated: the script of the recent conversation, most recent
    //    first. Same evidence the TTS path already trusts for its voice.
    for (let i = recentTexts.length - 1; i >= 0; i--) {
        const fromScript = detectScriptLang(recentTexts[i] ?? "");
        if (fromScript) return fromScript;
    }

    // 3. Nothing to go on. en-US is a guess, but it is the SAME guess as
    //    before this function existed, so no working case changes.
    return "en-US";
}

/**
 * Which language the CRISIS BANNER should speak.
 *
 * 🔴 MEASURED 2026-10-10: the banner read `preferredLang` directly, so for
 * **12 of 12** languages tested it rendered in ENGLISH — Bengali, Hindi,
 * Arabic, Hebrew, Russian, Chinese and Japanese included, every one of which
 * `detectScriptLang` identifies with certainty. All 22 translations existed in
 * CRISIS_BANNER_BY_LANG and were unreachable for anyone who had not set a
 * language in Settings.
 *
 * ⚠️ That is the half of the crisis card nobody checked. The same day the
 * detector went from 9 languages to 22, the thing it DRAWS was still speaking
 * English to almost everyone it newly reached. A card that appears but cannot
 * be read is most of the way back to no card at all.
 *
 * 🔑 Precedence copied deliberately from recognitionLangFor above — a stated
 * choice wins, otherwise the script of what they actually wrote. ⛔ Do not
 * reorder: someone who CHOSE English while typing Bengali script gets English,
 * because they asked for it.
 *
 * ⚖️ es/fr/de/pt/id remain English-only here, and honestly so: they share the
 * Latin script and we have no detector for them. That is a known gap on the
 * board, not something this function can paper over.
 */
/**
 * The three right-to-left languages among the 22.
 *
 * ⚠️ Mirrors RTL_LANGS in components/imotara/RtlInit.tsx. That component sets
 * the DOCUMENT direction from `preferredLang` — the stored setting.
 */
const RTL_BANNER_LANGS = new Set(["ar", "he", "ur"]);

/**
 * Which `dir` the crisis banner must carry.
 *
 * 🔴 WHY THE BANNER NEEDS ITS OWN. Since crisisBannerLangFor started resolving
 * from the SCRIPT the person wrote, the banner can be Arabic on a page whose
 * `document.dir` is still `ltr` — because RtlInit keys off `preferredLang`,
 * which is exactly the setting these people have not set. The bidi algorithm
 * still renders the words correctly, but the block is left-aligned and the
 * helpline link lands on the wrong side.
 *
 * ⚖️ This is a polish fix on top of a real improvement, NOT a regression being
 * patched: before, those users got the banner in ENGLISH. Arabic that is
 * left-aligned beats English they may not read.
 *
 * ⛔ Deliberately scoped to the banner. Setting document.dir from a detected
 * script would re-flow the whole page mid-conversation, which is a much larger
 * change and is not what a crisis moment needs.
 */
export function crisisBannerDir(lang: string): "rtl" | "ltr" {
    return RTL_BANNER_LANGS.has(lang) ? "rtl" : "ltr";
}

export function crisisBannerLangFor(
    preferredLang: string | undefined | null,
    recentTexts: string[],
    hasCopy: (lang: string) => boolean,
    deviceLang?: string | null,
): string {
    // 1. A stated choice wins — they picked it.
    const stated = (preferredLang ?? "").trim().toLowerCase();
    if (stated && stated !== "auto" && hasCopy(stated)) return stated;

    // 2. No choice stated: the script of what they wrote, most recent first.
    //    detectScriptLang returns BCP-47 ("bn-IN"); the copy is keyed on the
    //    base code ("bn").
    for (let i = recentTexts.length - 1; i >= 0; i--) {
        const tag = detectScriptLang(recentTexts[i] ?? "");
        const base = tag ? tag.split("-")[0] : "";
        if (base && hasCopy(base)) return base;
    }

    // 3. Romanised Indic — "ami marte chai" is Bengali, in Latin letters.
    for (let i = recentTexts.length - 1; i >= 0; i--) {
        const hint = detectLangFromRomanHints(recentTexts[i] ?? "");
        if (hint && hint !== "en" && hasCopy(hint)) return hint;
    }

    // 4. #48 (27 Nov 2026): Spanish / French / German / Portuguese / Indonesian share the
    //    Latin script, so step 2 cannot see them — "ya no quiero vivir" got an ENGLISH card.
    //    detectLatinLang answers only on clear evidence, else null.
    for (let i = recentTexts.length - 1; i >= 0; i--) {
        const latin = detectLatinLang(recentTexts[i] ?? "");
        if (latin && hasCopy(latin)) return latin;
    }

    // 5. The browser's own language — the person set it, even if not here.
    const device = (deviceLang ?? "").trim().toLowerCase().split(/[-_]/)[0];
    //    ⛔ Not when they are clearly writing English — then English is what they read.
    const wroteEnglish = recentTexts.some((t) => looksEnglish(t ?? ""));
    if (device && !wroteEnglish && hasCopy(device)) return device;

    // 6. Nothing to go on. The same guess as before this function existed.
    return "en";
}

function resolveTTSLang(text: string): string {
  // 1. Unicode script detection (highest confidence for non-Latin text)
  const fromScript = detectScriptLang(text);
  if (fromScript) return fromScript;
  // 2. Roman-script hint detection (Hinglish/transliterated Indic replies) —
  // shared with the reply-generation pipeline's own detector so a romanized
  // reply gets the matching-language voice instead of always falling through
  // to the static profile setting (which is frequently stale/unset).
  const fromRomanHints = detectLangFromRomanHints(text);
  // #205 (30 Nov 2026): Punjabi in English letters was read in a HINDI voice (1 of 3) ⇒ read-aloud only.
  const voiceLang = ttsLangWithPunjabi(fromRomanHints, text);
  if (voiceLang !== "en" && LANG_TO_BCP47[voiceLang]) return LANG_TO_BCP47[voiceLang];
  // 2b. 18 Dec 2026: Spanish / French / Portuguese / Indonesian / German replies are Latin script too —
  // on Auto they fell through to English (en-US voice). Same cautious detector as the reply language.
  const latin = detectReplyLatinLang(text);
  if (latin && LANG_TO_BCP47[latin]) return LANG_TO_BCP47[latin];
  // 3. Fall back to the user's saved preferredLang in their profile
  try {
    const raw = localStorage.getItem("imotara.profile.v1");
    if (raw) {
      const profile = JSON.parse(raw);
      const saved: string = profile?.user?.preferredLang ?? "en";
      if (saved && saved !== "auto" && LANG_TO_BCP47[saved]) return LANG_TO_BCP47[saved];
    }
  } catch { /* ignore */ }
  return "en-US";
}

// Known female/male name patterns used by browser TTS engines across platforms:
// macOS: Samantha/Victoria/Karen/Moira (f), Alex/Tom/Daniel (m)
// Windows: Zira/Aria/Jenny (f), David/Mark/James (m)
// Chrome: "Google XX Language Female" / "Google XX Language Male"
const FEMALE_PATTERNS =
  /\b(female|woman|girl|samantha|victoria|karen|moira|tessa|fiona|zira|aria|jenny|emily|nancy|lisa|kate|susan|natasha|anna|helium)\b/i;
const MALE_PATTERNS =
  /\b(male|man|alex|tom|daniel|liam|david|james|mark|richard|rishi|aaron|evan|reed|bruce|fred|junior)\b/i;

/** Score a voice for how well it matches the requested gender (higher = better). */
function genderScore(voice: SpeechSynthesisVoice, gender: string): number {
  const n = voice.name.toLowerCase();
  if (gender === "female") {
    if (FEMALE_PATTERNS.test(n)) return 2;
    if (MALE_PATTERNS.test(n)) return -1; // penalize opposite
    return 1; // neutral — acceptable
  }
  if (gender === "male") {
    if (MALE_PATTERNS.test(n)) return 2;
    if (FEMALE_PATTERNS.test(n)) return -1;
    return 1;
  }
  return 1; // prefer_not / nonbinary / unknown — no preference
}

function pickVoice(
  synth: SpeechSynthesis,
  lang: string,
  genderPref?: string,
): SpeechSynthesisVoice | null {
  const voices = synth.getVoices();
  const langBase = lang.split("-")[0];

  // Collect all voices that match the language (exact locale, then base)
  const exact = voices.filter((v) => v.lang === lang);
  const broad = voices.filter((v) => v.lang.startsWith(langBase));
  const candidates = exact.length > 0 ? exact : broad;

  if (candidates.length === 0) return null;

  // If no gender preference or only one candidate, return best language match
  if (!genderPref || genderPref === "prefer_not" || genderPref === "other") {
    return candidates[0];
  }

  // Score candidates by gender match, pick the best
  const scored = candidates.map((v) => ({ v, score: genderScore(v, genderPref) }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0].v;
}

/** Read the TTS gender preference from the user's saved profile. */
function getTTSGenderPref(): string {
  try {
    const raw = localStorage.getItem("imotara.profile.v1");
    if (!raw) return "prefer_not";
    const profile = JSON.parse(raw);
    // Companion gender controls Imotara's voice; fall back to user gender
    const compEnabled = !!profile?.companion?.enabled;
    const compGender: string = profile?.companion?.gender ?? "";
    const userGender: string = profile?.user?.gender ?? "prefer_not";
    return (compEnabled && compGender && compGender !== "prefer_not")
      ? compGender
      : userGender;
  } catch {
    return "prefer_not";
  }
}

/**
 * Splits text into sentence-sized chunks so playChunkedTTS can pipeline
 * fetch+playback: the first chunk is capped small so speech starts as soon
 * as Azure returns the first sentence, instead of waiting for the whole
 * reply to synthesize. Mirrors mobile's identical splitIntoSpeechChunks
 * (mobileTTS.ts) — same terminators, same limits. A short reply naturally
 * produces just one chunk.
 */
function splitIntoSpeechChunks(text: string, firstMax = 110, restMax = 240): string[] {
  const sentences = text.match(/[^.!?।۔؟。！？]+[.!?।۔؟。！？]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const limit = chunks.length === 0 ? firstMax : restMax;
    if (current && current.length + sentence.length > limit) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length > 0 ? chunks : [text];
}

function getTTSRate(): number {
  try {
    const r = parseFloat(localStorage.getItem("imotara.tts.rate.v1") ?? "0.95");
    return isFinite(r) ? r : 0.95;
  } catch {
    return 0.95;
  }
}

/**
 * Plays `text` via chunked, pipelined requests to /api/tts — ports mobile's
 * speakMessage() chunking pattern (mobileTTS.ts) to web: fetch chunk N+1
 * while chunk N plays, so speech starts as soon as the first (small) chunk
 * is ready instead of waiting for the entire reply to synthesize. Falls back
 * to the browser's speechSynthesis (full, unchunked text) if any chunk fetch
 * fails. Shared by doSpeak() (per-message speaker icon) and autoSpeakText()
 * (hands-free) so both platforms — and both web call sites — use one
 * implementation instead of three independent ones.
 */
async function playChunkedTTS(
  text: string,
  opts: {
    signal: AbortSignal;
    // Fires once, the moment the first chunk actually begins playing (or the
    // speechSynthesis fallback starts) — distinct from the network+synthesis
    // wait beforehand, so callers can show a "preparing" state during that
    // wait instead of a misleading "now speaking" state that shows before
    // any sound plays.
    onStart?: () => void;
    onDone?: () => void;
    // The USER's detected emotional state, already normalized to the
    // canonical 8-value Emotion vocabulary (src/types/history.ts) that
    // voices.ts's EN_EMOTION_STYLE keys on — see mapDebugEmotionForTTS()
    // below. Forwarded to /api/tts for English-only emotion-aware style
    // selection; harmless no-op for other languages.
    emotion?: string;
    // 🔴 Fires when the natural voice was REFUSED because this identity has
    // used its daily allowance — not because anything broke. Anonymous
    // identities have that allowance; signing in removes it.
    //
    // ⚠️ Separate from the silent fallback: everything else degrades without
    // comment, because there is nothing useful to say. This one has an
    // answer, so it gets said.
    onVoiceQuotaReached?: () => void;
    // ── Option A (13 Dec 2026): continuing a reply whose first sentences were spoken EARLY. All
    //    optional; absent ⇒ every line below behaves exactly as before.
    /** Fetch at once, but play the first chunk only after this (the early sentences) has finished. */
    startAfter?: Promise<void>;
    /** Chunks already requested for this reply — the guest quota counts chunk 0 only, once. */
    chunkIndexBase?: number;
    /** The voice the early part used — one voice for the whole reply. */
    bcp47?: string;
    /** First-chunk cap; the early part already made the first sound fast. */
    firstMax?: number;
  },
): Promise<void> {
  const { signal, onStart, onDone, emotion, onVoiceQuotaReached } = opts;
  const bcp47  = opts.bcp47 ?? resolveTTSLang(text);
  const lang   = bcp47.split("-")[0];
  const gender = getTTSGenderPref();
  // 13 Dec 2026: emoji stay in the bubble but are never read aloud (speechText.ts) — the voices said
  // their English names or babbled after them. The browser-voice fallback below reads this too.
  let   clean  = textForSpeech(stripMarkdown(text));
  const rate   = getTTSRate();

  // Romanized-Indic-input TTS pronunciation fix (2026-08-15) — see
  // src/lib/azure-tts/transliterate.ts for the full root-cause writeup.
  // Confirmed via a Whisper STT round-trip on real Azure output that these
  // 7 languages specifically produce badly garbled pronunciation when fed
  // Latin-script text as-is, while hi/ta/mr/pa already sound correct
  // untouched — deliberately scoped to only the 7 that need it, zero risk
  // to the languages already working. Runs ONCE here, before chunking, not
  // per chunk — the existing "preparing" state (shown before onStart)
  // already covers this one upfront call. Fails open on any error: `clean`
  // just stays as the original romanized text, exactly today's behavior.
  if (TTS_TRANSLITERATION_LANGS.has(lang) && !detectScriptLang(clean)) {
    const tl = armedSignal(signal, TRANSLITERATE_TIMEOUT_MS);
    try {
      const res = await fetch("/api/tts/transliterate", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ text: clean, lang }),
        signal:  tl.signal,
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.transliterated && typeof data.text === "string") clean = data.text;
      }
    } catch {
      // Network error, abort, etc. — keep the original romanized `clean`.
    } finally {
      tl.disarm();
    }
  }

  // 🔑 #230 (10 Dec 2026): a signed-out visitor's EXISTING guest identity rides along, so
  // /api/tts treats them like a phone guest (natural voice, 15 replies/day, then the
  // "sign in" nudge) instead of refusing every chunk with 401 and leaving them on the
  // browser voice. Read ONCE per reply, never created here; null when signed in.
  const guestToken = await existingGuestChatToken();

  // 🔑 chunkIndex: the anonymous daily quota counts REQUESTS, and a reply is
  // 3-4 of them, so "15 a day" delivered three to five spoken replies. The
  // server now counts only chunk 0, making the limit mean replies.
  // ⚖️ Omitting it is safe, not cheaper — the server counts a request with no
  // chunkIndex exactly as before.
  // Option A (owner, 13 Dec 2026): the chosen speed is sent and made by Azure; when the server says it
  // did (X-Imotara-Speed: applied) the browser plays at 1.0 — no playbackRate time-stretch ("metallic").
  async function fetchChunk(chunkText: string, chunkIndex: number): Promise<{ blob: Blob; speedApplied: boolean }> {
    // ⚠️ Its OWN controller, not the shared `signal`. A per-fetch timer firing
    // on the shared signal would poison every LATER chunk too — that is
    // exactly mobile's U2, and web must not grow its own copy of it.
    const a = armedSignal(signal, CHUNK_FETCH_TIMEOUT_MS);
    try {
      const res = await fetch("/api/tts", {
        method:  "POST",
        headers: { "Content-Type": "application/json", ...(guestToken ? { "x-imotara-guest-token": guestToken } : {}) },
        body:    JSON.stringify({ text: chunkText, lang, gender, chunkIndex, speed: rate, ...(emotion ? { emotion } : {}) }),
        signal:  a.signal,
      });
      if (!res.ok) throw new Error(`TTS ${res.status}`);
      return { blob: await res.blob(), speedApplied: res.headers.get("x-imotara-speed") === "applied" };
    } catch (err) {
      // 🔑 A TIMEOUT IS NOT A USER STOP. The catch in the chunk loop returns
      // silently on AbortError, on the (correct) assumption that an abort
      // means the person pressed stop. Our own timer firing would be misread
      // as that and suppress the speechSynthesis fallback — mobile's D2,
      // verbatim. Rethrow it as an ordinary failure so the fallback runs.
      if (a.timedOut) throw new Error(`TTS chunk timed out after ${CHUNK_FETCH_TIMEOUT_MS}ms`);
      throw err;
    } finally {
      a.disarm();
    }
  }

  function playBlob(blob: Blob, playRate: number): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (signal.aborted) { reject(new DOMException("aborted", "AbortError")); return; }
      const url   = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.playbackRate = playRate;
      const onAbort = () => { audio.pause(); settle(new DOMException("aborted", "AbortError")); };
      const settle = (err?: Error) => {
        URL.revokeObjectURL(url);
        signal.removeEventListener("abort", onAbort);
        if (err) reject(err); else resolve();
      };
      signal.addEventListener("abort", onAbort, { once: true });
      audio.onplaying = noteAutoSpeechSound;
      audio.onended = () => settle();
      audio.onerror = () => settle(new Error("audio playback failed"));
      audio.play().catch((err) => settle(err));
    });
  }

  if (!clean.trim()) { onDone?.(); return; } // nothing but emoji — nothing to say
  const chunks = splitIntoSpeechChunks(clean, opts.firstMax ?? 110);
  const indexBase = opts.chunkIndexBase ?? 0;
  // How many chunks fully finished playing before any failure — the
  // speechSynthesis fallback below must only speak what's LEFT, not the
  // whole message again. Only incremented after playBlob resolves, so a
  // chunk whose playback itself errors is correctly treated as unheard and
  // included in the fallback range, not skipped.
  let playedChunks = 0;

  // Prefetch depth 2, not just 1: a single Azure voice (e.g. the newer
  // MAI-Voice-2 family used for en/hi/zh/fr/pt/ru/de/es) can take ~3s to
  // synthesize a short chunk — longer than that chunk's own playback
  // duration — so a 1-chunk lookahead sometimes ran dry mid-reply,
  // producing an audible pause before the next sentence (reported by a
  // user, 2026-08-15). A 2-deep queue gives each fetch roughly two chunks'
  // worth of playback time to land instead of one; live-tested against
  // real MAI-Voice-2 latency and confirmed it fully closes the gap for
  // every chunk after the first (the first chunk's wait is the expected
  // "preparing" delay before speech starts at all, not a between-sentence
  // pause).
  const PREFETCH_DEPTH = 2;
  const queue: Promise<{ blob: Blob; speedApplied: boolean }>[] = [];
  for (let i = 0; i < Math.min(PREFETCH_DEPTH, chunks.length); i++) {
    queue.push(fetchChunk(chunks[i], indexBase + i));
  }

  try {
    for (let i = 0; i < chunks.length; i++) {
      if (signal.aborted) throw new DOMException("aborted", "AbortError");
      const { blob, speedApplied } = await queue.shift()!;
      if (signal.aborted) throw new DOMException("aborted", "AbortError");
      const nextIndex = i + PREFETCH_DEPTH;
      if (nextIndex < chunks.length) queue.push(fetchChunk(chunks[nextIndex], indexBase + nextIndex));
      if (i === 0 && opts.startAfter) {
        await opts.startAfter;
        if (signal.aborted) throw new DOMException("aborted", "AbortError");
      }
      if (i === 0) onStart?.();
      await playBlob(blob, speedApplied ? 1.0 : rate);
      playedChunks = i + 1;
    }
    onDone?.();
  } catch (err) {
    // User-initiated stop — don't fall back, don't fire onDone (caller's
    // own stop handler already reset its state).
    if (err instanceof DOMException && err.name === "AbortError") return;

    // 🔴 A 429 IS A RATION, NOT A FAULT. Owner, 2026-10-10: "imotara should
    // request to login for better voice assistance."
    //
    // An ANONYMOUS identity has a daily allowance for the natural voice. Past
    // it /api/tts answers 429 and playback silently becomes the browser
    // voice — experienced as the product breaking, with nothing saying why or
    // that signing in removes the limit entirely.
    //
    // ⛔ Only for 429. Everything else still falls back in silence, because
    // there is nothing useful to tell anyone about it.
    if (err instanceof Error && /\bTTS 429\b/.test(err.message)) {
      try { onVoiceQuotaReached?.(); } catch { /* never block the fallback */ }
    }

    if (typeof window === "undefined" || !window.speechSynthesis) { onDone?.(); return; }
    // Previously always spoke `clean` (the full message) here, so a failure
    // partway through a multi-chunk reply made the fallback repeat
    // already-heard content from the very start — the message would sound
    // like it "finished" via Azure then started over via the browser voice.
    // Speak only the chunks that never successfully played instead.
    const remainingText = chunks.slice(playedChunks).join(" ").trim() || clean;
    await new Promise<void>((resolve) => {
      const synth = window.speechSynthesis;
      const utt   = new SpeechSynthesisUtterance(remainingText);
      utt.lang    = bcp47;
      try {
        const pitch = parseFloat(localStorage.getItem("imotara.tts.pitch.v1") ?? "1.0");
        utt.rate  = rate;
        utt.pitch = isFinite(pitch) ? pitch : 1.0;
      } catch { utt.rate = rate; utt.pitch = 1.0; }
      const voice = pickVoice(synth, bcp47, gender);
      if (voice) utt.voice = voice;

      const stopKeepAlive = keepSpeechSynthesisAlive(synth);
      const onAbort = () => synth.cancel(); // triggers utt.onerror below, which finishes
      const finish  = () => { stopKeepAlive(); signal.removeEventListener("abort", onAbort); resolve(); };
      signal.addEventListener("abort", onAbort, { once: true });
      utt.onend   = finish;
      utt.onerror = finish;
      utt.onstart = noteAutoSpeechSound;
      onStart?.();
      synth.speak(utt);
    });
    onDone?.();
  }
}

function Bubble({
  // 🔴 So the voice-quota nudge can reach the person. Bubble owns the speaker
  // button but not the toast, and a 429 must not degrade in silence.
  onNotice,
  id,
  role,
  content,
  time,
  highlighted,
  attachRef,
  sessionId,
  debugEmotion,
  debugEmotionSource,
  replySource,
  reflectionSeed,
  followUp,
  meta,
  reaction,
  onReact,
  bookmarked,
  onBookmark,
  onRetry,
  onDelete,
  avatarSrc,
  companionDisplayName,
}: {
  onNotice?: (message: string) => void;
  id: string;
  role: Role;
  content: string;
  time: number;
  highlighted?: boolean;
  attachRef?: (el: HTMLDivElement | null) => void;
  sessionId?: string;
  debugEmotion?: string;
  debugEmotionSource?: DebugEmotionSource;
  replySource?: "openai" | "fallback";
  reflectionSeed?: ReflectionSeed;
  followUp?: string;
  meta?: {
    compatibility?: any;
    analysisSource?: "local" | "cloud";
    softEnforcement?: any;
  };
  reaction?: string;
  onReact?: (emoji: string) => void;
  bookmarked?: boolean;
  onBookmark?: () => void;
  onRetry?: () => void;
  onDelete?: () => void;
  avatarSrc?: string;
  companionDisplayName?: string;
}) {
  const isUser = role === "user";

  // ── Copy ──────────────────────────────────────────────────────────
  const [copied, setCopied] = useState(false);
  function copyMessage() {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {/* ignore */});
  }

  // ── TTS ───────────────────────────────────────────────────────────
  // `preparing` covers the network+synthesis wait for the first chunk;
  // `speaking` only turns on once audio (or the speechSynthesis fallback)
  // actually starts — see playChunkedTTS's onStart doc comment.
  const [preparing, setPreparing] = useState(false);
  const [speaking, setSpeaking]   = useState(false);
  const ttsAbortRef = useRef<AbortController | null>(null);

  async function doSpeak() {
    // Cancel any previous in-flight request/playback for this bubble.
    ttsAbortRef.current?.abort();
    // #254: and any OTHER reading — the automatic one, or another message's — so two never overlap.
    stopAutoSpeech();
    stopBubbleSpeech();
    const abort = new AbortController();
    ttsAbortRef.current = abort;
    currentBubbleSpeech = abort;

    setPreparing(true);
    setSpeaking(false);
    await playChunkedTTS(content, {
      signal: abort.signal,
      onStart: () => { setPreparing(false); setSpeaking(true); },
      onDone: () => {
        setPreparing(false);
        setSpeaking(false);
        if (ttsAbortRef.current === abort) ttsAbortRef.current = null;
      },
      // 🔴 Say what happened and what fixes it, rather than quietly handing
      // the person a worse voice. Signing in removes the limit entirely.
      onVoiceQuotaReached: () => onNotice?.(VOICE_QUOTA_NUDGE),
    });
    // Stopped by another reading: playChunkedTTS returns without onDone on abort — reset this
    // button so it does not stay on "speaking".
    if (abort.signal.aborted && ttsAbortRef.current === abort) {
      ttsAbortRef.current = null;
      setPreparing(false);
      setSpeaking(false);
    }
    if (currentBubbleSpeech === abort) currentBubbleSpeech = null;
  }

  function toggleSpeak() {
    if (typeof window === "undefined") return;
    if (preparing || speaking) {
      ttsAbortRef.current?.abort();
      ttsAbortRef.current = null;
      setPreparing(false);
      setSpeaking(false);
      return;
    }
    void doSpeak();
  }

  const seed = !isUser
    ? getReflectionSeedCard({ message: content, reflectionSeed } as any)
    : null;

  const assistantBase = [
    "relative",
    "bg-gradient-to-br from-slate-900/85 via-slate-900/80 to-indigo-950/85",
    "text-zinc-100",
    "border border-indigo-400/40",
    "backdrop-blur-md",
    "shadow-[0_18px_40px_rgba(15,23,42,0.9)]",
    "before:absolute before:-start-1.5 before:top-2 before:bottom-2 before:w-[3px]",
    "before:rounded-full",
    "before:bg-gradient-to-b",
    "before:from-indigo-400/90 before:via-sky-400/85 before:to-emerald-400/90",
    "animate-imotaraAssistantIn",
    "im-assistant-breath-glow",
  ];

  if (replySource === "openai") {
    assistantBase.push(
      "border-emerald-400/60",
      "shadow-[0_18px_40px_rgba(16,185,129,0.8)]",
    );
  }

  const assistantHover: string[] = [];
  if (!isUser) {
    assistantHover.push(
      "hover:scale-[1.01]",
      "hover:shadow-[0_0_28px_rgba(129,140,248,0.7)]",
      "hover:brightness-110",
      "hover:saturate-125",
    );
    if (replySource === "openai") {
      assistantHover.push(
        "hover:shadow-[0_0_36px_rgba(52,211,153,0.85)]",
        "hover:translate-y-[-1px]",
      );
    }
  }

  const bubbleClass = [
    "min-w-0 max-w-[85%] rounded-2xl px-4 py-3 text-sm sm:max-w-[75%] transition-all",
    isUser
      ? "animate-msg-appear im-user-bubble-bg text-white shadow-[0_18px_40px_rgba(15,23,42,0.85)]"
      : assistantBase.join(" "),
    ...assistantHover,
    highlighted
      ? "ring-2 ring-amber-300 ring-offset-2 ring-offset-black/40 animate-pulse"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const showDebug =
    role === "assistant" &&
    (debugEmotion || debugEmotionSource || replySource);

  const originForBadge =
    replySource === "openai"
      ? "openai"
      : replySource
        ? "local-fallback"
        : "unknown";

  // ✅ Avoid duplicate rendering:
  // Sometimes `content` already contains the same followUp line (because we now use it as the bridge).
  // In that case, don't render followUp separately in the bubble.
  const normForFollowUp = (s: string): string =>
    String(s ?? "")
      .replace(/\.\.\./g, "…")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .replace(/[\s\.!?؟؟…]+$/g, "");

  const fuNorm = normForFollowUp(followUp?.trim() ?? "");
  const contentNorm = normForFollowUp(content ?? "");

  const shouldShowFollowUp =
    role === "assistant" && fuNorm.length > 0 && !contentNorm.includes(fuNorm);

  return (
    <div
      ref={attachRef}
      className={`group flex items-start gap-2 ${isUser ? "justify-end" : "justify-start"}`}
    >
      {/* UX-2 — companion avatar pinned to bot messages */}
      {!isUser && (
        avatarSrc
          ? <Image src={avatarSrc} alt="Companion" width={24} height={24} className="mt-1 h-6 w-6 shrink-0 rounded-full object-cover" />
          : <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/25 text-[9px] font-bold text-indigo-300">I</div>
      )}
      <div className={bubbleClass}>
        {!isUser && seed ? (
          <div className="mb-2 rounded-2xl border border-white/15 bg-black/30 px-3 py-2 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[12px] font-semibold text-zinc-100">
                {seed.title}
              </p>
              <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-zinc-300">
                {seed.label}
              </span>
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-zinc-200/90">
              {seed.prompt}
            </p>
          </div>
        ) : null}

        <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
          {content}
        </div>
        {shouldShowFollowUp ? (
          <div className="mt-2 text-sm text-zinc-200/90">
            {followUp!.trim()}
          </div>
        ) : null}

        <div
          className={`mt-1 text-[11px] ${isUser ? "text-zinc-100/80" : "text-zinc-300"
            }`}
        >
          {(typeof localStorage === "undefined" || localStorage.getItem("imotara.chat.showTimestamps.v1") === "1") && (
            <><DateText ts={time} />{" · "}</>
          )}
          {isUser ? "You" : (companionDisplayName || "Imotara")}
          {!isUser && meta?.compatibility ? (
            <span
              className={[
                "ms-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px]",
                meta.compatibility.ok === true
                  ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-800 dark:text-emerald-100"
                  : "border-rose-400/40 bg-rose-400/10 text-rose-100",
              ].join(" ")}
            >
              {typeof meta.compatibility.summary === "string"
                ? meta.compatibility.summary
                : meta.compatibility.ok === true
                  ? "OK"
                  : "Issues"}
            </span>
          ) : null}
          {!isUser && meta?.softEnforcement ? (
            <SoftEnforcementNotes meta={meta} />
          ) : null}
          {isUser && sessionId ? (
            <>
              {" · "}
              <Link
                href={`/history?sessionId=${encodeURIComponent(
                  sessionId,
                )}&messageId=${encodeURIComponent(id)}`}
                className="underline decoration-amber-300/70 underline-offset-2 hover:text-amber-300"
              >
                View in History →
              </Link>
            </>
          ) : null}
        </div>

        {showDebug && (
          <div className="mt-0.5 flex items-center gap-1 text-[10px] text-zinc-500">
            {replySource && (
              <>
                <ReplyOriginBadge origin={originForBadge as any} />
                <span className="text-zinc-600">·</span>
              </>
            )}
            <span>
              emotion:{" "}
              <span className="font-medium">{debugEmotion ?? "unknown"}</span>,
              derived:{" "}
              <span className="font-medium">
                {debugEmotionSource ?? "unknown"}
              </span>
            </span>
          </div>
        )}

        {/* #10: Emoji reactions + bookmark — only on assistant messages */}
        {!isUser && (onReact || onBookmark) && (
          <div className="mt-2 flex items-center gap-1">
            {onReact && getReactionEmojis().map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(emoji)}
                title={reaction === emoji ? "Remove reaction" : `React with ${emoji}`}
                className={`rounded-full px-1.5 py-0.5 text-sm transition hover:scale-110 ${
                  reaction === emoji
                    ? "bg-white/15 ring-1 ring-white/30"
                    : "opacity-40 hover:opacity-80"
                }`}
              >
                {emoji}
              </button>
            ))}
            {reaction && (
              <span className="ms-1 text-[10px] text-zinc-500">you reacted</span>
            )}
            {/* Copy */}
            <button
              type="button"
              onClick={copyMessage}
              title="Copy message"
              className={`ms-auto rounded-full p-1 transition hover:scale-110 ${
                copied ? "text-emerald-400" : "text-zinc-600 hover:text-zinc-300"
              }`}
            >
              {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>

            {/* TTS */}
            {typeof window !== "undefined" && "speechSynthesis" in window && (
              <button
                type="button"
                onClick={toggleSpeak}
                title={preparing ? "Preparing voice…" : speaking ? "Stop reading" : "Read aloud"}
                className={`rounded-full p-1 transition hover:scale-110 ${
                  preparing || speaking ? "text-sky-400" : "text-zinc-600 hover:text-sky-300"
                } ${speaking ? "animate-pulse" : ""}`}
              >
                {preparing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : speaking ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            {onBookmark && (
              <button
                type="button"
                onClick={onBookmark}
                title={bookmarked ? "Remove bookmark" : "Bookmark this message"}
                className={`rounded-full p-1 transition hover:scale-110 ${
                  bookmarked
                    ? "text-amber-400 animate-star-pop"
                    : "text-zinc-600 hover:text-amber-300"
                }`}
              >
                <Star className="h-3.5 w-3.5" fill={bookmarked ? "currentColor" : "none"} />
              </button>
            )}

            {/* Retry — shown when cloud failed and local fallback was used */}
            {onRetry && replySource === "fallback" && (
              <button
                type="button"
                onClick={onRetry}
                title="Retry with cloud"
                className="ms-1 rounded-full border border-amber-400/30 bg-amber-500/8 px-2 py-0.5 text-[10px] font-semibold text-amber-300 transition hover:bg-amber-500/15"
              >
                ↺ Retry
              </button>
            )}

            {/* Delete — assistant message */}
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                title="Delete message"
                className="rounded-full p-1 text-zinc-300 transition hover:scale-110 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Reaction (left) + Delete (right) — combined row under user message */}
        {isUser && (reaction || onDelete) && (
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div>
              {reaction && (
                <span
                  className="rounded-full border border-white/10 bg-white/8 px-2 py-0.5 text-base leading-none"
                  title={`${companionDisplayName || "Imotara"} reacted`}
                >
                  {reaction}
                </span>
              )}
            </div>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                title="Delete message"
                className="rounded-full p-1 text-zinc-300 opacity-0 group-hover:opacity-100 transition-opacity hover:scale-110 hover:text-rose-400"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SoftEnforcementNotes({ meta }: { meta: any }) {
  const [qa] = useState(() => {
    // Public-release lock: QA UI must never activate in production
    if (process.env.NODE_ENV === "production") return false;
    try {
      return window.localStorage.getItem("imotaraQa") === "1";
    } catch {
      return false;
    }
  });

  if (process.env.NODE_ENV === "production") return null;
  if (!qa) return null;

  const msgNotes: string[] = meta?.softEnforcement?.message?.notes ?? [];
  const fuNotes: string[] = meta?.softEnforcement?.followUp?.notes ?? [];
  const all = [
    ...msgNotes.map((n) => `message: ${n}`),
    ...fuNotes.map((n) => `followUp: ${n}`),
  ];

  if (!all.length) {
    return (
      <details className="ms-2 inline-block align-middle">
        <summary className="cursor-pointer select-none text-[11px] text-zinc-400">
          QA notes
        </summary>
        <div className="mt-1 rounded-xl border border-white/10 bg-black/30 px-2 py-1 text-[11px] text-zinc-300">
          (none)
        </div>
      </details>
    );
  }

  return (
    <details className="ms-2 inline-block align-middle">
      <summary className="cursor-pointer select-none text-[11px] text-amber-200/80">
        QA notes
      </summary>
      <div className="mt-1 rounded-xl border border-white/10 bg-black/30 px-2 py-1 text-[11px] text-zinc-200">
        <ul className="list-inside list-disc space-y-0.5">
          {all.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      </div>
    </details>
  );
}
