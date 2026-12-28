// #358: Yoga & mudras is hidden (page 404, no ☰ row) unless IMOTARA_YOGA=on. Read at request time, so the
// owner's switch works without a new build. Off by default until the content review is done.
export function yogaOn(): boolean {
  return String(process.env.IMOTARA_YOGA ?? "").trim().toLowerCase() === "on";
}
