// #364: the only address parts the in-app Stories pages carry from page to page — the app's language and TV mode.
// Server code: the language list is written here (imotaraLang.ts is client-only — it uses React hooks).
const LANGS = new Set(["en", "bn", "hi", "mr", "ta", "te", "kn", "ml", "gu", "pa", "or", "ur", "ar", "he", "zh", "ja", "id", "es", "fr", "de", "pt", "ru"]);

export function embedQuery(sp: Record<string, string | string[] | undefined>): string {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const out = new URLSearchParams();
  const lang = one("lang");
  if (LANGS.has(lang)) out.set("lang", lang);
  if (one("tv") === "1") out.set("tv", "1");
  const s = out.toString();
  return s ? `?${s}` : "";
}
