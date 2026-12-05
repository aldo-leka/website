import { supportEmail } from "@/lib/apps";
import { pageMetadata } from "@/lib/site-pages";

export const metadata = pageMetadata("edgar-reader-privacy");

export default function PrivacyPage() {
  return (
    <div className="reading-page wrap">
      <p className="eyebrow">Edgar Reader · Privacy policy</p>
      <h1>
        Nothing collected.
        <br />
        <span className="underlined">Nothing to tell.</span>
      </h1>
      <p className="effective-date">Effective 5 December 2026</p>
      <div className="policy-intro prose">
        <p>
          Edgar Reader collects no data. There is no account, no analytics, no
          ads and no tracking, and the app has no server of its own. It talks
          only to the SEC’s public EDGAR website, and the filings you open stay
          on your iPhone or iPad.
        </p>
      </div>
      <nav className="policy-toc" aria-label="Privacy policy sections">
        <a href="#sec">Talking to sec.gov</a>
        <a href="#device">On your device</a>
        <a href="#links">Links, mail and ratings</a>
        <a href="#choices">Your choices</a>
        <a href="#contact">Contact</a>
      </nav>
      <div className="prose">
        <p>
          This policy applies to the Edgar Reader: SEC 10-K Filings app for
          iPhone and iPad, provided by Aldo Leka, based in the Netherlands.
          Contact: <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.
          Edgar Reader is not affiliated with the U.S. Securities and Exchange
          Commission.
        </p>
        <h2 id="sec">Talking to sec.gov</h2>
        <p>
          To show companies and their filings, Edgar Reader downloads public
          files straight from sec.gov, www.sec.gov and data.sec.gov: the
          SEC’s list of company tickers, a company’s list of filings, and the
          filings you open with their pictures. Every request names the app
          (“EdgarReader/1.0”) and its support address, as the SEC asks of
          programs that use EDGAR. Nothing about you is added to these
          requests.
        </p>
        <p>
          Like any website, the SEC’s servers see the normal details of a web
          request, such as your IP address and which public file was asked
          for. The SEC handles that under its own{" "}
          <a href="https://www.sec.gov/about/privacy-information">privacy policy</a>. Nothing
          goes to us.
        </p>
        <h2 id="device">What stays on your device</h2>
        <p>
          Edgar Reader keeps the SEC’s company list, your favourite and recent
          companies, the filings you have opened (so they read offline), your
          place and bookmarks in each, and your reading settings such as text
          size, theme and whether prices are hidden. It also counts the
          filings you open and the day you first used it, only to decide when
          to ask once for an App Store rating.
        </p>
        <p>
          This stays in the app’s storage on your device and is never sent to
          us. Your device’s own backups may include it, depending on your
          Apple settings. Deleting the app deletes it.
        </p>
        <h2 id="links">Links, mail and ratings</h2>
        <p>
          Links in a filing that lead outside the SEC open in Safari only when
          you tap them. “Send feedback” opens your mail app with our address;
          we only see what you choose to send. The rating prompt is Apple’s,
          shown at most once; Apple handles ratings and reviews under its own{" "}
          <a href="https://www.apple.com/legal/privacy/">privacy policy</a>.
        </p>
        <h2 id="choices">Your choices</h2>
        <ul>
          <li>
            Remove a saved filing by swiping it in the Library, or all of them
            in Settings.
          </li>
          <li>Clear your recent companies on the Companies screen.</li>
          <li>Delete the app to remove everything it keeps.</li>
        </ul>
        <p>
          If you write to us, we use your email address and message only to
          answer you, and keep the correspondence only as long as needed for
          that.
        </p>
        <h2 id="contact">Contact and policy updates</h2>
        <p>
          For privacy questions, email{" "}
          <a href={`mailto:${supportEmail}?subject=Edgar%20Reader%20privacy`}>
            {supportEmail}
          </a>{" "}
          with “Edgar Reader privacy” in the subject. We update this page when
          the app changes and show the effective date above.
        </p>
      </div>
    </div>
  );
}
