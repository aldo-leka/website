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
  title: "Aldo Leka · Dusk Listening Bar",
  description: "Homepage lab concept 4: warm midnight espresso edition.",
};

export default async function JimmyDuskPage() {
  const data = await loadJimmyLabData();

  return (
    <div className="jimmy-lab-root dusk-page wrap" data-variant="dusk">
      <section className="dusk-hero" aria-labelledby="intro">
        <div>
          <span className="dusk-eyebrow">After hours · Amsterdam</span>
          <h1 id="intro">
            {renderRich(data.heroTitleRaw, {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
          <p className="dusk-lead">{data.aboutBody}</p>
        </div>
        <ShaderHeroRadio
          initialNow={data.initialRadio}
          variant="dusk"
          initialShader="prism-echo"
          showShaderPicker
          paperColor="#161311"
          dark
        />
      </section>

      <section className="dusk-grid" aria-label={data.projectsAria}>
        {data.cards.map((card) => (
          <article className={`dusk-card ${card.tone}`} key={card.id}>
            <div className="dusk-card-art">
              <LabCardArt card={card} compact />
            </div>
            <div className="dusk-card-body">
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

      <section className="dusk-bottom">
        <div className="dusk-panel">
          <h2>{data.moreTitle} after dark</h2>
          <div className="dusk-others">
            {data.others.map((item) => (
              <a key={item.key} href={item.href} className="dusk-other-link">
                {item.icon ? (
                  <Image src={item.icon} alt="" width={28} height={28} sizes="28px" />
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
        <div className="dusk-panel" aria-labelledby="about-heading">
          <h2 id="about-heading">{data.aboutHeading}</h2>
          <p>{data.aboutBody}</p>
          <div className="link-row">
            <Link className="text-link" href="/about">{data.moreAboutMe} <Arrow diagonal /></Link>
            <a className="text-link" href="https://www.linkedin.com/in/aldo-leka/">LinkedIn <Arrow diagonal /></a>
          </div>
        </div>
      </section>
      <LabNavPill currentPath="/jimmy4" dark />
    </div>
  );
}
