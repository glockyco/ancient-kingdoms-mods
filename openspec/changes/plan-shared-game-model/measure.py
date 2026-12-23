"""Measure sample share payloads. This does not validate game legality or create share links."""

import base64
import gzip
import json
import sqlite3
import sys
from pathlib import Path

if len(sys.argv) != 4:
    raise SystemExit("usage: measure.py PRIOR_DB CURRENT_DB GEARED_DUMMY_JSON")


def db(path):
    return sqlite3.connect(Path(path).resolve().as_uri() + "?mode=ro", uri=True)


prior = db(sys.argv[1])
current = db(sys.argv[2])
print("domain prior current removed added renamed")
for t in [
    "classes",
    "items",
    "skills",
    "quests",
    "zones",
    "monsters",
    "npcs",
    "gathering_resources",
]:

    def records(c, t=t):
        return dict(c.execute(f"select id,name from {t}"))

    a, b = records(prior), records(current)
    changed = [k for k in a.keys() & b.keys() if a[k] != b[k]]
    print(
        t,
        len(a),
        len(b),
        len(a.keys() - b.keys()),
        len(b.keys() - a.keys()),
        len(changed),
    )
scenario = json.loads(Path(sys.argv[3]).read_text())
player = scenario["baseScenario"]["player"]
mercs = [v["patch"]["mercenaries"][0] for v in scenario["variants"]]


def resolve(name, table="items"):
    if not name:
        return None
    match = current.execute(f"select id from {table} where name=?", (name,)).fetchall()
    if len(match) != 1:
        raise ValueError((name, match))
    return match[0][0]


def actor(a):
    slots = [None] * 16
    for x in a["equipment"]:
        if not 0 <= x["slot"] < 16 or slots[x["slot"]] is not None:
            raise ValueError(x["slot"])
        slots[x["slot"]] = [resolve(x["item"]), 1, None, resolve(x.get("augment"))]
    return {
        "class": a["class"].lower(),
        "race": a["race"].lower(),
        "slots": slots,
        "supplies": [None] * 4,
    }


def ranks(key):
    return [[resolve(x["name"], "skills"), x["level"]] for x in player[key]]


owner = dict(
    actor(player),
    level=player["level"],
    veteranPoints=player["veteranPoints"],
    veteranSkills=ranks("veteranSkills"),
    specs=[{"attributes": player["attributes"], "skills": ranks("skills")}, None],
)


def length(content):
    return len(base64.urlsafe_b64encode(content).rstrip(b"="))


print("mercenaries JSON_bytes base64url_chars gzip_base64url_chars")
for n in (0, 4, 10):
    pack = {
        "version": 1,
        "owner": owner,
        "mercenaries": [actor(mercs[i % len(mercs)]) for i in range(n)],
    }
    raw = json.dumps(pack, separators=(",", ":"), sort_keys=True).encode()

    print(n, len(raw), length(raw), length(gzip.compress(raw, mtime=0)))
