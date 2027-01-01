#!/usr/bin/env python3
"""Produce historical, non-identifying reporting bands for the Bird Guide.

Run privately with the approved eBird archive and the published historical
species aggregate. The output contains only broad count bands with at least
five contributors, never individual ranks, names, identifiers or exact totals. The joint
species-count range is broadened so at least five rows share both ranges.
"""
import csv
import json
import sys
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

BANDS = [(1000, None), (400, 999), (200, 399), (100, 199)]
MIN_GROUP = 5
PERIOD_THRESHOLDS = [1000, 400, 200, 100, 50, 20, 10]

def summarise_group(counts, species, low, high):
    members=[observer for observer,count in counts.items() if count>=low and (high is None or count<=high)]
    if len(members)<MIN_GROUP:
        return None
    sizes=[len(species[observer]) for observer in members]
    # Shared decade intervals prevent an exact species total from singling
    # out an observer even when combined with the report band.
    species_low=max(1,(min(sizes)//10)*10)
    species_high=(max(sizes)//10)*10+9
    return {"minimumReports":low,"maximumReports":high,"contributors":len(members),
            "minimumSpecies":species_low,"maximumSpecies":species_high}

def period_bands(counts, species):
    # Merge sparse adjacent higher bands into broader groups. Never publish
    # the exact maximum, a small group or a per-person result.
    result=[]
    pending=0
    high=None
    for index, low in enumerate(PERIOD_THRESHOLDS):
        bin_upper=None if index==0 else PERIOD_THRESHOLDS[index-1]-1
        pending+=sum(1 for count in counts.values() if count>=low and (bin_upper is None or count<=bin_upper))
        if pending>=MIN_GROUP:
            result.append(summarise_group(counts,species,low,high))
            pending=0
            high=low-1
    return result

def aggregate(archive, history, as_of=None):
    as_of=as_of or date.today()
    last30_start=as_of-timedelta(days=29)
    requests={
        f"{last30_start.isoformat()}_{as_of.isoformat()}":(last30_start,as_of),
        str(as_of.year):(date(as_of.year,1,1),as_of)
    }
    period_counts={key:Counter() for key in requests}
    period_dates={key:[] for key in requests}
    period_species={key:defaultdict(set) for key in requests}
    pairs = {(r["commonName"], r["scientificName"]): int(r["records"]) for r in history["species"]}
    rows = Counter()
    counts = Counter()
    species = defaultdict(set)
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
            species[observer].add(pair[1])
            for period_key,(start,end) in requests.items():
                if start.isoformat()<=observed<=end.isoformat():
                    period_counts[period_key][observer]+=1
                    period_species[period_key][observer].add(pair[1])
                    period_dates[period_key].append(observed)
    if rows!=Counter(pairs) or sum(rows.values())!=history["recordCount"] or first!=history["dataDateRange"]["first"] or last!=history["dataDateRange"]["last"]:
        raise ValueError("Private archive does not match the published historical aggregate")
    groups=[]
    for low,high in BANDS:
        group=summarise_group(counts,species,low,high)
        if group:
            groups.append(group)
    periods=[]
    for key,(start,end) in requests.items():
        current=period_counts[key]
        days=period_dates[key]
        if not days:continue
        if len(current)<MIN_GROUP:
            # Do not reveal the exact size of a small contributing group.
            continue
        periods.append({"periodKey":key,"archiveDateRange":{"first":min(days),"last":max(days)},
                        "totalContributors":len(current),"bands":period_bands(current,period_species[key])})
    return {"schemaVersion":4,"source":"eBird Basic Dataset, Hammersmith & Fulham historical archive",
            "archiveDateRange":{"first":first,"last":last},
            "totalContributors":len(counts),"minimumGroupSize":MIN_GROUP,
            "bands":groups,"periods":periods}

if __name__=="__main__":
    if len(sys.argv) not in (4,5):
        raise SystemExit("Usage: build-community-reporting.py PRIVATE_ARCHIVE.csv ebird-history.json OUTPUT.json")
    archive,history,output=map(Path,sys.argv[1:4])
    summary=aggregate(archive,json.loads(history.read_text()),date.fromisoformat(sys.argv[4]) if len(sys.argv)==5 else None)
    output.write_text(json.dumps(summary,indent=2)+"\n")
    print("Wrote grouped historical report counts; no individual data saved.")
