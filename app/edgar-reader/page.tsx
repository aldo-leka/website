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
  return localizedPageMetadata("edgar-reader");
}

export default async function EdgarReaderPage() {
  const [{ t }, stats] = await Promise.all([
    getI18n(),
    getAppStats("edgar-reader"),
  ]);
  const { storeUrl, chromeUrl, playUrl } = apps.edgarReader;
  return (
    <div className="wrap product-page">
      <section className="product-hero">
        <div>
          <p className="eyebrow">{t("apps.edgarReader.eyebrow")}</p>
          <h1>
            {renderRich(t("apps.edgarReader.heroTitle"), {
              u: (c) => <span className="underlined">{c}</span>,
            })}
          </h1>
          <p className="hero-description">{t("apps.edgarReader.heroDesc")}</p>
          <div className="product-name">
            <Image
              src="/apps/edgar-reader/icon.png"
              alt={t("common.iconAlt", { name: apps.edgarReader.name })}
              width={66}
              height={66}
            />
            <p>
              <strong>{apps.edgarReader.name}:</strong>{" "}
              {t("apps.edgarReader.subtitle")}
            </p>
          </div>
          <div className="store-links">
            <a className="button store-link" href={chromeUrl}>
              <Film />
              {t("common.addToChrome")} <Arrow diagonal />
            </a>
            <a className="button store-link" href={playUrl}>
              <Film />
              {t("common.getOnGooglePlay")} <Arrow diagonal />
            </a>
            {storeUrl ? (
              <StoreLink url={storeUrl} labels={storeLinkLabels(t)} />
            ) : null}
          </div>
        </div>
        <div className="product-visual edgar-product-visual butter">
          <Film />
          <Phone app="edgarReader" alt={t("common.phoneAltEdgarReader")} />
          <span className="handwritten product-note" aria-hidden="true">
            {renderRich(t("apps.edgarReader.heroNote"))}
          </span>
        </div>
      </section>
      <section className="feature-section" id="features">
        <h2>{t("apps.edgarReader.featuresHeading")}</h2>
        <div className="feature-grid">
          <div>
            <Film />
            <FeatureIcon type="notebook" />
            <div>
              <h3>{t("apps.edgarReader.f1Title")}</h3>
              <p>{t("apps.edgarReader.f1Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="chart" />
            <div>
              <h3>{t("apps.edgarReader.f2Title")}</h3>
              <p>{t("apps.edgarReader.f2Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="routines" />
            <div>
              <h3>{t("apps.edgarReader.f3Title")}</h3>
              <p>{t("apps.edgarReader.f3Body")}</p>
            </div>
          </div>
        </div>
        <div className="edgar-shots">
          <Phone app="edgarReaderPrices" compact />
          <Phone app="edgarReaderTable" compact />
        </div>
        <p className="fine-print">{t("apps.edgarReader.featuresFine")}</p>
      </section>
      <section className="plus-section peach">
        <Film />
        <div>
          <p className="eyebrow">{t("apps.edgarReader.notesEyebrow")}</p>
          <h2>{t("apps.edgarReader.notesHeading")}</h2>
          <p>{t("apps.edgarReader.notesBody")}</p>
          <p className="fine-print">
            {renderRich(t("apps.edgarReader.notesFine"), {
              terms: (c) => <Link href="/edgar-reader/terms">{c}</Link>,
            })}
          </p>
        </div>
        <div className="plus-doodle" aria-hidden="true">
          <Asterisk />
          <span className="handwritten">
            {renderRich(t("apps.edgarReader.notesNote"))}
          </span>
          <Image src="/apps/edgar-reader/icon.png" alt="" width={110} height={110} />
        </div>
      </section>
      <AppStats
        stats={stats}
        app={{
          name: apps.edgarReader.name,
          heading: t("apps.edgarReader.statsHeading"),
          stores: ["appStore", "googlePlay", "chrome"],
          appStoreLive: !!apps.edgarReader.storeUrl,
        }}
      />
      <section className="support-strip">
        <Film />
        <h2>{t("common.needHelpHeading")}</h2>
        <div className="link-row">
          <Link className="text-link" href="/edgar-reader/support">
            {t("common.getSupport")} <Arrow diagonal />
          </Link>
          <Link className="text-link" href="/edgar-reader/privacy">
            {t("common.readPrivacy")} <Arrow diagonal />
          </Link>
        </div>
      </section>
    </div>
  );
}
