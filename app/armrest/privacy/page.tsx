import { supportEmail } from "@/lib/apps";
import { pageMetadata } from "@/lib/site-pages";

export const metadata = pageMetadata("armrest-privacy");

export default function PrivacyPage() {
  return (
    <div className="reading-page wrap">
      <p className="eyebrow">Armrest · Privacy policy</p>
      <h1>
        Between you
        <br />
        <span className="underlined">and your TV.</span>
      </h1>
      <p className="effective-date">Effective 4 December 2026</p>
      <div className="policy-intro prose">
        <p>
          Armrest is a free TV remote with no account, no ads, no analytics and
          no tracking. It talks directly to the TVs on your Wi-Fi network and
          has no server of its own, so what you press, type and pair stays
          between your phone or tablet and your TV. This is true on iPhone and
          iPad and on Android.
        </p>
      </div>
      <nav className="policy-toc" aria-label="Privacy policy sections">
        <a href="#network">Your Wi-Fi network</a>
        <a href="#device">On your device</a>
        <a href="#typing">Typing and apps</a>
        <a href="#apple">Siri, Control Center and the app stores</a>
        <a href="#feedback">Feedback</a>
        <a href="#choices">Your choices</a>
        <a href="#contact">Contact</a>
      </nav>
      <div className="prose">
        <p>
          This policy applies to the Armrest: TV Remote app for iPhone and iPad
          and to Armrest: TV Remote for Android (com.aldoleka.armrest),
          provided by Aldo Leka, based in the Netherlands. Aldo is responsible
          for the information described here. Contact:{" "}
          <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.
        </p>
        <h2 id="network">How Armrest uses your Wi-Fi network</h2>
        <p>
          iOS asks your permission before Armrest can use the local network.
          Recent Android versions ask for the same thing as “Nearby devices”
          access; older ones allow it when you install the app. With it,
          Armrest finds TVs by listening for the services TVs announce
          and by checking which devices on your network answer on the ports
          TVs use for remote control. It then connects straight to the TV you
          choose.
        </p>
        <p>
          Armrest sends your TV the buttons you press, the text you type in its
          keyboard and the apps or inputs you open. It reads back what the TV
          offers: its name and model, its network hardware address (used to
          wake it), its list of apps and inputs, and its volume. Some TVs send
          app icons, which Armrest loads from the TV itself.
        </p>
        <p>
          None of this goes over the internet or to us. Your TV’s maker
          handles what the TV itself does with remote commands under its own
          privacy terms.
        </p>
        <h2 id="device">What stays on your device</h2>
        <p>
          Armrest remembers the TVs you’ve paired: their name, brand, model,
          network address and hardware address, and the key or token each TV
          issued when you paired. For Android TV and Google TV, Armrest creates
          its own certificate so the TV recognizes it. On iPhone and iPad it is
          kept in your device’s keychain; on Android, in Armrest’s private
          storage on your phone. Armrest also keeps your settings, such as
          haptics. On iPhone and iPad it keeps the days it last connected,
          which decide when it asks for an App Store rating.
        </p>
        <p>
          This information is kept in Armrest’s storage on your device. On
          iPhone and iPad its Control Center controls share it. On Android, your
          phone’s own backup may include it, if you’ve turned on backups in
          Android’s settings; that backup belongs to your Google account and
          we can’t see it. It isn’t sent to us. Deleting Armrest deletes it;
          “Forget this TV” removes a single TV.
        </p>
        <h2 id="typing">Typing and apps</h2>
        <p>
          Text you type on the Keyboard tab goes only to your TV, as you type
          or when you tap Send. Armrest doesn’t keep it. Opening an app sends the
          TV that app’s name or address; some TVs then open their app store if
          the app isn’t installed.
        </p>
        <h2 id="apple">Siri, Control Center and the app stores</h2>
        <p>
          The TV controls you add to Control Center or the Lock Screen, and
          the Siri shortcuts, run on your device and send the same commands to
          your TV. Apple handles Siri requests, App Store ratings and the crash
          and usage statistics you choose to share with app developers, under
          Apple’s privacy policy. If you’ve agreed to share them, Apple gives
          us crash reports and anonymous, aggregated statistics. They don’t
          identify you.
        </p>
        <p>
          Armrest for Android has no widgets, shortcuts or voice commands and
          sends no crash or usage statistics of its own. If you’ve chosen to
          share usage and diagnostics with app developers on your Android
          device, Google may show us crash reports and aggregated statistics
          through Google Play, under Google’s privacy policy. They don’t
          identify you.
        </p>
        <p>
          The download and active-device numbers on the Armrest page are
          totals from Apple’s and Google’s own store reports. Armrest itself
          sends nothing for them.
        </p>
        <h2 id="feedback">Feedback</h2>
        <p>
          Settings › Send feedback opens an email draft in your mail app. It
          includes Armrest’s version, your iOS or Android version, your device
          model and the brand and model of the TV you’re using, so we can help. You see all
          of it before sending and can remove anything. When you send it, we
          receive your email address and what you wrote, use them to answer and
          keep the correspondence only as long as needed for that and for legal
          obligations.
        </p>
        <h2 id="choices">Your choices</h2>
        <ul>
          <li>
            Turn off Armrest’s local network access in iOS Settings › Privacy &
            Security › Local Network, or on Android in Settings › Apps ›
            Armrest › Permissions › Nearby devices. Armrest then can’t find or
            control TVs.
          </li>
          <li>
            Remove a TV with “Forget this TV”, or delete the app to remove
            everything Armrest stored.
          </li>
          <li>
            Stop sharing crash and usage statistics in iOS Settings › Privacy &
            Security › Analytics & Improvements, or in your Android device’s
            Google settings under Usage & diagnostics.
          </li>
          <li>
            On Android, choose whether your phone’s backup includes app data in
            Android’s backup settings.
          </li>
        </ul>
        <p>
          Armrest is suitable for everyone and doesn’t collect personal
          information from anyone, including children.
        </p>
        <p>
          Depending on where you live, you may have rights to access,
          correction, erasure, portability, restriction of or objection to
          processing, and to complain to your local data-protection authority.
          In the Netherlands that is the Autoriteit Persoonsgegevens. Contact us
          to exercise these rights or ask how they apply.
        </p>
        <h2 id="contact">Contact and policy updates</h2>
        <p>
          For privacy questions, email{" "}
          <a href={`mailto:${supportEmail}?subject=Armrest%20privacy`}>
            {supportEmail}
          </a>{" "}
          with “Armrest privacy” in the subject. We update this page when
          practices change and show the effective date above.
        </p>
      </div>
    </div>
  );
}
