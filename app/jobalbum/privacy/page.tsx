import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("jobalbum-privacy");
}

export default async function PrivacyPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.jobAlbum.privacyEyebrow")}</p>
      <h1>
        {renderRich(t("apps.jobAlbum.privacyTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.jobAlbum.privacyEffective")}</p>
      <LegalTranslationNote locale={locale} text={t("common.legalTranslationNote")} />
      <div className="policy-intro prose">
        <p>{t("apps.jobAlbum.privacyIntro")}</p>
      </div>
      <nav className="policy-toc" aria-label={t("common.privacyTocLabel")}>
        <a href="#library">{t("apps.jobAlbum.privacyTocLibrary")}</a>
        <a href="#permissions">{t("apps.jobAlbum.privacyTocPermissions")}</a>
        <a href="#sharing">{t("apps.jobAlbum.privacyTocSharing")}</a>
        <a href="#analytics">{t("apps.jobAlbum.privacyTocAnalytics")}</a>
        <a href="#purchases">{t("apps.jobAlbum.privacyTocPurchases")}</a>
        <a href="#choices">{t("apps.jobAlbum.privacyTocChoices")}</a>
        <a href="#contact">{t("apps.jobAlbum.privacyTocContact")}</a>
      </nav>
      <div className="prose">
        <p>
          {renderRich(t("apps.jobAlbum.privacyP0"), {
            email: (c) => <a href={`mailto:${supportEmail}`}>{c}</a>,
          })}
        </p>
        <h2 id="library">{t("apps.jobAlbum.privacyH1")}</h2>
        <p>{t("apps.jobAlbum.privacyH1P1")}</p>
        <p>{t("apps.jobAlbum.privacyH1P2")}</p>
        <p>{t("apps.jobAlbum.privacyH1P3")}</p>
        <h2 id="permissions">{t("apps.jobAlbum.privacyH2")}</h2>
        <p>{t("apps.jobAlbum.privacyH2P1")}</p>
        <p>{t("apps.jobAlbum.privacyH2P2")}</p>
        <p>
          {renderRich(t("apps.jobAlbum.privacyH2P3"), {
            mapsPrivacy: (c) => (
              <a href="https://www.apple.com/legal/privacy/data/en/apple-maps/">
                {c}
              </a>
            ),
          })}
        </p>
        <p>{t("apps.jobAlbum.privacyH2P4")}</p>
        <h2 id="sharing">{t("apps.jobAlbum.privacyH3")}</h2>
        <p>{t("apps.jobAlbum.privacyH3P1")}</p>
        <p>{t("apps.jobAlbum.privacyH3P2")}</p>
        <p>
          {renderRich(t("apps.jobAlbum.privacyH3P3"), {
            applePrivacy: (c) => (
              <a href="https://www.apple.com/legal/privacy/">{c}</a>
            ),
          })}
        </p>
        <h2 id="analytics">{t("apps.jobAlbum.privacyH4")}</h2>
        <p>
          {renderRich(t("apps.jobAlbum.privacyH4P1"), {
            mixpanel: (c) => (
              <a href="https://mixpanel.com/legal/privacy-policy/">{c}</a>
            ),
          })}
        </p>
        <p>{t("apps.jobAlbum.privacyH4P2")}</p>
        <p>{t("apps.jobAlbum.privacyH4P3")}</p>
        <p>{t("apps.jobAlbum.privacyH4P4")}</p>
        <p>{t("apps.jobAlbum.privacyH4P5")}</p>
        <p>
          {renderRich(t("apps.jobAlbum.privacyH4P6"), {
            mixpanelDpa: (c) => <a href="https://mixpanel.com/legal/dpa/">{c}</a>,
          })}
        </p>
        <h3>{t("apps.jobAlbum.privacyH4S1")}</h3>
        <p>{t("apps.jobAlbum.privacyH4S1P1")}</p>
        <p>{t("apps.jobAlbum.privacyH4S1P2")}</p>
        <h2 id="purchases">{t("apps.jobAlbum.privacyH5")}</h2>
        <p>{t("apps.jobAlbum.privacyH5P1")}</p>
        <h2 id="choices">{t("apps.jobAlbum.privacyH6")}</h2>
        <ul>
          <li>{t("apps.jobAlbum.privacyH6L1")}</li>
          <li>{t("apps.jobAlbum.privacyH6L2")}</li>
          <li>{t("apps.jobAlbum.privacyH6L3")}</li>
          <li>{t("apps.jobAlbum.privacyH6L4")}</li>
          <li>{t("apps.jobAlbum.privacyH6L5")}</li>
        </ul>
        <p>{t("apps.jobAlbum.privacyH6P1")}</p>
        <p>{t("apps.jobAlbum.privacyH6P2")}</p>
        <h2 id="contact">{t("apps.jobAlbum.privacyH7")}</h2>
        <p>
          {renderRich(t("apps.jobAlbum.privacyH7P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=JobAlbum%20privacy`}>{c}</a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
