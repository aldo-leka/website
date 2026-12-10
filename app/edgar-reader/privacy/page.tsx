import Link from "next/link";
import { supportEmail } from "@/lib/apps";
import { pageMetadata } from "@/lib/site-pages";

export const metadata = pageMetadata("edgar-reader-privacy");

export default function PrivacyPage() {
  return (
    <div className="reading-page wrap">
      <p className="eyebrow">Edgar Reader · Privacy policy</p>
      <h1>
        Nothing collected,
        <br />
        <span className="underlined">unless you sync.</span>
      </h1>
      <p className="effective-date">Effective 7 December 2026</p>
      <div className="policy-intro prose">
        <p>
          Edgar Reader collects no data. There is no analytics, no ads and no
          tracking. The app talks only to the SEC’s public EDGAR website, and
          the filings you open stay on your phone or tablet. The Chrome
          extension works only on www.sec.gov and keeps everything in your
          browser. Only if you turn on the optional, paid Edgar Reader Sync do
          your email address and your own notes go to our server, as described
          under <a href="#sync">Edgar Reader Sync</a>.
        </p>
      </div>
      <nav className="policy-toc" aria-label="Privacy policy sections">
        <a href="#sec">Talking to sec.gov</a>
        <a href="#device">On your device</a>
        <a href="#icloud">iCloud sync</a>
        <a href="#android">On Android</a>
        <a href="#chrome">Chrome extension</a>
        <a href="#sync">Edgar Reader Sync</a>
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
          in the browser’s local extension storage on your computer. The
          extension loads no remote code. Unless you sign in to Edgar Reader
          Sync (below), nothing is sent to us or to anyone else: there is no
          account, and notes leave the browser only when you export them to a
          file yourself. Removing the extension removes what it keeps in the
          browser.
        </p>
        <h2 id="sync">Edgar Reader Sync (optional)</h2>
        <p>
          Edgar Reader works without an account. Edgar Reader Sync is an
          optional subscription that keeps your notes the same in every Chrome
          browser where you sign in; the iPhone, iPad and Android apps will
          join it later. Nothing you do leaves your device unless you sign in
          to it. When you do, we store on our server in Germany (hosted by
          netcup):
        </p>
        <ul>
          <li>
            your email address, to send you sign-in codes and to know which
            data is yours;
          </li>
          <li>
            your highlights, notes, drawings, reading places, bookmarks and
            reader settings, with the ids of the SEC filings they belong to
            (never the filings’ text);
          </li>
          <li>
            a list of your signed-in browsers (a name like “Chrome on macOS”
            and when it was last seen);
          </li>
          <li>
            your subscription’s state: plan, paid until, and Stripe’s customer
            and subscription ids.
          </li>
        </ul>
        <p>
          Sign-in codes and session tokens are stored only in hashed form;
          unused codes are deleted after two days. To stop abuse, the IP
          address of a sign-in request is kept for two days. Our server’s log
          records the time, kind and result of each request with your email
          address partly masked, never its content; the log is overwritten as
          it fills up. Daily backups of the database are kept for 14 days.
        </p>
        <p>
          We use these services, each only for its part: Cloudflare carries
          the connection to our server (it sees your IP address, like any web
          request); Amazon Web Services (Amazon SES, in Frankfurt) sends the
          sign-in emails; Stripe takes your payment on its own pages under its{" "}
          <a href="https://stripe.com/privacy">privacy policy</a>, and we never
          see your card. We use your data only to sync your notes and to run
          your subscription: no advertising, no analytics, no tracking,
          nothing sold.
        </p>
        <p>
          If your subscription ends, sync stops and your data stays, so you
          can pick it up again. You can export everything at any time (“Export
          my data” in the extension) or delete your account (“Delete account”),
          which erases your email address and all your synced data from our
          server at once, stops a subscription bought on our website and
          deletes your customer record at Stripe; copies in our backups are
          gone within 14 days. Stripe keeps its own payment records as the law
          requires. The controller is Lekasoft (sole proprietorship), KvK
          94041105, Zaandam, the Netherlands. Prices and cancelling are in the{" "}
          <Link href="/edgar-reader/terms">terms of sale</Link>.
        </p>
        <h2 id="delete-account">Delete your Edgar Reader Sync account</h2>
        <p>
          You can delete your Edgar Reader Sync account and everything synced
          to it yourself, at any time:
        </p>
        <ul>
          <li>
            In the Android app, or on iPhone and iPad: Settings, Sync across
            devices, Delete account.
          </li>
          <li>
            In Chrome: click the Edgar Reader button in the toolbar, then
            Delete account.
          </li>
          <li>
            Without the app: write to{" "}
            <a href={`mailto:${supportEmail}?subject=Delete%20my%20Edgar%20Reader%20Sync%20account`}>
              {supportEmail}
            </a>{" "}
            from the email address of the account and we delete it for you.
          </li>
        </ul>
        <p>
          Deleting the account erases your email address and all synced data
          (notes, highlights, drawings, reading places, your list of filings
          and your devices) from our server at once; copies in our backups are
          gone within 14 days. Payment records are kept by Stripe, Apple or
          Google as the law requires. What is on your own devices stays there
          until you delete the app.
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
          <li>
            Export or delete your Edgar Reader Sync account in the app
            (Settings, Sync across devices) or from the extension’s button in
            Chrome.
          </li>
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
