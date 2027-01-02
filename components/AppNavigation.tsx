"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { apps } from "@/lib/apps";
import { languagePath, pagePath } from "@/lib/language-pages";
import type { Locale } from "@/lib/locales";

export type AppNavLabels = {
  allApps: string;
  navLabel: string;
  overview: string;
  privacy: string;
  terms: string;
  support: string;
};

export function AppNavigation({
  app = "countMyShift",
  showTerms = false,
  locale,
  labels,
}: {
  app?:
    | "countMyShift"
    | "steadyRounds"
    | "jobAlbum"
    | "nightShow"
    | "armrest"
    | "quill"
    | "edgarReader";
  showTerms?: boolean;
  locale: Locale;
  labels: AppNavLabels;
}) {
  const current = pagePath(usePathname());
  const { name, path } = apps[app];
  const overview = languagePath(locale, path);
  const links: [string, string][] = showTerms
    ? [
        [labels.overview, overview],
        [labels.support, `${path}/support`],
        [labels.privacy, `${path}/privacy`],
        [labels.terms, `${path}/terms`],
      ]
    : [
        [labels.overview, overview],
        [labels.privacy, `${path}/privacy`],
        [labels.support, `${path}/support`],
      ];
  return (
    <div className="app-navigation wrap">
      <Link href="/#apps" className="back-link">
        <span className="back-arrow" aria-hidden="true">←</span>{" "}
        <span>{labels.allApps}</span>
      </Link>
      <Link href={overview} className="app-identity">
        <Image src={`/apps${path}/icon.png`} width={38} height={38} alt="" />
        <span>{name}</span>
      </Link>
      <nav aria-label={labels.navLabel}>
        {links.map(([label, href]) => (
          <Link
            key={href}
            href={href}
            aria-current={current === pagePath(href) ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
