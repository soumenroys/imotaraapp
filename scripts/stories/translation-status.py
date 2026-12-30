#!/usr/bin/env python3
"""#360 Stories: how far the translations are. python3 -I scripts/stories/translation-status.py "<translations folder>"
Per language: translated files, reviewed (second check logged), out of the library total."""
import json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
TOTAL = len(json.loads((ROOT / "src/data/stories/stories.json").read_text(encoding="utf-8")))
LANGS = ["hi", "bn", "mr", "te", "pa", "ur", "ar", "he", "de", "es", "fr", "pt", "ru", "zh", "ja", "id"]
base = pathlib.Path(sys.argv[1])
tt = tr = 0
for lang in LANGS:
    d = base / lang
    files = {f.stem for f in d.glob("*.json")} if d.exists() else set()
    reviewed = set()
    for log in (d.glob("_review_b*.txt") if d.exists() else []):
        for line in log.read_text(encoding="utf-8").splitlines():
            m = re.match(r"([a-z]{2}-\d{3}):", line.strip())
            if m:
                reviewed.add(m.group(1))
    reviewed &= files
    tt += len(files); tr += len(reviewed)
    print(f"{lang}: translated {len(files)}/{TOTAL} · reviewed {len(reviewed)}/{TOTAL}")
all_ = TOTAL * len(LANGS)
print(f"ALL: translated {tt}/{all_} ({100*tt/all_:.1f}%) · reviewed {tr}/{all_} ({100*tr/all_:.1f}%)")
