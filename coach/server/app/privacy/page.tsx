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
        <li>What you log: meal names with their protein, fiber and calories; water; shot days with the label you type; side effects you rate; weight, waist and strength sessions; your goals, goal weight, medicine name and whether you are taking, tapering or stopped.</li>
      </ul>
      <h2>Meal photos</h2>
      <p>Photos are sent to our AI provider (Anthropic) to read the meal, then thrown away. We never store your photos. Anthropic does not use this data to train its models.</p>
      <h2>Barcode lookups</h2>
      <p>When you scan a barcode, only the barcode number is sent to Open Food Facts, a free public food database, to look up the product. Nothing about you is sent with it.</p>
      <h2>Feedback and surveys</h2>
      <p>If you send feedback or answer the short in-app survey, we keep what you write and choose, the screen you sent it from, the app version, and a screenshot only if you attach one. It is linked to your account, used only to improve {BRAND}, and deleted when you delete your account.</p>
      <h2>Progress photos</h2>
      <p>Progress photos stay on your phone. They are never uploaded.</p>
      <h2>Apple Health</h2>
      <p>Apple Health is off unless you turn it on in the app. If you do, Sately saves the weights you log to Apple Health, and reads your weight and strength workouts from it to fill in days you didn't log. Those entries are stored with your other logs. Data from Apple Health is never used for advertising or marketing, never sold, and never shared with anyone. You can turn it off in the app or in the Health app at any time.</p>
      <h2>Your data, your copy</h2>
      <p>You can export your last three months as a spreadsheet, or share a summary with your doctor, from the Progress tab at no cost.</p>
      <h2>What we never do</h2>
      <p>We do not sell your data, show ads, or share your health logs with anyone. We use no tracking or advertising SDKs in the app.</p>
      <h2>Subscriptions</h2>
      <p>Apple handles payment. RevenueCat tells us whether your subscription is active, using a random user ID. We never see your card.</p>
      <h2>Deleting your data</h2>
      <p>In the app: the You tab, then Delete account. Your account, every log and any feedback you sent are deleted right away.</p>
      <h2>Contact</h2>
      <p>Questions: use the contact link on the App Store page.</p>
    </main>
  );
}
