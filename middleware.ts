import { NextResponse, type NextRequest } from "next/server";
import { LANGUAGE_PAGES, languagePath } from "./lib/language-pages";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  negotiateLocale,
  resolveLocale,
  type Locale,
} from "./lib/locales";

function remember(response: NextResponse, locale: Locale) {
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}

export function middleware(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  if (host === "aldo.al" || host === "www.aldo.al") {
    return NextResponse.next();
  }

  // An address with a language in it (/ja/quill) decides by itself, whatever ?lang=, the cookie or the browser says.
  const url = request.nextUrl.clone();
  const [, prefix, name, ...more] = url.pathname.split("/");
  const page = `/${name}`;
  const fromPath = more.length === 0 && LANGUAGE_PAGES.includes(page) ? resolveLocale(prefix) : null;
  if (fromPath && (fromPath === DEFAULT_LOCALE || fromPath !== prefix)) {
    // /en/quill and other spellings (/JA/quill, /de-AT/quill) go to the one address the page has in that language.
    url.pathname = languagePath(fromPath, page);
    url.searchParams.delete("lang");
    const redirect = NextResponse.redirect(url, 308);
    // A browser that kept this answer would skip the cookie, which is what makes /quill English for this visitor.
    redirect.headers.set("cache-control", "no-store");
    remember(redirect, fromPath);
    return redirect;
  }

  const queryLang = request.nextUrl.searchParams.get("lang");
  const fromQuery = resolveLocale(queryLang);
  const fromCookie = resolveLocale(request.cookies.get(LOCALE_COOKIE)?.value);
  const locale =
    fromPath ??
    fromQuery ??
    fromCookie ??
    negotiateLocale(request.headers.get("accept-language"));

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(LOCALE_HEADER, locale);

  if (fromPath) url.pathname = page;
  const response = fromPath
    ? NextResponse.rewrite(url, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });

  const existingVary = response.headers.get("vary");
  const varyParts = new Set(
    (existingVary ? existingVary.split(",") : [])
      .map((part) => part.trim())
      .filter(Boolean),
  );
  varyParts.add("Accept-Language");
  varyParts.add("Cookie");
  response.headers.set("vary", [...varyParts].join(", "));

  if (fromPath) {
    // Support, Privacy and the home page have no language in their address, so the cookie takes it there. Only an opened
    // page (it asks for text/html) sets it: a link that Next.js fetches in advance must not undo the language somebody
    // has just picked in the menu.
    if (request.headers.get("accept")?.includes("text/html")) remember(response, fromPath);
  } else if (fromQuery) {
    remember(response, fromQuery);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|share|apps|art|licenses|favicon\\.ico|icon\\.svg|robots\\.txt|sitemap\\.xml|.*\\.(?:png|jpg|jpeg|webp|svg|gif|ico|css|js|txt|xml|woff2?|rsc)$).*)",
  ],
};
