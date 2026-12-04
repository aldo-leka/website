import { pageMetadata } from "@/lib/site-pages";
import Image from "next/image";
import Link from "next/link";
import { Arrow, Asterisk, LekasoftIcon, Squiggle } from "@/components/Marks";
import { Phone } from "@/components/Phone";
import { apps } from "@/lib/apps";
import { StructuredData } from "@/components/StructuredData";
import { websiteIdentity } from "@/lib/site-identity";
import { getArmrestStats } from "@/lib/armrest-stats-server";

export const metadata = pageMetadata("home");

// The Armrest card shows the download count from the daily numbers file, which only exists at run time.
export const dynamic = "force-dynamic";

const others = [
  { key: "shift", name: apps.countMyShift.name, subtitle: apps.countMyShift.subtitle, href: apps.countMyShift.path, icon: "/apps/count-my-shift/icon.png" },
  { key: "rounds", name: apps.steadyRounds.name, subtitle: apps.steadyRounds.subtitle, href: apps.steadyRounds.path, icon: "/apps/steady-rounds/icon.png" },
  { key: "album", name: apps.jobAlbum.name, subtitle: apps.jobAlbum.subtitle, href: apps.jobAlbum.path, icon: "/apps/jobalbum/icon.png" },
  { key: "lekasoft", name: apps.lekasoft.name, subtitle: "Printables & tools", href: apps.lekasoft.websiteUrl, icon: null },
  { key: "show", name: apps.nightShow.name, subtitle: apps.nightShow.subtitle, href: apps.nightShow.path, icon: "/apps/night-show/icon.png" },
];

export default async function HomePage() {
  const armrestStats = await getArmrestStats();
  const armrestDownloads =
    armrestStats.status === "ready"
      ? armrestStats.appStore.total + (armrestStats.googlePlay?.total ?? 0)
      : null;
  return (
    <>
      <StructuredData data={websiteIdentity} />
      <section className="home-hero wrap" aria-labelledby="intro">
        <div className="hero-copy">
          <h1 id="intro">
            A few things
            <br />
            <span className="underlined">I’m building.</span>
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
        aria-labelledby="apps-heading"
      >
        <div className="section-heading">
          <h2 id="apps-heading">Selected projects</h2>
        </div>
        <div className="app-grid">
          <p className="handwritten shelf-hint" aria-hidden="true">
            Swipe for more <Arrow />
          </p>
          <div className="app-shelf">
            <article className="app-card sage">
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
                <p className="app-subtitle">Restaurant reservations</p>
                <p className="app-description">
                  Reservations and table management for restaurants.
                </p>
                <div className="card-bottom">
                  <a className="text-link" href={apps.dineMio.websiteUrl}>
                    Visit DineMio <Arrow diagonal />
                  </a>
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
                <p className="app-subtitle">Multi-agent investor</p>
                <p className="app-description">
                  Researcher, verifier, re-evaluator, writer and trader agents
                  that work like a real investor. Started on OpenClaw in March
                  2026, now runs via Claude agents.
                </p>
                <div className="card-bottom">
                  <a
                    className="text-link"
                    href={apps.rogersDeepValue.websiteUrl}
                  >
                    Read on Substack <Arrow diagonal />
                  </a>
                </div>
              </div>
            </article>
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
                <p className="app-subtitle">TV Remote</p>
                <p className="app-description">
                  One remote for any TV on your Wi-Fi. Free, no ads.
                </p>
                {armrestDownloads ? (
                  <p className="app-count">
                    <Link href="/armrest#downloads">
                      <span className="app-count-dot" aria-hidden="true" />
                      {armrestDownloads.toLocaleString("en-US")} downloads
                    </Link>
                  </p>
                ) : null}
                <div className="card-bottom">
                  {apps.armrest.storeUrl ? (
                    <a className="text-link" href={apps.armrest.storeUrl}>
                      App Store <Arrow diagonal />
                    </a>
                  ) : (
                    <Link className="text-link" href="/armrest">
                      Explore app <Arrow diagonal />
                    </Link>
                  )}
                </div>
              </div>
            </article>
            <article className="app-card more-card peach">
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
                <h3>More</h3>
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
          </div>
        </div>
      </section>
      <section className="about-strip wrap" aria-labelledby="about-heading">
        <div className="about-doodle" aria-hidden="true">
          <Asterisk />
        </div>
        <div>
          <h2 id="about-heading">Hi, I’m Aldo.</h2>
          <p>
            A technical co-founder based in the Amsterdam area.
            <br className="desktop-break" /> I build products and automate the
            work around them.
          </p>
          <div className="link-row">
            <Link className="text-link" href="/about">
              More about me <Arrow diagonal />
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
