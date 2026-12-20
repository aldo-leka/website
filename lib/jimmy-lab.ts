import "server-only";
import { downloadTotal, getAppStats } from "@/lib/app-stats-server";
import { getProjectStats } from "@/lib/project-stats-server";
import { getRadioNow } from "@/lib/radio-server";
import { getSiteStats } from "@/lib/site-stats-server";
import { apps } from "@/lib/apps";
import { getI18n } from "@/lib/i18n-server";
import { formatCount } from "@/lib/site-stats";
import type { RadioNow } from "@/lib/radio";

export interface JimmyLabCard {
  id: string;
  index: string;
  name: string;
  description: string;
  href: string;
  external: boolean;
  linkLabel: string;
  statText: string | null;
  statHref: string | null;
  tone: "sage" | "butter" | "peach";
  note: string;
  kind: "phone" | "icon" | "tile";
  phoneApp?: "armrest" | "edgarReader";
  iconSrc?: string;
  tileSrc?: string;
}

export interface JimmyLabOther {
  key: string;
  name: string;
  subtitle: string;
  href: string;
  icon: string | null;
}

export interface JimmyLabData {
  heroTitleRaw: string;
  aboutHeading: string;
  aboutBody: string;
  moreAboutMe: string;
  moreTitle: string;
  swipeForMore: string;
  shelfLabels: { group: string; prev: string; next: string };
  projectsAria: string;
  initialRadio: RadioNow | null;
  cards: JimmyLabCard[];
  others: JimmyLabOther[];
  liveStats: {
    siteVisits: string | null;
    countryCount: string | null;
    totalAppDownloads: string | null;
    rdvSubscribers: string | null;
    dineMioCustomers: string | null;
    radioTracks: number;
    radioMinutes: number;
  };
}

export { JIMMY_LAB_ROUTES, JIMMY_NOINDEX_METADATA } from "./jimmy-lab-routes";

function plainCountText(t: (key: string, vars?: Record<string, string | number>) => string, intl: string, n: number, one: string, other: string): string {
  return t(n === 1 ? one : other, { count: formatCount(n, intl) })
    .replace(/<[^>]+>/g, "")
    .trim();
}

export async function loadJimmyLabData(): Promise<JimmyLabData> {
  const [
    { intl, t, locale },
    armrestStats,
    quillStats,
    edgarStats,
    shiftStats,
    roundsStats,
    albumStats,
    projectStats,
    initialRadio,
    siteStats,
  ] = await Promise.all([
    getI18n(),
    getAppStats("armrest"),
    getAppStats("quill"),
    getAppStats("edgar-reader"),
    getAppStats("count-my-shift"),
    getAppStats("steady-rounds"),
    getAppStats("jobalbum"),
    getProjectStats(),
    getRadioNow(),
    getSiteStats("all"),
  ]);
  void locale;

  const armrestDownloads = downloadTotal(armrestStats);
  const quillDownloads = downloadTotal(quillStats);
  const edgarDownloads = downloadTotal(edgarStats);
  const shiftDownloads = downloadTotal(shiftStats);
  const roundsDownloads = downloadTotal(roundsStats);
  const albumDownloads = downloadTotal(albumStats);

  const downloadsText = (n: number) =>
    plainCountText(t, intl, n, "home.cardDownloadOne", "home.cardDownloadOther");

  const { rdvSubscribers, dineMioCustomers, ringBrioCustomers } = projectStats;

  const allDownloads =
    (armrestDownloads ?? 0) +
    (quillDownloads ?? 0) +
    (edgarDownloads ?? 0) +
    (shiftDownloads ?? 0) +
    (roundsDownloads ?? 0) +
    (albumDownloads ?? 0);

  const cards: JimmyLabCard[] = [
    {
      id: "armrest",
      index: "01",
      name: "Armrest",
      description: t("home.armrestDesc"),
      href: apps.armrest.storeUrl ?? "/armrest",
      external: Boolean(apps.armrest.storeUrl),
      linkLabel: apps.armrest.storeUrl ? t("common.appStore") : t("home.exploreApp"),
      statText: armrestDownloads ? downloadsText(armrestDownloads) : null,
      statHref: armrestDownloads ? "/armrest#downloads" : null,
      tone: "sage",
      note: "most used",
      kind: "phone",
      phoneApp: "armrest",
      iconSrc: "/apps/armrest/icon.png",
    },
    {
      id: "rdv",
      index: "02",
      name: "Rogers Deep Value",
      description: t("home.rdvDesc"),
      href: apps.rogersDeepValue.websiteUrl,
      external: true,
      linkLabel: t("home.substackLink"),
      statText:
        rdvSubscribers !== null
          ? plainCountText(t, intl, rdvSubscribers, "home.subscriberOne", "home.subscriberOther")
          : null,
      statHref: null,
      tone: "butter",
      note: "AI agents",
      kind: "icon",
      iconSrc: "/apps/rogers-deep-value/avatar.webp",
    },
    {
      id: "quill",
      index: "03",
      name: "Quill",
      description: t("home.quillDesc"),
      href: apps.quill.storeUrl ?? apps.quill.path,
      external: Boolean(apps.quill.storeUrl),
      linkLabel: apps.quill.storeUrl ? t("common.appStore") : t("home.seeQuill"),
      statText: quillDownloads
        ? downloadsText(quillDownloads)
        : !apps.quill.storeUrl
          ? t("home.cardComingSoon")
          : null,
      statHref: quillDownloads ? `${apps.quill.path}#downloads` : null,
      tone: "peach",
      note: "coming soon",
      kind: "icon",
      iconSrc: "/apps/quill/icon.png",
    },
    {
      id: "edgar",
      index: "04",
      name: "Edgar Reader",
      description: t("home.edgarDesc"),
      href: apps.edgarReader.storeUrl ?? apps.edgarReader.path,
      external: Boolean(apps.edgarReader.storeUrl),
      linkLabel: apps.edgarReader.storeUrl ? t("common.appStore") : t("home.seeApp"),
      statText: edgarDownloads ? downloadsText(edgarDownloads) : null,
      statHref: edgarDownloads ? `${apps.edgarReader.path}#downloads` : null,
      tone: "sage",
      note: "for investors",
      kind: "phone",
      phoneApp: "edgarReader",
      iconSrc: "/apps/edgar-reader/icon.png",
    },
    {
      id: "dinemio",
      index: "05",
      name: "DineMio",
      description: t("home.dineMioDesc"),
      href: apps.dineMio.websiteUrl,
      external: true,
      linkLabel: t("home.visitDineMio"),
      statText:
        dineMioCustomers !== null
          ? plainCountText(t, intl, dineMioCustomers, "home.customerOne", "home.customerOther")
          : null,
      statHref: null,
      tone: "butter",
      note: "restaurants",
      kind: "tile",
      tileSrc: "/art/dining.webp",
    },
    {
      id: "ringbrio",
      index: "06",
      name: "RingBrio",
      description: t("home.ringBrioDesc"),
      href: apps.ringBrio.websiteUrl,
      external: true,
      linkLabel: t("home.visitRingBrio"),
      statText:
        ringBrioCustomers !== null
          ? plainCountText(t, intl, ringBrioCustomers, "home.customerOne", "home.customerOther")
          : null,
      statHref: null,
      tone: "peach",
      note: "phone AI",
      kind: "tile",
      tileSrc: "/art/ringbrio.svg",
    },
  ];

  const others: JimmyLabOther[] = [
    { key: "shift", name: apps.countMyShift.name, subtitle: t("apps.countMyShift.subtitle"), href: apps.countMyShift.path, icon: "/apps/count-my-shift/icon.png" },
    { key: "rounds", name: apps.steadyRounds.name, subtitle: t("apps.steadyRounds.subtitle"), href: apps.steadyRounds.path, icon: "/apps/steady-rounds/icon.png" },
    { key: "album", name: apps.jobAlbum.name, subtitle: t("apps.jobAlbum.subtitle"), href: apps.jobAlbum.path, icon: "/apps/jobalbum/icon.png" },
    { key: "lekasoft", name: apps.lekasoft.name, subtitle: t("home.lekasoftSubtitle"), href: apps.lekasoft.websiteUrl, icon: null },
    { key: "show", name: apps.nightShow.name, subtitle: t("apps.nightShow.subtitle"), href: apps.nightShow.path, icon: "/apps/night-show/icon.png" },
  ];

  return {
    heroTitleRaw: t("home.heroTitle"),
    aboutHeading: t("home.aboutHeading"),
    aboutBody: t("home.aboutBody"),
    moreAboutMe: t("home.moreAboutMe"),
    moreTitle: t("home.moreTitle"),
    swipeForMore: t("home.swipeForMore"),
    shelfLabels: {
      group: t("common.shelfNavLabel"),
      prev: t("common.shelfPrev"),
      next: t("common.shelfNext"),
    },
    projectsAria: t("home.projectsAria"),
    initialRadio,
    cards,
    others,
    liveStats: {
      siteVisits: siteStats.status === "ready" ? formatCount(siteStats.totalVisits, intl) : null,
      countryCount: siteStats.status === "ready" ? formatCount(siteStats.countryCount, intl) : null,
      totalAppDownloads: allDownloads > 0 ? formatCount(allDownloads, intl) : null,
      rdvSubscribers: rdvSubscribers !== null ? formatCount(rdvSubscribers, intl) : null,
      dineMioCustomers: dineMioCustomers !== null ? formatCount(dineMioCustomers, intl) : null,
      radioTracks: initialRadio?.playlist.tracks.length ?? 0,
      radioMinutes: initialRadio ? Math.max(1, Math.round(initialRadio.totalDurationSec / 60)) : 0,
    },
  };
}
