# Counts on the home page's project cards

Rogers Deep Value's card shows its Substack subscribers, DineMio's and RingBrio's their paying customers (Aldo, 18 Dec
2026). The app cards' downloads come from `ops/app-stats-sync.sh` (docs/app-stats.md).

`ops/card-stats.py` (installed as `/usr/local/lib/card-stats/card-stats.py`, units in `ops/card-stats.service` and `ops/card-stats.timer`) runs once a day on Jimmy-PC as root (`card-stats.timer`, 08:20 Europe/Amsterdam, after RDV's own
Substack funnel run at 06:40) and writes `/opt/apps/website/data/cards/projects.json`, which `docker-compose.yml` mounts
read-only at `/app/data/cards`. `lib/project-stats-server.ts` reads it (cached ten minutes).

- **Rogers Deep Value:** free + paid subscribers, from the newest line of `data/funnel/substack.jsonl` in the RDV copies
  on the PC (`/home/jimmy/rdv*`). RDV's funnel run writes that line from Substack's dashboard; nothing here starts a
  browser or touches an RDV copy.
- **DineMio:** restaurants DineMio's admin classifies as `customer` with a live Stripe payment (lifetime deal or Pro) that
  was not fully refunded or lost in a dispute (`sales_revenue_events`, container `tablelite-postgres`).
- **RingBrio:** workspaces that are not tests with a live paid invoice (`rb_paid_invoices`, local database `ringbrio`).

Every database read is one count in a read-only transaction. Only the counts and the day they are from are written: no
names, no money. If a source fails, its last number stays and the job exits 1. A missing or broken number shows no stat
on its card, never a zero; a real zero shows as "0 customers".

Run it by hand: `sudo systemctl start card-stats.service`, then `journalctl -u card-stats.service -n 5`.
