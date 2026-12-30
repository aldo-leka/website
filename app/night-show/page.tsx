import Image from "next/image";
import Link from "next/link";
import { Film } from "@/components/Film";
import { Arrow, Asterisk, FeatureIcon } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { StoreLink } from "@/components/StoreLink";
import { apps } from "@/lib/apps";
import { storeLinkLabels } from "@/lib/i18n-helpers";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("night-show");
}

export default async function NightShowPage() {
  const { t } = await getI18n();
  return (
    <div className="wrap product-page">
      <section className="product-hero">
        <div>
          <p className="eyebrow">
            {t("apps.nightShow.eyebrow")}
            {!apps.nightShow.storeUrl ? ` · ${t("common.comingSoon")}` : ""}
          </p>
          <h1>
            {renderRich(t("apps.nightShow.heroTitle"), {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
          <p className="hero-description">{t("apps.nightShow.heroDesc")}</p>
          <div className="product-name">
            <Image
              src="/apps/night-show/icon.png"
              alt={t("common.iconAlt", { name: apps.nightShow.name })}
              width={66}
              height={66}
            />
            <p>
              <strong>{apps.nightShow.name}:</strong>{" "}
              {t("apps.nightShow.subtitle")}
            </p>
          </div>
          <StoreLink
            url={apps.nightShow.storeUrl}
            labels={storeLinkLabels(t)}
          />
        </div>
        <div className="product-visual night-show-product-visual butter">
          <Film />
          <Image src="/apps/night-show/icon.png" alt="" width={512} height={512} priority />
          <span className="handwritten" aria-hidden="true">
            {renderRich(t("apps.nightShow.heroNote"))}
          </span>
        </div>
      </section>
      <section className="feature-section" id="features">
        <h2>{t("apps.nightShow.featuresHeading")}</h2>
        <div className="feature-grid">
          <div>
            <Film />
            <FeatureIcon type="tv" />
            <div>
              <h3>{t("apps.nightShow.f1Title")}</h3>
              <p>{t("apps.nightShow.f1Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="routines" />
            <div>
              <h3>{t("apps.nightShow.f2Title")}</h3>
              <p>{t("apps.nightShow.f2Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="bell" />
            <div>
              <h3>{t("apps.nightShow.f3Title")}</h3>
              <p>{t("apps.nightShow.f3Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="board" />
            <div>
              <h3>{t("apps.nightShow.f4Title")}</h3>
              <p>{t("apps.nightShow.f4Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="pencil" />
            <div>
              <h3>{t("apps.nightShow.f5Title")}</h3>
              <p>{t("apps.nightShow.f5Body")}</p>
            </div>
          </div>
        </div>
        <p className="fine-print">{t("apps.nightShow.featuresFine")}</p>
      </section>
      <section className="plus-section butter">
        <Film />
        <div>
          <p className="eyebrow">{t("apps.nightShow.plusEyebrow")}</p>
          <h2>{t("apps.nightShow.plusHeading")}</h2>
          <p>{t("apps.nightShow.plusBody1")}</p>
          <p>{t("apps.nightShow.plusBody2")}</p>
          <p className="fine-print">{t("apps.nightShow.plusFine")}</p>
        </div>
        <div className="plus-doodle" aria-hidden="true">
          <Asterisk />
          <span className="handwritten">
            {renderRich(t("apps.nightShow.plusNote"))}
          </span>
          <Image src="/apps/night-show/icon.png" alt="" width={110} height={110} />
        </div>
      </section>
      <section className="support-strip">
        <Film />
        <h2>{t("common.needHelpHeading")}</h2>
        <div className="link-row">
          <Link className="text-link" href="/night-show/support">
            {t("common.getSupport")} <Arrow diagonal />
          </Link>
          <Link className="text-link" href="/night-show/privacy">
            {t("common.readPrivacy")} <Arrow diagonal />
          </Link>
        </div>
        <p className="fine-print">{t("apps.nightShow.supportStripFine")}</p>
      </section>
    </div>
  );
}
