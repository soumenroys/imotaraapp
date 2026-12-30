#!/usr/bin/env python3
"""#360 Stories: pack the translated stories for the website.
  python3 -I scripts/stories/pack-translations.py "<translations folder>"
Reads <lang>/<id>.json (only files that pass check-translations.py), writes
  public/stories-text/<lang>/titles.json   id -> title (for the list)
  public/stories-text/<lang>/cNN.json      20 stories each, in library order (a story page loads one small file)
  src/lib/stories/translated.ts           which languages have stories, and how many
Stories not translated yet simply stay English on the page."""
import json, pathlib, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
src = (ROOT / "scripts/stories/check-translations.py").read_text(encoding="utf-8").replace("\nmain()\n", "\n")
check = {"__file__": str(ROOT / "scripts/stories/check-translations.py"), "__name__": "check"}
exec(compile(src, "check-translations.py", "exec"), check)  # reuse problems(), EN, LANGS without running main()

CHUNK = 20
ORDER = list(check["EN"].keys())
CHUNK_OF = {sid: i // CHUNK for i, sid in enumerate(ORDER)}

def main(base):
    out_root = ROOT / "public/stories-text"
    if out_root.exists():
        shutil.rmtree(out_root)
    counts = {}
    for lang in check["LANGS"]:
        d = base / lang
        good = {}
        for f in sorted(d.glob("*.json")) if d.exists() else []:
            if f.stem in check["EN"] and not check["problems"](lang, f.stem, f):
                t = json.loads(f.read_text(encoding="utf-8"))
                good[f.stem] = {"title": t["title"].strip(), "paras": [p.strip() for p in t["paras"]], "teaches": t["teaches"].strip()}
        if not good:
            continue
        od = out_root / lang
        od.mkdir(parents=True)
        (od / "titles.json").write_text(json.dumps({k: v["title"] for k, v in good.items()}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        chunks = {}
        for sid, v in good.items():
            chunks.setdefault(CHUNK_OF[sid], {})[sid] = v
        for c, items in chunks.items():
            (od / f"c{c:02d}.json").write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        counts[lang] = len(good)
        print(f"{lang}: {len(good)} stories packed")
    ts = ("// Written by scripts/stories/pack-translations.py — do not edit by hand.\n"
          "// #360: stories translated (and checked) per language; the rest show in English.\n"
          f"export const STORIES_TRANSLATED: Record<string, number> = {json.dumps(counts)};\n"
          f"export const STORIES_CHUNK = {CHUNK};\n")
    (ROOT / "src/lib/stories/translated.ts").write_text(ts, encoding="utf-8")

main(pathlib.Path(sys.argv[1]))
