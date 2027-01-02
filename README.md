# Aldo Leka — app portfolio

Warm, apps-first portfolio at **https://aldoleka.com**. Built with Next.js App Router, React and custom CSS. Fonts and artwork are served locally. Optional self-hosted Umami analytics (on the same VPS) feed the public `/stats` page; see [analytics setup](docs/website-analytics.md). There is no contact-form backend.

## Development

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Before publishing:

```sh
npm run lint
npm run build
npm run typecheck
npm run test:app-stats
npm run test:listening
npm run test:listening-api # needs the build
npm run start -- --hostname 127.0.0.1 --port 4173
# In another terminal:
npm run test:smoke -- http://127.0.0.1:4173
npm run test:languages -- http://127.0.0.1:4173
```

The smoke check requests every sitemap page (the addresses with a language have the languages check), validates canonical and social metadata, downloads each 1200 × 630 preview PNG, checks internal links and confirms removed routes return 404. Also check desktop and mobile layouts in a browser.

## Content and links

- `/`: DineMio as the wide lead project, then Rogers Deep Value, Armrest, Count My Shift, Steady Rounds, JobAlbum and Lekasoft, with a short introduction. Desktop is a three-column grid with DineMio spanning two columns, tablet is two columns with DineMio full width, and phones show DineMio first with the other projects in a horizontal swipe row. Lekasoft, the last card (`closing-card`), spans the full row on desktop and tablet so the grid has no trailing gap; recheck that when adding a project.
- The song Aldo has on right now sits under the home headline (a strip under the hero on phones); see [What Aldo is listening to](docs/listening.md).
- One body of glass with one light over the whole page: see [The look](docs/look.md) and [how it is drawn](docs/living.md).
- Three drawings behind every page, and dark mode as the visitor’s device has it: see [The wall](docs/wallpaper.md).
- `/about`: professional biography; "Let’s talk" opens an email to hello@aldoleka.com.
- `/count-my-shift`: app overview, with its own Privacy and Support navigation.
- `/count-my-shift/privacy`: published privacy policy.
- `/count-my-shift/support`: contact and frequently asked questions.
- `/steady-rounds`: full boxing-timer overview with real app imagery, free/Pro features and app navigation.
- `/steady-rounds/privacy`: local storage, optional analytics, purchases and privacy choices.
- `/steady-rounds/support`: timer, sounds, lock-screen cues, routines, restore and beta help.
- `/jobalbum`: timestamp-camera overview, free/Pro features and app navigation.
- `/jobalbum/privacy`: local photos, optional GPS, sharing, purchases and opt-in analytics.
- `/jobalbum/support`: capture, job albums, GPS, reports, storage and Pro restoration help.
- `/armrest`: TV-remote overview with live download stats (total, last 30 days, countries on a dotted world map, by store), updated daily from Apple's and Google's reports; Edgar Reader, Count My Shift, Steady Rounds and JobAlbum have the same section; see [App download stats](docs/app-stats.md).
- `/armrest/privacy`: local-network use, what stays on the device, iOS and Android differences, no analytics.
- `/armrest/support`: supported TVs, finding and pairing, turning on, typing, Control Center and Siri.
- `/night-show`: party-games overview (TV screen + phones, Country City, The Buzzer, free to play) and app navigation. Hidden: not on the home page or in the sitemap, because the app never launched; its three pages stay up (the smoke check still requests them).
- `/night-show/privacy`: random player ID, server-side game statistics, AI judging without names, retention, no purchases.
- `/night-show/support`: TV screen, joining, both games, custom topics, cost (free), languages and removing players.

Global navigation is Home and About. App-specific legal and help links belong within the app pages. The previous blog, older projects and their assets were deliberately removed. Their old URLs return 404; historical content remains in Git history.

Set `storeUrl` in **`lib/apps.ts`** when an iPhone app has a public `https://apps.apple.com/...` listing. Until then its page says “Coming to the App Store”; home cards link to the app overview. Setting the URL enables the store buttons and removes the app’s beta label. DineMio, Lekasoft and Rogers Deep Value use their own website URLs. Never use a private App Store Connect page or TestFlight invitation as a public store URL. Armrest and Edgar Reader also have `playUrl`, their public Google Play listing, shown on their pages; their home cards show only the App Store link (Edgar Reader's card links to its page until `storeUrl` is set).

Page titles, descriptions and preview copy are centralized in `lib/site-pages.ts`. Every public page has its own generated PNG at `/share/<page-key>-v<revision>.png` (currently v2, or v3 for Steady Rounds) and Open Graph/Twitter metadata. The central 630px contains the essential artwork and label so square thumbnails do not cut them off. Keep image filenames versioned when the design changes: social platforms may retain previously fetched images. Previous `/share/<page-key>` URLs remain available. Add new pages to the sitemap and this metadata registry. Unknown preview keys return 404.

The smoke check uses `Twitterbot/1.0` by default and verifies metadata in the HTML head, PNG content and dimensions, image MIME metadata and a 300KB file-size budget. Use `SMOKE_USER_AGENT='WhatsApp/2.26' npm run test:smoke -- https://aldo.al` to check the alias with another crawler identity. Also run it against `https://aldoleka.com`. HTTP checks establish reachability; they do not prove a platform has refreshed its cached card. Check X’s Card Validator and a fresh draft, and inspect both wide and square image crops when updating previews.

## Languages and addresses

The site speaks 48 languages (`messages/`, `lib/locales.ts`). Six pages have an address of their own in each of them (`LANGUAGE_PAGES` in `lib/language-pages.ts`): `/ja/quill`, `/de/edgar-reader` and so on. The address decides the language there, whatever the cookie, the browser or `?lang=` says.

- **English has no language in its address.** `/quill` is the English page for Google and goes on choosing by `?lang=`, cookie and browser for everybody else; shown in Japanese, its canonical is `/ja/quill`. `/en/quill` and other spellings (`/JA/quill`, `/pt-br/quill`) redirect to the one right address. Anything else is a 404.
- `middleware.ts` recognises `/ja/quill` and a rewrite in `next.config.mjs` shows it with the page in `app/quill`; there are no files per language. Do not use `NextResponse.rewrite()` for it: the live server listens on 127.0.0.1, Next.js calls that localhost in the middleware, takes the address for another server's and loses the language. The middleware also puts the language in the cookie, so that Support, Privacy and the home page stay in it.
- Link to one of the six with `languagePath(locale, "/quill")`. Compare addresses with `pagePath(pathname)`, which makes `/quill` of `/ja/quill`; visits are counted that way too.
- Canonical, `og:url` and the 49 hreflang links (48 and `x-default`) come from `localizedPageMetadata`, the same links stand in the sitemap. Google takes no `es-419`, so hreflang says `es-MX` for that one; the address stays `/es-419/...`.
- `htmlLimitedBots` in `next.config.mjs` keeps all of this in the `<head>`. Without it Next.js sends it to Googlebot in the body, where Google does not count it.
- The language menu is a native select. The same 48 as `<a href>` links stand beside it in the HTML, for search engines and for browsers without JavaScript.

To give another page addresses per language: add its path to `LANGUAGE_PAGES` (paths of two parts, such as `/quill/support`, also need the middleware to look at more than two parts), use `languagePath` for the links to it, and add it to `scripts/check-languages.mjs`.

## Search and domain identity

`aldoleka.com` is the canonical website. `aldo.al` and `www.aldo.al` permanently redirect to the corresponding canonical path, preserving query parameters. `www.aldoleka.com` is normalized by the existing hosting configuration. Keep internal links, canonical metadata and the sitemap consistent with `https://aldoleka.com`.

The homepage provides `WebSite` structured data with the name Aldo Leka. About provides `ProfilePage` / `Person` structured data with existing public LinkedIn and GitHub links. Both use `lib/site-identity.ts`; do not add invented credentials, ratings, statistics or a placeholder profile photo.

Search Console uses DNS-verified domain properties. Keep Google's verification TXT records in Cloudflare so ownership remains verified. Submit `https://aldoleka.com/sitemap.xml` in the main property's Sitemaps report; request a recrawl of the homepage after material updates. Alias URLs should redirect, rather than be submitted as competing content. Verification, sitemaps and indexing requests do not guarantee indexing or a particular ranking.

Official references: [canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [site names](https://developers.google.com/search/docs/appearance/site-names), [profile markup](https://developers.google.com/search/docs/appearance/structured-data/profile-page).

## Privacy policy maintenance

The Count My Shift policy describes its current implementation: private local/iCloud records, public historical exchange-rate requests, opt-in usage analytics, no financial values or free text in analytics, EU Mixpanel projects, Apple-managed purchases and local reminders. The app source was checked when drafting it. Reporting currency affects combined summaries; original records, CSV exports and backups keep their recorded currencies and amounts. See `docs/count-my-shift-currencies.md` for the build 5 website handoff.

Steady Rounds has separate app-specific disclosures: local routines and unfinished sessions, no cross-device routine sync, optional EU Mixpanel analytics with coarse workout/routine-count ranges, StoreKit purchases and local workout cues. Source references and asset provenance are recorded in `docs/steady-rounds-content.md`.

JobAlbum describes its local photo library, optional foreground GPS, add-only Photos copies, file exports, Apple backups and purchases, and consented EU Mixpanel events. It retains OS-version analytics, unlike Steady Rounds. It has no app-operated photo upload or album sync, and manual address labels are separate from GPS. Source references and release URLs are in `docs/jobalbum-content.md`.

Night Show is different from the other apps: its games run on its own server (show.aldo.al), so the policy describes what that server keeps rather than an analytics SDK. There is no third-party analytics in the app. The server deletes events, game records and AI-call logs after 13 months (`server/src/store.js` in the night-show repo); player IDs stay until someone asks for theirs to be deleted. Every game is free and there are no purchases. Source references are in `docs/night-show-content.md`. Recheck the policy whenever the server's tables, events, AI use or purchases change, and when the app ships on Android.

The published **two-year event retention** matches Mixpanel’s default for projects created after 1 September 2025, and the owner approved using that period. This website does not change Mixpanel project settings. Recheck [Mixpanel’s retention documentation](https://docs.mixpanel.com/docs/privacy/gdpr-compliance) and actual project settings whenever practices change; update the policy and app disclosures together.

## Assets

`public/art/wallpaper/` holds the drawings behind the pages (docs/wallpaper.md). `public/art/` contains original AI-generated Amsterdam, stopwatch and restaurant illustrations made for this design, optimized to WebP. The latter two are decorative artwork, not official app logos or product screenshots. `public/apps/count-my-shift/` contains the app’s own icon and an actual screenshot with example records. `public/apps/steady-rounds/` contains its actual boxing-bell icon and a real timer screenshot, optimized from the app repository. `public/apps/rogers-deep-value/` contains the Substack publication’s own avatar, resized to WebP. `public/apps/armrest/` contains its icon, a remote screen cropped from its own App Store screenshot, and a dotted world map generated from Natural Earth (public domain) by `scripts/world-map.mjs`. DM Sans and Caveat are self-hosted through their Fontsource packages; their font licenses are also distributed in `public/licenses/`. Do not add the CV, credentials, private app data or raw research documents to the repository.

## Deployment

Pushing `main` triggers `.github/workflows/deploy.yml`. GitHub builds the standalone Next.js Docker image, pushes it to GHCR, then the existing self-hosted `website-vps` runner calls `scripts/deploy.sh` to deploy the SHA-tagged image with Docker Compose. Hosting remains on the existing VPS, behind Caddy/Cloudflare.

After a push, verify the GitHub Actions deployment and run the smoke check against `https://aldoleka.com`. Roll back with a Git revert and push, or redeploy a previous known-good GHCR SHA tag on the VPS. Do not force-push production history.
