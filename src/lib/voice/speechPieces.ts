// #371 (owner 01 Jan 2027): Stars waited for the voice of the WHOLE reading before saying a word — a long
// silent pause. Split into pieces at sentence ends: a short first piece (starts quickly), then bigger ones,
// fetched while the previous plays (as chat already does). Works for every script's full stop:
// . ! ? … । ॥ 。 ！ ？ ؟ ۔ and line breaks.
// Chinese / Japanese put no space after 。！？ — split right after them too.
const END = /(?<=[.!?…।॥؟۔])\s+|(?<=[。！？])\s*|\n+/u;

export function speechPieces(text: string, firstMax = 180, restMax = 450): string[] {
  const sentences = text.split(END).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    const max = out.length === 0 ? firstMax : restMax;
    if (cur && (cur + " " + s).length > max) { out.push(cur); cur = s; }
    else cur = cur ? cur + " " + s : s;
  }
  if (cur) out.push(cur);
  return out.length ? out : [text];
}
