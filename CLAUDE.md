# Project guidance

This repository is Aldo Leka’s apps-first portfolio at https://aldoleka.com. See README.md for routes, configuration, validation and the existing VPS deployment workflow.

- Preserve the approved warm design: ivory, coral, peach, yellow and sage; DM Sans with Caveat accents; generous space and original illustrations.
- Keep the homepage focused on its projects, followed by a short introduction. DineMio leads as the wide first card, Rogers Deep Value comes second and Armrest third; an "Others" card closes the grid as a plain list of links (Count My Shift, Steady Rounds, JobAlbum, Lekasoft, Night Show) and fills the rest of its row. Those five have no card of their own on the home page (Aldo, 4 Dec 2026); their pages stay up. On phones the cards after DineMio form a horizontal swipe row. The hero has no button and no handwritten note, the header has no wordmark (navigation only), and the sign-off is the squiggle alone; the hero is the headline with no line under it. Project pages have no "See how it works" scroll link and no "Built by Aldo Leka" byline.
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
