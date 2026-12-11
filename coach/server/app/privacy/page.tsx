import { BRAND } from "@/lib/brand.ts";

export const metadata = { title: `${BRAND} privacy policy` };

export default function Privacy() {
  return (
    <main className="wrap">
      <h1>{BRAND} privacy policy</h1>
      <p className="muted">Last updated December 11, 2026. Operated by Erlen &amp; Co. LLC.</p>
      <h2>What we keep</h2>
      <ul>
        <li>Your email, a scrambled (hashed) password and the name you enter.</li>
        <li>What you log: meal names with their protein, fiber and calories; water; shot days with the label you type; side effects you rate; your goals and medicine name.</li>
      </ul>
      <h2>Meal photos</h2>
      <p>Photos are sent to our AI provider (Anthropic) to read the meal, then thrown away. We never store your photos. Anthropic does not use this data to train its models.</p>
      <h2>What we never do</h2>
      <p>We do not sell your data, show ads, or share your health logs with anyone. We use no tracking or advertising SDKs in the app.</p>
      <h2>Subscriptions</h2>
      <p>Apple handles payment. RevenueCat tells us whether your subscription is active, using a random user ID. We never see your card.</p>
      <h2>Deleting your data</h2>
      <p>In the app: Settings, then Delete account. Your account and every log are deleted right away.</p>
      <h2>Contact</h2>
      <p>Questions: use the contact link on the App Store page.</p>
    </main>
  );
}
