import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("quill-privacy");
}

export default async function QuillPrivacyPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.quill.privacyEyebrow")}</p>
      <h1>
        {renderRich(t("apps.quill.privacyTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.quill.privacyEffective")}</p>
      <LegalTranslationNote
        locale={locale}
        text={t("common.legalTranslationNote")}
      />
      <div className="policy-intro prose">
        <p>{t("apps.quill.privacyIntro")}</p>
      </div>
      <nav className="policy-toc" aria-label={t("common.privacyTocLabel")}>
        <a href="#device">{t("apps.quill.privacyTocDevice")}</a>
        <a href="#ai">{t("apps.quill.privacyTocAi")}</a>
        <a href="#voice">{t("apps.quill.privacyTocVoice")}</a>
        <a href="#barcode">{t("apps.quill.privacyTocBarcode")}</a>
        <a href="#health">{t("apps.quill.privacyTocHealth")}</a>
        <a href="#subscriptions">{t("apps.quill.privacyTocSubs")}</a>
        <a href="#export">{t("apps.quill.privacyTocExport")}</a>
        <a href="#contact">{t("apps.quill.privacyTocContact")}</a>
      </nav>
      <div className="prose">
        <p>
          {renderRich(t("apps.quill.privacyP0"), {
            email: (c) => <a href={`mailto:${supportEmail}`}>{c}</a>,
          })}
        </p>
        <h2 id="device">{t("apps.quill.privacyH1")}</h2>
        <p>
          {renderRich(t("apps.quill.privacyH1P1"), {
            applePrivacy: (c) => (
              <a href="https://www.apple.com/legal/privacy/">{c}</a>
            ),
          })}
        </p>
        <p>
          {renderRich(t("apps.quill.privacyH1P3"), {
            googlePrivacy: (c) => (
              <a href="https://policies.google.com/privacy">{c}</a>
            ),
          })}
        </p>
        <p>{t("apps.quill.privacyH1P2")}</p>
        <h2 id="ai">{t("apps.quill.privacyH2")}</h2>
        <p>{t("apps.quill.privacyH2P1")}</p>
        <p>
          {renderRich(t("apps.quill.privacyH2P2"), {
            anthropicTerms: (c) => (
              <a href="https://www.anthropic.com/legal/commercial-terms">{c}</a>
            ),
            anthropicPrivacy: (c) => (
              <a href="https://www.anthropic.com/legal/privacy">{c}</a>
            ),
          })}
        </p>
        <h2 id="voice">{t("apps.quill.privacyH3")}</h2>
        <p>
          {renderRich(t("apps.quill.privacyH3P1"), {
            googlePrivacy: (c) => (
              <a href="https://policies.google.com/privacy">{c}</a>
            ),
          })}
        </p>
        <h2 id="barcode">{t("apps.quill.privacyH4")}</h2>
        <p>
          {renderRich(t("apps.quill.privacyH4P1"), {
            off: (c) => <a href="https://world.openfoodfacts.org/">{c}</a>,
          })}
        </p>
        <p>{t("apps.quill.privacyH4P3")}</p>
        <p>{t("apps.quill.privacyH4P2")}</p>
        <h2 id="health">{t("apps.quill.privacyH5")}</h2>
        <p>{t("apps.quill.privacyH5P1")}</p>
        <p>{t("apps.quill.privacyH5P2")}</p>
        <p>
          {renderRich(t("apps.quill.privacyH5P3"), {
            hcPolicy: (c) => (
              <a href="https://support.google.com/googleplay/android-developer/answer/12991134">
                {c}
              </a>
            ),
          })}
        </p>
        <h2 id="subscriptions">{t("apps.quill.privacyH6")}</h2>
        <p>{t("apps.quill.privacyH6P1")}</p>
        <p>{t("apps.quill.privacyH6P3")}</p>
        <p>{t("apps.quill.privacyH6P2")}</p>
        <p>{t("apps.quill.privacyH6P4")}</p>
        <h2 id="export">{t("apps.quill.privacyH7")}</h2>
        <ul>
          <li>{t("apps.quill.privacyH7L1")}</li>
          <li>{t("apps.quill.privacyH7L2")}</li>
          <li>{t("apps.quill.privacyH7L3")}</li>
          <li>{t("apps.quill.privacyH7L4")}</li>
          <li>{t("apps.quill.privacyH7L6")}</li>
          <li>{t("apps.quill.privacyH7L5")}</li>
          <li>{t("apps.quill.privacyH7L7")}</li>
        </ul>
        <p>{t("apps.quill.privacyH7P1")}</p>
        <h2 id="contact">{t("apps.quill.privacyH8")}</h2>
        <p>
          {renderRich(t("apps.quill.privacyH8P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=Quill%20privacy`}>{c}</a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
