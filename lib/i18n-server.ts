import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import {
  flattenMessages,
  makeTranslator,
  type Messages,
  type Translator,
} from "./i18n";
import {
  DEFAULT_LOCALE,
  intlLocale,
  isRtl,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  negotiateLocale,
  OG_LOCALES,
  resolveLocale,
  type Locale,
} from "./locales";
import { languageAlternates, languagePath } from "./language-pages";
import { pageMetadata, sitePages, type PageKey } from "./site-pages";

const messageCache = new Map<Locale, Messages>();

export function getMessages(locale: Locale): Messages {
  const cached = messageCache.get(locale);
  if (cached) return cached;
  try {
    const filePath = join(process.cwd(), "messages", `${locale}.json`);
    const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
    const flat = flattenMessages(parsed);
    messageCache.set(locale, flat);
    return flat;
  } catch {
    if (locale !== DEFAULT_LOCALE) {
      return getMessages(DEFAULT_LOCALE);
    }
    return {};
  }
}

export async function getRequestLocale(): Promise<Locale> {
  try {
    const headerStore = await headers();
    const fromHeader = resolveLocale(headerStore.get(LOCALE_HEADER));
    if (fromHeader) return fromHeader;

    const cookieStore = await cookies();
    const fromCookie = resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value);
    if (fromCookie) return fromCookie;

    return negotiateLocale(headerStore.get("accept-language"));
  } catch {
    return DEFAULT_LOCALE;
  }
}

export async function getI18n(): Promise<{
  locale: Locale;
  intl: string;
  dir: "ltr" | "rtl";
  t: Translator;
  messages: Messages;
}> {
  const locale = await getRequestLocale();
  const fallback = getMessages(DEFAULT_LOCALE);
  const messages = locale === DEFAULT_LOCALE ? fallback : getMessages(locale);
  return {
    locale,
    intl: intlLocale(locale),
    dir: isRtl(locale) ? "rtl" : "ltr",
    t: makeTranslator(messages, fallback),
    messages,
  };
}

export async function localizedPageMetadata(key: PageKey): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const base = pageMetadata(key);
  const page = sitePages[key];
  const titleKey = `meta.${key}.title`;
  const descKey = `meta.${key}.description`;
  const title = t(titleKey) === titleKey ? page.title : t(titleKey);
  const description = t(descKey) === descKey ? page.description : t(descKey);
  const canonical = languagePath(locale, page.path);
  const alt = `${title} - ${description}`;
  const ogImages = Array.isArray(base.openGraph?.images)
    ? base.openGraph.images.map((img) =>
        typeof img === "object" && img !== null && !(img instanceof URL)
          ? { ...img, alt }
          : img,
      )
    : base.openGraph?.images;
  return {
    ...base,
    title,
    description,
    alternates: { canonical, languages: languageAlternates(page.path) },
    openGraph: {
      ...base.openGraph,
      url: canonical,
      title,
      description,
      locale: OG_LOCALES[locale],
      images: ogImages,
    },
    twitter: {
      ...base.twitter,
      title,
      description,
      images: ogImages,
    },
  };
}
