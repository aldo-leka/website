import Link from "next/link";
import { Film } from "@/components/Film";
import { Arrow } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { supportEmail } from "@/lib/apps";
import { faqItems } from "@/lib/i18n-helpers";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("night-show-support");
}

export default async function SupportPage() {
  const { t } = await getI18n();
  const questions = faqItems(t, "apps.nightShow", 13);
  return (
    <div className="reading-page wrap">
      <p className="eyebrow">{t("apps.nightShow.supportEyebrow")}</p>
      <h1>
        {renderRich(t("apps.nightShow.supportTitle"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <p className="lead">{t("apps.nightShow.supportLead")}</p>
      <div className="support-contact peach">
        <Film />
        <div>
          <h2>{t("common.cantFindHeading")}</h2>
          <p>{t("apps.nightShow.supportCardBody")}</p>
        </div>
        <a
          className="text-link"
          href={`mailto:${supportEmail}?subject=Night%20Show%20support`}
        >
          {t("common.emailAldo")} <Arrow diagonal />
        </a>
        <p className="fine-print">{supportEmail}</p>
      </div>
      <div className="faq-list">
        <Film />
        {questions.map(({ key, title, body }) => (
          <details key={key}>
            <summary>
              {title}
              <span aria-hidden="true">+</span>
            </summary>
            <div className="faq-answer">
              <p>{body}</p>
            </div>
          </details>
        ))}
      </div>
      <p className="prose">
        {renderRich(t("apps.nightShow.supportFooter"), {
          privacy: (c) => <Link href="/night-show/privacy">{c}</Link>,
        })}
      </p>
    </div>
  );
}
