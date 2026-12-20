import Image from "next/image";
import Link from "next/link";
import { Arrow } from "@/components/Marks";
import { Phone } from "@/components/Phone";
import type { JimmyLabCard } from "@/lib/jimmy-lab";

export function LabCardArt({ card, compact = false }: { card: JimmyLabCard; compact?: boolean }) {
  const inner =
    card.kind === "phone" && card.phoneApp && card.iconSrc ? (
      <div className="lab-art-phone">
        <Phone compact app={card.phoneApp} />
        <Image
          className="card-app-icon"
          src={card.iconSrc}
          width={compact ? 56 : 74}
          height={compact ? 56 : 74}
          alt=""
          sizes="74px"
        />
      </div>
    ) : card.kind === "icon" && card.iconSrc ? (
      <div className="lab-art-icon">
        <Image src={card.iconSrc} alt="" width={180} height={180} sizes="180px" />
      </div>
    ) : card.tileSrc ? (
      <div className="lab-art-tile">
        <Image
          src={card.tileSrc}
          alt=""
          width={640}
          height={640}
          className="tile-illustration"
          unoptimized={card.tileSrc.endsWith(".svg")}
          sizes="(max-width: 760px) 90vw, 36vw"
        />
      </div>
    ) : null;

  if (card.external) {
    return (
      <a className="lab-art-link" href={card.href} tabIndex={-1} aria-hidden="true">
        {inner}
      </a>
    );
  }
  return (
    <Link className="lab-art-link" href={card.href} tabIndex={-1} aria-hidden="true">
      {inner}
    </Link>
  );
}

export function LabCardAction({ card }: { card: JimmyLabCard }) {
  return (
    <div className="lab-card-action">
      {card.external ? (
        <a className="text-link" href={card.href}>
          <span className="link-label">{card.linkLabel}</span> <Arrow diagonal />
        </a>
      ) : (
        <Link className="text-link" href={card.href}>
          <span className="link-label">{card.linkLabel}</span> <Arrow diagonal />
        </Link>
      )}
      {card.statText ? (
        card.statHref ? (
          <Link className="app-count" href={card.statHref}>
            <strong>{card.statText}</strong>
          </Link>
        ) : (
          <span className="app-count">
            <strong>{card.statText}</strong>
          </span>
        )
      ) : null}
    </div>
  );
}
