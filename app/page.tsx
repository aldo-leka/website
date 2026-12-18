import Image from "next/image";
import Link from "next/link";
import { CardShelf } from "@/components/CardShelf";
import { Arrow, Asterisk, LekasoftIcon, Squiggle } from "@/components/Marks";
import { Phone } from "@/components/Phone";
import { renderRich } from "@/components/RichText";
import { StructuredData } from "@/components/StructuredData";
import { downloadTotal, getAppStats } from "@/lib/app-stats-server";
import { getProjectStats } from "@/lib/project-stats-server";
import { apps } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";
import { websiteIdentity } from "@/lib/site-identity";
import { formatCount } from "@/lib/site-stats";

// The cards' counts (downloads, subscribers, customers) come from daily numbers files, which only exist at run time.
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("home");
}

export default async function HomePage() {
  const [{ intl, t }, armrestStats, quillStats, edgarStats, projectStats] = await Promise.all([
    getI18n(),
    getAppStats("armrest"),
    getAppStats("quill"),
    getAppStats("edgar-reader"),
    getProjectStats(),
  ]);
  const armrestDownloads = downloadTotal(armrestStats);
  const quillDownloads = downloadTotal(quillStats);
  const edgarDownloads = downloadTotal(edgarStats);

  const others = [
    { key: "shift", name: apps.countMyShift.name, subtitle: t("apps.countMyShift.subtitle"), href: apps.countMyShift.path, icon: "/apps/count-my-shift/icon.png" },
    { key: "rounds", name: apps.steadyRounds.name, subtitle: t("apps.steadyRounds.subtitle"), href: apps.steadyRounds.path, icon: "/apps/steady-rounds/icon.png" },
    { key: "album", name: apps.jobAlbum.name, subtitle: t("apps.jobAlbum.subtitle"), href: apps.jobAlbum.path, icon: "/apps/jobalbum/icon.png" },
    { key: "lekasoft", name: apps.lekasoft.name, subtitle: t("home.lekasoftSubtitle"), href: apps.lekasoft.websiteUrl, icon: null },
    { key: "show", name: apps.nightShow.name, subtitle: t("apps.nightShow.subtitle"), href: apps.nightShow.path, icon: "/apps/night-show/icon.png" },
  ];

  const countLabel = (n: number, one: string, other: string) =>
    renderRich(t(n === 1 ? one : other, { count: `<n>${formatCount(n, intl)}</n>` }), {
      n: (c) => <strong>{c}</strong>,
    });
  const downloadsLabel = (n: number) => countLabel(n, "home.cardDownloadOne", "home.cardDownloadOther");
  const { rdvSubscribers, dineMioCustomers, ringBrioCustomers } = projectStats;
  // The link label sits in its own span so a label that is still too long for a narrow card ends in "…" instead of
  // wrapping: the link and the stat always share one line (Aldo, 18 Dec 2026).
  const linkLabel = (text: string) => <span className="link-label">{text}</span>;

  return (
    <>
      <StructuredData data={websiteIdentity} />
      <section className="home-hero wrap" aria-labelledby="intro">
        <div className="hero-copy">
          <h1 id="intro">
            {renderRich(t("home.heroTitle"), {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
        </div>
        <div className="hero-art" aria-hidden="true">
          <Image
            src="/art/amsterdam.webp"
            alt=""
            width={900}
            height={600}
            priority
            sizes="(max-width: 760px) 92vw, 48vw"
          />
        </div>
      </section>
      <section
        className="apps-section wrap"
        id="apps"
        aria-label={t("home.projectsAria")}
      >
        <div className="app-grid">
          <p className="handwritten shelf-hint" aria-hidden="true">
            {t("home.swipeForMore")} <Arrow />
          </p>
          <CardShelf
            labels={{
              group: t("common.shelfNavLabel"),
              prev: t("common.shelfPrev"),
              next: t("common.shelfNext"),
            }}
          >
            <article className="app-card sage">
              <Link
                className="card-art shift-art"
                href="/armrest"
                tabIndex={-1}
                aria-hidden="true"
              >
                <Phone compact app="armrest" />
                <Image
                  className="card-app-icon"
                  src="/apps/armrest/icon.png"
                  width={88}
                  height={88}
                  alt=""
                  sizes="88px"
                />
              </Link>
              <div className="card-copy">
                <h3>
                  <Link href="/armrest">Armrest</Link>
                </h3>
                <p className="app-description">{t("home.armrestDesc")}</p>
                <div className="card-bottom">
                  {apps.armrest.storeUrl ? (
                    <a className="text-link" href={apps.armrest.storeUrl}>
                      {linkLabel(t("common.appStore"))} <Arrow diagonal />
                    </a>
                  ) : (
                    <Link className="text-link" href="/armrest">
                      {linkLabel(t("home.exploreApp"))} <Arrow diagonal />
                    </Link>
                  )}
                  {armrestDownloads ? (
                    <Link className="app-count" href="/armrest#downloads">
                      {downloadsLabel(armrestDownloads)}
                    </Link>
                  ) : null}
                </div>
              </div>
            </article>
            <article className="app-card butter">
              <a
                className="card-art icon-card-art"
                href={apps.rogersDeepValue.websiteUrl}
                tabIndex={-1}
                aria-hidden="true"
              >
                <Image
                  src="/apps/rogers-deep-value/avatar.webp"
                  alt=""
                  width={220}
                  height={220}
                  sizes="220px"
                />
              </a>
              <div className="card-copy">
                <h3>
                  <a href={apps.rogersDeepValue.websiteUrl}>
                    Rogers Deep Value
                  </a>
                </h3>
                <p className="app-description">{t("home.rdvDesc")}</p>
                <div className="card-bottom">
                  <a
                    className="text-link"
                    href={apps.rogersDeepValue.websiteUrl}
                  >
                    {linkLabel(t("home.substackLink"))} <Arrow diagonal />
                  </a>
                  {rdvSubscribers !== null ? (
                    <span className="app-count">
                      {countLabel(rdvSubscribers, "home.subscriberOne", "home.subscriberOther")}
                    </span>
                  ) : null}
                </div>
              </div>
            </article>
            <article className="app-card peach">
              <Link
                className="card-art icon-card-art"
                href={apps.quill.path}
                tabIndex={-1}
                aria-hidden="true"
              >
                <Image
                  src="/apps/quill/icon.png"
                  alt=""
                  width={220}
                  height={220}
                  sizes="220px"
                />
              </Link>
              <div className="card-copy">
                <h3>
                  <Link href={apps.quill.path}>Quill</Link>
                </h3>
                <p className="app-description">{t("home.quillDesc")}</p>
                <div className="card-bottom">
                  {apps.quill.storeUrl ? (
                    <a className="text-link" href={apps.quill.storeUrl}>
                      {linkLabel(t("common.appStore"))} <Arrow diagonal />
                    </a>
                  ) : (
                    <Link className="text-link" href={apps.quill.path}>
                      {linkLabel(t("home.seeQuill"))} <Arrow diagonal />
                    </Link>
                  )}
                  {quillDownloads ? (
                    <Link className="app-count" href={`${apps.quill.path}#downloads`}>
                      {downloadsLabel(quillDownloads)}
                    </Link>
                  ) : !apps.quill.storeUrl ? (
                    <span className="app-count">{t("home.cardComingSoon")}</span>
                  ) : null}
                </div>
              </div>
            </article>
            <article className="app-card sage">
              <Link
                className="card-art shift-art"
                href={apps.edgarReader.path}
                tabIndex={-1}
                aria-hidden="true"
              >
                <Phone compact app="edgarReader" />
                <Image
                  className="card-app-icon"
                  src="/apps/edgar-reader/icon.png"
                  width={88}
                  height={88}
                  alt=""
                  sizes="88px"
                />
              </Link>
              <div className="card-copy">
                <h3>
                  <Link href={apps.edgarReader.path}>Edgar Reader</Link>
                </h3>
                <p className="app-description">{t("home.edgarDesc")}</p>
                <div className="card-bottom">
                  {/* Until the iPhone app is public (storeUrl in lib/apps.ts), the card points to its page. */}
                  {apps.edgarReader.storeUrl ? (
                    <a className="text-link" href={apps.edgarReader.storeUrl}>
                      {linkLabel(t("common.appStore"))} <Arrow diagonal />
                    </a>
                  ) : (
                    <Link className="text-link" href={apps.edgarReader.path}>
                      {linkLabel(t("home.seeApp"))} <Arrow diagonal />
                    </Link>
                  )}
                  {edgarDownloads ? (
                    <Link className="app-count" href={`${apps.edgarReader.path}#downloads`}>
                      {downloadsLabel(edgarDownloads)}
                    </Link>
                  ) : null}
                </div>
              </div>
            </article>
            <article className="app-card butter">
              <a
                className="card-art"
                href={apps.dineMio.websiteUrl}
                tabIndex={-1}
                aria-hidden="true"
              >
                <Image
                  className="tile-illustration"
                  src="/art/dining.webp"
                  alt=""
                  width={650}
                  height={650}
                  sizes="(max-width: 760px) 90vw, 36vw"
                />
              </a>
              <div className="card-copy">
                <h3>
                  <a href={apps.dineMio.websiteUrl}>DineMio</a>
                </h3>
                <p className="app-description">{t("home.dineMioDesc")}</p>
                <div className="card-bottom">
                  <a className="text-link" href={apps.dineMio.websiteUrl}>
                    {linkLabel(t("home.visitDineMio"))} <Arrow diagonal />
                  </a>
                  {dineMioCustomers !== null ? (
                    <span className="app-count">
                      {countLabel(dineMioCustomers, "home.customerOne", "home.customerOther")}
                    </span>
                  ) : null}
                </div>
              </div>
            </article>
            <article className="app-card peach">
              <a
                className="card-art"
                href={apps.ringBrio.websiteUrl}
                tabIndex={-1}
                aria-hidden="true"
              >
                <Image
                  className="tile-illustration"
                  src="/art/ringbrio.svg"
                  alt=""
                  width={760}
                  height={760}
                  unoptimized
                />
              </a>
              <div className="card-copy">
                <h3>
                  <a href={apps.ringBrio.websiteUrl}>RingBrio</a>
                </h3>
                <p className="app-description">{t("home.ringBrioDesc")}</p>
                <div className="card-bottom">
                  <a className="text-link" href={apps.ringBrio.websiteUrl}>
                    {linkLabel(t("home.visitRingBrio"))} <Arrow diagonal />
                  </a>
                  {ringBrioCustomers !== null ? (
                    <span className="app-count">
                      {countLabel(ringBrioCustomers, "home.customerOne", "home.customerOther")}
                    </span>
                  ) : null}
                </div>
              </div>
            </article>
            <article className="app-card more-card sage">
              <div className="card-art more-art">
                {others.map((item) => (
                  <a
                    key={item.name}
                    className={`more-tile more-${item.key}`}
                    href={item.href}
                    title={item.name}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    {item.icon ? (
                      <Image src={item.icon} alt="" width={160} height={160} sizes="120px" />
                    ) : (
                      <LekasoftIcon />
                    )}
                  </a>
                ))}
              </div>
              <div className="card-copy">
                <h3>{t("home.moreTitle")}</h3>
                <ul className="more-list">
                  {others.map((item) => (
                    <li key={item.name}>
                      <a href={item.href}>
                        <span className="more-name">{item.name}</span>
                        <span className="more-subtitle">{item.subtitle}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </CardShelf>
        </div>
      </section>
      <section className="about-strip wrap" aria-labelledby="about-heading">
        <div className="about-doodle" aria-hidden="true">
          <Asterisk />
        </div>
        <div>
          <h2 id="about-heading">{t("home.aboutHeading")}</h2>
          <p>{t("home.aboutBody")}</p>
          <div className="link-row">
            <Link className="text-link" href="/about">
              {t("home.moreAboutMe")} <Arrow diagonal />
            </Link>
            <a
              className="text-link"
              href="https://www.linkedin.com/in/aldo-leka/"
            >
              LinkedIn <Arrow diagonal />
            </a>
          </div>
        </div>
        <div className="about-signoff" aria-hidden="true">
          <Squiggle />
        </div>
      </section>
    </>
  );
}
