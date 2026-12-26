#!/usr/bin/env python3
"""#334 (owner 26 Dec 2026): Indian villages for the birthplace map ("Daspur showed as Ghatal").
Input: GeoNames IN.txt (download.geonames.org/export/dump/IN.zip, CC-BY 4.0). Output: src/lib/astro/data/in_villages.tsv.gz
— populated places (feature class P) NOT already in cities.tsv.gz. Columns: name, ascii, lat, lon, near, local-script names.
Usage: python3 scripts/build-in-villages.py <path to IN.txt>"""
import gzip, math, sys, os

ROOT = os.path.join(os.path.dirname(__file__), "..", "src", "lib", "astro", "data")
have, big = set(), []
with gzip.open(os.path.join(ROOT, "cities.tsv.gz"), "rt", encoding="utf-8") as f:
    for line in f:
        if line.startswith("#"): continue
        c = line.rstrip("\n").split("\t")
        if c[4] != "IN": continue
        lat, lon = float(c[2]), float(c[3])
        have.add((c[1].lower(), round(lat, 2), round(lon, 2)))
        if int(c[6] or 0) >= 100000: big.append((lat, lon, c[1]))

# nearest big city: coarse grid so 500k lookups stay quick
grid = {}
for b in big: grid.setdefault((int(b[0]), int(b[1])), []).append(b)
def near(lat, lon):
    best, bd = "", 1e18
    for r in range(0, 6):
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if max(abs(dy), abs(dx)) != r: continue
                for b in grid.get((int(lat) + dy, int(lon) + dx), []):
                    d = (b[0] - lat) ** 2 + ((b[1] - lon) * math.cos(math.radians(lat))) ** 2
                    if d < bd: bd, best = d, b[2]
        if best and r >= 1: break
    return best

def local_names(alt):
    return "|".join(sorted({a for a in alt.split(",") if a and any(0x900 <= ord(ch) <= 0xDFF for ch in a)}))[:300]

rows = 0
out = os.path.join(ROOT, "in_villages.tsv.gz")
with open(sys.argv[1], encoding="utf-8") as f, gzip.open(out, "wt", encoding="utf-8", compresslevel=9) as w:
    w.write("# GeoNames IN (CC-BY 4.0, geonames.org), populated places not in cities.tsv: name\tascii\tlat\tlon\tnear\tlocal-script names\n")
    for line in f:
        c = line.rstrip("\n").split("\t")
        if len(c) < 18 or c[6] != "P": continue
        lat, lon = float(c[4]), float(c[5])
        if (c[2].lower(), round(lat, 2), round(lon, 2)) in have: continue
        w.write("\t".join([c[1], c[2], f"{lat:.5f}", f"{lon:.5f}", near(lat, lon), local_names(c[3])]) + "\n")
        rows += 1
print(rows, "villages ->", out, os.path.getsize(out), "bytes")
