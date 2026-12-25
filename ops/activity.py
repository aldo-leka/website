#!/usr/bin/env python3
"""Hourly: Aldo's GitHub activity of the last twelve months for the graph on /about (activity.timer, docs/activity.md).

Reads the contribution calendar his public GitHub profile shows (a count per day, no repository names) with the gh
login on Jimmy-PC and writes it atomically. If GitHub does not answer, the last file stays and the job exits 1.
"""
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone

OUT = os.environ.get("ACTIVITY_FILE", "/opt/apps/website/data/activity/github.json")
QUERY = """{ user(login: "aldo-leka") { contributionsCollection { contributionCalendar {
  weeks { contributionDays { date contributionCount contributionLevel } } } } } }"""
LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"]


def days_of(answer):
    weeks = answer["data"]["user"]["contributionsCollection"]["contributionCalendar"]["weeks"]
    days = [
        {"date": day["date"], "count": int(day["contributionCount"]), "level": LEVELS.index(day["contributionLevel"])}
        for week in weeks
        for day in week["contributionDays"]
    ]
    if not 360 <= len(days) <= 372 or not all(re.fullmatch(r"\d{4}-\d\d-\d\d", day["date"]) for day in days):
        raise ValueError(f"not a year of days: {len(days)}")
    return days


def main():
    result = subprocess.run(["gh", "api", "graphql", "-f", f"query={QUERY}"], capture_output=True, text=True, timeout=60)
    if result.returncode != 0:
        sys.exit(f"activity: GitHub did not answer: {result.stderr.strip()[:200]}")
    days = days_of(json.loads(result.stdout))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT + ".tmp", "w") as file:
        json.dump({"version": 1, "updatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "days": days}, file,
                  separators=(",", ":"))
    os.chmod(OUT + ".tmp", 0o644)
    os.replace(OUT + ".tmp", OUT)
    print(f"activity: {len(days)} days to {days[-1]['date']}, {sum(day['count'] for day in days)} contributions")


if __name__ == "__main__":
    main()
