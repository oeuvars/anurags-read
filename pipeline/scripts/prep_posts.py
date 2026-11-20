"""Turn scored-post JSON files into per-document files plus a batch manifest for ArtifactData.

Usage: python3 prep.py OUT_DIR file1.json [file2.json ...]
Doc id = <company-lowercase>-<sha1(canonical url)[:16]>, so reruns never duplicate a post.
"""
import hashlib, json, os, re, sys
from datetime import datetime, timezone

out_dir = sys.argv[1]
os.makedirs(out_dir, exist_ok=True)
VERDICTS = [(8.5, "Must read"), (7.0, "Worth reading"), (5.0, "Skim"), (0, "Skip")]
writes, seen = [], set()
now = datetime.now(timezone.utc).isoformat(timespec="seconds")

def canon(u):
    u = u.strip().split("#")[0].split("?")[0]
    return u.rstrip("/") + "/" if u.endswith("/") else u

for path in sys.argv[2:]:
    for p in json.load(open(path)):
        url = canon(p["url"])
        doc_id = re.sub(r"[^a-z0-9]", "", p["company"].lower()) + "-" + hashlib.sha1(url.rstrip("/").encode()).hexdigest()[:16]
        if doc_id in seen:
            continue
        seen.add(doc_id)
        score = round(float(p["score"]), 1)
        verdict = next(v for t, v in VERDICTS if score >= t)
        doc = {
            "company": p["company"], "title": p["title"].strip(), "url": url,
            "published": p["published"][:10], "score": score, "verdict": verdict,
            "why": p.get("why", "").strip(), "topics": p.get("topics", [])[:4],
            "level": p.get("level", ""), "minutes": int(p.get("minutes") or 0),
            "summary": [s.strip() for s in p.get("summary", [])][:6], "scoredAt": now,
        }
        if isinstance(p.get("brief"), dict):
            doc["brief"] = {k: [s.strip() for s in p["brief"].get(k, []) if s.strip()] for k in ("problem", "approach", "numbers", "tradeoffs", "lessons")}
        f = os.path.join(out_dir, doc_id + ".json")
        json.dump(doc, open(f, "w"), ensure_ascii=False)
        writes.append({"op": "set", "collection": "posts", "doc_id": doc_id, "file_path": f})

json.dump(writes, open(os.path.join(out_dir, "_batch.json"), "w"), indent=0)
print(len(writes), "docs ready")
