// #367 (owner 31 Dec 2026): paste coordinates copied from Google Maps into the birthplace map.
// Accepts every form Google Maps hands out:
//   "22.57260, 88.36390"              (right-click → copy, or the search box)
//   "22°34'21.4"N 88°21'50.0"E"        (the place card, degrees-minutes-seconds)
//   "22.5726° N, 88.3639° E"           (decimal with hemisphere letters)
//   a Google Maps link with "@22.57,88.36,15z", "q=22.57,88.36", "ll=…" or "!3d22.57!4d88.36"
// Curly quotes (iPhone), ′ ″ primes, extra spaces and a missing comma are fine.
// Returns null unless both numbers are present and on the globe.

export interface Coords { lat: number; lon: number }

const round = (v: number) => +v.toFixed(6);

function valid(lat: number, lon: number): Coords | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat: round(lat), lon: round(lon) };
}

export function parseCoords(input: string): Coords | null {
  if (!input) return null;
  const s = input.trim()
    .replace(/[’‘′`´]/g, "'")
    .replace(/[“”″]|''/g, '"')
    .replace(/º/g, "°")
    .replace(/\u2212/g, "-");
  if (!s) return null;

  // Google Maps links.
  const link = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
    ?? s.match(/[@=](-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (link && /maps|goo\.gl|^https?:/i.test(s)) return valid(parseFloat(link[1]), parseFloat(link[2]));

  // Degrees [minutes [seconds]] with a hemisphere letter before or after, e.g. 22°34'21.4"N.
  const part = String.raw`([NSEW])?\s*(\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*'\s*)?(?:(\d+(?:\.\d+)?)\s*"\s*)?([NSEW])?`;
  const dms = [...s.toUpperCase().matchAll(new RegExp(part, "g"))].filter((m) => m[2] !== undefined);
  if (dms.length === 2) {
    const val = (m: RegExpMatchArray) => {
      const hemi = m[1] ?? m[5] ?? "";
      const v = parseFloat(m[2]) + (m[3] ? parseFloat(m[3]) / 60 : 0) + (m[4] ? parseFloat(m[4]) / 3600 : 0);
      return { v: hemi === "S" || hemi === "W" ? -v : v, hemi };
    };
    let a = val(dms[0]), b = val(dms[1]);
    if ((a.hemi === "E" || a.hemi === "W") && (b.hemi === "N" || b.hemi === "S")) [a, b] = [b, a];
    return valid(a.v, b.v);
  }

  // Two plain decimals ("22.5726, 88.3639", "22.5726 88.3639", "22.5726N 88.3639E").
  const nums = [...s.toUpperCase().matchAll(/(-?\d+(?:\.\d+)?)\s*°?\s*([NSEW])?/g)];
  if (nums.length === 2) {
    const v = nums.map((m) => {
      const x = parseFloat(m[1]);
      return { v: m[2] === "S" || m[2] === "W" ? -Math.abs(x) : x, hemi: m[2] ?? "" };
    });
    let [a, b] = v;
    if ((a.hemi === "E" || a.hemi === "W") && (b.hemi === "N" || b.hemi === "S")) [a, b] = [b, a];
    return valid(a.v, b.v);
  }
  return null;
}
