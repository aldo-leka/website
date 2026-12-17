# Project guidance

This repository is Aldo Leka’s apps-first portfolio at https://aldoleka.com. See README.md for routes, configuration, validation and the existing VPS deployment workflow.

- Preserve the approved warm design: ivory, coral, peach, yellow and sage; DM Sans with Caveat accents; generous space and original illustrations.
- Keep the homepage focused on its projects, followed by a short introduction. Seven equal cards in one row, in this order (Aldo, 17 Dec 2026): Armrest, Rogers Deep Value, Quill, Edgar Reader, DineMio, RingBrio, then the "More" card, always last: a collage of the icons of Count My Shift, Steady Rounds, JobAlbum, Lekasoft and Night Show with their names as links below (Aldo, 4 Dec 2026). Desktop shows four at a time with two quiet arrow buttons (components/CardShelf.tsx, native scroll-snap underneath); tablets show them two by two; phones swipe one row. Cards have a name and a description, no subtitle line. Armrest's, Quill's and Edgar Reader's cards show ONE store link, "App Store" (Quill's says "See Quill" and Edgar Reader's says "See Edgar Reader" until their storeUrl is set), with the download count as quiet text beside it; the Google Play and Chrome links live on the app pages. RingBrio's card follows the RingBrio message rule: it helps owners with missed calls, it is not about replacing people; no prices. Those five have no card of their own on the home page; their pages stay up. The hero is compact: the headline and a small illustration, no button, no description, no handwritten note; the header has no wordmark (navigation only); the sign-off is the squiggle alone. Project pages have no "See how it works" scroll link and no "Built by Aldo Leka" byline.
- Global navigation contains Apps, About and Contact. Each app owns its Privacy and Support links within its own pages.
- Keep “© <current year> Aldo Leka” in the footer, without another footer wordmark.
- The old blog and older project content were deliberately removed; do not restore them or add legacy redirects without a request.
- Configure public store destinations in lib/apps.ts. Until a listing is public, show a clear coming-soon status rather than a fake download link.
- Give every public page its own canonical URL, Open Graph/Twitter metadata and preview image through lib/site-pages.ts and app/share/[slug]/route.tsx.
- Do not invent product features, launch status or privacy guarantees. Update privacy disclosures when the real app or its services change.
- Keep credentials, private financial records, CV files and research exports out of Git.
- Prefer server-rendered content, native accessible controls and small local assets. Avoid adding tracking or a CMS without a request.
- Run lint, production build, typecheck and the HTTP smoke check; inspect mobile and desktop layouts before publishing.
- Deploy through the existing main-branch Docker/GitHub Actions workflow. Do not migrate hosting providers as part of ordinary edits.
