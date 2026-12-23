#!/usr/bin/env python3
"""Merge voca-raw.json with all data/enrich-*.json files into public/data/voca.json."""
import glob, json, os

base = os.path.expanduser("~/CLI/dev/toeic-voca")
raw = json.load(open(os.path.join(base, "data/voca-raw.json"), encoding="utf-8"))

enrich = {}
for p in sorted(glob.glob(os.path.join(base, "data/enrich-*.json"))):
    enrich.update(json.load(open(p, encoding="utf-8")))

enriched_count = 0
for day in raw["days"]:
    day_enriched = 0
    for w in day["words"]:
        extra = enrich.get(w["id"])
        if extra:
            w["pos"] = extra.get("pos", "")
            w["exampleEn"] = extra.get("exampleEn", "")
            w["exampleKo"] = extra.get("exampleKo", "")
            enriched_count += 1
            day_enriched += 1
    day["enrichedCount"] = day_enriched

raw["enrichedWords"] = enriched_count
out_dir = os.path.join(base, "data")
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, "voca-merged.json")
with open(out_path, "w", encoding="utf-8", newline="\n") as f:
    json.dump(raw, f, ensure_ascii=False)

print(f"Built {out_path}: {raw['totalWords']} words ({enriched_count} enriched)")
