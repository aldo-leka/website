import Link from "next/link";
import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("edgar-reader-terms");
}

export default async function TermsPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.edgarReader.termsEyebrow")}</p>
      <h1>
        {renderRich(t("apps.edgarReader.termsTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.edgarReader.termsEffective")}</p>
      <LegalTranslationNote locale={locale} text={t("common.legalTranslationNote")} />
      <div className="policy-intro prose">
        <p>{t("apps.edgarReader.termsIntro")}</p>
      </div>
      <nav className="policy-toc" aria-label={t("common.termsTocLabel")}>
        <a href="#seller">{t("apps.edgarReader.termsTocSeller")}</a>
        <a href="#price">{t("apps.edgarReader.termsTocPrice")}</a>
        <a href="#cancel">{t("apps.edgarReader.termsTocCancel")}</a>
        <a href="#withdrawal">{t("apps.edgarReader.termsTocWithdrawal")}</a>
        <a href="#refunds">{t("apps.edgarReader.termsTocRefunds")}</a>
        <a href="#service">{t("apps.edgarReader.termsTocService")}</a>
        <a href="#contact">{t("apps.edgarReader.termsTocContact")}</a>
      </nav>
      <div className="prose">
        <h2 id="seller">{t("apps.edgarReader.termsH1")}</h2>
        <p>{t("apps.edgarReader.termsH1P1")}</p>
        <h2 id="price">{t("apps.edgarReader.termsH2")}</h2>
        <p>{t("apps.edgarReader.termsH2P1")}</p>
        <p>{t("apps.edgarReader.termsH2P2")}</p>
        <h2 id="cancel">{t("apps.edgarReader.termsH3")}</h2>
        <p>{t("apps.edgarReader.termsH3P1")}</p>
        <p>{t("apps.edgarReader.termsH3P2")}</p>
        <h2 id="withdrawal">{t("apps.edgarReader.termsH4")}</h2>
        <p>
          {renderRich(t("apps.edgarReader.termsH4P1"), {
            withdrawEmail: (c) => (
              <a href={`mailto:${supportEmail}?subject=Edgar%20Reader%20Sync%20withdrawal`}>
                {c}
              </a>
            ),
          })}
        </p>
        <p>{t("apps.edgarReader.termsH4P2")}</p>
        <h2 id="refunds">{t("apps.edgarReader.termsH5")}</h2>
        <p>{t("apps.edgarReader.termsH5P1")}</p>
        <p>
          {renderRich(t("apps.edgarReader.termsH5P2"), {
            appleRefund: (c) => (
              <a href="https://reportaproblem.apple.com">{c}</a>
            ),
            googleRefund: (c) => (
              <a href="https://play.google.com/store/account">{c}</a>
            ),
          })}
        </p>
        <h2 id="service">{t("apps.edgarReader.termsH6")}</h2>
        <p>
          {renderRich(t("apps.edgarReader.termsH6P1"), {
            privacy: (c) => <Link href="/edgar-reader/privacy#sync">{c}</Link>,
          })}
        </p>
        <p>{t("apps.edgarReader.termsH6P2")}</p>
        <h2 id="contact">{t("apps.edgarReader.termsH7")}</h2>
        <p>
          {renderRich(t("apps.edgarReader.termsH7P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=Edgar%20Reader%20Sync`}>
                {c}
              </a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
