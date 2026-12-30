import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/caveat/400.css";
import "./globals.css";
import "./film.css";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import { Living } from "@/components/living/Living";
import { LIVING_FIRST } from "@/components/living/first";
import { Wallpaper } from "@/components/Wallpaper";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";
import { NON_LATIN_SCRIPT_LOCALES } from "@/lib/locales";
import { looks } from "@/lib/looks";

export const dynamic = "force-dynamic";

// The browser's own bar in the wall's colour (--paper in globals.css), light and dark.
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f3f1" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0e13" },
  ],
};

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
    <html lang={locale} dir={dir} data-script={nonLatin ? "non-latin" : undefined} data-film={looks.film ? "" : undefined} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LIVING_FIRST }} />
      </head>
      <body>
        <Wallpaper />
        <Living />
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
