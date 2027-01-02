import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { request } from "node:http";

// Ask every app page in every language, as Google's crawler does, and compare what the pages, their language links and the
// sitemap say about each other. Run against a production server: npm run test:languages -- http://127.0.0.1:4173
const base = process.argv[2] || "http://127.0.0.1:4173";
const origin = "https://aldoleka.com";
const userAgent = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const AT_ONCE = 16;

// On purpose not taken from lib/language-pages.ts: this is what the site should do, not what it does.
const pages = ["edgar-reader", "quill", "armrest", "jobalbum", "count-my-shift", "steady-rounds"];
const rtl = new Set(["ar", "he", "ur"]);
const hreflang = { "es-419": "es-MX" };

const messages = new URL("../messages/", import.meta.url);
const meta = Object.fromEntries(readdirSync(messages).filter((file) => file.endsWith(".json")).map((file) =>
  [file.slice(0, -5), JSON.parse(readFileSync(new URL(file, messages), "utf8")).meta]));
const locales = Object.keys(meta);
assert.equal(locales.length, 48, "48 languages");

const pathOf = (locale, page) => (locale === "en" ? `/${page}` : `/${locale}/${page}`);
const all = pages.flatMap((page) => locales.map((locale) => ({ page, locale, path: pathOf(locale, page) })));
const names = new DOMParserLite();

const problems = [];
let asked = 0;
async function get(path, headers = {}) {
  asked += 1;
  return fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "User-Agent": userAgent, ...headers } });
}
/** Run a check on many things at the same time. One that fails is reported, the others go on. */
async function each(list, check) {
  const queue = [...list];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      try { await check(item); } catch (error) { problems.push(`${item.path ?? item}: ${error.message.split("\n").slice(0, 4).join(" ")}`); }
    }
  }));
}
function DOMParserLite() {
  const text = (value) => value.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
  this.text = text;
  this.tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, "g"))].map(([, attributes]) =>
    Object.fromEntries([...attributes.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key.toLowerCase(), text(value)])));
}
const alternatesOf = (tags) => Object.fromEntries(tags.filter((tag) => tag.rel === "alternate" && tag.hreflang).map((tag) => [tag.hreflang, tag.href]));

// 1. Every address: its language, its own name, its links to the others.
const found = new Map();
const started = Date.now();
await each(all, async ({ page, locale, path }) => {
  const response = await get(path);
  assert.equal(response.status, 200, "status");
  assert.match(response.headers.get("cache-control"), /no-store/, "no cache may keep it");
  const html = await response.text();
  const head = html.slice(0, html.indexOf("</head>"));
  const [{ lang, dir }] = names.tags(html, "html");
  assert.deepEqual([lang, dir], [locale, rtl.has(locale) ? "rtl" : "ltr"], "lang and dir");
  const links = names.tags(head, "link");
  const metas = Object.fromEntries(names.tags(head, "meta").map((tag) => [tag.property ?? tag.name, tag.content]));
  assert.deepEqual(links.filter((tag) => tag.rel === "canonical").map((tag) => tag.href), [origin + path], "canonical, in the head");
  assert.equal(metas["og:url"], origin + path, "og:url");
  assert.ok(metas["og:locale"], "og:locale");
  if (!["no", "es-419"].includes(locale)) assert.equal(metas["og:locale"].slice(0, 2), locale.slice(0, 2), "og:locale");
  const title = names.text(head.match(/<title>([^<]*)</)?.[1] ?? "");
  assert.equal(title, meta[locale][`${page}.title`], "title");
  assert.equal(metas["og:title"], title, "og:title");
  assert.equal(metas.description, meta[locale][`${page}.description`], "description");
  if (locale !== "en" && meta[locale][`${page}.title`] !== meta.en[`${page}.title`])
    assert.notEqual(title, meta.en[`${page}.title`], "title in its own language");
  assert.equal(names.tags(html, "link").filter((tag) => tag.hreflang).length, 49, "49 alternates, none outside the head");
  found.set(origin + path, alternatesOf(links));
  // The language menu is in the HTML as links. /en/... is the one that also changes the cookie to English.
  const menu = new Set(names.tags(html, "a").map((tag) => tag.href));
  for (const other of locales) assert.ok(menu.has(other === "en" ? `/en/${page}` : pathOf(other, page)), `menu links to ${other}`);
});

// 2. The language links: complete, in codes that Google takes, and every one answered by the page it names.
const language = new Intl.DisplayNames("en", { type: "language", fallback: "none" });
const region = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
for (const { page, path } of all) {
  const alternates = found.get(origin + path);
  if (!alternates) continue;
  const expected = { "x-default": `${origin}/${page}` };
  for (const locale of locales) expected[hreflang[locale] ?? locale] = origin + pathOf(locale, page);
  try {
    assert.deepEqual(alternates, expected, "alternates");
    for (const [code, href] of Object.entries(alternates)) {
      const [, lang, country] = /^([a-z]{2})(?:-(?:([A-Z]{2})|Hans|Hant))?$/.exec(code) ?? [];
      assert.ok(code === "x-default" || (lang && language.of(lang) && (!country || region.of(country))), `${code}: not a code Google takes`);
      assert.ok(Object.values(found.get(href) ?? {}).includes(origin + path), `${href} does not point back`);
    }
  } catch (error) { problems.push(`${path}: ${error.message.split("\n").slice(0, 4).join(" ")}`); }
}

// 3. The address decides, not the cookie, the browser or ?lang=.
await each(all.filter(({ locale }) => locale !== "en"), async ({ locale, path }) => {
  const other = locale === "de" ? "ja" : "de";
  const against = { Cookie: `aldoleka_locale=${other}`, "Accept-Language": other };
  const opened = await get(`${path}?lang=${other}`, { ...against, Accept: "text/html" });
  assert.equal(names.tags(await opened.text(), "html")[0].lang, locale, "language against cookie, browser and ?lang=");
  // An opened page takes its language along to Support and the home page; a link fetched in advance changes nothing.
  assert.match(opened.headers.get("set-cookie") ?? "", new RegExp(`^aldoleka_locale=${locale};`), "remembered");
  const fetched = await get(path, { ...against, RSC: "1" });
  await fetched.text();
  assert.equal(fetched.headers.get("set-cookie"), null, "not remembered when only fetched in advance");
});

// 4. The sitemap: all of them, with the same links, and nothing in it that does not exist.
const xml = await (await get("/sitemap.xml")).text();
assert.ok(!xml.includes("<lastmod>"), "no invented dates in the sitemap");
const entries = new Map([...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) =>
  [entry.match(/<loc>(.*?)<\/loc>/)[1], alternatesOf(names.tags(entry, "xhtml:link"))]));
for (const [address, alternates] of found) {
  try { assert.deepEqual(entries.get(address), alternates); } catch { problems.push(`${address}: missing in the sitemap, or other links there`); }
}
await each([...entries.keys()].filter((address) => !found.has(address)), async (address) => {
  assert.equal((await get(address.slice(origin.length) || "/")).status, 200, "in the sitemap");
  assert.deepEqual(entries.get(address), {}, "no languages for a page without own addresses");
});

// 5. The old address, English, other spellings and wrong addresses.
const lang = async (path, headers) => names.tags(await (await get(path, headers)).text(), "html")[0].lang;
const canonical = async (path, headers) =>
  names.tags(await (await get(path, headers)).text(), "link").find((tag) => tag.rel === "canonical").href;
await each(pages.map((page) => `/${page}`), async (path) => {
  const japanese = { "Accept-Language": "ja-JP,ja;q=0.9" };
  assert.equal(await lang(path, japanese), "ja", "old address by browser");
  assert.equal(await lang(path, { ...japanese, Cookie: "aldoleka_locale=de" }), "de", "old address by cookie");
  assert.equal(await lang(`${path}?lang=ja`), "ja", "old address by ?lang=");
  assert.equal(await canonical(path, japanese), `${origin}/ja${path}`, "canonical of the old address in Japanese");
  for (const [from, to, cookie] of [[`/en${path}`, path, "en"], [`/en${path}?lang=ja&a=1`, `${path}?a=1`, "en"], [`/JA${path}`, `/ja${path}`, "ja"],
    [`/pt-br${path}`, `/pt-BR${path}`, "pt-BR"], [`/zh-TW${path}`, `/zh-Hant${path}`, "zh-Hant"], [`/nb${path}`, `/no${path}`, "no"]]) {
    const response = await get(from);
    assert.equal(response.status, 308, `${from} redirects`);
    // Next.js calls 127.0.0.1 localhost in an address it makes itself. Anywhere else localhost would be a fault.
    const goal = new URL(response.headers.get("location"), base).href;
    assert.equal(base.startsWith("http://127.0.0.1") ? goal.replace("//localhost", "//127.0.0.1") : goal, new URL(to, base).href, `${from} goes to ${to}`);
    assert.match(response.headers.get("set-cookie"), new RegExp(`^aldoleka_locale=${cookie};`), `${from} is remembered`);
    assert.match(response.headers.get("cache-control"), /no-store/, `${from} is not kept`);
  }
  for (const wrong of [`/xx${path}`, `/ja${path}/support`, `/ja${path}/nothing`, `/ja/de${path}`, `/constructor${path}`, `/ja${path}.rsc`, `/ja${path.toUpperCase()}`])
    assert.equal((await get(wrong)).status, 404, `${wrong} does not exist`);
});
await each(["/ja", "/en", "/ja/nothing", "/en/nothing", "/ja/about", "/ja/stats", "/ja/night-show"], async (path) => {
  assert.equal((await get(path)).status, 404, "does not exist");
});

// 6. Behind the proxy, as the live server gets its visitors: the redirect names the public address.
if (base.startsWith("http://127.0.0.1")) await new Promise((done, failed) => {
  request(`${base}/en/quill?a=1`, { headers: { Host: "aldoleka.com", "X-Forwarded-Proto": "https" } }, (response) => {
    if (response.headers.location !== `${origin}/quill?a=1`) problems.push(`/en/quill behind the proxy goes to ${response.headers.location}`);
    response.resume().on("end", done);
  }).on("error", failed).end();
});

if (problems.length) {
  console.error(problems.slice(0, 40).join("\n"));
  console.error(`FAIL ${problems.length} problems`);
  process.exit(1);
}
console.log(`PASS ${found.size} addresses (${pages.length} pages, ${locales.length} languages), ${entries.size} in the sitemap, ${asked} requests in ${((Date.now() - started) / 1000).toFixed(1)} s`);
