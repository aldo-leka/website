import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("armrest-privacy");
}

export default async function PrivacyPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.armrest.privacyEyebrow")}</p>
      <h1>
        {renderRich(t("apps.armrest.privacyTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.armrest.privacyEffective")}</p>
      <LegalTranslationNote locale={locale} text={t("common.legalTranslationNote")} />
      <div className="policy-intro prose">
        <p>{t("apps.armrest.privacyIntro")}</p>
      </div>
      <nav className="policy-toc" aria-label={t("common.privacyTocLabel")}>
        <a href="#network">{t("apps.armrest.privacyTocNetwork")}</a>
        <a href="#device">{t("apps.armrest.privacyTocDevice")}</a>
        <a href="#typing">{t("apps.armrest.privacyTocTyping")}</a>
        <a href="#apple">{t("apps.armrest.privacyTocApple")}</a>
        <a href="#feedback">{t("apps.armrest.privacyTocFeedback")}</a>
        <a href="#choices">{t("apps.armrest.privacyTocChoices")}</a>
        <a href="#contact">{t("apps.armrest.privacyTocContact")}</a>
      </nav>
      <div className="prose">
        <p>
          {renderRich(t("apps.armrest.privacyP0"), {
            email: (c) => <a href={`mailto:${supportEmail}`}>{c}</a>,
          })}
        </p>
        <h2 id="network">{t("apps.armrest.privacyH1")}</h2>
        <p>{t("apps.armrest.privacyH1P1")}</p>
        <p>{t("apps.armrest.privacyH1P2")}</p>
        <p>{t("apps.armrest.privacyH1P3")}</p>
        <h2 id="device">{t("apps.armrest.privacyH2")}</h2>
        <p>{t("apps.armrest.privacyH2P1")}</p>
        <p>{t("apps.armrest.privacyH2P2")}</p>
        <h2 id="typing">{t("apps.armrest.privacyH3")}</h2>
        <p>{t("apps.armrest.privacyH3P1")}</p>
        <h2 id="apple">{t("apps.armrest.privacyH4")}</h2>
        <p>{t("apps.armrest.privacyH4P1")}</p>
        <p>{t("apps.armrest.privacyH4P2")}</p>
        <p>{t("apps.armrest.privacyH4P3")}</p>
        <h2 id="feedback">{t("apps.armrest.privacyH5")}</h2>
        <p>{t("apps.armrest.privacyH5P1")}</p>
        <h2 id="choices">{t("apps.armrest.privacyH6")}</h2>
        <ul>
          <li>{t("apps.armrest.privacyH6L1")}</li>
          <li>{t("apps.armrest.privacyH6L2")}</li>
          <li>{t("apps.armrest.privacyH6L3")}</li>
          <li>{t("apps.armrest.privacyH6L4")}</li>
        </ul>
        <p>{t("apps.armrest.privacyH6P1")}</p>
        <p>{t("apps.armrest.privacyH6P2")}</p>
        <h2 id="contact">{t("apps.armrest.privacyH7")}</h2>
        <p>
          {renderRich(t("apps.armrest.privacyH7P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=Armrest%20privacy`}>{c}</a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
