"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { LANGUAGE_PAGES, languagePath, pagePath } from "@/lib/language-pages";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_NAMES,
  LOCALES,
  type Locale,
} from "@/lib/locales";

function remember(locale: string) {
  document.cookie = `${LOCALE_COOKIE}=${encodeURIComponent(locale)}; Path=/; Max-Age=31536000; SameSite=Lax`;
  // Chrome stores a cookie in the background: on a busy device the next page was still asked for with the old one.
  // Reading it back waits until it is stored.
  void document.cookie;
}

export function LanguageSwitcher({
  locale,
  label,
}: {
  locale: Locale;
  label: string;
}) {
  const pathname = usePathname();
  const page = pagePath(pathname);
  const named = page !== pathname;
  const hasAddresses = LANGUAGE_PAGES.includes(page);
  const first = useRef(pathname);

  // The back button can bring an address in another language into this page (from /ja/quill to the home page, there to
  // German, and back). Header, menu and direction belong to the whole page, so it is loaded anew.
  useEffect(() => {
    if (pathname !== first.current && named && pathname !== languagePath(locale, page)) window.location.reload();
  }, [pathname, named, locale, page]);

  // The cookie can say another language than the page somebody reads: they came back to it with the back button, or chose
  // another one in a second tab. Links keep the language of the page they are on.
  useEffect(() => {
    const keep = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a[href]") && (named || document.cookie.includes(`${LOCALE_COOKIE}=`)))
        remember(locale);
    };
    document.addEventListener("click", keep, true);
    return () => document.removeEventListener("click", keep, true);
  }, [locale, named]);

  const onChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value as Locale;
    remember(next);
    const url = new URL(window.location.href);
    url.searchParams.delete("lang");
    if (hasAddresses) url.pathname = languagePath(next, page);
    // Another language is no step of its own for the back button. An address with a #place in it would only scroll there.
    if (url.hash && url.href === window.location.href) window.location.reload();
    else window.location.replace(url);
  };

  return (
    <>
      <label className="lang-switcher">
        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
        </svg>
        <span className="sr-only">{label}</span>
        <select aria-label={label} value={locale} onChange={onChange} autoComplete="off">
          {LOCALES.map((code) => (
            <option key={code} value={code}>
              {LOCALE_NAMES[code]}
            </option>
          ))}
        </select>
      </label>
      {hasAddresses ? (
        // The same menu as links: for search engines, and on screen where there is no JavaScript to make the menu work.
        <nav className="lang-links" aria-label={label}>
          {LOCALES.map((code) => (
            // /en/quill makes the cookie English and goes on to /quill; /quill alone would stay in the cookie's language.
            <a key={code} href={code === DEFAULT_LOCALE ? `/${code}${page}` : languagePath(code, page)} lang={code}>
              {LOCALE_NAMES[code]}
            </a>
          ))}
        </nav>
      ) : null}
    </>
  );
}
