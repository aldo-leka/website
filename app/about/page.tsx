import { pageMetadata } from "@/lib/site-pages";
import Link from "next/link";
import { Arrow, Asterisk } from "@/components/Marks";
import { StructuredData } from "@/components/StructuredData";
import { profileIdentity } from "@/lib/site-identity";
export const metadata = pageMetadata("about");
export default function AboutPage() {
  return (
    <div className="reading-page wrap">
      <StructuredData data={profileIdentity} />
      <h1>
        Hey there! I am <span className="underlined">Aldo</span>
      </h1>
      <div className="prose">
        <p>I am an ex-software engineer turned value investor.</p>
        <p>
          I like spending my days building useful apps that improve my life and
          hopefully that of others.
        </p>
        <p>
          Currently, I am building a calorie tracker app to help me lose weight.
          I am fine-tuning it with the help of Claude like I did for other
          projects that I built.
        </p>
        <p>
          At the same time, I like to go through reports of public companies to
          try and find mispriced bets like my idol Warren Buffett used to do. I
          like calculating the value of companies and having an idea for their
          future. Simultaneously, I like being up-to-date with the world of
          business, politics, macro etc. The goal is intellectual fulfillment
          and why not: to make some money at the same time.
        </p>
        <div className="note-box">
          <Asterisk />
          <p>
            I am open to remote work in software projects so don’t hesitate to
            contact me.
          </p>
        </div>
      </div>
      <div className="link-row">
        <Link href="/contact" className="text-link">
          Let’s talk <Arrow diagonal />
        </Link>
        <a href="https://www.linkedin.com/in/aldo-leka/" className="text-link">
          LinkedIn <Arrow diagonal />
        </a>
        <a href="https://github.com/aldo-leka" className="text-link">
          GitHub <Arrow diagonal />
        </a>
      </div>
    </div>
  );
}
