#!/usr/bin/env python3
"""Daily: the counts on aldoleka.com's project cards, read on Jimmy-PC (card-stats.timer, as root).

- Rogers Deep Value: Substack subscribers (free + paid), from the newest line of data/funnel/substack.jsonl in the RDV
  copies on this PC. RDV's own funnel run (rdv-funnel.timer, 06:40) writes that line from Substack's dashboard; no
  browser starts here and no RDV copy is touched.
- DineMio: restaurants that have paid (lifetime deals and Pro), from its Postgres (container tablelite-postgres):
  restaurants DineMio's admin classifies as "customer" with a live Stripe payment that was not fully refunded or lost
  in a dispute. Test, demo, duplicate and unclassified restaurants never count.
- RingBrio: businesses with a real paid invoice (rb_paid_invoices, live, joined to rb_workspaces that are not tests),
  from the local Postgres database ringbrio.

Every database read runs in a read-only transaction and returns one count. Only the counts and the day they are from
are written (no names, no money), atomically, to the folder docker-compose.yml mounts read-only into the website. If one
source fails, its last good number stays and the job exits 1 at the end.
"""
import glob
import json
import os
import subprocess
import sys
import tempfile
from datetime import datetime, timezone

OUT = os.environ.get("CARD_STATS_FILE", "/opt/apps/website/data/cards/projects.json")
RDV_FUNNELS = os.environ.get("CARD_STATS_RDV_GLOB", "/home/jimmy/rdv*/data/funnel/substack.jsonl")
READ_ONLY = "-c default_transaction_read_only=on -c statement_timeout=15000"

DINEMIO_SQL = """
select count(*) from (
  select e.restaurant_id
  from sales_revenue_events e
  join restaurant_classifications c on c.restaurant_id = e.restaurant_id
  where c.classification = 'customer' and e.livemode is true
  group by e.restaurant_id
  having coalesce(sum(e.amount_minor) filter (where e.event_type = 'paid'), 0)
       - coalesce(sum(e.amount_minor) filter (where e.event_type in ('refunded', 'dispute_lost')), 0) > 0
) as paid;
"""

RINGBRIO_SQL = """
select count(distinct p.workspace_id)
from rb_paid_invoices p
join rb_workspaces w on w.id = p.workspace_id
where not w.is_test and p.livemode is true and p.amount_cents > 0;
"""


def count_of(text):
    value = text.strip()
    if not value.isdigit():
        raise ValueError("not a count")
    return int(value)


def psql(command, sql):
    """One count from psql (-A -t: the bare value). Errors go to the journal without credentials or row data."""
    env = {**os.environ, "PGOPTIONS": READ_ONLY}
    result = subprocess.run(command, input=sql, capture_output=True, text=True, timeout=60, env=env)
    if result.returncode != 0:
        raise RuntimeError(f"psql exited {result.returncode}")
    return count_of(result.stdout)


def rdv_subscribers():
    newest = None
    for path in glob.glob(RDV_FUNNELS):
        try:
            with open(path, encoding="utf-8") as f:
                lines = [line for line in f if line.strip()]
        except OSError:
            continue
        for line in reversed(lines[-5:]):
            try:
                row = json.loads(line)
                total, day = row["total"], row["date"]
            except (ValueError, KeyError, TypeError):
                continue
            if isinstance(total, int) and total >= 0 and isinstance(day, str) and len(day) == 10:
                key = (day, str(row.get("at", "")))
                if newest is None or key > newest[0]:
                    newest = (key, total)
                break
    if newest is None:
        raise RuntimeError("no Substack funnel line found")
    return newest[1], newest[0][0]


def dinemio_customers():
    command = ["docker", "exec", "-i", "-e", f"PGOPTIONS={READ_ONLY}", "tablelite-postgres", "sh", "-c",
               'exec psql -X -q -A -t -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"']
    return psql(command, DINEMIO_SQL)


def ringbrio_customers():
    command = ["runuser", "-u", "postgres", "--", "psql", "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-d", "ringbrio"]
    return psql(command, RINGBRIO_SQL)


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict) or data.get("version") != 1:
            data = {}
    except (OSError, ValueError):
        data = {}
    today = datetime.now().astimezone().date().isoformat()
    failed = []
    parts = {
        "rogersDeepValue": lambda: dict(zip(("subscribers", "asOf"), rdv_subscribers())),
        "dineMio": lambda: {"customers": dinemio_customers(), "asOf": today},
        "ringBrio": lambda: {"customers": ringbrio_customers(), "asOf": today},
    }
    for name, read in parts.items():
        try:
            data[name] = read()
            print(f"{name}: {data[name]}")
        except Exception as e:  # noqa: BLE001 - one source's trouble never stops the others
            failed.append(name)
            print(f"{name}: FAILED ({type(e).__name__}: {str(e)[:120]}); its last number stays", file=sys.stderr)
    data["version"] = 1
    data["updatedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    folder = os.path.dirname(OUT)
    os.makedirs(folder, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=folder, prefix=".projects.", suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
        f.write("\n")
    os.chmod(tmp, 0o644)
    os.replace(tmp, OUT)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
