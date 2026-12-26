// #334 "Today's sky": sidereal (Lahiri) positions of the 9 Vedic bodies at a moment. Server only (astronomy).
import * as A from "astronomy-engine";
import { lahiri, tropicalPositions, type PlanetPos } from "./chart";

const VEDIC = new Set(["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]);
const norm = (x: number) => ((x % 360) + 360) % 360;

export function skyAt(when: Date): PlanetPos[] {
  const ay = lahiri(A.MakeTime(when));
  return tropicalPositions(when)
    .filter((p) => VEDIC.has(p.name))
    .map((p) => {
      const lon = norm(p.lon - ay);
      return { name: p.name, lon: +lon.toFixed(3), sign: Math.floor(lon / 30), deg: +(lon % 30).toFixed(2), retro: p.retro, house: null };
    });
}
