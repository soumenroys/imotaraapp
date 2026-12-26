// #334 the astrology switch — no imports with side effects, so the proxy can use it too.
// IMOTARA_ASTROLOGY: "on" = everyone · "internal" = only accounts flagged
// app_metadata.imotara_internal (owner 26 Dec: test on live before users see it) · anything else = off.
export type AstroMode = "off" | "internal" | "on";

export function astrologyMode(): AstroMode {
  const v = (process.env.IMOTARA_ASTROLOGY ?? "").trim();
  return v === "on" ? "on" : v === "internal" ? "internal" : "off";
}

/** May this caller see astrology right now? */
export function astroAllowedFor(isInternal: boolean): boolean {
  const m = astrologyMode();
  return m === "on" || (m === "internal" && isInternal);
}

/** The page paths the proxy guards (the APIs guard themselves with astroGate). */
export function isStarsPath(pathname: string): boolean {
  return pathname === "/stars" || pathname.startsWith("/stars/");
}
