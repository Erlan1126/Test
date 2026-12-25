import { BRAND } from "@/lib/brand.ts";
import { Collected, Shared, Sources } from "./parts.tsx";

// Washington's My Health My Data Act (RCW 19.373.020) asks for this page, separate from /privacy, with its own link on the
// homepage. It may hold only what the law lists: what is collected and why, where it comes from, what is shared and with
// whom, and how to use the rights in RCW 19.373.040. Anything else belongs in /privacy. Keep the two in step.
export const metadata = { title: `${BRAND} consumer health data privacy policy` };

const EMAIL = process.env.SUPPORT_EMAIL || "hello@erlanandco.com";
const mail = (subject: string) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

export default function HealthDataPrivacy() {
  return (
    <main className="wrap">
      <h1>Consumer health data privacy policy</h1>
      <p className="muted">Last updated December 25, 2026. {BRAND} is operated by Erlan &amp; Co. LLC.</p>
      <p>This policy is for people in Washington State and people whose health data is collected there, under the Washington My Health My Data Act.</p>

      <h2>What we collect, and why</h2>
      <Collected />

      <h2>Where it comes from</h2>
      <Sources />

      <h2>What we share, and with whom</h2>
      <Shared />

      <h2>Your rights, and how to use them</h2>
      <ul>
        <li><strong>See your data:</strong> ask us to confirm whether we collect or share your consumer health data, and to send you a copy, with a list of the companies we shared it with and how to contact them.</li>
        <li><strong>Withdraw your consent:</strong> in the app, open the You tab, then AI and privacy, to turn off AI or usage stats. Turn off Apple Health in the app or in the Health app. You can also write to us.</li>
        <li><strong>Delete your data:</strong> in the app, open the You tab, then Account, then Delete account. Or <a href={mail("Delete my health data")}>write to us</a> to delete all of it or only some. When we delete your account, we also have your records at PostHog and RevenueCat deleted. Anthropic deletes what it received by itself after 30 days, or later if its safety systems flag it or the law requires it. Copies in our encrypted backups are gone within 35 days.</li>
      </ul>
      <p>To make a request, write to <a href={mail("My health data")}>{EMAIL}</a> from the email address of your account. We may ask you to confirm that the account is yours. You don&apos;t need to open an account to ask. We do what you ask within 45 days. If we need up to 45 more, we tell you why within the first 45. It is free up to twice a year.</p>
      <p><strong>If we say no,</strong> you can appeal: write to <a href={mail("Appeal: my health data")}>{EMAIL}</a> with &quot;Appeal&quot; in the subject. We answer in writing within 45 days, with our reasons. If we turn down the appeal, you can <a href="https://www.atg.wa.gov/file-complaint">complain to the Washington State Attorney General</a>.</p>
    </main>
  );
}
