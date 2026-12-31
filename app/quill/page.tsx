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
  return localizedPageMetadata("quill");
}

export default async function QuillPage() {
  const [{ t }, stats] = await Promise.all([getI18n(), getAppStats("quill")]);
  const u = { u: (c: React.ReactNode) => <span className="underlined">{c}</span> };
  return (
    <div className="wrap product-page">
      <section className="product-hero">
        <div>
          <p className="eyebrow">
            {t("apps.quill.eyebrow")}
            {!apps.quill.storeUrl && !apps.quill.playUrl ? ` · ${t("common.comingSoon")}` : ""}
          </p>
          <h1>{renderRich(t("apps.quill.heroTitle"), u)}</h1>
          <p className="hero-description">{t("apps.quill.heroDesc")}</p>
          <div className="product-name">
            <Image
              src="/apps/quill/icon.png"
              alt={t("common.iconAlt", { name: apps.quill.name })}
              width={66}
              height={66}
            />
            <p>
              <strong>{apps.quill.name}:</strong> {t("apps.quill.subtitle")}
            </p>
          </div>
          <StoreLink
            url={apps.quill.storeUrl}
            playUrl={apps.quill.playUrl}
            labels={storeLinkLabels(t)}
          />
        </div>
        <div className="product-visual quill-product-visual sage">
          <Film />
          <Image
            src="/apps/quill/icon.png"
            alt=""
            width={512}
            height={512}
            priority
          />
          <span className="handwritten" aria-hidden="true">
            {renderRich(t("apps.quill.heroNote"))}
          </span>
        </div>
      </section>
      <section className="feature-section" id="features">
        <h2>{t("apps.quill.featuresHeading")}</h2>
        <div className="feature-grid">
          <div>
            <Film />
            <FeatureIcon type="notebook" />
            <div>
              <h3>{t("apps.quill.f1Title")}</h3>
              <p>{t("apps.quill.f1Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="camera" />
            <div>
              <h3>{t("apps.quill.f2Title")}</h3>
              <p>{t("apps.quill.f2Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="barcode" />
            <div>
              <h3>{t("apps.quill.f3Title")}</h3>
              <p>{t("apps.quill.f3Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="calendar" />
            <div>
              <h3>{t("apps.quill.f4Title")}</h3>
              <p>{t("apps.quill.f4Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="heart" />
            <div>
              <h3>{t("apps.quill.f5Title")}</h3>
              <p>{t("apps.quill.f5Body")}</p>
            </div>
          </div>
          <div>
            <Film />
            <FeatureIcon type="cloud" />
            <div>
              <h3>{t("apps.quill.f6Title")}</h3>
              <p>{t("apps.quill.f6Body")}</p>
            </div>
          </div>
        </div>
        <p className="fine-print">{t("apps.quill.featuresFine")}</p>
      </section>
      <section className="plus-section peach">
        <Film />
        <div>
          <p className="eyebrow">{t("apps.quill.proEyebrow")}</p>
          <h2>{t("apps.quill.proHeading")}</h2>
          <p>{t("apps.quill.proBody")}</p>
          <p className="fine-print">
            {renderRich(t("apps.quill.proFine"), {
              terms: (c) => <Link href="/quill/terms">{c}</Link>,
            })}
          </p>
        </div>
        <div className="plus-doodle" aria-hidden="true">
          <Asterisk />
          <span className="handwritten">
            {renderRich(t("apps.quill.proNote"))}
          </span>
          <Image src="/apps/quill/icon.png" alt="" width={110} height={110} />
        </div>
      </section>
      <AppStats
        stats={stats}
        app={{
          name: apps.quill.name,
          heading: t("apps.quill.statsHeading"),
          stores: ["appStore", "googlePlay"],
          appStoreLive: !!apps.quill.storeUrl,
        }}
      />
      <section className="support-strip">
        <Film />
        <h2>{t("common.needHelpHeading")}</h2>
        <div className="link-row">
          <Link className="text-link" href="/quill/support">
            {t("common.getSupport")} <Arrow diagonal />
          </Link>
          <Link className="text-link" href="/quill/privacy">
            {t("common.readPrivacy")} <Arrow diagonal />
          </Link>
          <Link className="text-link" href="/quill/terms">
            {t("common.readTerms")} <Arrow diagonal />
          </Link>
        </div>
      </section>
    </div>
  );
}
