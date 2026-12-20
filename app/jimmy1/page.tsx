import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LabCardAction, LabCardArt } from "@/components/jimmy/LabArt";
import { LabNavPill } from "@/components/jimmy/LabNavPill";
import { ShaderHeroRadio } from "@/components/jimmy/ShaderHeroRadio";
import { Arrow, LekasoftIcon } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { loadJimmyLabData } from "@/lib/jimmy-lab";
import { JIMMY_NOINDEX_METADATA } from "@/lib/jimmy-lab-routes";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...JIMMY_NOINDEX_METADATA,
  title: "Aldo Leka · Braun Hi-Fi Desk",
  description: "Homepage lab concept 1: tactile industrial hi-fi desk.",
};

export default async function JimmyDeckPage() {
  const data = await loadJimmyLabData();

  return (
    <div className="jimmy-lab-root deck-page wrap" data-variant="deck">
      <section className="deck-hero" aria-labelledby="intro">
        <div>
          <span className="deck-spec-bar">
            <span className="deck-spec-dot" aria-hidden="true" />
            INDEX · AMSTERDAM · STUDIO SHELF
          </span>
          <h1 id="intro">
            {renderRich(data.heroTitleRaw, {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
          <p className="deck-lead">{data.aboutBody}</p>
          <div className="deck-meta-row">
            <span>{data.cards.length} PRIMARY UNITS</span>
            <span>{data.liveStats.radioTracks} LIVE TRACKS</span>
            <span>{data.liveStats.radioMinutes} MIN LOOP</span>
          </div>
        </div>
        <ShaderHeroRadio
          initialNow={data.initialRadio}
          variant="deck"
          initialShader="crt-warmth"
          paperColor="#1b1917"
          dark
        />
      </section>

      <section aria-label={data.projectsAria}>
        <div className="deck-shelf-head">
          <h2>Hardware Catalogue · No. 01 to 06</h2>
          <span className="deck-meta-row" style={{ marginTop: 0 }}>
            <span>TAP DECK TO LISTEN</span>
          </span>
        </div>
        <div className="deck-grid">
          {data.cards.map((card) => (
            <article className="deck-card" key={card.id}>
              <div className="deck-card-head">
                <span>NO. {card.index}</span>
                <span className="deck-card-dot" aria-hidden="true" />
              </div>
              <div className={`deck-card-art ${card.tone}`}>
                <LabCardArt card={card} compact />
              </div>
              <div className="deck-card-body">
                <h3>
                  {card.external ? (
                    <a href={card.href}>{card.name}</a>
                  ) : (
                    <Link href={card.href}>{card.name}</Link>
                  )}
                </h3>
                <p>{card.description}</p>
                <LabCardAction card={card} />
              </div>
            </article>
          ))}
        </div>

        <div className="deck-rack">
          <div className="deck-rack-head">
            <span>AUXILIARY RACK · {data.moreTitle.toUpperCase()}</span>
            <span>05 MODULES</span>
          </div>
          <div className="deck-rack-items">
            {data.others.map((item) => (
              <a key={item.key} href={item.href} className="deck-rack-item">
                {item.icon ? (
                  <Image src={item.icon} alt="" width={30} height={30} sizes="30px" />
                ) : (
                  <LekasoftIcon />
                )}
                <div>
                  <strong>{item.name}</strong>
                  <span>{item.subtitle}</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="deck-about" aria-labelledby="about-heading">
        <div>
          <h2 id="about-heading">{data.aboutHeading}</h2>
          <p>{data.aboutBody}</p>
        </div>
        <div className="link-row" style={{ marginTop: 0 }}>
          <Link className="text-link" href="/about">{data.moreAboutMe} <Arrow diagonal /></Link>
          <a className="text-link" href="https://www.linkedin.com/in/aldo-leka/">LinkedIn <Arrow diagonal /></a>
        </div>
      </section>
      <LabNavPill currentPath="/jimmy1" />
    </div>
  );
}
