import { Arrow } from "./Marks";
export function StoreLink({
  url,
  playUrl,
}: {
  url: string | null;
  playUrl?: string | null;
}) {
  if (!url) {
    return (
      <p className="store-soon">
        <span aria-hidden="true" className="status-dot" />
        Coming to the App Store
      </p>
    );
  }
  const appStore = (
    <a className="button store-link" href={url}>
      View on the App Store <Arrow diagonal />
    </a>
  );
  if (!playUrl) return appStore;
  return (
    <div className="store-links">
      {appStore}
      <a className="button store-link" href={playUrl}>
        Get it on Google Play <Arrow diagonal />
      </a>
    </div>
  );
}
