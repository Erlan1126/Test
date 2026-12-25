import { BRAND } from "@/lib/brand.ts";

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
      <p className="muted">Last updated December 24, 2026. {BRAND} is operated by Erlan &amp; Co. LLC.</p>
      <p>This policy is for people in Washington State and people whose health data is collected there, under the Washington My Health My Data Act.</p>

      <h2>What we collect, and why</h2>
      <ul>
        <li><strong>Your medicine:</strong> its name, whether you are taking, tapering or stopped, and your shot days with the label you type. We use it to show your dose week and fit your plan for the day to it.</li>
        <li><strong>Your body and symptoms:</strong> weight, goal weight, waist and the side effects you rate. We use them to show your progress and fit your plan for the day.</li>
        <li><strong>Food and drink:</strong> meals with their protein, fiber and calories, water, your daily goals, the foods you like or avoid and the note about yourself. We use them to keep your log and suggest meals.</li>
        <li><strong>Strength sessions:</strong> we use them to show your week and your progress.</li>
        <li><strong>Meal photos, meal descriptions and Coach messages:</strong> we use them to estimate a meal or answer you. We do not store the photos or the Coach conversation on our servers.</li>
        <li><strong>Feedback and reported Coach answers,</strong> if they mention your health: we use them to fix and improve {BRAND}.</li>
        <li><strong>That you use {BRAND}:</strong> your account, waitlist sign-up, subscription status, how you found us, usage counts and error reports. They hold none of the health details above, but they can show that you use an app made for people taking GLP-1 medicines. We use them to run your account and subscription, tell you about the launch, fix problems and improve the app.</li>
      </ul>

      <h2>Where it comes from</h2>
      <ul>
        <li>You, when you type, tap, speak or take a photo.</li>
        <li>Apple Health, only if you turn it on: your weight and strength workouts.</li>
        <li>Your phone and the app: usage counts and error reports.</li>
        <li>Apple, Google and our subscription provider: whether your subscription is active, and whether an App Store ad brought you here.</li>
        <li>Our own calculations from what you log, such as your plan for the day, and answers from the AI.</li>
      </ul>

      <h2>What we share, and with whom</h2>
      <p>We do not sell consumer health data, and we share it with no affiliates. These kinds of companies receive it, only to do the job listed:</p>
      <ul>
        <li><strong>AI provider (Anthropic),</strong> only after you say yes in the app: meal photos and descriptions, Coach messages, your medicine name, goals, plan for the day, meals and totals, side effects, water, shot days, strength sessions, food preferences and note.</li>
        <li><strong>Database, hosting and backup providers (Neon and Vercel):</strong> everything we store, listed above.</li>
        <li><strong>Usage count provider (PostHog):</strong> usage counts, unless you turn off &quot;Share usage stats&quot;.</li>
        <li><strong>Error report provider (Sentry):</strong> error reports.</li>
        <li><strong>Subscription and sign-in providers (RevenueCat, Apple and Google):</strong> your subscription, how you found us, and your sign-in if you use theirs.</li>
        <li><strong>Email provider (Resend):</strong> your email address and the emails about your account.</li>
      </ul>

      <h2>Your rights, and how to use them</h2>
      <ul>
        <li><strong>See your data:</strong> ask us to confirm whether we collect or share your consumer health data, and to send you a copy, with a list of the companies we shared it with and how to contact them.</li>
        <li><strong>Withdraw your consent:</strong> in the app, open the You tab, then AI and privacy, to turn off AI or usage stats. Turn off Apple Health in the app or in the Health app. You can also write to us.</li>
        <li><strong>Delete your data:</strong> in the app, open the You tab, then Account, then Delete account. Or <a href={mail("Delete my health data")}>write to us</a> to delete all of it or only some. When you write to us, we also pass your request on to the companies that received the data. Copies in our encrypted backups are gone within 35 days.</li>
      </ul>
      <p>To make a request, write to <a href={mail("My health data")}>{EMAIL}</a> from the email address of your account. We may ask you to confirm that the account is yours. You don&apos;t need to open an account to ask. We answer within 45 days. If we need up to 45 more, we tell you why within the first 45. It is free up to twice a year.</p>
      <p><strong>If we say no,</strong> you can appeal: write to <a href={mail("Appeal: my health data")}>{EMAIL}</a> with &quot;Appeal&quot; in the subject. We answer in writing within 45 days, with our reasons. If we turn down the appeal, you can <a href="https://www.atg.wa.gov/file-complaint">complain to the Washington State Attorney General</a>.</p>
    </main>
  );
}
