import Link from "next/link";
import { Film } from "@/components/Film";
import { renderRich } from "@/components/RichText";
import { getI18n } from "@/lib/i18n-server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="reading-page cork-reading-page wrap">
      <article className="cork-sheet is-flat">
        <Film />
        <p className="eyebrow">{t("notFound.eyebrow")}</p>
        <h1>{renderRich(t("notFound.title"))}</h1>
        <p className="lead">{t("notFound.lead")}</p>
        <Link className="button" href="/">
          <Film />
          {t("notFound.back")}{" "}
          <span className="arrow-flip" aria-hidden="true">→</span>
        </Link>
      </article>
    </div>
  );
}
