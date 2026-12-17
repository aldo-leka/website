"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { apps } from "@/lib/apps";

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
  labels: AppNavLabels;
}) {
  const pathname = usePathname();
  const { name, path } = apps[app];
  const links: [string, string][] = showTerms
    ? [
        [labels.overview, path],
        [labels.support, `${path}/support`],
        [labels.privacy, `${path}/privacy`],
        [labels.terms, `${path}/terms`],
      ]
    : [
        [labels.overview, path],
        [labels.privacy, `${path}/privacy`],
        [labels.support, `${path}/support`],
      ];
  return (
    <div className="app-navigation wrap">
      <Link href="/#apps" className="back-link">
        <span className="back-arrow" aria-hidden="true">←</span>{" "}
        <span>{labels.allApps}</span>
      </Link>
      <Link href={path} className="app-identity">
        <Image src={`/apps${path}/icon.png`} width={38} height={38} alt="" />
        <span>{name}</span>
      </Link>
      <nav aria-label={labels.navLabel}>
        {links.map(([label, href]) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
