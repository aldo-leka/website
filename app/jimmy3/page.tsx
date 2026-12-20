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
  title: "Aldo Leka · Studio Corkboard",
  description: "Homepage lab concept 3: Amsterdam studio postcard wall.",
};

const TILTS = ["-2deg", "1.5deg", "-1deg", "2deg", "-1.4deg", "1.2deg"];

export default async function JimmyCorkboardPage() {
  const data = await loadJimmyLabData();

  return (
    <div className="jimmy-lab-root cork-page wrap" data-variant="corkboard">
      <section className="cork-hero" aria-labelledby="intro">
        <div>
          <h1 id="intro">
            {renderRich(data.heroTitleRaw, {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
          <p className="handwritten cork-arrow-note" aria-hidden="true">
            <span>pinned right now, tap to listen</span>
            <Arrow />
          </p>
        </div>
        <ShaderHeroRadio
          initialNow={data.initialRadio}
          variant="corkboard"
          initialShader="halftone-print"
          paperColor="#efe9de"
        />
      </section>

      <section className="cork-wall" aria-label={data.projectsAria}>
        {data.cards.map((card, i) => (
          <article
            className={`cork-card ${card.tone}`}
            key={card.id}
            style={{ "--tilt": TILTS[i % TILTS.length] } as React.CSSProperties}
          >
            <span className="cork-pin-tape" aria-hidden="true" />
            <span className="handwritten cork-stamp" aria-hidden="true">{card.note}</span>
            <div className="cork-card-art">
              <LabCardArt card={card} compact />
            </div>
            <div className="cork-card-body">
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
      </section>

      <section className="cork-bottom-row">
        <div className="cork-note-card is-left">
          <span className="cork-pin-tape" aria-hidden="true" />
          <h3>{data.moreTitle} on the wall</h3>
          <div className="cork-others-grid">
            {data.others.map((item) => (
              <a key={item.key} href={item.href} className="cork-mini-chip">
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
          <h3 id="about-heading">{data.aboutHeading}</h3>
          <p style={{ marginTop: 8 }}>{data.aboutBody}</p>
          <div className="link-row">
            <Link className="text-link" href="/about">{data.moreAboutMe} <Arrow diagonal /></Link>
            <a className="text-link" href="https://www.linkedin.com/in/aldo-leka/">LinkedIn <Arrow diagonal /></a>
          </div>
        </div>
      </section>
      <LabNavPill currentPath="/jimmy3" />
    </div>
  );
}
