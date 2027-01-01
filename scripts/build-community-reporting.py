#!/usr/bin/env python3
"""Produce historical, non-identifying reporting bands for the Bird Guide.

Run privately with the approved eBird archive and the published historical
species aggregate. The output contains only broad count bands with at least
five contributors, never individual ranks, names, identifiers or totals.
"""
import csv
import json
import sys
from collections import Counter
from datetime import date
from pathlib import Path

BANDS = [(1000, None), (400, 999), (200, 399), (100, 199)]
MIN_GROUP = 5

def aggregate(archive, history):
    pairs = {(r["commonName"], r["scientificName"]): int(r["records"]) for r in history["species"]}
    rows = Counter()
    counts = Counter()
    seen = set()
    first = last = None
    with archive.open(newline="", encoding="utf-8-sig") as source:
        reader=csv.DictReader(source)
        required={"OBSERVER ID","SAMPLING EVENT IDENTIFIER","COMMON NAME","SCIENTIFIC NAME","OBSERVATION DATE","APPROVED"}
        if not required.issubset(set(reader.fieldnames or [])):
            raise ValueError("Archive missing required identity or observation fields")
        for row in reader:
            pair=(row["COMMON NAME"].strip(),row["SCIENTIFIC NAME"].strip())
            if pair not in pairs: continue
            if row["APPROVED"]!="1": raise ValueError("Unapproved row in published historical scope")
            rows[pair]+=1
            observed=date.fromisoformat(row["OBSERVATION DATE"]).isoformat()
            first=observed if first is None else min(first,observed)
            last=observed if last is None else max(last,observed)
            observer=row["OBSERVER ID"].strip()
            checklist=row["SAMPLING EVENT IDENTIFIER"].strip()
            if not observer or not checklist: continue
            key=(observer,checklist,pair[1])
            if key in seen: continue
            seen.add(key)
            counts[observer]+=1
    if rows!=Counter(pairs) or sum(rows.values())!=history["recordCount"] or first!=history["dataDateRange"]["first"] or last!=history["dataDateRange"]["last"]:
        raise ValueError("Private archive does not match the published historical aggregate")
    groups=[]
    for low,high in BANDS:
        n=sum(1 for value in counts.values() if value>=low and (high is None or value<=high))
        # Never release a small group, even if the upstream archive changes.
        if n>=MIN_GROUP:
            groups.append({"minimumReports":low,"maximumReports":high,"contributors":n})
    return {"schemaVersion":1,"source":"eBird Basic Dataset, Hammersmith & Fulham historical archive",
            "archiveDateRange":{"first":first,"last":last},
            "totalContributors":len(counts),"minimumGroupSize":MIN_GROUP,
            "bands":groups}

if __name__=="__main__":
    if len(sys.argv)!=4:
        raise SystemExit("Usage: build-community-reporting.py PRIVATE_ARCHIVE.csv ebird-history.json OUTPUT.json")
    archive,history,output=map(Path,sys.argv[1:])
    summary=aggregate(archive,json.loads(history.read_text()))
    output.write_text(json.dumps(summary,indent=2)+"\n")
    print("Wrote grouped historical report counts; no individual data saved.")
