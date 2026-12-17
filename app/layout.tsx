import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/caveat/400.css";
import "./globals.css";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";
import { NON_LATIN_SCRIPT_LOCALES } from "@/lib/locales";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return {
    ...(await localizedPageMetadata("home")),
    metadataBase: new URL("https://aldoleka.com"),
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale, dir, t } = await getI18n();
  const nonLatin = NON_LATIN_SCRIPT_LOCALES.has(locale);
  return (
    <html lang={locale} dir={dir} data-script={nonLatin ? "non-latin" : undefined}>
      <body>
        <a className="skip-link" href="#main-content">
          {t("common.skipToContent")}
        </a>
        <SiteHeader />
        <main id="main-content">{children}</main>
        <SiteFooter />
        <SiteAnalytics />
      </body>
    </html>
  );
}
