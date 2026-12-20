import type { Metadata } from "next";
import Link from "next/link";
import { LabCardAction, LabCardArt } from "@/components/jimmy/LabArt";
import { LabNavPill } from "@/components/jimmy/LabNavPill";
import { ShaderHeroRadio } from "@/components/jimmy/ShaderHeroRadio";
import { Arrow } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { loadJimmyLabData } from "@/lib/jimmy-lab";
import { JIMMY_NOINDEX_METADATA } from "@/lib/jimmy-lab-routes";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...JIMMY_NOINDEX_METADATA,
  title: "Aldo Leka · Editorial Magazine",
  description: "Homepage lab concept 2: Monocle and Kinfolk inspired magazine spread.",
};

export default async function JimmyMagazinePage() {
  const data = await loadJimmyLabData();

  return (
    <div className="jimmy-lab-root mag-page wrap" data-variant="magazine">
      <div className="mag-masthead">
        <span>Issue No. 04</span>
        <span>Amsterdam · Live Radio</span>
        <span>{data.liveStats.radioTracks} Tracks On Tape</span>
      </div>

      <section className="mag-hero" aria-labelledby="intro">
        <div className="mag-hero-copy">
          <p className="mag-kicker">Field notes on independent software</p>
          <h1 id="intro">
            {renderRich(data.heroTitleRaw, {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
          <p className="mag-deck">{data.aboutBody}</p>
        </div>
        <ShaderHeroRadio
          initialNow={data.initialRadio}
          variant="cinema"
          initialShader="tape-dusk"
          paperColor="#f0ebe2"
        />
      </section>

      <section className="mag-spreads" aria-label={data.projectsAria}>
        {data.cards.map((card, i) => (
          <article className={`mag-spread${i % 2 === 1 ? " is-flipped" : ""}`} key={card.id}>
            <div className={`mag-spread-media ${card.tone}`}>
              <LabCardArt card={card} />
            </div>
            <div className="mag-spread-copy">
              <div className="mag-spread-num">{card.index}</div>
              <h2>
                {card.external ? (
                  <a href={card.href}>{card.name}</a>
                ) : (
                  <Link href={card.href}>{card.name}</Link>
                )}
              </h2>
              <p>{card.description}</p>
              <LabCardAction card={card} />
            </div>
          </article>
        ))}
      </section>

      <section className="mag-colophon" aria-labelledby="about-heading">
        <div>
          <h2>Archive & {data.moreTitle}</h2>
          <ul className="mag-index-list">
            {data.others.map((item) => (
              <li key={item.key}>
                <a href={item.href}>
                  <strong>{item.name}</strong>
                  <span>{item.subtitle}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="mag-bio">
          <h2 id="about-heading">{data.aboutHeading}</h2>
          <p>{data.aboutBody}</p>
          <div className="link-row">
            <Link className="text-link" href="/about">{data.moreAboutMe} <Arrow diagonal /></Link>
            <a className="text-link" href="https://www.linkedin.com/in/aldo-leka/">LinkedIn <Arrow diagonal /></a>
          </div>
        </div>
      </section>
      <LabNavPill currentPath="/jimmy2" />
    </div>
  );
}
