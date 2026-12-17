import type { AppNavLabels } from "@/components/AppNavigation";
import type { StoreLinkLabels } from "@/components/StoreLink";
import type { Translator } from "./i18n";

export function appNavLabels(t: Translator, name: string): AppNavLabels {
  return {
    allApps: t("common.allApps"),
    navLabel: t("common.appNavLabel", { name }),
    overview: t("common.navOverview"),
    privacy: t("common.navPrivacy"),
    terms: t("common.navTerms"),
    support: t("common.navSupport"),
  };
}

export function storeLinkLabels(t: Translator): StoreLinkLabels {
  return {
    comingSoon: t("common.comingToAppStore"),
    viewOnAppStore: t("common.viewOnAppStore"),
    getOnGooglePlay: t("common.getOnGooglePlay"),
  };
}

export function faqItems(
  t: Translator,
  prefix: string,
  count: number,
): { key: string; title: string; body: string }[] {
  return Array.from({ length: count }, (_, i) => {
    const id = String(i + 1).padStart(2, "0");
    return {
      key: id,
      title: t(`${prefix}.faq${id}q`),
      body: t(`${prefix}.faq${id}a`),
    };
  });
}
