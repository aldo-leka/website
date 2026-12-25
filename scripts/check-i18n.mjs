import { readFileSync } from "node:fs";
import { join } from "node:path";

const LOCALES = [
  "en",
  "ar",
  "bn",
  "ca",
  "cs",
  "da",
  "de",
  "el",
  "es",
  "es-419",
  "fi",
  "fr",
  "fr-CA",
  "gu",
  "he",
  "hi",
  "hr",
  "hu",
  "id",
  "it",
  "ja",
  "kn",
  "ko",
  "ml",
  "mr",
  "ms",
  "nl",
  "no",
  "or",
  "pa",
  "pl",
  "pt-BR",
  "pt-PT",
  "ro",
  "ru",
  "sk",
  "sl",
  "sq",
  "sv",
  "ta",
  "te",
  "th",
  "tr",
  "uk",
  "ur",
  "vi",
  "zh-Hans",
  "zh-Hant",
];

// Proper brand names and exact technical tokens that must remain unchanged wherever they appear in en.json.
const MUST_PRESERVE = [
  "help@aldoleka.com",
  "dev@aldoleka.com",
  "quill.json",
  "quill.aldo.al",
  "show.aldo.al/tv",
  "show.aldo.al",
  "aldoleka.com",
  "data.sec.gov",
  "www.sec.gov",
  "sec.gov",
  "reportaproblem.apple.com",
  "com.aldoleka.armrest",
  "EdgarReader/1.0",
  "94041105",
  "1508 BM",
  "Rogers Deep Value",
  "Count My Shift",
  "Steady Rounds",
  "Edgar Reader",
  "Night Show",
  "OpenFoodFacts",
  "Aldo Leka",
  "JobAlbum",
  "RingBrio",
  "DineMio",
  "Armrest",
  "Quill",
  "Anthropic",
  "Google",
  "YouTube",
  "Apple",
  "Frankfurter",
  "Mixpanel",
  "Sentry",
  "Stripe",
  "Cloudflare",
  "Zoho",
  "Lekasoft",
  "StoreKit",
  "TestFlight",
  "iCloud",
  "Claude",
  "Gemini",
  "Substack",
  "GitHub",
  "LinkedIn",
  "OpenClaw",
];

function flatten(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[full] = v;
    else if (v && typeof v === "object" && !Array.isArray(v)) flatten(v, full, out);
    else throw new Error(`Invalid non-string/non-object value at ${full}`);
  }
  return out;
}

function placeholders(str) {
  return [...str.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
}

function tags(str) {
  const opens = [...str.matchAll(/<([a-zA-Z0-9_]+)>/g)].map((m) => m[1]).sort();
  const closes = [...str.matchAll(/<\/([a-zA-Z0-9_]+)>/g)].map((m) => m[1]).sort();
  return { opens, closes };
}

function arrEq(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

const dir = join(process.cwd(), "messages");
const en = flatten(JSON.parse(readFileSync(join(dir, "en.json"), "utf8")));
const enKeys = Object.keys(en).sort();
const targetLocales = process.argv.slice(2).length ? process.argv.slice(2) : LOCALES;

let totalErrors = 0;

for (const locale of targetLocales) {
  const errs = [];
  let data;
  try {
    data = flatten(JSON.parse(readFileSync(join(dir, `${locale}.json`), "utf8")));
  } catch (err) {
    console.error(`FAIL ${locale}: could not read/parse (${err.message})`);
    totalErrors++;
    continue;
  }

  const keys = Object.keys(data).sort();
  const keySet = new Set(keys);
  const enSet = new Set(enKeys);
  const missing = enKeys.filter((k) => !keySet.has(k));
  const extra = keys.filter((k) => !enSet.has(k));
  if (missing.length) errs.push(`missing ${missing.length} keys (e.g. ${missing.slice(0, 5).join(", ")})`);
  if (extra.length) errs.push(`extra ${extra.length} keys (e.g. ${extra.slice(0, 5).join(", ")})`);

  let longTotal = 0;
  let longUnchanged = 0;
  const unchangedSamples = [];

  for (const k of enKeys) {
    if (!keySet.has(k)) continue;
    const src = en[k];
    const dst = data[k];
    if (!dst || !dst.trim()) {
      errs.push(`${k}: empty string`);
      continue;
    }
    if (dst.includes("\u2014") && !src.includes("\u2014")) {
      errs.push(`${k}: contains em dash`);
    }
    if ((dst.includes("\\n") || dst.includes("\\r") || dst.includes("\\t")) && !src.includes("\\n")) {
      errs.push(`${k}: contains literal escaped newline/tab`);
    }
    if (!arrEq(placeholders(src), placeholders(dst))) {
      errs.push(`${k}: placeholder mismatch (expected ${JSON.stringify(placeholders(src))}, got ${JSON.stringify(placeholders(dst))})`);
    }
    const st = tags(src);
    const dt = tags(dst);
    if (!arrEq(st.opens, dt.opens) || !arrEq(st.closes, dt.closes) || !arrEq(dt.opens, dt.closes)) {
      errs.push(`${k}: tag mismatch (expected ${JSON.stringify(st.opens)}, got open=${JSON.stringify(dt.opens)} close=${JSON.stringify(dt.closes)})`);
    }
    for (const token of MUST_PRESERVE) {
      if (src.includes(token) && !dst.includes(token)) {
        errs.push(`${k}: missing preserved token "${token}"`);
      }
    }
    if (locale !== "en" && src.length >= 50) {
      longTotal++;
      if (dst.trim() === src.trim()) {
        longUnchanged++;
        if (unchangedSamples.length < 5) unchangedSamples.push(k);
      }
    }
  }

  if (locale !== "en" && longTotal > 0 && longUnchanged > 2) {
    errs.push(`${longUnchanged}/${longTotal} long strings unchanged from English (e.g. ${unchangedSamples.join(", ")})`);
  }

  if (errs.length) {
    console.error(`FAIL ${locale} (${errs.length} issues):`);
    for (const e of errs.slice(0, 20)) console.error(`  - ${e}`);
    if (errs.length > 20) console.error(`  ... and ${errs.length - 20} more`);
    totalErrors += errs.length;
  } else {
    console.log(`PASS ${locale} (${keys.length} keys)`);
  }
}

if (totalErrors > 0) {
  console.error(`\nTotal i18n errors: ${totalErrors}`);
  process.exit(1);
}
console.log(`\nPASS all ${targetLocales.length} checked locales (${enKeys.length} keys each).`);
