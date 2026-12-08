import Image from "next/image";
import Link from "next/link";
import { Arrow, FeatureIcon } from "@/components/Marks";
import { Phone } from "@/components/Phone";
import { StoreLink } from "@/components/StoreLink";
import { apps } from "@/lib/apps";
import { AppStats } from "@/components/AppStats";
import { getAppStats } from "@/lib/app-stats-server";
import { pageMetadata } from "@/lib/site-pages";

export const metadata = pageMetadata("edgar-reader");

// The download numbers are read on the server from the daily stats file (cached for ten minutes).
export const dynamic = "force-dynamic";

export default async function EdgarReaderPage() {
  const stats = await getAppStats("edgar-reader");
  const { storeUrl, chromeUrl, playUrl } = apps.edgarReader;
  return (
    <div className="wrap product-page">
      <section className="product-hero">
        <div>
          <p className="eyebrow">For Chrome, Android, iPhone and iPad</p>
          <h1>
            Annual reports,
            <br />
            <span className="underlined">like a book.</span>
          </h1>
          <p className="hero-description">
            Edgar Reader opens a company’s SEC filings as a paged book: turn
            the page, jump to any Item or note, and read the numbers before you
            see the share price.
          </p>
          <div className="product-name">
            <Image
              src="/apps/edgar-reader/icon.png"
              alt="Edgar Reader icon"
              width={66}
              height={66}
            />
            <p>
              <strong>{apps.edgarReader.name}:</strong>{" "}
              {apps.edgarReader.subtitle}
            </p>
          </div>
          <div className="store-links">
            <a className="button store-link" href={chromeUrl}>
              Add to Chrome <Arrow diagonal />
            </a>
            <a className="button store-link" href={playUrl}>
              Get it on Google Play <Arrow diagonal />
            </a>
            {storeUrl && <StoreLink url={storeUrl} />}
          </div>
        </div>
        <div className="product-visual edgar-product-visual butter">
          <Phone app="edgarReader" />
          <span className="handwritten product-note" aria-hidden="true">
            Read it first.
            <br />
            Then the price.
          </span>
        </div>
      </section>
      <section className="feature-section" id="features">
        <h2>The filing, the way you’d read a book.</h2>
        <div className="feature-grid">
          <div>
            <FeatureIcon type="notebook" />
            <div>
              <h3>Pages, contents and search</h3>
              <p>
                10-K, 10-Q, 20-F, 40-F and 8-K filings as pages you swipe.
                Contents with every Item, statement and note, bookmarks, and
                search with page numbers.
              </p>
            </div>
          </div>
          <div>
            <FeatureIcon type="chart" />
            <div>
              <h3>Prices stay covered</h3>
              <p>
                Share prices and market values are hidden until you choose, so
                you can value the business first. Tap a table to see it whole.
              </p>
            </div>
          </div>
          <div>
            <FeatureIcon type="pencil" />
            <div>
              <h3>Your place, kept</h3>
              <p>
                Every filing you open is saved for offline reading, with your
                place and bookmarks. Text size, typeface, margins and four
                themes, two pages side by side on iPad.
              </p>
            </div>
          </div>
        </div>
        <div className="edgar-shots">
          <Phone app="edgarReaderPrices" compact />
          <Phone app="edgarReaderTable" compact />
        </div>
        <p className="fine-print">
          Free. No account, no ads, nothing collected. Filings come from SEC
          EDGAR. Not affiliated with the U.S. Securities and Exchange
          Commission.
        </p>
      </section>
      <AppStats stats={stats} app={{ name: "Edgar Reader", heading: "Readers all over the world.", stores: ["appStore", "googlePlay", "chrome"], appStoreLive: !!apps.edgarReader.storeUrl }} />
      <section className="support-strip">
        <h2>Here when you need a hand.</h2>
        <div className="link-row">
          <Link className="text-link" href="/edgar-reader/support">
            Get support <Arrow diagonal />
          </Link>
          <Link className="text-link" href="/edgar-reader/privacy">
            Read the privacy policy <Arrow diagonal />
          </Link>
        </div>
      </section>
    </div>
  );
}
