import Image from "next/image";
import Link from "next/link";
import { Arrow, FeatureIcon, Asterisk } from "@/components/Marks";
import { ArmrestStats } from "@/components/ArmrestStats";
import { StoreLink } from "@/components/StoreLink";
import { getArmrestStats } from "@/lib/armrest-stats-server";
import { apps } from "@/lib/apps";
import { pageMetadata } from "@/lib/site-pages";

export const metadata = pageMetadata("armrest");
// The download numbers are read on the server from the daily stats file (cached for ten minutes).
export const dynamic = "force-dynamic";

export default async function ArmrestPage() {
  const stats = await getArmrestStats();
  return (
    <div className="wrap product-page">
      <section className="product-hero">
        <div>
          <p className="eyebrow">
            For iPhone and iPad{!apps.armrest.storeUrl && " · Coming soon"}
          </p>
          <h1>
            Any TV.
            <br />
            <span className="underlined">Right from your couch.</span>
          </h1>
          <p className="hero-description">
            A friendly TV remote for iPhone and iPad. Armrest finds the TV on
            your Wi-Fi and pairs in a tap, at home or in a holiday rental.
          </p>
          <div className="product-name">
            <Image
              src="/apps/armrest/icon.png"
              alt="Armrest icon"
              width={66}
              height={66}
            />
            <p>
              <strong>{apps.armrest.name}:</strong> {apps.armrest.subtitle}
            </p>
          </div>
          <StoreLink url={apps.armrest.storeUrl} />
          <a className="text-link" href="#features">
            See what it does <span aria-hidden="true">↓</span>
          </a>
          <p className="byline">
            Built by Aldo Leka · In 51 languages · Android coming to Google
            Play
          </p>
        </div>
        <div className="product-visual armrest-product-visual peach">
          <Image
            src="/apps/armrest/icon.png"
            alt=""
            width={512}
            height={512}
            priority
          />
          <span className="handwritten" aria-hidden="true">
            Where did the
            <br />
            remote go?
          </span>
        </div>
      </section>
      <section className="feature-section" id="features">
        <h2>One remote for the TVs you meet.</h2>
        <div className="feature-grid">
          <div>
            <FeatureIcon type="wifi" />
            <div>
              <h3>Finds the TV for you</h3>
              <p>
                Armrest looks for LG, Samsung, Sony, Philips, Roku, Fire TV,
                Android and Google TV, Vizio, Panasonic, Grundig, Beko and
                Toshiba TVs on your Wi-Fi.
                Pair once: accept on the TV, or type the code it shows.
              </p>
            </div>
          </div>
          <div>
            <FeatureIcon type="remote" />
            <div>
              <h3>A remote that feels right</h3>
              <p>
                A big d-pad, volume and channel, play and pause, numbers and
                color buttons. Every press gives a soft tap, and arrows repeat
                while you hold them.
              </p>
            </div>
          </div>
          <div>
            <FeatureIcon type="keyboard" />
            <div>
              <h3>Touchpad and keyboard</h3>
              <p>
                Swipe to move and tap to select, or use a pointer on LG and
                Samsung. Type searches on your phone instead of hunting letters
                with the arrows.
              </p>
            </div>
          </div>
          <div>
            <FeatureIcon type="apps" />
            <div>
              <h3>Your TV’s apps and inputs</h3>
              <p>
                Open the TV’s apps and switch HDMI inputs in one tap, on TVs
                that let other apps do that.
              </p>
            </div>
          </div>
          <div>
            <FeatureIcon type="bell" />
            <div>
              <h3>Control Center and Siri</h3>
              <p>
                Add TV power, volume and mute to Control Center or the Lock
                Screen, or ask Siri to turn the TV off.
              </p>
            </div>
          </div>
        </div>
        <p className="fine-print">
          Your phone and the TV need to be on the same Wi-Fi. Apple TV and TVs
          without Wi-Fi aren’t supported.
        </p>
      </section>
      <ArmrestStats stats={stats} />
      <section className="plus-section butter">
        <div>
          <p className="eyebrow">Free</p>
          <h2>No account. No ads. No tracking.</h2>
          <p>
            Armrest talks only to the TVs on your Wi-Fi. Nothing you press or
            type goes to us or to anyone else.
          </p>
        </div>
        <div className="plus-doodle" aria-hidden="true">
          <Asterisk />
          <span className="handwritten">
            Found it!
            <br />
            It was the phone.
          </span>
          <Image src="/apps/armrest/icon.png" alt="" width={110} height={110} />
        </div>
      </section>
      <section className="support-strip">
        <h2>Here when you need a hand.</h2>
        <div className="link-row">
          <Link className="text-link" href="/armrest/support">
            Get support <Arrow diagonal />
          </Link>
          <Link className="text-link" href="/armrest/privacy">
            Read the privacy policy <Arrow diagonal />
          </Link>
        </div>
      </section>
    </div>
  );
}
