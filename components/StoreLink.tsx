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
    return (
      <p className="store-soon">
        <span aria-hidden="true" className="status-dot" />
        {labels.comingSoon}
      </p>
    );
  }
  const appStore = (
    <a className="button store-link" href={url}>
      {labels.viewOnAppStore} <Arrow diagonal />
    </a>
  );
  if (!playUrl) return appStore;
  return (
    <div className="store-links">
      {appStore}
      <a className="button store-link" href={playUrl}>
        {labels.getOnGooglePlay} <Arrow diagonal />
      </a>
    </div>
  );
}
