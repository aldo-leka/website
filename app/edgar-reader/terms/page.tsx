import Link from "next/link";
import { supportEmail } from "@/lib/apps";
import { pageMetadata } from "@/lib/site-pages";

export const metadata = pageMetadata("edgar-reader-terms");

export default function TermsPage() {
  return (
    <div className="reading-page wrap">
      <p className="eyebrow">Edgar Reader · Terms of sale</p>
      <h1>
        Sync, plainly.
        <br />
        <span className="underlined">Cancel any time.</span>
      </h1>
      <p className="effective-date">Effective 7 December 2026</p>
      <div className="policy-intro prose">
        <p>
          Edgar Reader is free. Edgar Reader Sync is an optional subscription
          that keeps your highlights, notes, drawings, reading places,
          bookmarks and reader settings the same in every Chrome browser where
          you sign in. These terms cover buying it on the web.
        </p>
      </div>
      <nav className="policy-toc" aria-label="Terms of sale sections">
        <a href="#seller">Who sells it</a>
        <a href="#price">Price and renewal</a>
        <a href="#cancel">Cancelling</a>
        <a href="#withdrawal">14 days to change your mind</a>
        <a href="#refunds">Refunds</a>
        <a href="#service">The service</a>
        <a href="#contact">Contact</a>
      </nav>
      <div className="prose">
        <h2 id="seller">Who sells it</h2>
        <p>
          Edgar Reader Sync is sold by Lekasoft, a sole proprietorship of Aldo
          Leka, registered with the Dutch Chamber of Commerce (KvK) under
          number 94041105, Pinksterbloemweg 9, 1508 BM Zaandam, the
          Netherlands. Not by Google, Apple or Stripe. Payments are processed
          by Stripe on its own checkout page; we never see your card details.
        </p>
        <h2 id="price">Price and renewal</h2>
        <p>
          Sync costs €10 a month or €100 a year. Both prices include VAT. Your
          subscription renews automatically at the end of each month or year,
          and the same card is charged, until you cancel. You can switch
          between monthly and yearly under “Manage subscription”; Stripe then
          takes the unused part of your current period into account.
        </p>
        <p>
          Signing in is free. Without a subscription, sync is off and your
          notes stay in your browser.
        </p>
        <h2 id="cancel">Cancelling</h2>
        <p>
          Cancel any time: open the Edgar Reader button in Chrome and choose
          “Manage subscription”, or write to us. Sync keeps working until the
          end of the period you have paid for, and nothing is charged after
          that. When a subscription ends, your synced notes stay on our server
          so you can pick them up again later, and they stay in your browser.
        </p>
        <p>
          Deleting your sync account (“Delete account” in the extension)
          erases your data from our server and stops your subscription at
          once.
        </p>
        <h2 id="withdrawal">14 days to change your mind</h2>
        <p>
          If you live in the European Union, you may withdraw from your
          subscription within 14 days of buying it, without giving a reason.
          Tell us by email at{" "}
          <a href={`mailto:${supportEmail}?subject=Edgar%20Reader%20Sync%20withdrawal`}>
            {supportEmail}
          </a>{" "}
          (a clear statement is enough).
        </p>
        <p>
          When you subscribe you ask us to start the service straight away,
          inside those 14 days. If you then withdraw, we refund what you paid
          minus the part for the days you already had sync. We refund within
          14 days of your message, to the card you paid with.
        </p>
        <h2 id="refunds">Refunds</h2>
        <p>
          After the first 14 days, payments are not refunded: when you cancel,
          sync stays on until the paid period ends. If you were charged by
          mistake, charged twice, or sync does not work for you and we cannot
          fix it, write to us and we will refund you.
        </p>
        <h2 id="service">The service</h2>
        <p>
          Sync needs an internet connection and works while you are signed in.
          We do our best to keep it running, but it may sometimes be
          unavailable, for example during maintenance. Your notes always stay
          in your browser, with or without sync. You can export all your
          synced data at any time with “Export my data”. How we handle your
          data is in the{" "}
          <Link href="/edgar-reader/privacy#sync">privacy policy</Link>.
        </p>
        <p>
          If we change the price, we tell you by email at least 30 days before
          it applies to your next renewal, so you can cancel first. Dutch law
          applies; this does not take away any protection the law of your own
          country gives you as a consumer.
        </p>
        <h2 id="contact">Contact</h2>
        <p>
          Questions about your subscription, cancelling or a refund:{" "}
          <a href={`mailto:${supportEmail}?subject=Edgar%20Reader%20Sync`}>
            {supportEmail}
          </a>
          .
        </p>
      </div>
    </div>
  );
}
