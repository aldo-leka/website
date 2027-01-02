import type { MetadataRoute } from "next";
import { LANGUAGE_PAGES, languageAlternates, languagePath } from "@/lib/language-pages";
import { LOCALES } from "@/lib/locales";

const origin = "https://aldoleka.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "",
    "/about",
    "/stats",
    "/count-my-shift",
    "/count-my-shift/privacy",
    "/count-my-shift/support",
    "/steady-rounds",
    "/steady-rounds/privacy",
    "/steady-rounds/support",
    "/jobalbum",
    "/jobalbum/privacy",
    "/jobalbum/support",
    "/armrest",
    "/armrest/privacy",
    "/armrest/support",
    "/quill",
    "/quill/privacy",
    "/quill/terms",
    "/quill/support",
    "/edgar-reader",
    "/edgar-reader/privacy",
    "/edgar-reader/terms",
    "/edgar-reader/support",
  ].flatMap((path) => {
    const languages = languageAlternates(path, origin);
    return (LANGUAGE_PAGES.includes(path) ? LOCALES : ["en" as const]).map((locale) => ({
      url: origin + languagePath(locale, path),
      changeFrequency: "monthly" as const,
      priority: path === "" ? 1 : 0.7,
      ...(languages ? { alternates: { languages } } : {}),
    }));
  });
}
