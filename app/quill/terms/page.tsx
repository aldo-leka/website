import Link from "next/link";
import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("quill-terms");
}

export default async function QuillTermsPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.quill.termsEyebrow")}</p>
      <h1>
        {renderRich(t("apps.quill.termsTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.quill.termsEffective")}</p>
      <LegalTranslationNote
        locale={locale}
        text={t("common.legalTranslationNote")}
      />
      <div className="policy-intro prose">
        <p>{t("apps.quill.termsIntro")}</p>
      </div>
      <nav className="policy-toc" aria-label={t("common.termsUseTocLabel")}>
        <a href="#provider">{t("apps.quill.termsTocProvider")}</a>
        <a href="#subscription">{t("apps.quill.termsTocSub")}</a>
        <a href="#cancel">{t("apps.quill.termsTocCancel")}</a>
        <a href="#refunds">{t("apps.quill.termsTocRefunds")}</a>
        <a href="#medical">{t("apps.quill.termsTocMedical")}</a>
        <a href="#use">{t("apps.quill.termsTocUse")}</a>
        <a href="#contact">{t("apps.quill.termsTocLaw")}</a>
      </nav>
      <div className="prose">
        <h2 id="provider">{t("apps.quill.termsH1")}</h2>
        <p>{t("apps.quill.termsH1P1")}</p>
        <h2 id="subscription">{t("apps.quill.termsH2")}</h2>
        <p>{t("apps.quill.termsH2P1")}</p>
        <p>{t("apps.quill.termsH2P2")}</p>
        <h2 id="cancel">{t("apps.quill.termsH3")}</h2>
        <p>{t("apps.quill.termsH3P1")}</p>
        <p>{t("apps.quill.termsH3P2")}</p>
        <h2 id="refunds">{t("apps.quill.termsH4")}</h2>
        <p>
          {renderRich(t("apps.quill.termsH4P1"), {
            appleRefund: (c) => (
              <a href="https://reportaproblem.apple.com/">{c}</a>
            ),
            googleRefund: (c) => (
              <a href="https://support.google.com/googleplay/answer/2479637">
                {c}
              </a>
            ),
          })}
        </p>
        <h2 id="medical">{t("apps.quill.termsH5")}</h2>
        <p>{t("apps.quill.termsH5P1")}</p>
        <h2 id="use">{t("apps.quill.termsH6")}</h2>
        <p>{t("apps.quill.termsH6P1")}</p>
        <p>
          {renderRich(t("apps.quill.termsH6P2"), {
            privacy: (c) => <Link href="/quill/privacy">{c}</Link>,
          })}
        </p>
        <h2 id="contact">{t("apps.quill.termsH7")}</h2>
        <p>
          {renderRich(t("apps.quill.termsH7P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=Quill%20terms`}>{c}</a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
