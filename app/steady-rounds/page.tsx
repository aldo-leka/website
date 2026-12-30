import Image from "next/image";
import Link from "next/link";
import { AppStats } from "@/components/AppStats";
import { Film } from "@/components/Film";
import { Arrow, Asterisk, FeatureIcon } from "@/components/Marks";
import { Phone } from "@/components/Phone";
import { renderRich } from "@/components/RichText";
import { StoreLink } from "@/components/StoreLink";
import { getAppStats } from "@/lib/app-stats-server";
import { apps } from "@/lib/apps";
import { storeLinkLabels } from "@/lib/i18n-helpers";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("steady-rounds");
}

export default async function RoundsPage() {
  const [{ t }, stats] = await Promise.all([
    getI18n(),
    getAppStats("steady-rounds"),
  ]);
  return (
    <div className="wrap product-page">
      <section className="product-hero">
        <div>
          <p className="eyebrow">
            {t("apps.steadyRounds.eyebrow")}
            {!apps.steadyRounds.storeUrl ? ` · ${t("common.inBeta")}` : ""}
          </p>
          <h1>
            {renderRich(t("apps.steadyRounds.heroTitle"), {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
          <p className="hero-description">{t("apps.steadyRounds.heroDesc")}</p>
          <div className="product-name">
            <Image
              src="/apps/steady-rounds/icon.png"
              alt={t("common.iconAlt", { name: apps.steadyRounds.name })}
              width={66}
              height={66}
            />
            <p>
              <strong>{apps.steadyRounds.name}:</strong>{" "}
              {t("apps.steadyRounds.subtitle")}
            </p>
          </div>
          <StoreLink
            url={apps.steadyRounds.storeUrl}
            labels={storeLinkLabels(t)}
          />
        </div>
        <div className="product-visual rounds-product-visual butter">
          <Film />
          <Phone app="steadyRounds" alt={t("common.phoneAltSteadyRounds")} />
          <span className="handwritten product-note" aria-hidden="true">
            {renderRich(t("apps.steadyRounds.heroNote"))}
          </span>
        </div>
      </section>
      <section className="feature-section" id="features">
        <h2>{t("apps.steadyRounds.featuresHeading")}</h2>
        <div className="feature-grid">
          <div>
            <Film />
            <FeatureIcon type="timer" />
            <div>
              <h3>{t("apps.steadyRounds.f1Title")}</h3>
              <p>{t("apps.steadyRounds.f1Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="bell" />
            <div>
              <h3>{t("apps.steadyRounds.f2Title")}</h3>
              <p>{t("apps.steadyRounds.f2Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="routines" />
            <div>
              <h3>{t("apps.steadyRounds.f3Title")}</h3>
              <p>{t("apps.steadyRounds.f3Body")}</p>
            </div>
          </div>
        </div>
        <p className="fine-print">{t("apps.steadyRounds.featuresFine")}</p>
      </section>
      <AppStats
        stats={stats}
        app={{
          name: apps.steadyRounds.name,
          heading: t("apps.steadyRounds.statsHeading"),
          stores: ["appStore"],
          appStoreLive: true,
        }}
      />
      <section className="plus-section sage">
        <Film />
        <div>
          <p className="eyebrow">{t("apps.steadyRounds.plusEyebrow")}</p>
          <h2>{t("apps.steadyRounds.plusHeading")}</h2>
          <p>{renderRich(t("apps.steadyRounds.plusBody"))}</p>
          <p className="fine-print">{t("apps.steadyRounds.plusFine")}</p>
        </div>
        <div className="plus-doodle" aria-hidden="true">
          <Asterisk />
          <span className="handwritten">
            {renderRich(t("apps.steadyRounds.plusNote"))}
          </span>
          <Image src="/apps/steady-rounds/icon.png" alt="" width={110} height={110} />
        </div>
      </section>
      <section className="support-strip">
        <Film />
        <h2>{t("common.needHelpHeading")}</h2>
        <div className="link-row">
          <Link className="text-link" href="/steady-rounds/support">
            {t("common.getSupport")} <Arrow diagonal />
          </Link>
          <Link className="text-link" href="/steady-rounds/privacy">
            {t("common.readPrivacy")} <Arrow diagonal />
          </Link>
        </div>
      </section>
    </div>
  );
}
