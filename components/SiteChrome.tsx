import Link from "next/link";
import { getI18n } from "@/lib/i18n-server";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { VisitCounter } from "./SiteStats";

export async function SiteHeader() {
  const { t } = await getI18n();
  return (
    <header className="site-header no-wordmark wrap">
      <nav aria-label={t("common.mainNavLabel")}>
        <Link href="/#apps">{t("common.navApps")}</Link>
        <Link href="/about">{t("common.navAbout")}</Link>
        <Link href="/contact">{t("common.navContact")}</Link>
      </nav>
    </header>
  );
}

export async function SiteFooter() {
  const { locale, intl, t } = await getI18n();
  return (
    <footer className="site-footer wrap">
      <div className="footer-top">
        <VisitCounter
          locale={locale}
          intl={intl}
          labels={{
            emptyAria: t("common.visitCounterLabelEmpty"),
            ariaTemplate: t("common.visitCounterLabel"),
            textTemplate: t("common.visitCounterText"),
          }}
        />
      </div>
      <div className="footer-bottom">
        <span dir="ltr">{t("common.copyright", { year: new Date().getFullYear() })}</span>
        <LanguageSwitcher locale={locale} label={t("common.languageLabel")} />
      </div>
    </footer>
  );
}
