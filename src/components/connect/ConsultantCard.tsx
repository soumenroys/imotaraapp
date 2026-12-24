// src/components/connect/ConsultantCard.tsx
"use client";

import { languageLabel } from "@/lib/connect/languages";
import Modal from "@/components/ui/Modal";
import { useState } from "react";
import { Star, Globe, CircleDot, MessageCircle, Mic, Video, Heart, X, Loader2, Clock } from "lucide-react";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import { MEDICAL_SYSTEM_LABEL } from "@/lib/connect/doctors";
import { DOCTOR_USER_NOTE, countryLabel } from "@/lib/connect/doctorUserTerms";

const ROLE_CATEGORY_LABELS: Record<string, string> = {
  wellness_companion: "🧘 Wellness Companion",
  friend:             "🤝 Friend",
  dad:                "👨 Dad",
  mom:                "👩 Mom",
  sister:             "👧 Sister",
  brother:            "👦 Brother",
  grandfather:        "👴 Grandfather",
  grandmother:        "👵 Grandmother",
  yoga_instructor:    "🧘 Yoga Instructor",
  fitness_companion:  "💪 Fitness Companion",
  doctor:             "🩺 Doctor",
};

/** #310: what a user sees about a doctor — system, licence country, registration. */
function DoctorFacts({ c, full }: { c: Consultant; full?: boolean }) {
  if (c.role_category !== "doctor") return null;
  const system = c.medical_system ? (MEDICAL_SYSTEM_LABEL as Record<string, string>)[c.medical_system] ?? c.medical_system : "";
  const where = countryLabel(c.licence_country);
  return (
    <div className="mt-1 space-y-0.5 text-[11px] text-zinc-400">
      <p>{[system, where && `Licensed in ${where}`].filter(Boolean).join(" · ")}</p>
      {c.cross_border && (
        <p className="inline-block rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] text-sky-300">🌍 Licensed in another country — general discussion only</p>
      )}
      {full && c.qualification && <p>{c.qualification}</p>}
      {full && c.licence_number && (
        <p>Registration no. {c.licence_number}{c.licensing_authority ? ` · ${c.licensing_authority}` : ""}</p>
      )}
      {full && <p className="pt-1 text-zinc-500">{DOCTOR_USER_NOTE}</p>}
    </div>
  );
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹", USD: "$", EUR: "€", GBP: "£", AED: "د.إ", SGD: "S$", AUD: "A$",
};

interface AvailabilityWindow {
  // Registration writes `days` (multi-day picker); the profile-edit UI
  // writes singular `day` — both shapes can exist in the same DB column
  // depending on which flow last wrote a given entry.
  day?: string;
  days?: string[];
  start: string;
  end: string;
  timezone?: string;
}

interface Consultant {
  id: string;
  display_name: string;
  gender: "male" | "female" | null;
  photo_url: string | null;
  bio: string | null;
  expertise_tags: string[];
  languages: string[];
  session_types: string[];
  /** #281: audio/video this companion offers WITH a price (empty while calls are off). */
  call_modes?: string[];
  role_category: string;
  rate_per_min: number;
  currency_code: string;
  availability_note: string | null;
  availability_windows?: AvailabilityWindow[] | null;
  is_online: boolean;
  is_busy: boolean;
  rating_avg: number;
  rating_count: number;
  sessions_completed: number;
  balance_minutes?: number;
  /** #310 doctors only (present while the doctor switch is on). */
  medical_system?: string | null;
  qualification?: string | null;
  licence_number?: string | null;
  licensing_authority?: string | null;
  licence_country?: string | null;
  cross_border?: boolean;
}

interface Props {
  consultant: Consultant;
  isFavorite?: boolean;
  favLoading?: boolean;
  onToggleFavorite?: (e: React.MouseEvent) => void;
  onTalkNow: (consultantId: string, mode?: "audio" | "video") => void;
  onRequestMeeting: (consultantId: string) => void;
}

export default function ConsultantCard({
  consultant,
  isFavorite, favLoading, onToggleFavorite,
  onTalkNow, onRequestMeeting,
}: Props) {
  const [showProfile, setShowProfile] = useState(false);
  const sym = CURRENCY_SYMBOLS[consultant.currency_code] ?? consultant.currency_code;
  const langNames = consultant.languages.map(languageLabel);

  return (
    <>
      {/* ── Card ── */}
      <div
        className="imotara-glass-card flex flex-col rounded-2xl p-5 shadow-lg transition hover:shadow-xl cursor-pointer"
        onClick={() => setShowProfile(true)}
      >
        {/* Header row */}
        <div className="flex items-start gap-3 mb-3">
          {/* Avatar */}
          <div className="relative shrink-0">
            {consultant.photo_url ? (
              <img
                src={consultant.photo_url}
                alt={consultant.display_name}
                className="h-14 w-14 rounded-full object-cover ring-2 ring-white/10"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-500/20 text-2xl ring-2 ring-white/10">
                {consultant.gender === "female" ? "👩" : "👨"}
              </div>
            )}
            {/* Online dot */}
            <span className={`absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-zinc-900 ${consultant.is_online ? "bg-emerald-400" : "bg-zinc-600"}`} />
          </div>

          {/* Name / role / rating */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-base font-semibold text-zinc-50 leading-snug">{consultant.display_name}</h3>
              {consultant.is_busy ? (
                <span className="shrink-0 rounded-full bg-orange-500/20 px-2 py-0.5 text-[10px] font-medium text-orange-400">In Session</span>
              ) : consultant.is_online ? (
                <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-400">● Online</span>
              ) : (
                <span className="shrink-0 rounded-full bg-zinc-700/50 px-2 py-0.5 text-[10px] text-zinc-500">Offline</span>
              )}
            </div>

            {consultant.role_category && (
              <span className="mt-0.5 inline-block rounded-full bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-400">
                {ROLE_CATEGORY_LABELS[consultant.role_category] ?? consultant.role_category}
              </span>
            )}
            <DoctorFacts c={consultant} />

            <div className="mt-1 flex items-center gap-1.5 text-xs">
              <Star size={11} className="fill-amber-400 text-amber-400" />
              <span className="font-medium text-zinc-300">
                {consultant.rating_avg > 0 ? consultant.rating_avg.toFixed(1) : "New"}
              </span>
              {consultant.rating_count > 0 && (
                <span className="text-zinc-500">({consultant.rating_count})</span>
              )}
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-400">{consultant.sessions_completed} {consultant.sessions_completed === 1 ? "session" : "sessions"}</span>
            </div>
          </div>

          {/* Price + heart — right column */}
          <div className="shrink-0 flex flex-col items-end gap-1.5">
            {onToggleFavorite && (
              <button
                onClick={(e) => { e.stopPropagation(); onToggleFavorite(e); }}
                disabled={favLoading}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-zinc-400 transition hover:text-rose-400"
                title={isFavorite ? "Remove from favorites" : "Save to favorites"}
              >
                {favLoading
                  ? <Loader2 size={12} className="animate-spin" />
                  : <Heart size={13} className={isFavorite ? "fill-rose-400 text-rose-400" : ""} />
                }
              </button>
            )}
            <div className="text-right">
              {Number(consultant.rate_per_min) === 0 ? (
                <p className="text-base font-semibold text-emerald-400">Free</p>
              ) : (
                <>
                  <p className="text-base font-semibold text-violet-300">{sym}{consultant.rate_per_min}</p>
                  <p className="text-xs text-zinc-500">/min</p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Bio */}
        {consultant.bio && (
          <p className="mb-3 line-clamp-3 text-sm leading-relaxed text-zinc-300">{consultant.bio}</p>
        )}

        {/* Expertise tags */}
        {consultant.expertise_tags.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {consultant.expertise_tags.slice(0, 4).map((tag) => (
              <span key={tag} className="rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-400 border border-white/8">
                {tag}
              </span>
            ))}
            {consultant.expertise_tags.length > 4 && (
              <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-500 border border-white/8">
                +{consultant.expertise_tags.length - 4} more
              </span>
            )}
          </div>
        )}

        {/* Languages */}
        {langNames.length > 0 && (
          <div className="mb-3 flex items-center gap-1.5 text-xs text-zinc-500">
            <Globe size={11} />
            <span>{langNames.slice(0, 3).join(" · ")}</span>
            {langNames.length > 3 && <span>+{langNames.length - 3}</span>}
          </div>
        )}

        {/* Session types */}
        {(consultant.session_types ?? []).length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {(consultant.session_types ?? []).map((t) => (
              <span key={t} className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                t === "chat"  ? "border-blue-500/30 bg-blue-500/10 text-blue-400"
                : t === "audio" ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                : "border-violet-500/30 bg-violet-500/10 text-violet-400"
              }`}>
                {t === "chat" ? <MessageCircle size={9} /> : t === "audio" ? <Mic size={9} /> : <Video size={9} />}
                {t === "chat" ? "Chat" : t === "audio" ? "Audio" : "Video"}
              </span>
            ))}
          </div>
        )}

        {/* CTA buttons */}
        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
          {consultant.is_online && !consultant.is_busy ? (
            <button
              onClick={() => onTalkNow(consultant.id)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
            >
              <CircleDot size={14} />
              Talk Now
            </button>
          ) : null}
          {/* #281: start an audio/video call now (only while calls are on and offered) */}
          {consultant.is_online && !consultant.is_busy && callsEnabled() &&
            (["audio", "video"] as const).filter((m) => (consultant.call_modes ?? []).includes(m)).map((m) => (
              <button
                key={m}
                onClick={() => onTalkNow(consultant.id, m)}
                aria-label={m === "video" ? "Start a video call" : "Start an audio call"}
                className="flex items-center justify-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                {m === "video" ? <Video size={13} /> : <Mic size={13} />}
                {m === "video" ? "Video" : "Audio"}
              </button>
            ))}
          {consultant.is_online && !consultant.is_busy ? null : (
            <button
              onClick={() => onRequestMeeting(consultant.id)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/10"
            >
              <MessageCircle size={14} />
              Request Meeting
            </button>
          )}
        </div>
      </div>

      {/* ── Profile modal ── */}
      {showProfile && (
        <Modal
          open
          onClose={() => setShowProfile(false)}
          label={`${consultant.display_name} — profile`}
          backdropClassName="flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          className="imotara-glass-card w-full max-w-md rounded-2xl p-6 shadow-2xl overflow-y-auto max-h-[90vh]"
        >
          <div>
            {/* Modal header */}
            <div className="flex items-start gap-4 mb-5">
              <div className="relative shrink-0">
                {consultant.photo_url ? (
                  <img src={consultant.photo_url} alt={consultant.display_name}
                    className="h-20 w-20 rounded-full object-cover ring-2 ring-white/10" />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-violet-500/20 text-4xl ring-2 ring-white/10">
                    {consultant.gender === "female" ? "👩" : "👨"}
                  </div>
                )}
                <span className={`absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border-2 border-zinc-900 ${consultant.is_online ? "bg-emerald-400" : "bg-zinc-600"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-bold text-zinc-50">{consultant.display_name}</h2>
                {consultant.role_category && (
                  <span className="inline-block mt-0.5 rounded-full bg-violet-500/10 px-2 py-0.5 text-[11px] text-violet-400">
                    {ROLE_CATEGORY_LABELS[consultant.role_category] ?? consultant.role_category}
                  </span>
                )}
                <DoctorFacts c={consultant} full />
                <div className="mt-1 flex items-center gap-1.5 text-xs">
                  {consultant.is_busy ? (
                    <span className="rounded-full bg-orange-500/20 px-2 py-0.5 text-[11px] font-medium text-orange-400">In Session</span>
                  ) : consultant.is_online ? (
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-400">● Online now</span>
                  ) : (
                    <span className="rounded-full bg-zinc-700/50 px-2 py-0.5 text-[11px] text-zinc-500">Offline</span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-400">
                  <Star size={11} className="fill-amber-400 text-amber-400" />
                  <span>{consultant.rating_avg > 0 ? consultant.rating_avg.toFixed(1) : "New"}</span>
                  {consultant.rating_count > 0 && <span className="text-zinc-500">({consultant.rating_count} reviews)</span>}
                  <span className="text-zinc-600">·</span>
                  <span>{consultant.sessions_completed} {consultant.sessions_completed === 1 ? "session" : "sessions"}</span>
                </div>
              </div>
              <button onClick={() => setShowProfile(false)}
                className="shrink-0 rounded-full p-1.5 text-zinc-500 hover:text-zinc-300 transition">
                <X size={18} />
              </button>
            </div>

            {/* Price */}
            <div className="mb-4 rounded-xl border border-violet-500/20 bg-violet-500/5 px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-zinc-400">Rate</span>
              {Number(consultant.rate_per_min) === 0 ? (
                <span className="text-xl font-bold text-emerald-400">Free</span>
              ) : (
                <span className="text-xl font-bold text-violet-300">{sym}{consultant.rate_per_min}<span className="text-sm font-normal text-zinc-500">/min</span></span>
              )}
            </div>

            {/* Bio */}
            {consultant.bio && (
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-2">About</p>
                <p className="text-sm leading-relaxed text-zinc-300">{consultant.bio}</p>
              </div>
            )}

            {/* Specialties */}
            {consultant.expertise_tags.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-2">Specialties</p>
                <div className="flex flex-wrap gap-1.5">
                  {consultant.expertise_tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-white/5 border border-white/8 px-2.5 py-0.5 text-[11px] text-zinc-400">{tag}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Languages */}
            {langNames.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-2">Languages</p>
                <div className="flex flex-wrap gap-1.5">
                  {langNames.map((l) => (
                    <span key={l} className="rounded-full bg-white/5 border border-white/8 px-2.5 py-0.5 text-[11px] text-zinc-400">{l}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Session types */}
            {(consultant.session_types ?? []).length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-2">Session Types</p>
                <div className="flex flex-wrap gap-1.5">
                  {(consultant.session_types ?? []).map((t) => (
                    <span key={t} className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                      t === "chat"  ? "border-blue-500/30 bg-blue-500/10 text-blue-400"
                      : t === "audio" ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                      : "border-violet-500/30 bg-violet-500/10 text-violet-400"
                    }`}>
                      {t === "chat" ? <MessageCircle size={10} /> : t === "audio" ? <Mic size={10} /> : <Video size={10} />}
                      {t === "chat" ? "Text Chat" : t === "audio" ? "Audio Call" : "Video Call"}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Availability — structured slots preferred over plain note */}
            {(consultant.availability_windows?.length || consultant.availability_note) && (
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-2">Availability</p>
                {consultant.availability_windows && consultant.availability_windows.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {consultant.availability_windows.map((w, i) => (
                      <span key={i} className="inline-flex items-center gap-1 rounded-lg bg-white/6 px-2.5 py-1 text-xs text-zinc-300">
                        <Clock size={10} className="shrink-0 text-violet-400" />
                        {(w.days?.length ? w.days.join(", ") : w.day) ?? ""} {w.start}–{w.end}{w.timezone ? ` ${w.timezone}` : ""}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-start gap-2 text-sm text-zinc-400">
                    <Clock size={13} className="mt-0.5 shrink-0" />
                    <span>{consultant.availability_note}</span>
                  </div>
                )}
              </div>
            )}

            {/* CTA */}
            <div className="flex gap-2 mt-2">
              {consultant.is_online && !consultant.is_busy ? (
                <button
                  onClick={() => { setShowProfile(false); onTalkNow(consultant.id); }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
                >
                  <CircleDot size={14} />
                  Talk Now
                </button>
              ) : (
                <button
                  onClick={() => { setShowProfile(false); onRequestMeeting(consultant.id); }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/10"
                >
                  <MessageCircle size={14} />
                  Request Meeting
                </button>
              )}
            </div>

            <p className="mt-4 text-[10px] leading-relaxed text-zinc-600">
              Imotara Connect provides peer wellness companionship only. Companions are not licensed therapists or medical professionals.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
