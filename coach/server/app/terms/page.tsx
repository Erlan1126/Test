import { BRAND } from "@/lib/brand.ts";

export const metadata = { title: `${BRAND} terms of use` };

export default function Terms() {
  return (
    <main className="wrap">
      <h1>{BRAND} terms of use</h1>
      <p className="muted">Last updated December 22, 2026. Operated by Erlan &amp; Co. LLC.</p>
      <h2>Not medical advice</h2>
      <p>{BRAND} and its Coach give general food and habit suggestions and AI estimates of nutrition, which can be wrong. It does not diagnose, treat or advise on any medicine or dose.
        Always follow your doctor. In an emergency call 911.</p>
      <h2>Subscription</h2>
      <p>{BRAND} Pro is an auto-renewing subscription, monthly or yearly, billed through your Apple ID or your Google Play account. It renews unless you cancel at least 24 hours before the period ends.
        Manage or cancel in your iPhone Settings, then your name, then Subscriptions, or on Android in Google Play, then your profile, then Payments and subscriptions. A free trial, if offered, turns into a paid subscription when it ends unless you cancel.</p>
      <h2>Apple's standard terms</h2>
      <p>If you use {BRAND} on iPhone, Apple's Licensed Application End User License Agreement also applies: <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">apple.com/legal/internet-services/itunes/dev/stdeula</a>.</p>
    </main>
  );
}
