// Owner 31 Dec 2026: "light theme ⇒ everything light, dark ⇒ everything dark — never mixed". Pages shown
// INSIDE the phone app (/embed/…) follow the APP's own theme, which the app passes as ?theme=light|dark
// (absent ⇒ dark, the app default). It is remembered for the visit, so links inside the page (story list →
// story) keep it. The TV layout (tv=1) is always dark. Not the phone's OS setting, not the website's choice.
export const EMBED_THEME_KEY = "imotara.embed.theme";

/** Only these pages follow the app; calls and family pages stay dark always (#281). */
export const THEMED_EMBED = /^\/embed\/(stars|yoga|stories)(\/|$)/;

export function embedTheme(search: string, remembered: string | null, pathname = "/embed/stars"): "light" | "dark" {
  const q = new URLSearchParams(search);
  if (q.get("tv") === "1" || !THEMED_EMBED.test(pathname)) return "dark";
  const t = q.get("theme");
  if (t === "light" || t === "dark") return t;
  return remembered === "light" ? "light" : "dark";
}
