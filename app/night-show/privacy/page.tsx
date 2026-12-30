import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("night-show-privacy");
}

export default async function PrivacyPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.nightShow.privacyEyebrow")}</p>
      <h1>
        {renderRich(t("apps.nightShow.privacyTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.nightShow.privacyEffective")}</p>
      <LegalTranslationNote locale={locale} text={t("common.legalTranslationNote")} />
      <div className="policy-intro prose">
        <p>{t("apps.nightShow.privacyIntro")}</p>
      </div>
      <nav className="policy-toc" aria-label={t("common.privacyTocLabel")}>
        <a href="#server">{t("apps.nightShow.privacyTocServer")}</a>
        <a href="#player-id">{t("apps.nightShow.privacyTocPlayerId")}</a>
        <a href="#games">{t("apps.nightShow.privacyTocGames")}</a>
        <a href="#ai">{t("apps.nightShow.privacyTocAi")}</a>
        <a href="#played">{t("apps.nightShow.privacyTocPlayed")}</a>
        <a href="#statistics">{t("apps.nightShow.privacyTocStats")}</a>
        <a href="#crashes">{t("apps.nightShow.privacyTocCrashes")}</a>
        <a href="#feedback">{t("apps.nightShow.privacyTocFeedback")}</a>
        <a href="#purchases">{t("apps.nightShow.privacyTocPurchases")}</a>
        <a href="#retention">{t("apps.nightShow.privacyTocRetention")}</a>
        <a href="#choices">{t("apps.nightShow.privacyTocChoices")}</a>
        <a href="#contact">{t("apps.nightShow.privacyTocContact")}</a>
      </nav>
      <div className="prose">
        <p>
          {renderRich(t("apps.nightShow.privacyP0"), {
            email: (c) => <a href={`mailto:${supportEmail}`}>{c}</a>,
          })}
        </p>
        <h2 id="server">{t("apps.nightShow.privacyH1")}</h2>
        <p>{t("apps.nightShow.privacyH1P1")}</p>
        <p>{t("apps.nightShow.privacyH1P2")}</p>
        <h2 id="player-id">{t("apps.nightShow.privacyH2")}</h2>
        <p>{t("apps.nightShow.privacyH2P1")}</p>
        <p>{t("apps.nightShow.privacyH2P2")}</p>
        <p>{t("apps.nightShow.privacyH2P3")}</p>
        <h2 id="games">{t("apps.nightShow.privacyH3")}</h2>
        <p>{t("apps.nightShow.privacyH3P1")}</p>
        <p>{t("apps.nightShow.privacyH3P2")}</p>
        <h2 id="ai">{t("apps.nightShow.privacyH4")}</h2>
        <p>{t("apps.nightShow.privacyH4P1")}</p>
        <p>{t("apps.nightShow.privacyH4P2")}</p>
        <p>
          {renderRich(t("apps.nightShow.privacyH4P3"), {
            anthropicTerms: (c) => (
              <a href="https://www.anthropic.com/legal/commercial-terms">{c}</a>
            ),
            anthropicPrivacy: (c) => (
              <a href="https://www.anthropic.com/legal/privacy">{c}</a>
            ),
          })}
        </p>
        <h2 id="played">{t("apps.nightShow.privacyH5")}</h2>
        <p>{t("apps.nightShow.privacyH5P1")}</p>
        <h2 id="statistics">{t("apps.nightShow.privacyH6")}</h2>
        <p>{t("apps.nightShow.privacyH6P1")}</p>
        <p>
          {renderRich(t("apps.nightShow.privacyH6P2"), {
            mixpanel: (c) => (
              <a href="https://mixpanel.com/legal/privacy-policy/">{c}</a>
            ),
          })}
        </p>
        <p>{t("apps.nightShow.privacyH6P3")}</p>
        <h2 id="crashes">{t("apps.nightShow.privacyH7")}</h2>
        <p>
          {renderRich(t("apps.nightShow.privacyH7P1"), {
            sentry: (c) => <a href="https://sentry.io/privacy/">{c}</a>,
          })}
        </p>
        <h2 id="feedback">{t("apps.nightShow.privacyH8")}</h2>
        <p>{t("apps.nightShow.privacyH8P1")}</p>
        <p>{t("apps.nightShow.privacyH8P2")}</p>
        <p>{t("apps.nightShow.privacyH8P3")}</p>
        <h2 id="purchases">{t("apps.nightShow.privacyH9")}</h2>
        <p>{t("apps.nightShow.privacyH9P1")}</p>
        <p>{t("apps.nightShow.privacyH9P2")}</p>
        <h2 id="retention">{t("apps.nightShow.privacyH10")}</h2>
        <ul>
          <li>{t("apps.nightShow.privacyH10L1")}</li>
          <li>{t("apps.nightShow.privacyH10L2")}</li>
          <li>{t("apps.nightShow.privacyH10L3")}</li>
          <li>{t("apps.nightShow.privacyH10L4")}</li>
          <li>{t("apps.nightShow.privacyH10L5")}</li>
          <li>{t("apps.nightShow.privacyH10L6")}</li>
          <li>{t("apps.nightShow.privacyH10L7")}</li>
        </ul>
        <h2 id="choices">{t("apps.nightShow.privacyH11")}</h2>
        <ul>
          <li>{t("apps.nightShow.privacyH11L1")}</li>
          <li>{t("apps.nightShow.privacyH11L2")}</li>
          <li>{t("apps.nightShow.privacyH11L3")}</li>
        </ul>
        <p>{t("apps.nightShow.privacyH11P1")}</p>
        <p>{t("apps.nightShow.privacyH11P2")}</p>
        <p>{t("apps.nightShow.privacyH11P3")}</p>
        <h2 id="contact">{t("apps.nightShow.privacyH12")}</h2>
        <p>
          {renderRich(t("apps.nightShow.privacyH12P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=Night%20Show%20privacy`}>
                {c}
              </a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
