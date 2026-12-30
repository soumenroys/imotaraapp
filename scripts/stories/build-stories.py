#!/usr/bin/env python3
"""#360 Stories library: turn the owner-approved master file (865 retold stories, kept outside the repo in
Reports/Stories study/reports/) into src/data/stories/stories.json. Run again whenever the master changes:
  python3 -I scripts/stories/build-stories.py "<path to Imotara Stories library all stories.md>"
Every story is our own retelling of a public-domain plot (source line kept). Region + sub-filter come from the
story's part (ID prefix) and its tradition line; a story that matches no sub-filter stops the build."""
import json, re, sys, pathlib

FEELINGS = ["joy", "sorrow", "love", "anger", "kindness", "courage", "fear", "hope", "friendship", "wisdom"]
INDIA = {"VU": "vedas", "EP": "epics", "PU": "puranas", "RK": "ramakrishna", "BS": "saints", "FF": "folk", "BC": "bengali"}
REGION = {**{k: "india" for k in INDIA}, "AS": "asia", "ME": "me", "WE": "europe", "EE": "europe", "AF": "africa", "AM": "americas"}
# (region, sub, words in the tradition line) — first match wins, so the narrow ones come first
RULES = [
  ("india", "srilanka", ["sri lanka", "sinhal", "ceylon"]),
  ("asia", "tibet", ["tibet", "mongol", "kalmyk"]),
  ("asia", "japan", ["japan"]), ("asia", "korea", ["korea"]),
  ("asia", "china", ["zhuangzi", "mencius", "chinese", "confucius", "wang yangming", "lie zi", "liezi", "china", "tao"]),
  ("asia", "central", ["nasreddin", "kazakh", "uzbek", "kyrgyz", "tajik", "turkmen", "afghan"]),
  ("asia", "sea", ["malay", "lao", "tagalog", "shan", "pampango", "cambodia", "visayan", "vietnam", "burm", "thai", "khmer", "filipino", "indonesia", "java", "bali"]),
  ("me", "sufi", ["rumi", "attar", "rabia", "sufi"]),
  ("me", "persia", ["saadi", "ferdowsi", "persian", "hafez", "jami", "nizami"]),
  ("me", "turkey", ["nasreddin", "istanbul", "turkish"]),
  ("me", "caucasus", ["georgia", "armenia"]),
  ("me", "jewish", ["talmud", "jewish", "midrash", "hasid"]),
  ("me", "christian", ["gospel", "desert fathers", "francis", "golden legend", "christian", "saint"]),
  ("me", "arab", ["thousand and one", "ahiqar", "arab", "bedouin"]),
  ("europe", "fables", ["aesop", "la fontaine", "phaedrus", "babrius", "avianus"]),
  ("europe", "russia", ["tolstoy", "russian", "krylov", "polish", "czech", "slovak", "ukrain", "belarus", "slavic"]),
  ("europe", "balkans", ["serbian", "slovenian", "croatian", "bulgarian", "romanian", "albanian", "hungarian", "bosnian"]),
  ("europe", "greece", ["greek", "ovid", "roman", "latin", "homer"]),
  ("europe", "nordic", ["norwegian", "norse", "finnish", "estonian", "swedish", "danish folk", "icelandic", "latvian", "lithuanian", "sami"]),
  ("europe", "central", ["grimm", "hebel", "andersen", "dutch", "german", "flemish", "swiss", "austrian"]),
  ("europe", "british", ["irish", "welsh", "english", "scottish", "cornish", "manx"]),
  ("europe", "south", ["don juan manuel", "portug", "sicil", "basile", "spanish", "italian", "catalan", "perrault", "breton", "french", "medieval"]),
  ("africa", "north", ["kabyle", "berber", "egypt", "tunis", "morocc", "algeri"]),
  ("africa", "east", ["swahili", "somali", "maasai", "baganda", "kikuyu", "tigre", "malagasy", "ethiop", "amhara", "oromo", "luo", "chagga"]),
  ("africa", "southern", ["basotho", "zulu", "xhosa", "ila", "lamba", "namwanga", "tswana", "ndebele", "shona", "san "]),
  ("africa", "central", ["kongo", "benga", "mpongwe", "congo", "luba", "fang"]),
  ("africa", "west", ["yoruba", "vai", "gold coast", "efik", "ibibio", "bambara", "temne", "igbo", "hausa", "malink", "akan", "ashanti", "ewe", "wolof", "fulani", "mende", "dahomey", "fon"]),
  ("americas", "pacific", ["hawai", "tonga", "samoa", "fiji", "tahiti", "pacific"]),
  ("americas", "caribbean", ["puerto ric", "jamaica", "cuba", "haiti", "trinidad", "caribbean"]),
  ("americas", "north", ["gullah", "hudson valley", "chapman", "african-american", "united states", "appalach", "american settler"]),
  ("americas", "latin", ["popol vuh", "martí", "marti", "texcoco", "quiroga", "brazil", "mexic", "quechua", "nahua", "hernández", "ollantay", "saci", "inca", "maya", "aztec", "argentin", "chile", "peru", "colombia"]),
]

def sub_of(sid, region, tradition):
    pre = sid.split("-")[0]
    t = " " + tradition.lower() + " "
    for reg, sub, words in RULES:
        if reg == region and any(w in t for w in words):
            return sub
    if region == "india":
        return INDIA[pre]
    return None

def clean(s):
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
    s = re.sub(r"(?<!\w)\*(.+?)\*(?!\w)", r"\1", s)
    # internal cross-references like "(see VU-035)" or "(also in BS file, BS-067)" mean nothing to a reader
    s = re.sub(r"\s*\([^()]*\b[A-Z]{2}-\d{3}\b[^()]*\)", "", s)
    return s.strip()

# Owner 29 Dec (#360 safety re-screen): no legal-risk story, nothing that could hurt any community.
# Dropped: political / communal sensitivity, repeats of another story, or a modern author's text.
DROP = {"pu-041", "me-006", "me-014", "me-015", "me-041", "me-042", "me-057", "ff-009", "ff-051",
        "am-014", "am-037", "am-038", "am-039", "am-040", "am-041", "am-058"}
# Exact text edits, applied in order to title, paragraphs, lesson and source. Each must match.
EDITS = {
    "ff-033": [("The Tiger, the Brahman and the Jackal", "The Tiger, the Poor Man and the Jackal"),
               ("a poor, gentle Brahman", "a poor, gentle man"), ("Mr Brahman", "my friend"),
               ("Brahman's", "poor man's"), ("The Brahman", "The poor man"), ("the Brahman", "the poor man")],
    "bc-016": [("A poor weaver", "A poor man"), ("weaver's", "father's"), ("The weaver", "The father"),
               ("the weaver", "the father")],
    "af-097": [(", a little like the way some Malagasy women plait their hair", "")],
    "am-049": [("Negro Myths from the Georgia Coast (1888)", "1888 collection of Gullah tales from the Georgia coast")],
    "am-050": [("Negro Myths from the Georgia Coast (1888)", "1888 collection of Gullah tales from the Georgia coast")],
    "we-086": [("Take two, Taffy, take two-o-o", "Take two, take two, take two-o-o")],
}
BANNED_AFTER_EDIT = {"ff-033": "Brahman", "bc-016": "weaver", "af-097": "Malagasy women", "am-049": "Negro", "am-050": "Negro", "we-086": "Taffy"}

def apply_edits(story):
    for old, new in EDITS.get(story["id"], []):
        hit = False
        for k in ("title", "teaches", "source"):
            if old in story[k]:
                story[k] = story[k].replace(old, new); hit = True
        for i, x in enumerate(story["paras"]):
            if old in x:
                story["paras"][i] = x.replace(old, new); hit = True
        assert hit, (story["id"], old)
    bad = BANNED_AFTER_EDIT.get(story["id"])
    if bad:
        blob = " ".join([story["title"], story["teaches"], story["source"], *story["paras"]])
        assert bad not in blob, (story["id"], bad)
    return story

def main(src):
    text = pathlib.Path(src).read_text(encoding="utf-8")
    blocks = re.split(r"^### ", text, flags=re.M)[1:]
    out, bad, seen = [], [], []
    for b in blocks:
        lines = b.split("\n")
        m = re.match(r"([A-Z]{2}-\d{3}) · (.+)", lines[0].strip())
        if not m:
            continue
        sid, title = m.group(1), m.group(2).strip()
        seen.append(sid.lower())
        title = re.sub(r"\s*\((?:[^()]*\s)?(?:also )?in chat\)\s*$", "", title).strip()
        meta, paras, teaches, cur = {}, [], "", []
        body = "\n".join(lines[1:]).split("\n---")[0]
        for chunk in re.split(r"\n\s*\n", body):
            c = chunk.strip()
            if not c or c.startswith("#"):
                continue
            mm = re.match(r"\*\*(Tradition / collection|Feelings|For teens \(13–17\)|Source|Note):\*\*\s*(.*)", c, flags=re.S)
            if mm and not paras:
                # a meta block may hold several **Key:** lines
                for line in c.split("\n"):
                    k = re.match(r"\*\*(.+?):\*\*\s*(.*)", line.strip())
                    if k:
                        meta[k.group(1)] = k.group(2).strip()
                continue
            mt = re.match(r"\*\*What th(?:is story|ese stories) teach(?:es)?:\*\*\s*(.*)", c, flags=re.S)
            if mt:
                teaches = clean(mt.group(1).replace("\n", " "))
                continue
            if c.startswith("**Note:**"):
                continue
            paras.append(clean(c.replace("\n", " ")))
        feel = [f for f in re.split(r"[·,/ ]+", meta.get("Feelings", "").lower()) if f in FEELINGS]
        teen = meta.get("For teens (13–17)", "yes").lower().startswith("yes")
        region = REGION[sid[:2]]
        trad = clean(meta.get("Tradition / collection", ""))
        sub = sub_of(sid, region, trad)
        if not sub or not feel or not paras or not teaches:
            bad.append((sid, sub, feel, len(paras), bool(teaches), trad[:60]))
            continue
        words = sum(len(p.split()) for p in paras) + len(teaches.split())
        src_line = clean(meta.get("Source", "")).replace(" Retold in our own words.", "").strip()
        src_line = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", r"\2", src_line)  # [label](url) -> url (shown as a link)
        if sid.lower() in DROP:
            continue
        out.append({"id": sid.lower(), "title": clean(title), "region": region, "sub": sub, "tradition": trad,
                    "feelings": feel, "teen": teen, "minutes": max(1, round(words / 170)),
                    "paras": paras, "teaches": teaches, "source": src_line})
        apply_edits(out[-1])
    if bad:
        for x in bad:
            print("UNMAPPED/INCOMPLETE", x)
        sys.exit(1)
    ids = [s["id"] for s in out]
    assert not (DROP - set(seen)), ("drop id not found", DROP - set(seen))
    assert len(ids) == len(set(ids)), "duplicate ids"
    dest = pathlib.Path(__file__).resolve().parents[2] / "src/data/stories/stories.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    from collections import Counter
    print(len(out), "stories ->", dest)
    print(Counter(s["region"] for s in out))
    print(sorted(Counter((s["region"], s["sub"]) for s in out).items()))
    print("adults only:", [s["id"] for s in out if not s["teen"]])

main(sys.argv[1])
