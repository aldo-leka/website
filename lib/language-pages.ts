import { DEFAULT_LOCALE, LOCALES, type Locale } from "./locales";

// The pages with an address of their own in every language: /ja/quill, /de/quill, ... English keeps the address
// without a language, which goes on choosing by cookie and browser for everybody else.
export const LANGUAGE_PAGES: readonly string[] = [
  "/armrest",
  "/quill",
  "/edgar-reader",
  "/count-my-shift",
  "/steady-rounds",
  "/jobalbum",
];

/** How middleware.ts tells next.config.mjs which page to show for an address with a language in it. */
export const LANGUAGE_PAGE_HEADER = "x-aldoleka-language-page";

// Google takes a language, a script (zh-Hans) and a country, but no region of the world: es-419 is refused.
// https://developers.google.com/search/docs/specialty/international/localized-versions
const HREFLANG: Partial<Record<Locale, string>> = { "es-419": "es-MX" };

/** The address of a page in a language. Pages without own addresses, and English, keep the one they have. */
export function languagePath(locale: Locale, path: string): string {
  return locale !== DEFAULT_LOCALE && LANGUAGE_PAGES.includes(path) ? `/${locale}${path}` : path;
}

/** The page behind an address: /ja/quill is /quill. Every other address comes back as it is. */
export function pagePath(pathname: string): string {
  const path = pathname.slice(pathname.indexOf("/", 1));
  return LOCALES.some((locale) => languagePath(locale, path) === pathname) ? path : pathname;
}

/** What hreflang says about a page, the same list on every version of it. Nothing for a page without own addresses. */
export function languageAlternates(path: string, origin = ""): Record<string, string> | undefined {
  if (!LANGUAGE_PAGES.includes(path)) return undefined;
  return Object.fromEntries([
    ...LOCALES.map((locale) => [HREFLANG[locale] ?? locale, origin + languagePath(locale, path)]),
    ["x-default", origin + path],
  ]);
}
