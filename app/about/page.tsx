import Link from "next/link";
import { Arrow, Asterisk } from "@/components/Marks";
import { renderRich } from "@/components/RichText";
import { StructuredData } from "@/components/StructuredData";
import { getI18n, localizedPageMetadata } from "@/lib/i18n-server";
import { profileIdentity } from "@/lib/site-identity";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return localizedPageMetadata("about");
}

export default async function AboutPage() {
  const { t } = await getI18n();
  return (
    <div className="reading-page cork-reading-page wrap">
      <StructuredData data={profileIdentity} />
      <h1 className="cork-page-title">
        {renderRich(t("about.title"), {
          u: (c) => <span className="underlined">{c}</span>,
        })}
      </h1>
      <article className="cork-sheet is-letter">
        <span className="jr-tape jr-tape-left" aria-hidden="true" />
        <span className="jr-tape jr-tape-right" aria-hidden="true" />
        <div className="prose">
          <p>{t("about.p1")}</p>
          <p>{t("about.p2")}</p>
          <p>
            {renderRich(t("about.p3"), {
              quill: (c) => <Link href="/quill">{c}</Link>,
            })}
          </p>
          <p>{t("about.p4")}</p>
        </div>
        <div className="link-row cork-sheet-links">
          <Link href="/contact" className="text-link">
            {t("about.letsTalk")} <Arrow diagonal />
          </Link>
          <a href="https://www.linkedin.com/in/aldo-leka/" className="text-link">
            LinkedIn <Arrow diagonal />
          </a>
          <a href="https://github.com/aldo-leka" className="text-link">
            GitHub <Arrow diagonal />
          </a>
        </div>
      </article>
      <div className="cork-sticky is-butter">
        <span className="cork-pin-tape" aria-hidden="true" />
        <Asterisk />
        <p>{t("about.note")}</p>
      </div>
    </div>
  );
}
