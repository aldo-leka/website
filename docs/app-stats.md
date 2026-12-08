# Armrest download stats

`/armrest` shows Armrest's first-time downloads from the App Store and Google Play together (total, last 30 days,
day-by-day bars, per-country ranking, dotted world map), each store's own total ("By store"), and an "Active
devices" panel with one figure per store, each labelled with what it measures, its date, and a plain "Not 100%
accurate, because ..." line (Aldo's wording, 8 Dec 2026). Numbers are the stores' own, updated once a day; the fine
print names each store's newest report date.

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

4. **Google Play and active devices**, also on ringbrio-prod-01 inside the same sync: `ops/armrest-stats-extra.py`
   reads the App Store JSON on stdin and adds `stores.googlePlay` and `activeDevices`. Keys live only in
   `/home/aldo/private/armrest-stats/` (chmod 600, never in git, the image or the website VPS), listed by
   `env` there (ids and paths, no secrets):
   - `jimmy-play.json`: Google service account `jimmy-play@lekasoft-ops.iam.gserviceaccount.com` (Google Cloud
     project lekasoft-ops, no project roles, no billing). In Play Console it is a user with account-wide app
     permissions for all apps (not Admin, no user management; Aldo's ask: one account for Jimmy's Play work). It reads
     the bucket `pubsite_prod_9194395920376619974` with the read-only Cloud Storage scope.
   - `AuthKey_4QBAFYQP5V.p8`: App Store Connect team key "Jimmy stats (prod-01)", role Sales and Reports (it can read
     Analytics Reports; it cannot create report requests or change anything). The ONGOING analytics report request
     for Armrest (and Edgar Reader, Iron Chapter, Pop Them) was created once on 8 Dec 2026 with Aldo's own Admin key
     on his Mac; an ONGOING request keeps producing reports, so it is not repeated. A new app needs one request
     made with an Admin key (or Account Holder) once.
   Each part fails on its own; the last good copy is kept in `~/.local/share/armrest-stats/cache/extra.json` and keeps
   its own date. If the whole step fails, the sync still publishes the App Store numbers.

No key or secret is in the image or the repository.

## Counting

A row of Apple's report counts when its `Apple Identifier` is 6827177752 and its `Product Type Identifier` is a
first-time iOS download (1, 1F, 1T, 1E, 1EP, 1EU); the summed field is `Units`, the country `Country Code`. Updates,
redownloads and in-app purchases are left out. The JSON holds no proceeds, prices, currencies, versions or devices,
and the page never shows money.

## Counting: Google Play

Source: Play's bulk install reports, `stats/installs/installs_com.aldoleka.armrest_YYYYMM_country.csv` (UTF-16, one file
per month, rewritten daily while the month runs). Column used: **Daily User Installs**, the users who installed
Armrest while having it on none of their other devices (Google's "user acquisitions"). It is the closest match to
Apple's first-time downloads: a reinstall on the same device or a second device of the same user is not counted, but a
user who removed it everywhere and comes back later counts again. Days and countries both come from the country
file, so they add up to the total; an empty or unknown country becomes "ZZ" (Unknown). Not used: Daily Device
Installs (counts every device, including a user's second one), Install events, Total User Installs.

## Active devices

Shown since 8 Dec 2026 (Aldo's layout) as the "Active" column of the "By store" table next to "Total", with one small-print line under the table that says why it is not 100% accurate. There is no separate Active devices card. A missing number shows "Soon".


- **Google Play**: the newest `Active Device Installs` value in `..._overview.csv`: devices with Armrest installed
  that checked in with Google in the 30 days before that date. Google's own figure, a few days behind. Page: "Android
  devices with Armrest that were on in the 30 days to <date>".
- **App Store**: Apple has no exact count. The figure is the sum of `Unique Devices` in the newest MONTHLY instance
  of Apple's "App Sessions Standard" analytics report (WEEKLY when the monthly one is over 40 days old or not there
  yet): devices that opened Armrest in that month or week, **only from people who share analytics with app
  developers**. Apple gives no opt-in rate, so it is never scaled up. Rows are split by app version, OS version,
  territory and so on, so a device that updated during the month can count twice, and Apple may leave out very
  small rows. Page: "iPhones and iPads that opened Armrest in <month>". The first monthly instance arrives about five
  days after a month ends (the request started 8 Dec 2026, so December's figure comes around 5 Jan 2027; weekly
  ones may come sooner).
- Each figure is hidden ("On their way") when missing or old: Google after 14 days, Apple 45 days after its period
  ends.

## States

- File missing, invalid, or numbers that don't add up (countries and days must sum to the totals): "Download numbers
  are on their way", never zeros.
- Newest report at most 4 days old: the "Updated daily" line with a live dot.
- 5 to 14 days old: the numbers with their date, without "Updated daily".
- Older than 14 days: "on their way" again.

Google Play's part follows the same rules on its own: missing, broken or more than 14 days old means "On their way" in
"By store" and the totals are App Store only; a broken Google part never hides the App Store numbers. Combined days
end on the newer store's last report day, so a day the other store has not reported yet counts only one store.

## Map

`public/apps/armrest/world-dots.svg` and `lib/world-dots.ts` are generated once by `scripts/world-map.mjs` from
Natural Earth's public-domain 1:110m countries (via the world-atlas package, not a project dependency). Countries
too small for the grid get one dot; a hand list covers places the 1:110m map leaves out (Singapore, Hong Kong, Malta...).

## Checks

`npm run test:armrest-stats` (parser, states, country folding, map coverage, both stores combined, each part's
staleness, and both exporters against sample reports). `scripts/fixtures/armrest-downloads.both.sample.json` has
both stores and active devices. `scripts/fixtures/armrest-downloads.sample.json` is test data only. To run the page locally with numbers:
`ARMREST_STATS_FILE=scripts/fixtures/armrest-downloads.sample.json npm run start`.

To stop: `sudo systemctl disable --now armrest-stats.timer` on prod-01; the page falls back to "on their way" after
14 days. To cut off only the new parts: delete the key in App Store Connect (Users and Access › Integrations) and
the service account's key in Google Cloud (or remove the user in Play Console).
