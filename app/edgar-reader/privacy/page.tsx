import Link from "next/link";
import { Film } from "@/components/Film";
import { LegalTranslationNote, renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("edgar-reader-privacy");
}

export default async function PrivacyPage() {
  const { locale, t } = await getI18n();
  return (
    <div className="reading-page wrap">
      <Film />
      <p className="eyebrow">{t("apps.edgarReader.privacyEyebrow")}</p>
      <h1>
        {renderRich(t("apps.edgarReader.privacyTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="effective-date">{t("apps.edgarReader.privacyEffective")}</p>
      <LegalTranslationNote locale={locale} text={t("common.legalTranslationNote")} />
      <div className="policy-intro prose">
        <p>
          {renderRich(t("apps.edgarReader.privacyIntro"), {
            syncLink: (c) => <a href="#sync">{c}</a>,
          })}
        </p>
      </div>
      <nav className="policy-toc" aria-label={t("common.privacyTocLabel")}>
        <a href="#sec">{t("apps.edgarReader.privacyTocSec")}</a>
        <a href="#device">{t("apps.edgarReader.privacyTocDevice")}</a>
        <a href="#icloud">{t("apps.edgarReader.privacyTocIcloud")}</a>
        <a href="#android">{t("apps.edgarReader.privacyTocAndroid")}</a>
        <a href="#chrome">{t("apps.edgarReader.privacyTocChrome")}</a>
        <a href="#sync">{t("apps.edgarReader.privacyTocSync")}</a>
        <a href="#links">{t("apps.edgarReader.privacyTocLinks")}</a>
        <a href="#choices">{t("apps.edgarReader.privacyTocChoices")}</a>
        <a href="#contact">{t("apps.edgarReader.privacyTocContact")}</a>
      </nav>
      <div className="prose">
        <p>
          {renderRich(t("apps.edgarReader.privacyP0"), {
            email: (c) => <a href={`mailto:${supportEmail}`}>{c}</a>,
          })}
        </p>
        <h2 id="sec">{t("apps.edgarReader.privacyH1")}</h2>
        <p>{t("apps.edgarReader.privacyH1P1")}</p>
        <p>
          {renderRich(t("apps.edgarReader.privacyH1P2"), {
            secPrivacy: (c) => (
              <a href="https://www.sec.gov/about/privacy-information">{c}</a>
            ),
          })}
        </p>
        <p>{t("apps.edgarReader.privacyH1P3")}</p>
        <h2 id="device">{t("apps.edgarReader.privacyH2")}</h2>
        <p>{t("apps.edgarReader.privacyH2P1")}</p>
        <p>
          {renderRich(t("apps.edgarReader.privacyH2P2"), {
            syncLink: (c) => <a href="#sync">{c}</a>,
          })}
        </p>
        <h2 id="icloud">{t("apps.edgarReader.privacyH3")}</h2>
        <p>
          {renderRich(t("apps.edgarReader.privacyH3P1"), {
            applePrivacy: (c) => (
              <a href="https://www.apple.com/legal/privacy/">{c}</a>
            ),
          })}
        </p>
        <h2 id="android">{t("apps.edgarReader.privacyH4")}</h2>
        <p>
          {renderRich(t("apps.edgarReader.privacyH4P1"), {
            googlePrivacy: (c) => (
              <a href="https://policies.google.com/privacy">{c}</a>
            ),
          })}
        </p>
        <h2 id="chrome">{t("apps.edgarReader.privacyH5")}</h2>
        <p>{t("apps.edgarReader.privacyH5P1")}</p>
        <h2 id="sync">{t("apps.edgarReader.privacyH6")}</h2>
        <p>{t("apps.edgarReader.privacyH6P1")}</p>
        <ul>
          <li>{t("apps.edgarReader.privacyH6L1")}</li>
          <li>{t("apps.edgarReader.privacyH6L2")}</li>
          <li>{t("apps.edgarReader.privacyH6L3")}</li>
          <li>{t("apps.edgarReader.privacyH6L4")}</li>
        </ul>
        <p>{t("apps.edgarReader.privacyH6P2")}</p>
        <p>
          {renderRich(t("apps.edgarReader.privacyH6P3"), {
            stripePrivacy: (c) => <a href="https://stripe.com/privacy">{c}</a>,
          })}
        </p>
        <p>
          {renderRich(t("apps.edgarReader.privacyH6P4"), {
            terms: (c) => <Link href="/edgar-reader/terms">{c}</Link>,
          })}
        </p>
        <h2 id="delete-account">{t("apps.edgarReader.privacyH7")}</h2>
        <p>{t("apps.edgarReader.privacyH7P1")}</p>
        <ul>
          <li>{t("apps.edgarReader.privacyH7L1")}</li>
          <li>{t("apps.edgarReader.privacyH7L2")}</li>
          <li>
            {renderRich(t("apps.edgarReader.privacyH7L3"), {
              deleteEmail: (c) => (
                <a href={`mailto:${supportEmail}?subject=Delete%20my%20Edgar%20Reader%20Sync%20account`}>
                  {c}
                </a>
              ),
            })}
          </li>
        </ul>
        <p>{t("apps.edgarReader.privacyH7P2")}</p>
        <h2 id="links">{t("apps.edgarReader.privacyH8")}</h2>
        <p>
          {renderRich(t("apps.edgarReader.privacyH8P1"), {
            applePrivacy: (c) => (
              <a href="https://www.apple.com/legal/privacy/">{c}</a>
            ),
          })}
        </p>
        <h2 id="choices">{t("apps.edgarReader.privacyH9")}</h2>
        <ul>
          <li>{t("apps.edgarReader.privacyH9L1")}</li>
          <li>{t("apps.edgarReader.privacyH9L2")}</li>
          <li>{t("apps.edgarReader.privacyH9L3")}</li>
          <li>{t("apps.edgarReader.privacyH9L4")}</li>
          <li>{t("apps.edgarReader.privacyH9L5")}</li>
        </ul>
        <p>{t("apps.edgarReader.privacyH9P1")}</p>
        <h2 id="contact">{t("apps.edgarReader.privacyH10")}</h2>
        <p>
          {renderRich(t("apps.edgarReader.privacyH10P1"), {
            email: (c) => (
              <a href={`mailto:${supportEmail}?subject=Edgar%20Reader%20privacy`}>
                {c}
              </a>
            ),
          })}
        </p>
      </div>
    </div>
  );
}
