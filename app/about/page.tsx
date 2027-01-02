import Link from "next/link";
import { ActivityGraph } from "@/components/ActivityGraph";
import { Film } from "@/components/Film";
import { Arrow, Asterisk } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { StructuredData } from "@/components/StructuredData";
import { getActivity } from "@/lib/activity-server";
import { contactEmail } from "@/lib/apps";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";
import { languagePath } from "@/lib/language-pages";
import { githubUrl, profileIdentity } from "@/lib/site-identity";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("about");
}

export default async function AboutPage() {
  const [{ intl, locale, t }, activity] = await Promise.all([getI18n(), getActivity()]);
  return (
    <div className="reading-page cork-reading-page wrap">
      <StructuredData data={profileIdentity} />
      <h1 className="cork-page-title">
        {renderRich(t("about.title"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <article className="cork-sheet is-letter">
        <Film />
        <div className="prose">
          <p>{t("about.p1")}</p>
          <p>{t("about.p2")}</p>
          <p>
            {renderRich(t("about.p3"), {
              quill: (c) => <Link href={languagePath(locale, "/quill")}>{c}</Link>,
            })}
          </p>
          <p>{t("about.p4")}</p>
        </div>
        {activity ? <ActivityGraph days={activity} href={githubUrl} intl={intl} t={t} /> : null}
        <div className="link-row cork-sheet-links">
          <a href={`mailto:${contactEmail}`} className="text-link">
            {t("about.letsTalk")} <Arrow diagonal />
          </a>
          <a href="https://www.linkedin.com/in/aldo-leka/" className="text-link">
            LinkedIn <Arrow diagonal />
          </a>
        </div>
      </article>
      <div className="cork-sticky is-butter">
        <Film />
        <Asterisk />
        <p>{t("about.note")}</p>
      </div>
    </div>
  );
}
