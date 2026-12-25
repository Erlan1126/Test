import { BRAND } from "@/lib/brand.ts";

export const metadata = { title: `${BRAND} terms of use` };

export default function Terms() {
  return (
    <main className="wrap">
      <h1>{BRAND} terms of use</h1>
      <p className="muted">Last updated December 24, 2026. Operated by Erlan &amp; Co. LLC.</p>
      <h2>Who can use {BRAND}</h2>
      <p>{BRAND} is for people 18 or older.</p>
      <h2>Not medical advice</h2>
      <p>{BRAND} and its Coach give general food and habit suggestions and AI estimates of nutrition, which can be wrong. It does not diagnose, treat or advise on any medicine or dose.
        Always follow your doctor. In an emergency call 911.</p>
      <p>{BRAND} is not a medical device and does not diagnose, treat, cure or prevent any medical condition. Ask your doctor or pharmacist for medical advice.</p>
      <h2>Food data</h2>
      <p>Barcode results use data from <a href="https://world.openfoodfacts.org">Open Food Facts</a>, made available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</a>, and from the U.S. Department of Agriculture&apos;s <a href="https://fdc.nal.usda.gov">FoodData Central</a>.</p>
      <h2>Subscription</h2>
      <p>{BRAND} Pro is an auto-renewing subscription, monthly or yearly, billed through your Apple ID or your Google Play account. It renews unless you cancel: on iPhone at least 24 hours before the period ends, on Android before the period ends.
        Manage or cancel in your iPhone Settings, then your name, then Subscriptions, or on Android in Google Play, then your profile, then Payments and subscriptions. A free trial, if offered, turns into a paid subscription when it ends unless you cancel.</p>
      <h2>Apple's standard terms</h2>
      <p>If you use {BRAND} on iPhone, Apple's Licensed Application End User License Agreement also applies: <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">apple.com/legal/internet-services/itunes/dev/stdeula</a>.</p>
    </main>
  );
}
