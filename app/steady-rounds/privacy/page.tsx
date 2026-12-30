import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("steady-rounds-privacy");
}

export default async function PrivacyPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.steadyRounds.privacyEyebrow")}</p>
      <h1>
        {renderRich(t("apps.steadyRounds.privacyTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.steadyRounds.privacyEffective")}</p>
      <LegalTranslationNote locale={locale} text={t("common.legalTranslationNote")} />
      <div className="policy-intro prose">
        <p>{t("apps.steadyRounds.privacyIntro")}</p>
      </div>
      <nav className="policy-toc" aria-label={t("common.privacyTocLabel")}>
        <a href="#routines">{t("apps.steadyRounds.privacyTocRoutines")}</a>
        <a href="#analytics">{t("apps.steadyRounds.privacyTocAnalytics")}</a>
        <a href="#purchases">{t("apps.steadyRounds.privacyTocPurchases")}</a>
        <a href="#cues">{t("apps.steadyRounds.privacyTocCues")}</a>
        <a href="#choices">{t("apps.steadyRounds.privacyTocChoices")}</a>
        <a href="#contact">{t("apps.steadyRounds.privacyTocContact")}</a>
      </nav>
      <div className="prose">
        <p>
          {renderRich(t("apps.steadyRounds.privacyP0"), {
            email: (c) => <a href={`mailto:${supportEmail}`}>{c}</a>,
          })}
        </p>
        <h2 id="routines">{t("apps.steadyRounds.privacyH1")}</h2>
        <p>{t("apps.steadyRounds.privacyH1P1")}</p>
        <p>
          {renderRich(t("apps.steadyRounds.privacyH1P2"), {
            applePrivacy: (c) => (
              <a href="https://www.apple.com/legal/privacy/">{c}</a>
            ),
          })}
        </p>
        <p>{t("apps.steadyRounds.privacyH1P3")}</p>
        <h2 id="analytics">{t("apps.steadyRounds.privacyH2")}</h2>
        <p>
          {renderRich(t("apps.steadyRounds.privacyH2P1"), {
            mixpanel: (c) => (
              <a href="https://mixpanel.com/legal/privacy-policy/">{c}</a>
            ),
          })}
        </p>
        <p>{t("apps.steadyRounds.privacyH2P2")}</p>
        <p>{t("apps.steadyRounds.privacyH2P3")}</p>
        <p>{t("apps.steadyRounds.privacyH2P4")}</p>
        <p>{t("apps.steadyRounds.privacyH2P5")}</p>
        <h3>{t("apps.steadyRounds.privacyH2S1")}</h3>
        <p>{t("apps.steadyRounds.privacyH2S1P1")}</p>
        <p>{t("apps.steadyRounds.privacyH2S1P2")}</p>
        <h2 id="purchases">{t("apps.steadyRounds.privacyH3")}</h2>
        <p>{t("apps.steadyRounds.privacyH3P1")}</p>
        <h2 id="cues">{t("apps.steadyRounds.privacyH4")}</h2>
        <p>{t("apps.steadyRounds.privacyH4P1")}</p>
        <p>{t("apps.steadyRounds.privacyH4P2")}</p>
        <h2 id="choices">{t("apps.steadyRounds.privacyH5")}</h2>
        <ul>
          <li>{t("apps.steadyRounds.privacyH5L1")}</li>
          <li>{t("apps.steadyRounds.privacyH5L2")}</li>
          <li>{t("apps.steadyRounds.privacyH5L3")}</li>
          <li>{t("apps.steadyRounds.privacyH5L4")}</li>
        </ul>
        <p>{t("apps.steadyRounds.privacyH5P1")}</p>
        <p>{t("apps.steadyRounds.privacyH5P2")}</p>
        <p>{t("apps.steadyRounds.privacyH5P3")}</p>
        <h2 id="contact">{t("apps.steadyRounds.privacyH6")}</h2>
        <p>
          {renderRich(t("apps.steadyRounds.privacyH6P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=Steady%20Rounds%20privacy`}>
                {c}
              </a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
