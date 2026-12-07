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
      <p className="effective-date">Effective 7 December 2026</p>
      <div className="policy-intro prose">
        <p>
          Edgar Reader collects no data. There is no account, no analytics, no
          ads and no tracking, and the app has no server of its own. It talks
          only to the SEC’s public EDGAR website, and the filings you open stay
          on your phone or tablet. The Chrome extension works only on
          www.sec.gov and keeps everything in your browser.
        </p>
      </div>
      <nav className="policy-toc" aria-label="Privacy policy sections">
        <a href="#sec">Talking to sec.gov</a>
        <a href="#device">On your device</a>
        <a href="#icloud">iCloud sync</a>
        <a href="#android">On Android</a>
        <a href="#chrome">Chrome extension</a>
        <a href="#links">Links, mail and ratings</a>
        <a href="#choices">Your choices</a>
        <a href="#contact">Contact</a>
      </nav>
      <div className="prose">
        <p>
          This policy applies to the Edgar Reader: SEC 10-K Filings app for
          iPhone, iPad and Android and to the Edgar Reader extension for Chrome, provided
          by Aldo Leka (Lekasoft), based in the Netherlands.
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
          place and bookmarks in each, the highlights, notes and drawings you
          make in them, and your reading settings such as text size, theme
          and whether prices are hidden. On iPhone and iPad it
          also counts the filings you open and the day you first used it, only
          to decide when to ask once for an App Store rating.
        </p>
        <p>
          This stays in the app’s storage on your device and is never sent to
          us. Your device’s own backups may include it, depending on your
          Apple or Google settings. Deleting the app deletes it.
        </p>
        <h2 id="icloud">iCloud sync</h2>
        <p>
          If iCloud is on for Edgar Reader, the app keeps your highlights,
          notes, drawings, bookmarks, reading places, favourites and the list
          of filings in your library in your own iCloud account, so your
          iPhone and iPad show the same. Apple stores this for you under its
          own{" "}
          <a href="https://www.apple.com/legal/privacy/">privacy policy</a>; we
          have no access to it and no copy of it. The filings themselves are
          not synced. You can switch this off in the app under Settings, Notes,
          or in your device’s iCloud settings; everything then stays on the
          device.
        </p>
        <h2 id="android">On Android</h2>
        <p>
          The Android app works like the iPhone app and keeps everything in
          its own storage on your device. It has no iCloud sync and no rating
          prompt. Your notes leave the device only when you export or share
          them yourself (Settings, Notes). If Android backup is on for your
          Google account, Android may include the app’s settings, library
          list, reading places, bookmarks and notes in that backup; the
          downloaded filings are left out. Google stores this under its own{" "}
          <a href="https://policies.google.com/privacy">privacy policy</a>; we
          have no access to it.
        </p>
        <h2 id="chrome">The Chrome extension</h2>
        <p>
          The extension runs only on www.sec.gov. It lays filings out as
          pages, covers share-price figures inside them, and looks a ticker up
          in the SEC’s own public ticker list on the same site. Your settings,
          reading places, bookmarks, highlights, notes and drawings are kept
          in the browser’s local extension storage on your computer. Nothing
          is sent to us or to anyone else, the extension loads no remote code,
          and it has no account. Notes leave the browser only when you export
          them to a file yourself. Removing the extension removes what it
          keeps.
        </p>
        <h2 id="links">Links, mail and ratings</h2>
        <p>
          Links in a filing that lead outside the SEC open in Safari (on
          Android, in your browser) only when you tap them. “Send feedback” opens your mail app with our address;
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
          <li>
            Delete a highlight, note or drawing in the Notes list of a filing.
          </li>
          <li>Delete the app to remove everything it keeps on the device.</li>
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
