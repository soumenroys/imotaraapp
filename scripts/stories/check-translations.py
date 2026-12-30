#!/usr/bin/env python3
"""#360 Stories: check translated story files before they are used.
  python3 -I scripts/stories/check-translations.py "<translations folder>" [lang ...]
Each <lang>/<id>.json must parse, have the same id, the same number of paragraphs as the English, no empty
text, no banned word, a sensible length, and (for non-Latin scripts) no long run of English left in it.
Prints one line per language and lists every problem file; exit 1 if any problem."""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
EN = {s["id"]: s for s in json.loads((ROOT / "src/data/stories/stories.json").read_text(encoding="utf-8"))}
LANGS = ["hi", "bn", "mr", "te", "pa", "ur", "ar", "he", "de", "es", "fr", "pt", "ru", "zh", "ja", "id", "ta", "kn", "gu", "ml", "or"]
LATIN = {"de", "es", "fr", "pt", "id"}
BANNED = re.compile(r"chatbot|therap|терапи|thérap|Therapie|terapi|セラピ|治疗|علاج نفسي|תרפי|थेरेपी|থেরাপি|தெரபி|ಥೆರಪಿ|થેરાપી|തെറാപ്പി|ଥେରାପି", re.I)
# "AI" only in capitals (French "j'ai", Portuguese "ai!" are ordinary words); "bot" is the German verb "bot"
# (offered), so for German only the capitalised noun "Bot" counts.
BANNED_AI = re.compile(r"\bAI\b")
BANNED_BOT = {"de": re.compile(r"\bBots?\b")}
BOT_DEFAULT = re.compile(r"\bbots?\b", re.I)

def banned(lang, text):
    return bool(BANNED.search(text) or BANNED_AI.search(text) or BANNED_BOT.get(lang, BOT_DEFAULT).search(text))
# rough size of a translation compared with the English (characters)
RATIO = {"zh": (0.2, 0.9), "ja": (0.3, 1.2)}

def problems(lang, sid, path):
    out = []
    try:
        t = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        return [f"bad JSON ({e.__class__.__name__})"]
    en = EN.get(sid)
    if not en:
        return ["unknown id"]
    if t.get("id") != sid:
        out.append("id mismatch")
    paras, title, teaches = t.get("paras"), t.get("title"), t.get("teaches")
    if not isinstance(paras, list) or len(paras) != len(en["paras"]):
        out.append(f"paragraphs {len(paras) if isinstance(paras, list) else '?'} vs {len(en['paras'])}")
        paras = paras if isinstance(paras, list) else []
    if not title or not teaches or any(not isinstance(p, str) or not p.strip() for p in paras):
        out.append("empty text")
    text = " ".join([str(title), *map(str, paras), str(teaches)])
    if banned(lang, text) and not banned("en", " ".join([en["title"], *en["paras"], en["teaches"]])):
        out.append("banned word")
    if re.search(r"[A-Z]{2}-\d{3}", text):
        out.append("internal story number left in (e.g. VU-035)")
    lo, hi = RATIO.get(lang, (0.6, 2.6))
    r = len(text) / max(1, len(" ".join([en["title"], *en["paras"], en["teaches"]])))
    if not lo <= r <= hi:
        out.append(f"length ratio {r:.2f}")
    if lang not in LATIN:
        latin_runs = re.findall(r"(?:\b[A-Za-z]{3,}\b[\s,;:'’-]+){5,}", text)
        if latin_runs:
            out.append(f"English left: {latin_runs[0][:60]!r}")
    return out

def main():
    base = pathlib.Path(sys.argv[1])
    langs = sys.argv[2:] or LANGS
    bad_total = 0
    for lang in langs:
        d = base / lang
        files = sorted(d.glob("*.json")) if d.exists() else []
        bad = {}
        for f in files:
            p = problems(lang, f.stem, f)
            if p:
                bad[f.stem] = p
        missing = len(EN) - len(files)
        print(f"{lang}: {len(files)} files, {len(files) - len(bad)} ok, {len(bad)} with problems, {missing} not done")
        for k, v in list(bad.items())[:40]:
            print(f"   {k}: {'; '.join(v)}")
        bad_total += len(bad)
    sys.exit(1 if bad_total else 0)

main()
