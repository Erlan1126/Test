import { BRAND } from "@/lib/brand.ts";

export const metadata = { title: `${BRAND} support` };

// The contact address: SUPPORT_EMAIL on the server, else the company inbox. Apple needs a working contact here.
const EMAIL = process.env.SUPPORT_EMAIL || "hello@erlanandco.com";

export default function Support() {
  return (
    <main className="wrap">
      <h1>{BRAND} support</h1>
      <p className="muted">Operated by Erlan &amp; Co. LLC.</p>
      <p>Write to us at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. We answer within two business days.</p>
      <h2>How do I cancel my subscription?</h2>
      <p>On your iPhone, open Settings, tap your name, then Subscriptions, then {BRAND}. Cancel at least 24 hours before the renewal date so you aren&apos;t charged again.</p>
      <p>On Android, open Google Play, tap your profile picture, then Payments and subscriptions, then Subscriptions, then {BRAND}. Cancel before the renewal date.</p>
      <h2>I bought Pro on another phone</h2>
      <p>In the app, go to You, then Account, and tap Restore purchase while signed in to the same Apple ID or Google account you bought it with.</p>
      <h2>How does {BRAND} pick my protein goal?</h2>
      <p>1.4 g of protein per kg of your goal weight, kept between 80 and 120 g a day, from the 2025 joint nutrition advisory for people on GLP-1 medicines. If your doctor or dietitian gave you a number, use theirs.</p>
      <h2>Why does {BRAND} say it&apos;s for adults?</h2>
      <p>Where a law requires it, the app asks your phone for an age range, and your phone said under 18. We don&apos;t see or set that answer. {BRAND} asks your phone again each time you open it, and opens when the answer is 18 or older.</p>
      <p>If you already have an account, your log is still there. Without the app, you can <a href="/delete-account">delete your account</a> or cancel your subscription as described above.</p>
      <h2>Apple Health</h2>
      <p>On iPhone: turn it on or off in the app: You, then Apple Health. You can also change access in the Health app, under Sharing, then Apps, then {BRAND}.</p>
      <h2>What can the Coach do?</h2>
      <p>Text or talk to the Coach tab about food: what to eat on a low-appetite day, how to reach your protein, or simply tell it what you ate and it logs the meal for you. It never advises on your medicine or dose; ask your prescriber about those. Your messages are sent to our AI provider, Anthropic, to write each reply (see the privacy policy); we don&apos;t keep the conversation on our servers, and its history is saved on your phone and in its backup, if you make one.</p>
      <h2>Getting my data</h2>
      <p>On the Progress tab: Summary for my doctor, or Export my data for a spreadsheet of the last three months. Both are free.</p>
      <h2>Deleting my account</h2>
      <p>In the app: You, then Account, then Delete account. Everything is deleted right away. Without the app, see <a href="/delete-account">how to delete your account</a>. Cancel your App Store or Google Play subscription separately.</p>
      <p className="muted">{BRAND} is a food and habit tracker, not medical advice. In an emergency call 911.</p>
    </main>
  );
}
