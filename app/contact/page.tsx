import { Arrow, Squiggle } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { contactEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("contact");
}

export default async function ContactPage() {
  const { t } = await getI18n();
  return (
    <div className="reading-page cork-reading-page wrap contact-page">
      <h1 className="cork-page-title">
        {renderRich(t("contact.title"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <article className="cork-sheet is-memo">
        <span className="jr-tape jr-tape-left" aria-hidden="true" />
        <span className="jr-tape jr-tape-right" aria-hidden="true" />
        <p className="lead">{t("contact.lead")}</p>
        <a className="email-link" href={`mailto:${contactEmail}`}>
          {contactEmail} <Arrow diagonal />
        </a>
        <div className="prose">
          <p>
            {renderRich(t("contact.body"), {
              linkedin: (c) => (
                <a href="https://www.linkedin.com/in/aldo-leka/">{c}</a>
              ),
              github: (c) => <a href="https://github.com/aldo-leka">{c}</a>,
            })}
          </p>
        </div>
      </article>
      <div className="cork-sticky is-peach">
        <span className="cork-pin-tape" aria-hidden="true" />
        <Squiggle />
        <div>
          <h2>{t("contact.noteTitle")}</h2>
          <p>{t("contact.noteBody")}</p>
        </div>
      </div>
    </div>
  );
}
