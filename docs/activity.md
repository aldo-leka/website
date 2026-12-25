# The activity graph on /about

Aldo asked for it in place of the GitHub link (24 Dec 2026). It shows what his public GitHub profile shows: one square per day of the last twelve months, darker with more contributions. No repository names. The line on top gives the total, a mouse over a square that day's contributions (`components/ActivityHover.tsx`), and a click anywhere on the graph opens his GitHub profile.

`ops/activity.py` (installed as `/usr/local/lib/activity/activity.py`, units `ops/activity.service` and `ops/activity.timer`) runs every hour on Jimmy-PC as `jimmy`, with that user's `gh` login, and writes `/opt/apps/website/data/activity/github.json`. The site reads it through `ACTIVITY_FILE` (default `/app/data/activity/github.json`), cached ten minutes. A missing or broken file, or one that is more than ten days old, shows no graph.

Wide screens show the whole year, phones the newest 26 weeks of the same drawing at the same size.

Texts: `about.activity` (the total), `about.activityOne` and `about.activityMany` (one day). Languages whose plural follows the last digits (Czech, Polish, Russian, Arabic and so on) use a "contributions: 12" form for all three.

Run it by hand: `sudo systemctl start activity.service`, then `journalctl -u activity.service -n 5`.
