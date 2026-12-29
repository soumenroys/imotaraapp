// #360: Stories is hidden (page 404, no ☰ row) unless IMOTARA_STORIES=on. Read at request time, so the
// owner's switch works without a new build. Off by default until the owner has seen the page.
export function storiesOn(): boolean {
  return String(process.env.IMOTARA_STORIES ?? "").trim().toLowerCase() === "on";
}
