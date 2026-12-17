import { NextResponse, type NextRequest } from "next/server";
import {
  LOCALE_COOKIE,
  LOCALE_HEADER,
  negotiateLocale,
  resolveLocale,
} from "./lib/locales";

export function middleware(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  if (host === "aldo.al" || host === "www.aldo.al") {
    return NextResponse.next();
  }

  const queryLang = request.nextUrl.searchParams.get("lang");
  const fromQuery = resolveLocale(queryLang);
  const fromCookie = resolveLocale(request.cookies.get(LOCALE_COOKIE)?.value);
  const locale =
    fromQuery ??
    fromCookie ??
    negotiateLocale(request.headers.get("accept-language"));

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(LOCALE_HEADER, locale);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const existingVary = response.headers.get("vary");
  const varyParts = new Set(
    (existingVary ? existingVary.split(",") : [])
      .map((part) => part.trim())
      .filter(Boolean),
  );
  varyParts.add("Accept-Language");
  varyParts.add("Cookie");
  response.headers.set("vary", [...varyParts].join(", "));

  if (fromQuery) {
    response.cookies.set(LOCALE_COOKIE, fromQuery, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|share|apps|art|licenses|favicon\\.ico|icon\\.svg|robots\\.txt|sitemap\\.xml|.*\\.(?:png|jpg|jpeg|webp|svg|gif|ico|css|js|txt|xml|woff2?)$).*)",
  ],
};
