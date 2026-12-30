import { Film } from "./Film";
import { Arrow } from "./Marks";

export type StoreLinkLabels = {
  comingSoon: string;
  viewOnAppStore: string;
  getOnGooglePlay: string;
};

const defaultLabels: StoreLinkLabels = {
  comingSoon: "Coming to the App Store",
  viewOnAppStore: "View on the App Store",
  getOnGooglePlay: "Get it on Google Play",
};

export function StoreLink({
  url,
  playUrl,
  labels = defaultLabels,
}: {
  url: string | null;
  playUrl?: string | null;
  labels?: StoreLinkLabels;
}) {
  if (!url) {
    const soon = (
      <p className="store-soon">
        <span aria-hidden="true" className="status-dot" />
        {labels.comingSoon}
      </p>
    );
    if (!playUrl) return soon;
    return (
      <div className="store-links">
        <a className="button store-link" href={playUrl}>
          <Film />
          {labels.getOnGooglePlay} <Arrow diagonal />
        </a>
        {soon}
      </div>
    );
  }
  const appStore = (
    <a className="button store-link" href={url}>
      <Film />
      {labels.viewOnAppStore} <Arrow diagonal />
    </a>
  );
  if (!playUrl) return appStore;
  return (
    <div className="store-links">
      {appStore}
      <a className="button store-link" href={playUrl}>
        <Film />
        {labels.getOnGooglePlay} <Arrow diagonal />
      </a>
    </div>
  );
}
