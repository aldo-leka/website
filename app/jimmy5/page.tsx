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
  title: "Aldo Leka · Living Bento Studio",
  description: "Homepage lab concept 5: interactive bento grid with live audio oscilloscope.",
};

export default async function JimmyBentoPage() {
  const data = await loadJimmyLabData();
  const [armrest, rdv, quill, edgar, dineMio, ringBrio] = data.cards;

  const statBoxes = [
    data.liveStats.totalAppDownloads
      ? { value: data.liveStats.totalAppDownloads, label: "App downloads" }
      : null,
    data.liveStats.rdvSubscribers
      ? { value: data.liveStats.rdvSubscribers, label: "RDV subscribers" }
      : null,
    data.liveStats.siteVisits
      ? { value: data.liveStats.siteVisits, label: "Site visits" }
      : data.liveStats.countryCount
        ? { value: data.liveStats.countryCount, label: "Countries" }
        : null,
    { value: String(data.liveStats.radioTracks), label: "Live radio tracks" },
  ].filter(Boolean) as Array<{ value: string; label: string }>;

  if (statBoxes.length < 4) {
    statBoxes.push({ value: `${data.liveStats.radioMinutes}m`, label: "Live audio loop" });
  }

  return (
    <div className="jimmy-lab-root bento-page wrap" data-variant="bento">
      <div className="bento-grid">
        <section className="bento-tile bento-intro" aria-labelledby="intro">
          <div>
            <h1 id="intro">
              {renderRich(data.heroTitleRaw, {
                u: (c) => <span className="underlined">{c}</span>,
              })}
            </h1>
            <p>{data.aboutBody}</p>
          </div>
          <div className="link-row">
            <Link className="text-link" href="/about">{data.moreAboutMe} <Arrow diagonal /></Link>
            <a className="text-link" href="https://www.linkedin.com/in/aldo-leka/">LinkedIn <Arrow diagonal /></a>
          </div>
        </section>

        <section className="bento-tile bento-radio-tile" aria-label="Live radio oscilloscope">
          <ShaderHeroRadio
            initialNow={data.initialRadio}
            variant="bento"
            initialShader="liquid-glass"
            paperColor="#efeae0"
          />
        </section>

        <article className={`bento-tile bento-span-5 ${armrest.tone}`}>
          <div className="bento-app-art"><LabCardArt card={armrest} compact /></div>
          <h3><Link href={armrest.href}>{armrest.name}</Link></h3>
          <p className="bento-desc">{armrest.description}</p>
          <LabCardAction card={armrest} />
        </article>

        <aside className="bento-tile bento-stats-tile" aria-label="Live site statistics">
          {statBoxes.slice(0, 4).map((box) => (
            <div className="bento-stat-box" key={box.label}>
              <strong>{box.value}</strong>
              <span>{box.label}</span>
            </div>
          ))}
        </aside>

        <article className={`bento-tile bento-span-4 ${rdv.tone}`}>
          <div className="bento-app-art"><LabCardArt card={rdv} compact /></div>
          <h3><a href={rdv.href}>{rdv.name}</a></h3>
          <p className="bento-desc">{rdv.description}</p>
          <LabCardAction card={rdv} />
        </article>

        {[quill, edgar, dineMio].map((card) => (
          <article className={`bento-tile bento-span-4 ${card.tone}`} key={card.id}>
            <div className="bento-app-art"><LabCardArt card={card} compact /></div>
            <h3>
              {card.external ? (
                <a href={card.href}>{card.name}</a>
              ) : (
                <Link href={card.href}>{card.name}</Link>
              )}
            </h3>
            <p className="bento-desc">{card.description}</p>
            <LabCardAction card={card} />
          </article>
        ))}

        <article className={`bento-tile bento-span-4 ${ringBrio.tone}`}>
          <div className="bento-app-art"><LabCardArt card={ringBrio} compact /></div>
          <h3><a href={ringBrio.href}>{ringBrio.name}</a></h3>
          <p className="bento-desc">{ringBrio.description}</p>
          <LabCardAction card={ringBrio} />
        </article>

        <section className="bento-tile bento-span-5 sage">
          <h3>{data.moreTitle}</h3>
          <p className="bento-desc">Smaller tools and experiments built along the way.</p>
          <div className="bento-more-list">
            {data.others.map((item) => (
              <a key={item.key} href={item.href} className="bento-more-chip">
                {item.icon ? (
                  <Image src={item.icon} alt="" width={22} height={22} sizes="22px" />
                ) : (
                  <LekasoftIcon />
                )}
                <span>{item.name}</span>
              </a>
            ))}
          </div>
        </section>

        <section className="bento-tile bento-span-3 butter" aria-labelledby="about-heading">
          <h3 id="about-heading">{data.aboutHeading}</h3>
          <p className="bento-desc">{data.aboutBody}</p>
          <div className="lab-card-action">
            <Link className="text-link" href="/stats">Live stats <Arrow diagonal /></Link>
          </div>
        </section>
      </div>
      <LabNavPill currentPath="/jimmy5" />
    </div>
  );
}
