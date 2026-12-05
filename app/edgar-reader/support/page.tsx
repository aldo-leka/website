import Link from "next/link";
import { Arrow } from "@/components/Marks";
import { supportEmail } from "@/lib/apps";
import { pageMetadata } from "@/lib/site-pages";

export const metadata = pageMetadata("edgar-reader-support");

const questions = [
  {
    title: "How do I find a company?",
    body: "On the Companies tab, type a ticker (MASS), part of a name (908 Devices) or a CIK number. The list is the SEC’s own list of companies with tickers; Edgar Reader keeps it on your device and refreshes it once a week. Star a company to keep it under Favourites.",
  },
  {
    title: "Which filings are there?",
    body: "Annual shows a company’s annual reports: 10-K, or 20-F and 40-F for foreign companies. Quarterly shows 10-Qs, and All shows every filing, 8-Ks included, newest first. Older filings load as you scroll down.",
  },
  {
    title: "How do I turn pages and get around?",
    body: "Swipe or tap the edges of the page to turn it, and tap the middle to show or hide the bars. The contents button lists every Part, Item, financial statement and note with its page, and lets you go to a page number. Search finds a word with its page and section.",
  },
  {
    title: "Why are some numbers blurred?",
    body: "Edgar Reader hides share prices, market values and figures based on the price, so you can value the business before you see what the market says. Tap a covered figure three times to show just that one, or switch Prices to Shown under Aa or in Settings.",
  },
  {
    title: "A table is too small or cut off. What can I do?",
    body: "Tap the table to open it full screen. There you can pinch to zoom and move around, and every figure stays on one line.",
  },
  {
    title: "Can I read without a connection?",
    body: "Yes. Every filing you open is saved in the Library with its pictures, your place and your bookmarks, and opens without a connection. Swipe a filing in the Library to remove it, or remove all of them in Settings.",
  },
  {
    title: "Can I change how it looks?",
    body: "Tap Aa in the reader for text size, serif or sans, line spacing, margins, justified text and four themes (white, sepia, grey and dark). On iPad, turn it sideways to read two pages side by side.",
  },
  {
    title: "A filing doesn’t open or looks wrong.",
    body: "Edgar Reader opens each filing’s main document. Very old filings (before about 2001) are plain text, and some 40-F main documents are only a cover page with the annual report in an exhibit. If a download fails, check your connection and try again; the SEC sometimes asks programs to slow down for a moment. If it still looks wrong, send us the company and the filing.",
  },
];

export default function SupportPage() {
  return (
    <div className="reading-page wrap">
      <p className="eyebrow">Edgar Reader · Help & contact</p>
      <h1>
        A hand with <span className="underlined">your reading.</span>
      </h1>
      <p className="lead">Quick answers for reading filings in Edgar Reader.</p>
      <div className="support-contact butter">
        <div>
          <h2>Can’t find what you need?</h2>
          <p>
            Tell me what happened, the company and filing, your app version
            and your iPhone’s or iPad’s iOS version.
          </p>
        </div>
        <a
          className="text-link"
          href={`mailto:${supportEmail}?subject=Edgar%20Reader%20support`}
        >
          Email Aldo <Arrow diagonal />
        </a>
        <p className="fine-print">{supportEmail}</p>
      </div>
      <div className="faq-list">
        {questions.map(({ title, body }) => (
          <details key={title}>
            <summary>
              {title}
              <span aria-hidden="true">+</span>
            </summary>
            <div className="faq-answer">
              <p>{body}</p>
            </div>
          </details>
        ))}
      </div>
      <p className="prose">
        Edgar Reader is not affiliated with the U.S. Securities and Exchange
        Commission; filings come from SEC EDGAR. For what the app keeps on
        your device, read the{" "}
        <Link href="/edgar-reader/privacy">privacy policy</Link>.
      </p>
    </div>
  );
}
