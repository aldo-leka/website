export const LOCALES = [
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
] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "aldoleka_locale";
export const LOCALE_HEADER = "x-aldoleka-locale";

export const RTL_LOCALES = new Set<Locale>(["ar", "he", "ur"]);

export function isRtl(locale: Locale): boolean {
  return RTL_LOCALES.has(locale);
}

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  ar: "العربية",
  bn: "বাংলা",
  ca: "Català",
  cs: "Čeština",
  da: "Dansk",
  de: "Deutsch",
  el: "Ελληνικά",
  es: "Español",
  "es-419": "Español (Latinoamérica)",
  fi: "Suomi",
  fr: "Français",
  "fr-CA": "Français (Canada)",
  gu: "ગુજરાતી",
  he: "עברית",
  hi: "हिन्दी",
  hr: "Hrvatski",
  hu: "Magyar",
  id: "Bahasa Indonesia",
  it: "Italiano",
  ja: "日本語",
  kn: "ಕನ್ನಡ",
  ko: "한국어",
  ml: "മലയാളം",
  mr: "मराठी",
  ms: "Bahasa Melayu",
  nl: "Nederlands",
  no: "Norsk",
  or: "ଓଡ଼ିଆ",
  pa: "ਪੰਜਾਬੀ",
  pl: "Polski",
  "pt-BR": "Português (Brasil)",
  "pt-PT": "Português (Portugal)",
  ro: "Română",
  ru: "Русский",
  sk: "Slovenčina",
  sl: "Slovenščina",
  sq: "Shqip",
  sv: "Svenska",
  ta: "தமிழ்",
  te: "తెలుగు",
  th: "ไทย",
  tr: "Türkçe",
  uk: "Українська",
  ur: "اردو",
  vi: "Tiếng Việt",
  "zh-Hans": "中文（简体）",
  "zh-Hant": "中文（繁體）",
};

export const OG_LOCALES: Record<Locale, string> = {
  en: "en_US",
  ar: "ar_SA",
  bn: "bn_IN",
  ca: "ca_ES",
  cs: "cs_CZ",
  da: "da_DK",
  de: "de_DE",
  el: "el_GR",
  es: "es_ES",
  "es-419": "es_LA",
  fi: "fi_FI",
  fr: "fr_FR",
  "fr-CA": "fr_CA",
  gu: "gu_IN",
  he: "he_IL",
  hi: "hi_IN",
  hr: "hr_HR",
  hu: "hu_HU",
  id: "id_ID",
  it: "it_IT",
  ja: "ja_JP",
  kn: "kn_IN",
  ko: "ko_KR",
  ml: "ml_IN",
  mr: "mr_IN",
  ms: "ms_MY",
  nl: "nl_NL",
  no: "nb_NO",
  or: "or_IN",
  pa: "pa_IN",
  pl: "pl_PL",
  "pt-BR": "pt_BR",
  "pt-PT": "pt_PT",
  ro: "ro_RO",
  ru: "ru_RU",
  sk: "sk_SK",
  sl: "sl_SI",
  sq: "sq_AL",
  sv: "sv_SE",
  ta: "ta_IN",
  te: "te_IN",
  th: "th_TH",
  tr: "tr_TR",
  uk: "uk_UA",
  ur: "ur_PK",
  vi: "vi_VN",
  "zh-Hans": "zh_CN",
  "zh-Hant": "zh_TW",
};

const exactMap = new Map<string, Locale>(
  LOCALES.map((loc) => [loc.toLowerCase(), loc]),
);

const LATAM_SPANISH = new Set([
  "419",
  "ar",
  "bo",
  "cl",
  "co",
  "cr",
  "cu",
  "do",
  "ec",
  "gt",
  "hn",
  "mx",
  "ni",
  "pa",
  "pe",
  "pr",
  "py",
  "sv",
  "us",
  "uy",
  "ve",
]);

const BASE_ALIASES: Record<string, Locale> = {
  nb: "no",
  nn: "no",
  iw: "he",
  in: "id",
  pt: "pt-PT",
  zh: "zh-Hans",
  mo: "ro",
};

export function resolveLocale(raw?: string | null): Locale | null {
  if (!raw) return null;
  const cleaned = raw.trim().replaceAll("_", "-").toLowerCase();
  if (!cleaned || cleaned === "*") return null;

  const exact = exactMap.get(cleaned);
  if (exact) return exact;

  const parts = cleaned.split("-").filter(Boolean);
  if (parts.length === 0) return null;
  const lang = parts[0];

  if (lang === "zh") {
    if (
      parts.includes("hant") ||
      parts.includes("tw") ||
      parts.includes("hk") ||
      parts.includes("mo")
    ) {
      return "zh-Hant";
    }
    return "zh-Hans";
  }

  if (lang === "es") {
    if (parts.length > 1 && LATAM_SPANISH.has(parts[1])) {
      return "es-419";
    }
    return "es";
  }

  if (lang === "fr") {
    return parts.includes("ca") ? "fr-CA" : "fr";
  }

  if (lang === "pt") {
    return parts.includes("br") ? "pt-BR" : "pt-PT";
  }

  if (lang === "en") {
    return "en";
  }

  const baseExact = exactMap.get(lang);
  if (baseExact) return baseExact;

  return Object.hasOwn(BASE_ALIASES, lang) ? BASE_ALIASES[lang] : null;
}

export function negotiateLocale(acceptLanguage?: string | null): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const candidates = acceptLanguage
    .split(",")
    .map((entry, index) => {
      const [tagPart, ...params] = entry.trim().split(";");
      let q = 1;
      for (const param of params) {
        const [k, v] = param.trim().split("=");
        if (k?.trim().toLowerCase() === "q" && v !== undefined) {
          const parsed = Number.parseFloat(v.trim());
          if (Number.isFinite(parsed)) {
            q = Math.max(0, Math.min(1, parsed));
          }
        }
      }
      return { tag: tagPart?.trim() ?? "", q, index };
    })
    .filter((item) => item.tag && item.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);

  for (const item of candidates) {
    const resolved = resolveLocale(item.tag);
    if (resolved) return resolved;
  }
  return DEFAULT_LOCALE;
}

export function intlLocale(locale: Locale): string {
  return locale === "en" ? "en-GB" : locale;
}

// Keep non-Latin scripts free of tight negative Latin letter-spacing, which can break cursive joining or ligatures.
export const NON_LATIN_SCRIPT_LOCALES = new Set<Locale>([
  "ar",
  "bn",
  "gu",
  "he",
  "hi",
  "ja",
  "kn",
  "ko",
  "ml",
  "mr",
  "or",
  "pa",
  "ta",
  "te",
  "th",
  "ur",
  "zh-Hans",
  "zh-Hant",
]);
