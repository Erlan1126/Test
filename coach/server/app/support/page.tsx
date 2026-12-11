import { BRAND } from "@/lib/brand.ts";

export const metadata = { title: `${BRAND} support` };

// The contact address comes from the SUPPORT_EMAIL setting on the server.
const EMAIL = process.env.SUPPORT_EMAIL;

export default function Support() {
  return (
    <main className="wrap">
      <h1>{BRAND} support</h1>
      <p className="muted">Operated by Erlen &amp; Co. LLC.</p>
      {EMAIL ? <p>Write to us at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. We answer within two business days.</p> : null}
      <h2>How do I cancel my subscription?</h2>
      <p>On your iPhone, open Settings, tap your name, then Subscriptions, then {BRAND}. Cancel at least 24 hours before the renewal date so you aren&apos;t charged again.</p>
      <h2>I bought Pro on another phone</h2>
      <p>In the app, go to Me and tap Restore purchase while signed in to the same Apple ID.</p>
      <h2>How does {BRAND} pick my protein goal?</h2>
      <p>1.4 g of protein per kg of your goal weight, kept between 80 and 120 g a day, from the 2025 joint nutrition advisory for people on GLP-1 medicines. If your doctor or dietitian gave you a number, use theirs.</p>
      <h2>Apple Health</h2>
      <p>Turn it on or off in the app under Me. You can also change access in the Health app, under Sharing, then Apps, then {BRAND}.</p>
      <h2>Getting my data</h2>
      <p>On the Progress tab: Summary for my doctor, or Export my data for a spreadsheet of the last three months. Both are free.</p>
      <h2>Deleting my account</h2>
      <p>In the app: Me, then Delete my account. Everything is deleted right away. Cancel the App Store subscription separately.</p>
      <p className="muted">{BRAND} is a food and habit tracker, not medical advice. In an emergency call 911.</p>
    </main>
  );
}
