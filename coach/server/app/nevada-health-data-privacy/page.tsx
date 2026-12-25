import { BRAND } from "@/lib/brand.ts";
import { Collected, Shared, Sources } from "../health-data-privacy/parts.tsx";

// Nevada's consumer health data law (NRS 603A.400 to 603A.550). Its own page, so Washington's can hold only what
// Washington lists. NRS 603A.495 says what must be here; deletions are due in 30 days (603A.515), not 45.
export const metadata = { title: `${BRAND} Nevada consumer health data privacy policy` };

const EMAIL = process.env.SUPPORT_EMAIL || "hello@erlanandco.com";
const mail = (subject: string) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

export default function NevadaHealthDataPrivacy() {
  return (
    <main className="wrap">
      <h1>Nevada consumer health data privacy policy</h1>
      <p className="muted">In effect from December 25, 2026. {BRAND} is operated by Erlan &amp; Co. LLC.</p>
      <p>This policy is for people in Nevada and people whose health data is collected there, under Nevada law (NRS 603A.400 to 603A.550).</p>

      <h2>What we collect, and how we use it</h2>
      <Collected />

      <h2>Where it comes from</h2>
      <Sources />

      <h2>What we share, with whom, and why</h2>
      <Shared />

      <h2>How we handle it</h2>
      <p>Your data travels encrypted and is stored encrypted by our database provider. Our server uses it to run the features above. Encrypted backups are kept for 35 days.</p>

      <h2>Do other companies track you here?</h2>
      <p>No. We don&apos;t allow other companies to collect your health data over time and across different websites or online services when you use {BRAND}. If you use your phone&apos;s microphone or sign in with Apple or Google, that company handles it under its own privacy policy.</p>

      <h2>See, correct or delete your data</h2>
      <ul>
        <li><strong>See and correct:</strong> you can see and change what you logged in the app. You can also ask us to confirm whether we collect or share your health data, for a list of the third parties we shared it with, or to correct it.</li>
        <li><strong>Stop:</strong> ask us to stop collecting or sharing it. In the app, open the You tab, then AI and privacy, to turn off AI or usage stats.</li>
        <li><strong>Delete:</strong> in the app, open the You tab, then Account, then Delete account. Or <a href={mail("Delete my health data (Nevada)")}>write to us</a>. We delete it within 30 days of confirming the request is yours. When we delete your account, we also have your records at PostHog and RevenueCat deleted. Anthropic deletes what it received by itself after 30 days, or later if its safety systems flag it or the law requires it. Copies in our encrypted backups are gone within 35 days.</li>
      </ul>
      <p>Write to <a href={mail("My health data (Nevada)")}>{EMAIL}</a> from the email address of your account. We may ask you to confirm that the account is yours. We answer other requests within 45 days of that. If we need up to 45 more, we tell you why within the first 45. It is free at least twice a year.</p>
      <p><strong>If we say no,</strong> you can appeal: write to <a href={mail("Appeal: my health data (Nevada)")}>{EMAIL}</a> with &quot;Appeal&quot; in the subject. We answer in writing within 45 days, with our reasons. If we turn down the appeal, we give you the contact details of the Nevada Attorney General.</p>

      <h2>Changes to this policy</h2>
      <p>If we change it in a way that matters, we post a notice on this website before the change starts. We ask for your consent before we collect, use or share your health data in a way this policy doesn&apos;t list.</p>
    </main>
  );
}
