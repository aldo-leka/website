#!/usr/bin/env python3
"""One app's public download numbers (Armrest, Edgar Reader, Count My Shift...), from Apple's daily Sales reports.

Reads a folder of App Store Connect daily SALES/SUMMARY reports (one TSV per day, named YYYY-MM-DD.tsv, as the
Lekasoft App Store collector caches them on lekasoft-ops-01 in /var/lib/lekasoft-appstore/sales) and prints one
small JSON document for the app's page on aldoleka.com (default: Armrest): first-time downloads in total, over the last 30 report days, per
day and per country. Nothing else leaves: no proceeds, prices, currencies, versions or devices.

Counting rule: a row counts when its "Apple Identifier" is the app's App Store id (--app-id) and its "Product Type
Identifier" is a first-time download of an iOS app (1, 1F, 1T, or the custom-app 1E, 1EP, 1EU). Updates (7, 7F,
7T), redownloads (3, 3F, 3T) and in-app purchases (IA*) are left out. The summed field is "Units"; the country is
"Country Code". Standard library only, so it can run as `ssh host python3 - <args> < armrest-downloads.py` and
leave nothing on the reading host.
"""
import argparse
import csv
import json
import os
import re
import sys
from collections import Counter
from datetime import date, datetime, timedelta, timezone

FIRST_DOWNLOADS = {"1", "1F", "1T", "1E", "1EP", "1EU"}
DAY_FILE = re.compile(r"^(\d{4}-\d{2}-\d{2})\.tsv$")


def units(value):
    try:
        return int(float(str(value).replace(",", "")))
    except ValueError:
        return 0


def collect(folder, app_id):
    days, countries = Counter(), Counter()
    seen = []
    for name in sorted(os.listdir(folder)):
        match = DAY_FILE.match(name)
        if not match:
            continue
        day = match.group(1)
        seen.append(day)
        with open(os.path.join(folder, name), newline="") as f:
            for row in csv.DictReader(f, delimiter="\t"):
                if row.get("Apple Identifier") != app_id:
                    continue
                if (row.get("Product Type Identifier") or "").upper() not in FIRST_DOWNLOADS:
                    continue
                n = units(row.get("Units"))
                code = (row.get("Country Code") or "").upper()
                days[day] += n
                countries[code if re.fullmatch(r"[A-Z]{2}", code) else "ZZ"] += n
    return seen, days, countries


def build(folder, app_id, now=None, name="Armrest"):
    seen, days, countries = collect(folder, app_id)
    if not seen:
        raise SystemExit("no daily reports in " + folder)
    first = min((d for d, n in days.items() if n), default=None)
    through = seen[-1]  # the newest report Apple has delivered, even if it held no rows for this app
    end = date.fromisoformat(through)
    window = [(end - timedelta(days=i)).isoformat() for i in range(29, -1, -1)]
    total = sum(max(n, 0) for n in days.values())
    return {
        "version": 1,
        "app": name,
        "generatedAt": (now or datetime.now(timezone.utc)).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "stores": {
            "appStore": {
                "firstDay": first,
                "dataThrough": through,
                "total": total,
                "last30": sum(max(days.get(d, 0), 0) for d in window),
                "days": [{"date": d, "count": max(days.get(d, 0), 0)} for d in window],
                "countries": [{"code": c, "count": n} for c, n in
                              sorted(countries.items(), key=lambda kv: (-kv[1], kv[0])) if n > 0],
            },
        },
    }


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--sales-dir", default="/var/lib/lekasoft-appstore/sales")
    p.add_argument("--app-id", default="6827177752")
    p.add_argument("--name", default="Armrest")
    a = p.parse_args()
    json.dump(build(a.sales_dir, a.app_id, name=a.name), sys.stdout, separators=(",", ":"))
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
