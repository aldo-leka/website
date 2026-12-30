import Image from "next/image";
import Link from "next/link";
import { AppStats } from "@/components/AppStats";
import { Film } from "@/components/Film";
import { Arrow, Asterisk, FeatureIcon } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { StoreLink } from "@/components/StoreLink";
import { getAppStats } from "@/lib/app-stats-server";
import { apps } from "@/lib/apps";
import { storeLinkLabels } from "@/lib/i18n-helpers";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("armrest");
}

export default async function ArmrestPage() {
  const [{ t }, stats] = await Promise.all([getI18n(), getAppStats("armrest")]);
  return (
    <div className="wrap product-page">
      <section className="product-hero">
        <div>
          <p className="eyebrow">
            {t("apps.armrest.eyebrow")}
            {!apps.armrest.storeUrl ? ` · ${t("common.comingSoon")}` : ""}
          </p>
          <h1>
            {renderRich(t("apps.armrest.heroTitle"), {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
          <p className="hero-description">{t("apps.armrest.heroDesc")}</p>
          <div className="product-name">
            <Image
              src="/apps/armrest/icon.png"
              alt={t("common.iconAlt", { name: apps.armrest.name })}
              width={66}
              height={66}
            />
            <p>
              <strong>{apps.armrest.name}:</strong> {t("apps.armrest.subtitle")}
            </p>
          </div>
          <StoreLink
            url={apps.armrest.storeUrl}
            playUrl={apps.armrest.playUrl}
            labels={storeLinkLabels(t)}
          />
        </div>
        <div className="product-visual armrest-product-visual peach">
          <Film />
          <Image src="/apps/armrest/icon.png" alt="" width={512} height={512} priority />
          <span className="handwritten" aria-hidden="true">
            {renderRich(t("apps.armrest.heroNote"))}
          </span>
        </div>
      </section>
      <section className="feature-section" id="features">
        <h2>{t("apps.armrest.featuresHeading")}</h2>
        <div className="feature-grid">
          <div>
            <Film />
            <FeatureIcon type="wifi" />
            <div>
              <h3>{t("apps.armrest.f1Title")}</h3>
              <p>{t("apps.armrest.f1Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="remote" />
            <div>
              <h3>{t("apps.armrest.f2Title")}</h3>
              <p>{t("apps.armrest.f2Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="keyboard" />
            <div>
              <h3>{t("apps.armrest.f3Title")}</h3>
              <p>{t("apps.armrest.f3Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="apps" />
            <div>
              <h3>{t("apps.armrest.f4Title")}</h3>
              <p>{t("apps.armrest.f4Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="bell" />
            <div>
              <h3>{t("apps.armrest.f5Title")}</h3>
              <p>{t("apps.armrest.f5Body")}</p>
            </div>
          </div>
        </div>
        <p className="fine-print">{t("apps.armrest.featuresFine")}</p>
      </section>
      <AppStats
        stats={stats}
        app={{
          name: apps.armrest.name,
          heading: t("apps.armrest.statsHeading"),
          stores: ["appStore", "googlePlay"],
          appStoreLive: true,
        }}
      />
      <section className="plus-section butter">
        <Film />
        <div>
          <p className="eyebrow">{t("apps.armrest.plusEyebrow")}</p>
          <h2>{t("apps.armrest.plusHeading")}</h2>
          <p>{t("apps.armrest.plusBody")}</p>
        </div>
        <div className="plus-doodle" aria-hidden="true">
          <Asterisk />
          <span className="handwritten">
            {renderRich(t("apps.armrest.plusNote"))}
          </span>
          <Image src="/apps/armrest/icon.png" alt="" width={110} height={110} />
        </div>
      </section>
      <section className="support-strip">
        <Film />
        <h2>{t("common.needHelpHeading")}</h2>
        <div className="link-row">
          <Link className="text-link" href="/armrest/support">
            {t("common.getSupport")} <Arrow diagonal />
          </Link>
          <Link className="text-link" href="/armrest/privacy">
            {t("common.readPrivacy")} <Arrow diagonal />
          </Link>
        </div>
      </section>
    </div>
  );
}
