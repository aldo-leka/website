import Image from "next/image";
import Link from "next/link";
import { ShaderHeroRadio } from "@/components/jimmy/ShaderHeroRadio";
import { ListeningCard } from "@/components/ListeningCard";
import { Arrow, LekasoftIcon } from "@/components/Marks";
import { Phone } from "@/components/Phone";
import { renderRich } from "@/components/RichText";
import { StructuredData } from "@/components/StructuredData";
import { downloadTotal, getAppStats } from "@/lib/app-stats-server";
import { getProjectStats } from "@/lib/project-stats-server";
import { getListeningCard } from "@/lib/listening-server";
import { getRadioNow } from "@/lib/radio-server";
import { apps } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";
import { websiteIdentity } from "@/lib/site-identity";
import { formatCount } from "@/lib/site-stats";

// The cards' counts (downloads, subscribers, customers) come from daily numbers files, which only exist at run time.
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("home");
}

const TILTS = ["-2deg", "1.5deg", "-1deg", "2deg", "-1.4deg", "1.2deg"];

export default async function HomePage() {
  const [{ intl, locale, t }, armrestStats, quillStats, edgarStats, projectStats, initialRadio] = await Promise.all([
    getI18n(),
    getAppStats("armrest"),
    getAppStats("quill"),
    getAppStats("edgar-reader"),
    getProjectStats(),
    getRadioNow(),
  ]);
  const initialSong = await getListeningCard(intl);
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
  // Keep link + stat on one clean line: long labels gracefully truncate with an ellipsis.
  const linkLabel = (text: string) => <span className="link-label">{text}</span>;

  return (
    <div className="cork-page wrap">
      <StructuredData data={websiteIdentity} />
      <section className="cork-hero" aria-labelledby="intro">
        <div className="cork-hero-copy">
          <h1 id="intro">
            {renderRich(t("home.heroTitle"), {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
        </div>
        <div className="cork-hero-radio-slot">
          <ShaderHeroRadio
            initialNow={initialRadio}
            variant="corkboard"
            initialShader="ink-bleed"
            frameless
            paperColor="#fffdf8"
            labels={{
              liveFrom: t("home.liveFromJimmyPc"),
              listenLive: t("home.radioListenLive"),
              listen: t("home.radioListen"),
              mute: t("home.radioMute"),
              retry: t("home.radioRetry"),
              tuningIn: t("home.radioTuningIn"),
            }}
          />
        </div>
        <ListeningCard
          initial={initialSong}
          locale={locale}
          labels={{
            mine: t("home.listeningMine"),
            now: t("home.listeningNow"),
            last: t("home.listeningLast"),
            lastPlain: t("home.listeningLastPlain"),
            play: t("home.listeningPlay"),
            close: t("home.listeningClose"),
            open: t("home.listeningOpen"),
            privacy: t("home.listeningPrivacy"),
          }}
        />
      </section>

      <section
        className="cork-wall-section"
        id="apps"
        aria-label={t("home.projectsAria")}
      >
        <div className="cork-wall" id="app-shelf">
          <article
            className="cork-card sage"
            style={{ "--tilt": TILTS[0] } as React.CSSProperties}
          >
            <span className="cork-pin-tape" aria-hidden="true" />
            <span className="handwritten cork-stamp" aria-hidden="true">
              {t("home.tagMostUsed")}
            </span>
            <Link
              className="cork-card-art cork-art-phone"
              href="/armrest"
              tabIndex={-1}
              aria-hidden="true"
            >
              <Phone compact app="armrest" />
              <Image
                className="card-app-icon cork-corner-icon"
                src="/apps/armrest/icon.png"
                width={56}
                height={56}
                alt=""
                sizes="56px"
              />
            </Link>
            <div className="cork-card-body">
              <h3>
                <Link href="/armrest">Armrest</Link>
              </h3>
              <p>{t("home.armrestDesc")}</p>
              <div className="cork-card-bottom">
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

          <article
            className="cork-card butter"
            style={{ "--tilt": TILTS[1] } as React.CSSProperties}
          >
            <span className="cork-pin-tape" aria-hidden="true" />
            <span className="handwritten cork-stamp" aria-hidden="true">
              {t("home.tagAiAgents")}
            </span>
            <a
              className="cork-card-art cork-art-icon"
              href={apps.rogersDeepValue.websiteUrl}
              tabIndex={-1}
              aria-hidden="true"
            >
              <Image
                src="/apps/rogers-deep-value/avatar.webp"
                alt=""
                width={180}
                height={180}
                sizes="180px"
              />
            </a>
            <div className="cork-card-body">
              <h3>
                <a href={apps.rogersDeepValue.websiteUrl}>
                  Rogers Deep Value
                </a>
              </h3>
              <p>{t("home.rdvDesc")}</p>
              <div className="cork-card-bottom">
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

          <article
            className="cork-card peach"
            style={{ "--tilt": TILTS[2] } as React.CSSProperties}
          >
            <span className="cork-pin-tape" aria-hidden="true" />
            {apps.quill.storeUrl ? null : (
              <span className="handwritten cork-stamp" aria-hidden="true">
                {apps.quill.playUrl ? t("common.googlePlay") : t("home.tagComingSoon")}
              </span>
            )}
            <Link
              className="cork-card-art cork-art-icon"
              href={apps.quill.path}
              tabIndex={-1}
              aria-hidden="true"
            >
              <Image
                src="/apps/quill/icon.png"
                alt=""
                width={180}
                height={180}
                sizes="180px"
              />
            </Link>
            <div className="cork-card-body">
              <h3>
                <Link href={apps.quill.path}>Quill</Link>
              </h3>
              <p>{t("home.quillDesc")}</p>
              <div className="cork-card-bottom">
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
                ) : !apps.quill.storeUrl && !apps.quill.playUrl ? (
                  <span className="app-count">{t("home.cardComingSoon")}</span>
                ) : null}
              </div>
            </div>
          </article>

          <article
            className="cork-card sage"
            style={{ "--tilt": TILTS[3] } as React.CSSProperties}
          >
            <span className="cork-pin-tape" aria-hidden="true" />
            <span className="handwritten cork-stamp" aria-hidden="true">
              {t("home.tagForInvestors")}
            </span>
            <Link
              className="cork-card-art cork-art-phone"
              href={apps.edgarReader.path}
              tabIndex={-1}
              aria-hidden="true"
            >
              <Phone compact app="edgarReader" />
              <Image
                className="card-app-icon cork-corner-icon"
                src="/apps/edgar-reader/icon.png"
                width={56}
                height={56}
                alt=""
                sizes="56px"
              />
            </Link>
            <div className="cork-card-body">
              <h3>
                <Link href={apps.edgarReader.path}>Edgar Reader</Link>
              </h3>
              <p>{t("home.edgarDesc")}</p>
              <div className="cork-card-bottom">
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

          <article
            className="cork-card butter"
            style={{ "--tilt": TILTS[4] } as React.CSSProperties}
          >
            <span className="cork-pin-tape" aria-hidden="true" />
            <span className="handwritten cork-stamp" aria-hidden="true">
              {t("home.tagRestaurants")}
            </span>
            <a
              className="cork-card-art"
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
            <div className="cork-card-body">
              <h3>
                <a href={apps.dineMio.websiteUrl}>DineMio</a>
              </h3>
              <p>{t("home.dineMioDesc")}</p>
              <div className="cork-card-bottom">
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

          <article
            className="cork-card peach"
            style={{ "--tilt": TILTS[5] } as React.CSSProperties}
          >
            <span className="cork-pin-tape" aria-hidden="true" />
            <span className="handwritten cork-stamp" aria-hidden="true">
              {t("home.tagPhoneAi")}
            </span>
            <a
              className="cork-card-art"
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
            <div className="cork-card-body">
              <h3>
                <a href={apps.ringBrio.websiteUrl}>RingBrio</a>
              </h3>
              <p>{t("home.ringBrioDesc")}</p>
              <div className="cork-card-bottom">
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
        </div>
      </section>

      <section className="cork-bottom-row">
        <div className="cork-note-card is-left">
          <span className="cork-pin-tape" aria-hidden="true" />
          <h3>{t("home.moreOnWall")}</h3>
          <div className="cork-others-grid">
            {others.map((item) => (
              <a
                key={item.key}
                href={item.href}
                className="cork-mini-chip"
                title={item.subtitle}
              >
                {item.icon ? (
                  <Image src={item.icon} alt="" width={20} height={20} sizes="20px" />
                ) : (
                  <LekasoftIcon />
                )}
                <span>{item.name}</span>
              </a>
            ))}
          </div>
        </div>
        <div className="cork-note-card is-right" aria-labelledby="about-heading">
          <span className="cork-pin-tape" aria-hidden="true" />
          <h2 id="about-heading" className="cork-about-heading">{t("home.aboutHeading")}</h2>
          <p className="cork-about-body">{t("home.aboutBody")}</p>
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
      </section>
    </div>
  );
}
