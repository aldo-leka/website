import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("count-my-shift-privacy");
}

export default async function PrivacyPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.countMyShift.privacyEyebrow")}</p>
      <h1>
        {renderRich(t("apps.countMyShift.privacyTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.countMyShift.privacyEffective")}</p>
      <LegalTranslationNote locale={locale} text={t("common.legalTranslationNote")} />
      <div className="policy-intro prose">
        <p>{t("apps.countMyShift.privacyIntro")}</p>
      </div>
      <nav className="policy-toc" aria-label={t("common.privacyTocLabel")}>
        <a href="#notebook">{t("apps.countMyShift.privacyTocNotebook")}</a>
        <a href="#icloud">{t("apps.countMyShift.privacyTocIcloud")}</a>
        <a href="#exchange-rates">{t("apps.countMyShift.privacyTocRates")}</a>
        <a href="#analytics">{t("apps.countMyShift.privacyTocAnalytics")}</a>
        <a href="#purchases">{t("apps.countMyShift.privacyTocPurchases")}</a>
        <a href="#choices">{t("apps.countMyShift.privacyTocChoices")}</a>
        <a href="#contact">{t("apps.countMyShift.privacyTocContact")}</a>
      </nav>
      <div className="prose">
        <p>
          {renderRich(t("apps.countMyShift.privacyP0"), {
            email: (c) => <a href={`mailto:${supportEmail}`}>{c}</a>,
          })}
        </p>
        <h2 id="notebook">{t("apps.countMyShift.privacyH1")}</h2>
        <p>{t("apps.countMyShift.privacyH1P1")}</p>
        <p>{t("apps.countMyShift.privacyH1P2")}</p>
        <h2 id="icloud">{t("apps.countMyShift.privacyH2")}</h2>
        <p>
          {renderRich(t("apps.countMyShift.privacyH2P1"), {
            applePrivacy: (c) => (
              <a href="https://www.apple.com/legal/privacy/">{c}</a>
            ),
          })}
        </p>
        <p>{t("apps.countMyShift.privacyH2P2")}</p>
        <h2 id="exchange-rates">{t("apps.countMyShift.privacyH3")}</h2>
        <p>
          {renderRich(t("apps.countMyShift.privacyH3P1"), {
            frankfurter: (c) => <a href="https://frankfurter.dev/">{c}</a>,
          })}
        </p>
        <p>{t("apps.countMyShift.privacyH3P2")}</p>
        <h2 id="analytics">{t("apps.countMyShift.privacyH4")}</h2>
        <p>
          {renderRich(t("apps.countMyShift.privacyH4P1"), {
            mixpanel: (c) => (
              <a href="https://mixpanel.com/legal/privacy-policy/">{c}</a>
            ),
          })}
        </p>
        <p>{t("apps.countMyShift.privacyH4P2")}</p>
        <p>{t("apps.countMyShift.privacyH4P3")}</p>
        <h3>{t("apps.countMyShift.privacyH4S1")}</h3>
        <p>{t("apps.countMyShift.privacyH4S1P1")}</p>
        <p>{t("apps.countMyShift.privacyH4S1P2")}</p>
        <h2 id="purchases">{t("apps.countMyShift.privacyH5")}</h2>
        <p>{t("apps.countMyShift.privacyH5P1")}</p>
        <p>{t("apps.countMyShift.privacyH5P2")}</p>
        <h2 id="choices">{t("apps.countMyShift.privacyH6")}</h2>
        <ul>
          <li>{t("apps.countMyShift.privacyH6L1")}</li>
          <li>{t("apps.countMyShift.privacyH6L2")}</li>
          <li>{t("apps.countMyShift.privacyH6L3")}</li>
          <li>{t("apps.countMyShift.privacyH6L4")}</li>
        </ul>
        <p>{t("apps.countMyShift.privacyH6P1")}</p>
        <p>{t("apps.countMyShift.privacyH6P2")}</p>
        <h2 id="contact">{t("apps.countMyShift.privacyH7")}</h2>
        <p>
          {renderRich(t("apps.countMyShift.privacyH7P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=Count%20My%20Shift%20privacy`}>
                {c}
              </a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
