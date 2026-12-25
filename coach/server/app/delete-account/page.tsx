import { BRAND } from "@/lib/brand.ts";

// Google Play asks for a public page where people can ask for their account to be deleted without the app
// (support.google.com/googleplay/android-developer/answer/13327111). Keep it in step with /api/account and /privacy.
export const metadata = { title: `Delete your ${BRAND} account` };

const EMAIL = process.env.SUPPORT_EMAIL || "hello@erlanandco.com";
const MAILTO = `mailto:${EMAIL}?subject=${encodeURIComponent(`Delete my ${BRAND} account`)}`;

export default function DeleteAccount() {
  return (
    <main className="wrap">
      <h1>Delete your {BRAND} account</h1>
      <p className="muted">{BRAND} is operated by Erlan &amp; Co. LLC.</p>
      <h2>In the app</h2>
      <p>Open the You tab, then Account, then Delete account, and confirm. It happens right away and can&apos;t be undone.</p>
      <h2>Without the app</h2>
      <p>Write to <a href={MAILTO}>{EMAIL}</a> from the email address of your account and ask us to delete it. We may ask you to confirm that the account is yours. We delete it within 7 days and write back when it&apos;s done.</p>
      <p>To delete only some of your data, such as your weights or your coach notes, tell us which in the same way.</p>
      <h2>What is deleted</h2>
      <ul>
        <li>Your account: email, password and name, and the link to your Apple or Google sign-in.</li>
        <li>Everything you logged: meals, water, shots, side effects, weight, waist and workouts, with your goals and medicine name.</li>
        <li>Your food preferences, coach notes and Monday notes, and any feedback you sent.</li>
        <li>Our usage counts and AI request records linked to your account.</li>
      </ul>
      <p>Progress photos and the Coach conversation are on your phone, not on our servers. Deleting in the app removes them there too, but an older backup of your phone can still include them.</p>
      <h2>What stays for a while</h2>
      <ul>
        <li>Encrypted backups: up to 35 days.</li>
        <li>Photos and words sent to our AI provider, Anthropic: 30 days, or up to 2 years if its safety systems flag them, or longer if the law requires it.</li>
        <li>Usage counts at PostHog and your customer record at RevenueCat, both under a random ID: up to 30 days, until we have them deleted.</li>
        <li>Purchase records at Apple and Google, which they keep under their own rules.</li>
      </ul>
      <h2>Cancel your subscription separately</h2>
      <p>Deleting your account doesn&apos;t cancel a {BRAND} Pro subscription. On iPhone: Settings, your name, Subscriptions. On Android: Google Play, your profile, Payments and subscriptions.</p>
      <p className="muted">More in our <a href="/privacy">privacy policy</a>.</p>
    </main>
  );
}
