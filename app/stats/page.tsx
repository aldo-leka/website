import { renderRich } from "@/components/RichText";
import { PublicStats } from "@/components/SiteStats";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("stats");
}

export default async function StatsPage() {
  const { locale, intl, t } = await getI18n();
  return (
    <div className="stats-page wrap">
      <header className="stats-heading">
        <h1>
          {renderRich(t("stats.title"), {
            u: (c) => <span className="underlined">{c}</span>,
          })}
        </h1>
      </header>
      <PublicStats
        locale={locale}
        intl={intl}
        labels={{
          includesToday: t("stats.includesToday"),
          dateRangeAria: t("stats.dateRangeAria"),
          allTime: t("stats.allTime"),
          nDays: t("stats.nDays"),
          siteVisits: t("stats.siteVisits"),
          sinceTracking: t("stats.sinceTracking"),
          lastNDays: t("stats.lastNDays"),
          countries: t("stats.countries"),
          aroundWorld: t("stats.aroundWorld"),
          topReferrer: t("stats.topReferrer"),
          visitOne: t("stats.visitOne"),
          visitOther: t("stats.visitOther"),
          noneYet: t("stats.noneYet"),
          fromOtherSites: t("stats.fromOtherSites"),
          loadingTitle: t("stats.loadingTitle"),
          loadingBody: t("stats.loadingBody"),
          unavailableTitle: t("stats.unavailableTitle"),
          unavailableBody: t("stats.unavailableBody"),
          emptyTitle: t("stats.emptyTitle"),
          emptyBody: t("stats.emptyBody"),
          tryAgain: t("stats.tryAgain"),
          visitsOverTime: t("stats.visitsOverTime"),
          noChartYet: t("stats.noChartYet"),
          hoverMonth: t("stats.hoverMonth"),
          hoverDay: t("stats.hoverDay"),
          monthlyTotals: t("stats.monthlyTotals"),
          chartAriaMonthly: t("stats.chartAriaMonthly"),
          chartAriaDaily: t("stats.chartAriaDaily"),
          whereInWorld: t("stats.whereInWorld"),
          countriesEmpty: t("stats.countriesEmpty"),
          howYouFound: t("stats.howYouFound"),
          sourcesEmpty: t("stats.sourcesEmpty"),
          sourceDirect: t("stats.sourceDirect"),
          sourceOther: t("stats.sourceOther"),
          countryUnknown: t("stats.countryUnknown"),
        }}
      />
      <noscript>
        <p className="stats-notice">{t("stats.noscript")}</p>
      </noscript>
    </div>
  );
}
