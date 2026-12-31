"""Phase 4 public acceptance. Run from the repository root with python3 and curl."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = "https://grokarchivehub.com"


def get(path):
    return subprocess.check_output(["curl", "--max-time", "45", "-fsS", ROOT + path])


raw = get("/atlas/data.json")
assert raw == Path("atlas/data.json").read_bytes()
atlas = json.loads(raw)
digest = hashlib.sha256(raw).hexdigest()
editorial = json.loads(get("/api/v1/atlas/graph"))
assert digest == editorial["published_data_sha256"]
assert len(editorial["edges"]) >= 11
reader = get("/atlas/").decode()
pattern = r'data-shared="([^"]+)"'
shared = re.findall(pattern, reader)
assert shared and shared == re.findall(pattern, Path("atlas.html").read_text())
graph = json.loads(Path("content/atlas-shared-records.json").read_text())
links = [story for members in graph["records"].values() for story in members]
observed = dict(stories=len(atlas["stories"]), fragments=atlas["fragments"],
                references=sum(len(s["anchors"]) for s in atlas["stories"]),
                shared=len(graph["records"]), connections=len(links), connected=len(set(links)),
                editorial=len(editorial["edges"]), **Counter(s["tier"] for s in atlas["stories"]))
minimum = dict(stories=85, confirmed=30, probable=55, fragments=150, references=4083,
               shared=87, connections=181, connected=50, editorial=11)
assert all(observed[k] >= v for k, v in minimum.items()), observed
print(digest, observed)
for path, expected in {
    "/": ["desk-mast", "desk-daily", 'id="home-query"', f'{observed["connected"]} of {observed["stories"]} stories'],
    "/reading-room": ["workspace-v4.js", "data-sources="],
    "/contradiction-ledger": ["data-claims=", "evidence-v4.js"],
    "/search": ["discovery-v4.js", "data-search-results"],
    "/archive/EFTA00013764": ["identifier-dossier", "EFTA00013764"],
}.items():
    html = get(path).decode()
    assert all(token in html for token in expected), path
    assert "reading-v4.css" in html and 'rel="canonical"' in html, path
    print(path, "OK")
for name in ["reading-v4.css", "workspace-v4.js", "evidence-v4.js", "discovery-v4.js", "lead-v4.css"]:
    path = "frontdoor/" + name
    assert get("/"+path) == Path(path).read_bytes(), path
print("PASS public assets and publication")
