// src/lib/lang/imotaraLang.ts
//
// #362 (owner 31 Dec 2026): ONE language for all of Imotara. Change it on Stars, Yoga, Stories, the ☰ menu or
// Settings ⇒ chat replies, voice, menus, stars, yoga and stories all follow — on this page at once (no reload),
// in other open tabs, and in the account when signed in.
//
// 🔑 The one place it lives is profile.user.preferredLang (localStorage "imotara.profile.v1"), the same field
// Settings and the chat already use. A change is announced with the existing "imotara:profile-updated" event
// (chat, RtlInit and Settings already listen to it); other tabs get the browser's "storage" event, which
// RtlInit turns into the same event there.
//
// ⛔ The app's pages inside the phone/TV app pass ?lang= — there the APP owns the language, so pages hide the
// 🌐 button and never write the web profile from it (see inAppLang()).
import { useEffect, useState } from "react";
import type { ImotaraProfileV1, SupportedLang } from "@/lib/imotara/profile";

export const PROFILE_KEY = "imotara.profile.v1";
export const PROFILE_EVENT = "imotara:profile-updated";

/** The 22 languages, in the order Settings shows them, with each one's own name. */
export const IMOTARA_LANGS: ReadonlyArray<{ code: SupportedLang; native: string }> = [
  { code: "en", native: "English" },
  { code: "bn", native: "বাংলা" },
  { code: "hi", native: "हिन्दी" },
  { code: "mr", native: "मराठी" },
  { code: "ta", native: "தமிழ்" },
  { code: "te", native: "తెలుగు" },
  { code: "kn", native: "ಕನ್ನಡ" },
  { code: "ml", native: "മലയാളം" },
  { code: "gu", native: "ગુજરાતી" },
  { code: "pa", native: "ਪੰਜਾਬੀ" },
  { code: "or", native: "ଓଡ଼ିଆ" },
  { code: "ur", native: "اردو" },
  { code: "ar", native: "العربية" },
  { code: "he", native: "עברית" },
  { code: "zh", native: "中文" },
  { code: "ja", native: "日本語" },
  { code: "id", native: "Bahasa Indonesia" },
  { code: "es", native: "Español" },
  { code: "fr", native: "Français" },
  { code: "de", native: "Deutsch" },
  { code: "pt", native: "Português" },
  { code: "ru", native: "Русский" },
];

const CODES = new Set<string>(IMOTARA_LANGS.map((l) => l.code));

export function isImotaraLang(code: unknown): code is SupportedLang {
  return typeof code === "string" && CODES.has(code);
}

export function nativeName(code: string): string {
  return IMOTARA_LANGS.find((l) => l.code === code)?.native ?? code;
}

function readProfile(): ImotaraProfileV1 {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    const p = raw ? JSON.parse(raw) : null;
    return p && typeof p === "object" ? (p as ImotaraProfileV1) : {};
  } catch {
    return {};
  }
}

/** The language the person CHOSE, or null when they chose none ("auto"). Client only. */
export function readImotaraLang(): SupportedLang | null {
  if (typeof window === "undefined") return null;
  const v = String(readProfile().user?.preferredLang ?? "").trim().toLowerCase();
  return isImotaraLang(v) ? v : null;
}

/** ?lang= from the phone/TV app (the app owns the language there), else null. */
export function inAppLang(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const q = String(new URLSearchParams(window.location.search).get("lang") ?? "").trim().toLowerCase();
    return q && q !== "auto" ? q : null;
  } catch {
    return null;
  }
}

/**
 * Sets the ONE Imotara language: saves it, tells every open page (this tab now, other tabs through "storage"),
 * and saves it to the account when signed in (best effort; a guest/offline 401 changes nothing here).
 */
export function setImotaraLang(code: SupportedLang): void {
  if (typeof window === "undefined" || !isImotaraLang(code)) return;
  const prof = readProfile();
  const next: ImotaraProfileV1 = { ...prof, user: { ...(prof.user ?? {}), preferredLang: code } };
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  } catch {
    /* private mode: this page still switches below */
  }
  window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: next }));
  // Only the language key is sent: the sync route upserts just the keys it is given.
  fetch("/api/profile/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user: { preferredLang: code } }),
  }).catch(() => {});
}

/**
 * The language a page should show: the app's ?lang= inside the app, else the person's Imotara language,
 * else `fallback`. Re-renders whenever the language changes anywhere. "en" on the server and the first paint.
 */
export function useImotaraLang(fallback = "en"): string {
  const [lang, setLang] = useState(fallback);
  useEffect(() => {
    const pick = () => setLang(inAppLang() ?? readImotaraLang() ?? fallback);
    const id = window.setTimeout(pick, 0);
    window.addEventListener(PROFILE_EVENT, pick);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener(PROFILE_EVENT, pick);
    };
  }, [fallback]);
  return lang;
}
