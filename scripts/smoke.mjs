import assert from "node:assert/strict";

// Check the rendered site, including the actual images sent to social crawlers.
// Run against a production server: npm run test:smoke -- http://127.0.0.1:4173
const base = new URL(process.argv[2] || "http://127.0.0.1:4173");
const canonicalOrigin = "https://aldoleka.com";
const internalLinks = new Set();
const images = new Set();
const userAgent = process.env.SMOKE_USER_AGENT || "Twitterbot/1.0";

async function get(path, expectedStatus = 200) {
  const response = await fetch(new URL(path, base), {
    signal: AbortSignal.timeout(20000),
    headers: { "User-Agent": userAgent },
  });
  assert.equal(response.status, expectedStatus, `${path}: HTTP status`);
  return response;
}

const sitemap = await (await get("/sitemap.xml")).text();
// The addresses with a language (/ja/quill) have their own check: npm run test:languages.
const pages = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => {
  const url = new URL(match[1]);
  assert.equal(url.origin, canonicalOrigin, "Sitemap domain");
  return url.pathname;
}).filter((path) => !/^\/[a-z]{2}(-\w+)?\//.test(path));
assert(pages.length > 0, "Sitemap must contain pages");
// Night Show is hidden from the home page and the sitemap, but its pages stay up for its store listing.
const hiddenPages = ["/night-show", "/night-show/privacy", "/night-show/support"];
for (const path of hiddenPages) assert(!pages.includes(path), `${path}: not in the sitemap`);

for (const path of [...pages, ...hiddenPages]) {
  const html = await (await get(path)).text();
  const head = html.split("</head>")[0];
  const tags = [...head.matchAll(/<(?:meta|link)\b[^>]*>/g)].map((match) => {
    return Object.fromEntries(
      [...match[0].matchAll(/([\w:-]+)="([^"]*)"/g)].map((attribute) => [
        attribute[1],
        attribute[2],
      ]),
    );
  });
  const meta = (name) =>
    tags.find((tag) => tag.property === name || tag.name === name)?.content;
  const canonical = tags.find((tag) => tag.rel === "canonical")?.href;
  assert.equal(
    new URL(canonical).href,
    new URL(path, canonicalOrigin).href,
    `${path}: canonical`,
  );
  assert.equal(meta("og:url"), canonical, `${path}: Open Graph URL`);
  assert(meta("og:title"), `${path}: Open Graph title`);
  assert(meta("og:description"), `${path}: Open Graph description`);
  assert.equal(
    meta("twitter:card"),
    "summary_large_image",
    `${path}: social card`,
  );
  const image = new URL(meta("og:image"));
  assert.equal(image.origin, canonicalOrigin, `${path}: image origin`);
  assert.equal(
    meta("og:image:type"),
    "image/png",
    `${path}: image MIME metadata`,
  );
  assert.equal(
    meta("og:image:secure_url"),
    image.href,
    `${path}: secure image URL`,
  );
  assert.match(image.pathname, /-v\d+\.png$/, `${path}: versioned PNG URL`);
  assert.equal(
    meta("twitter:image"),
    image.href,
    `${path}: shared social image`,
  );
  assert(
    !images.has(image.pathname),
    `${path}: needs a distinct social preview`,
  );
  images.add(image.pathname);
  assert.equal(
    [...html.matchAll(/<h1\b/g)].length,
    1,
    `${path}: primary heading`,
  );
  for (const [anchorTag, href] of html.matchAll(
    /<a\b[^>]*\bhref="([^"]*)"[^>]*>/g,
  )) {
    const url = new URL(href.replaceAll("&amp;", "&"), new URL(path, base));
    // Cloudflare's existing email protection replaces mailto URLs at the edge.
    // Its script restores them in the browser; this endpoint is not a site page.
    if (
      url.origin === base.origin &&
      url.pathname === "/cdn-cgi/l/email-protection"
    ) {
      assert(
        html.includes("/cloudflare-static/email-decode.min.js"),
        `${path}: email decoder`,
      );
      const encoded =
        url.hash.match(/^#([a-f0-9]+)/i)?.[1] ??
        anchorTag.match(/data-cfemail="([a-f0-9]+)"/i)?.[1];
      assert(encoded && encoded.length % 2 === 0, `${path}: encoded email`);
      const bytes = Buffer.from(encoded, "hex");
      const decoded = Buffer.from(
        bytes.subarray(1).map((byte) => byte ^ bytes[0]),
      ).toString();
      const email = new URL(`mailto:${decoded}`).pathname;
      assert.match(
        email,
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        `${path}: restored email`,
      );
      continue;
    }
    if (url.origin === base.origin) internalLinks.add(url.pathname + url.hash);
  }
  console.log(`PASS ${path} — metadata and social preview`);
}

for (const path of images) {
  const response = await get(path);
  assert.match(response.headers.get("content-type"), /^image\/png/);
  const png = Buffer.from(await response.arrayBuffer());
  assert(png.length < 300000, `${path}: lightweight preview`);
  assert.equal(
    png.subarray(0, 8).toString("hex"),
    "89504e470d0a1a0a",
    `${path}: PNG`,
  );
  assert.equal(png.readUInt32BE(16), 1200, `${path}: width`);
  assert.equal(png.readUInt32BE(20), 630, `${path}: height`);
}

for (const href of internalLinks) {
  const url = new URL(href, base);
  const html = await (await get(url.pathname)).text();
  if (url.hash) {
    assert(
      html.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`),
      `${href}: anchor exists`,
    );
  }
}
for (const path of [
  "/projects",
  "/contact",
  "/blog",
  "/blog/naii-natural-alternatives-analysis",
  "/share/unknown-page",
]) {
  await get(path, 404);
}
const home = await (await get("/")).text();
// Since 4 Dec 2026 the smaller projects, Night Show included, sit in the home page's Others card.
for (const path of ["/count-my-shift", "/steady-rounds", "/jobalbum", "/night-show"])
  assert(home.includes(`href="${path}"`), `Home page's Others card links to ${path}`);
assert(!home.includes("Explore my apps") && !home.includes("Same curiosity"), "Home page hero and sign-off stay trimmed");
assert(home.includes('href="/armrest"'), "Home page links to Armrest");
const armrest = await (await get("/armrest")).text();
assert(armrest.includes('id="downloads"'), "Armrest page has its downloads block");
assert(!/proceeds|revenue|€|US\$/i.test(armrest), "Armrest stats show no money");
// Since 17 Dec 2026: seven cards in one row (Armrest, Rogers Deep Value, Quill, Edgar Reader, DineMio, RingBrio, More).
for (const link of ['href="/quill"', 'href="/edgar-reader"', 'href="https://ringbrio.com"', 'id="app-shelf"'])
  assert(home.includes(link), `Home page has ${link}`);
assert(home.indexOf('href="/armrest"') < home.indexOf('href="https://rogersdeepvalue.substack.com"'), "Armrest before RDV");
assert(home.indexOf('href="https://rogersdeepvalue.substack.com"') < home.indexOf('href="/quill"'), "RDV before Quill");
assert(home.indexOf('href="/quill"') < home.indexOf('href="/edgar-reader"'), "Quill before Edgar Reader");
const about = await (await get("/about")).text();
assert(about.includes('href="/quill"'), "About page links to Quill");
for (const path of ["/quill", "/edgar-reader", "/count-my-shift", "/steady-rounds", "/jobalbum"]) {
  const page = await (await get(path)).text();
  assert(page.includes('id="downloads"'), `${path} has its downloads block`);
  assert(!/proceeds|revenue|€|US\$/i.test(page.split('id="downloads"')[1]), `${path} stats show no money`);
}
const robots = await (await get("/robots.txt")).text();
assert(robots.includes(`${canonicalOrigin}/sitemap.xml`), "Robots sitemap");
console.log(
  `PASS ${pages.length} pages, ${images.size} preview images, ${internalLinks.size} internal links, removed routes and robots.txt (${userAgent})`,
);
