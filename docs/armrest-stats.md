# Armrest download stats

`/armrest` shows Armrest's first-time downloads: the total, the last 30 report days, a day-by-day bar chart, a
per-country ranking and a dotted world map. The numbers are Apple's, updated once a day; they are not real time,
and the page says so ("Updated daily · App Store numbers through <date>").

## Where the numbers come from

1. **lekasoft-ops-01** already collects the iOS apps' daily App Store numbers (`/opt/lekasoft/bin/collect-appstore`,
   `lekasoft-collect-appstore.timer`, 07:15 Amsterdam) with an App Store Connect team key that has only the Sales
   role. It caches Apple's daily SALES/SUMMARY reports for the whole account in `/var/lib/lekasoft-appstore/sales/`,
   so Armrest's rows are there too.
2. **ringbrio-prod-01** runs `armrest-stats.timer` (08:10 Amsterdam, `/etc/systemd/system/armrest-stats.{service,timer}`,
   scripts copied to `/home/aldo/.local/share/armrest-stats/`). `ops/armrest-stats-sync.sh` runs
   `ops/armrest-downloads.py` on lekasoft-ops-01 over ssh (the script is streamed to `python3 -`, so nothing is written
   there and the key never moves), checks the JSON and writes it atomically to
   `/root/website/data/armrest/downloads.json` on the website VPS.
3. `docker-compose.yml` mounts `/root/website/data/armrest` read-only at `/app/data/armrest`. `lib/armrest-stats-server.ts`
   reads the file (`ARMREST_STATS_FILE` overrides the path), validates it with `lib/armrest-stats.ts` and caches it
   for ten minutes (one minute when missing). `/armrest` is rendered on request for that reason.

No key or secret is in the image or the repository.

## Counting

A row of Apple's report counts when its `Apple Identifier` is 6827177752 and its `Product Type Identifier` is a
first-time iOS download (1, 1F, 1T, 1E, 1EP, 1EU); the summed field is `Units`, the country `Country Code`. Updates,
redownloads and in-app purchases are left out. The JSON holds no proceeds, prices, currencies, versions or devices,
and the page never shows money.

## States

- File missing, invalid, or numbers that don't add up (countries and days must sum to the totals): "Download numbers
  are on their way", never zeros.
- Newest report at most 4 days old: the "Updated daily" line with a live dot.
- 5 to 14 days old: the numbers with their date, without "Updated daily".
- Older than 14 days: "on their way" again.

Google Play has a "Not counted yet" place (the Android app is live since 7 Dec 2026). When its numbers are collected, add a
`stores.googlePlay` object of the same shape; the parser already accepts it.

## Map

`public/apps/armrest/world-dots.svg` and `lib/world-dots.ts` are generated once by `scripts/world-map.mjs` from
Natural Earth's public-domain 1:110m countries (via the world-atlas package, not a project dependency). Countries
too small for the grid get one dot; a hand list covers places the 1:110m map leaves out (Singapore, Hong Kong, Malta...).

## Checks

`npm run test:armrest-stats` (parser, states, country folding, map coverage, and the exporter against sample
reports). `scripts/fixtures/armrest-downloads.sample.json` is test data only. To run the page locally with numbers:
`ARMREST_STATS_FILE=scripts/fixtures/armrest-downloads.sample.json npm run start`.

To stop: `sudo systemctl disable --now armrest-stats.timer` on prod-01; the page falls back to "on their way" after
14 days.
