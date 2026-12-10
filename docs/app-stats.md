# App download stats

Since 8 Dec 2026 five app pages show their store numbers in the same section, from one parser (`lib/app-stats.ts`),
one component (`components/AppStats.tsx`) and one daily sync (`ops/app-stats-sync.sh`):

| Page | App Store id | Google Play | Chrome Web Store | File on the website VPS |
| --- | --- | --- | --- | --- |
| /armrest | 6827177752 | com.aldoleka.armrest | | `/root/website/data/armrest/downloads.json` |
| /edgar-reader | 6843453347 (in review on 8 Dec; numbers start when public) | com.aldoleka.edgarreader | obbkeiaeaboofjobngdeahebgiacpfgo | `/root/website/data/apps/edgar-reader.json` |
| /count-my-shift | 6814605499 | | | `/root/website/data/apps/count-my-shift.json` |
| /steady-rounds | 6814609737 | | | `/root/website/data/apps/steady-rounds.json` |
| /jobalbum | 6814814479 | | | `/root/website/data/apps/jobalbum.json` |

Night Show (6823925255) has no stats: it is not published in the App Store (Aldo, 8 Dec 2026). Armrest keeps the file
path it had before the others joined. The home page's Armrest and Edgar Reader cards show "N downloads" (App Store +
Google Play) once there are any.

To add an app: one line in `apps=( ... )` in `ops/app-stats-sync.sh`, one name in `StatsApp` in
`lib/app-stats-server.ts`, and `<AppStats ...>` on its page with the stores it has. A new iPhone app also needs an
ONGOING analytics report request (made once with an Admin key, see below) for its active-devices figure.

The rest of this file was written for Armrest and holds for every app; "Armrest" stands for the app.

## What /armrest shows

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
   the name is historical; scripts copied to `/home/aldo/.local/share/armrest-stats/`). `ops/app-stats-sync.sh` runs
   `ops/app-downloads.py --app-id <id> --name <name>` on lekasoft-ops-01 over ssh for each app (the script is streamed to `python3 -`, so nothing is written
   there and the key never moves), checks the JSON and writes it atomically to
   the app's file on the website VPS (table above). One app failing never stops the others.
3. `docker-compose.yml` mounts `/root/website/data/armrest` and `/root/website/data/apps` read-only at `/app/data/...`.
   `lib/app-stats-server.ts` reads the file (`ARMREST_STATS_FILE` overrides Armrest's path, `APP_STATS_DIR` the folder of
   the others), validates it with `lib/app-stats.ts` and caches it
   for ten minutes (one minute when missing). The app pages and the home page are rendered on request for that reason.

4. **Google Play, Chrome Web Store and active devices**, also on ringbrio-prod-01 inside the same sync:
   `ops/app-stats-extra.py --apple-id <id> --package <package> --chrome-item <item>` reads the App Store JSON on stdin
   and adds `stores.googlePlay`, `stores.chromeWebStore` and `activeDevices` for the stores the app has. Keys live only in
   `/home/aldo/private/armrest-stats/` (chmod 600, never in git, the image or the website VPS), listed by
   `env` there (ids and paths, no secrets):
   - `jimmy-play.json`: Google service account `jimmy-play@lekasoft-ops.iam.gserviceaccount.com` (Google Cloud
     project lekasoft-ops, no project roles, no billing). In Play Console it is a user with account-wide app
     permissions for all apps (not Admin, no user management; Aldo's ask: one account for Jimmy's Play work). It reads
     the bucket `pubsite_prod_9194395920376619974` with the read-only Cloud Storage scope.
   - `AuthKey_4QBAFYQP5V.p8`: App Store Connect team key "Jimmy stats (prod-01)", role Sales and Reports (it can read
     Analytics Reports; it cannot create report requests or change anything). The ONGOING analytics report request
     for Armrest (and Edgar Reader, Iron Chapter, Pop Them) was created once on 8 Dec 2026 with Aldo's own Admin key
     on his Mac (Night Show, JobAlbum, Steady Rounds and Count My Shift had theirs already); an ONGOING request keeps
     producing reports, so it is not repeated. A new app needs one request
     made with an Admin key (or Account Holder) once.
   Each part fails on its own; the last good copy is kept in `~/.local/share/armrest-stats/cache/<slug>.json` (Armrest: `extra.json`) and keeps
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

Shown since 8 Dec 2026 (Aldo's layout) as the "Active" column of the "By store" table next to "Total", with one small-print line under the table. Since 10 Dec 2026 (Aldo's wording) that line is only "Active is devices that used <app> lately, and it's not 100% accurate.", and the fine print under the section is only "Updates, re-downloads and installs on a second device aren't counted."; the reasons and report dates are not shown on the page. There is no separate Active devices card. A missing number shows "Soon".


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

## Chrome Web Store (Edgar Reader)

Asked on 8 Dec 2026: can the extension's numbers come in without a robot on Aldo's signed-in dashboard? Yes:

- **(a) the official API, preferred.** Chrome Web Store API v2 has `publishers.items.queryMetrics` (metrics `installs`,
  `installs-7d`, `uninstalls`, `users`, `users-7d`, `impressions`, `page-views`; one dimension such as `country`). It
  accepts a service account linked to the publisher. `app-stats-extra.py` asks it with the same key as Google Play
  (`jimmy-play@lekasoft-ops`, scope `chromewebstore.readonly`) for daily `installs` (+ per country) and `users-7d`.
  On 8 Dec it answered 403 until two one-time clicks are done: the "Chrome Web Store API" enabled in Google Cloud
  project lekasoft-ops, and the service account's email added in the Chrome Web Store developer dashboard
  (publisher Lekasoft, Account section; only one service account per publisher).
- **(b) the public store page**, the fallback the sync uses whenever (a) can't be read: the "N users" line under the
  title (Google rounds bigger numbers, e.g. "1,000+"), read once a day over IPv4 with a declared User-Agent. Google
  sometimes serves a page variant without that line, so it is read up to three times.
- (c) the dashboard's CSV export: not used (it needs his signed-in Chrome).

What the page shows: "By store" gets a "Chrome Web Store" row. **Active** = Google's weekly users (users-7d from the
API, or the store page's count, with "+" when rounded). **Total** = installs from the API, else "Soon". Chrome
installs are not first-time downloads (a reinstall counts again), so they are never added to the headline total,
which stays App Store + Google Play first-time downloads; the fine print says the Chrome figure is kept apart.
Both Chrome figures go quiet after 14 days without a fresh read, like the other stores.

Edgar Reader's App Store row says "Soon" (not 0) while `apps.edgarReader.storeUrl` is null, and the fine print says the
iPhone and iPad app isn't in the App Store yet. Setting storeUrl switches both, and the home card's link, by itself.

## Map

`public/apps/armrest/world-dots.svg` and `lib/world-dots.ts` are generated once by `scripts/world-map.mjs` from
Natural Earth's public-domain 1:110m countries (via the world-atlas package, not a project dependency). Countries
too small for the grid get one dot; a hand list covers places the 1:110m map leaves out (Singapore, Hong Kong, Malta...).

## Checks

`npm run test:app-stats` (parser, states, country folding, map coverage, both stores combined, each part's
staleness, the Chrome part, and the exporters against sample reports). `scripts/fixtures/armrest-downloads.both.sample.json` has
both stores and active devices. `scripts/fixtures/armrest-downloads.sample.json` is test data only, and so are `app-downloads.edgar.sample.json` (all
three stores), `app-downloads.edgar-early.sample.json` (Chrome users from the store page only) and
`app-downloads.small.sample.json` (an App Store-only app). To run the pages locally with numbers:
`ARMREST_STATS_FILE=scripts/fixtures/armrest-downloads.sample.json APP_STATS_DIR=<folder with edgar-reader.json etc.> npm run start`.

To stop: `sudo systemctl disable --now armrest-stats.timer` on prod-01; the page falls back to "on their way" after
14 days. To cut off only the new parts: delete the key in App Store Connect (Users and Access › Integrations) and
the service account's key in Google Cloud (or remove the user in Play Console).
