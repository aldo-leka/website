import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LabNavPill } from "@/components/jimmy/LabNavPill";
import { ShaderHeroRadio } from "@/components/jimmy/ShaderHeroRadio";
import { Arrow } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { loadJimmyLabData } from "@/lib/jimmy-lab";
import { JIMMY_NOINDEX_METADATA } from "@/lib/jimmy-lab-routes";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...JIMMY_NOINDEX_METADATA,
  title: "Aldo Leka · Swiss Vinyl Poster",
  description: "Homepage lab concept 6: exposed Swiss grid with spinning vinyl live radio.",
};

export default async function JimmySwissVinylPage() {
  const data = await loadJimmyLabData();

  return (
    <div className="jimmy-lab-root swiss-page wrap" data-variant="swiss">
      <div className="swiss-frame">
        <div className="swiss-topbar">
          <span>Exhibition 06 / Aldo Leka</span>
          <span>Amsterdam, NL</span>
          <span>Live Audio · {data.liveStats.radioTracks} Cuts</span>
        </div>

        <section className="swiss-hero" aria-labelledby="intro">
          <div className="swiss-hero-copy">
            <h1 id="intro">
              {renderRich(data.heroTitleRaw, {
                u: (c) => <span className="underlined">{c}</span>,
              })}
            </h1>
            <p className="swiss-hero-sub">{data.aboutBody}</p>
          </div>
          <div className="swiss-hero-vinyl">
            <ShaderHeroRadio
              initialNow={data.initialRadio}
              variant="vinyl"
              initialShader="liquid-glass"
              paperColor="#2a2825"
            />
          </div>
        </section>

        <section className="swiss-rows" aria-label={data.projectsAria}>
          {data.cards.map((card) => {
            const thumbSrc = card.tileSrc ?? card.iconSrc ?? null;
            const rowInner = (
              <>
                <span className="swiss-row-num">{card.index}</span>
                <div className="swiss-row-main">
                  <h3>{card.name}</h3>
                  <p>{card.description}</p>
                </div>
                <span className="swiss-row-stat">
                  {card.statText ?? card.linkLabel}
                </span>
                <div className="swiss-row-thumb" aria-hidden="true">
                  {thumbSrc ? (
                    <div className={`swiss-row-thumb-inner ${card.tone}`}>
                      <Image
                        src={thumbSrc}
                        alt=""
                        width={112}
                        height={78}
                        unoptimized={thumbSrc.endsWith(".svg")}
                      />
                    </div>
                  ) : null}
                </div>
              </>
            );
            return card.external ? (
              <a key={card.id} href={card.href} className="swiss-row">
                {rowInner}
              </a>
            ) : (
              <Link key={card.id} href={card.href} className="swiss-row">
                {rowInner}
              </Link>
            );
          })}
        </section>

        <section className="swiss-footer-grid">
          <div className="swiss-footer-cell">
            <h2>Index 07 · {data.moreTitle}</h2>
            <div className="swiss-more-links">
              {data.others.map((item) => (
                <a key={item.key} href={item.href}>
                  <strong>{item.name}</strong>
                  <span>{item.subtitle}</span>
                </a>
              ))}
            </div>
          </div>
          <div className="swiss-footer-cell" aria-labelledby="about-heading">
            <h2 id="about-heading">Colophon</h2>
            <p style={{ fontWeight: 700 }}>{data.aboutHeading}</p>
            <p style={{ marginTop: 6, color: "#4f5058" }}>{data.aboutBody}</p>
            <div className="link-row">
              <Link className="text-link" href="/about">{data.moreAboutMe} <Arrow diagonal /></Link>
              <a className="text-link" href="https://www.linkedin.com/in/aldo-leka/">LinkedIn <Arrow diagonal /></a>
            </div>
          </div>
        </section>
      </div>
      <LabNavPill currentPath="/jimmy6" />
    </div>
  );
}
