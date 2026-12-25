import { BRAND } from "@/lib/brand.ts";

// The facts both state policies need (Washington RCW 19.373.020, Nevada NRS 603A.495), written once so the two pages can't
// drift apart. State-only rules stay on each page. Keep them in step with /privacy.
export const Collected = () => (
      <ul>
        <li><strong>Your medicine:</strong> its name, whether you are taking, tapering or stopped, your shot days with the label you type, and your dose schedule. We use it to show your dose week and fit your plan for the day to it.</li>
        <li><strong>Your body and symptoms:</strong> weight, goal weight, the weight range you want to stay in, waist and the side effects you rate. We use them to show your progress and fit your plan for the day.</li>
        <li><strong>Food and drink:</strong> meals with their protein, fiber and calories, water, your daily goals and the days you reached them, your usual foods, the foods you like or avoid and the note about yourself. We use them to keep your log and suggest meals.</li>
        <li><strong>Strength sessions:</strong> we use them to show your week and your progress.</li>
        <li><strong>Meal photos, meal descriptions and Coach messages:</strong> we use them to estimate a meal or answer you. We do not store the photos or the Coach conversation on our servers.</li>
        <li><strong>Feedback and reported Coach answers,</strong> if they mention your health: we use them to fix and improve {BRAND}.</li>
        <li><strong>That you use {BRAND}:</strong> your account, waitlist sign-up, subscription status, how you found us, usage counts and error reports. They hold none of the health details above, but they can show that you use an app made for people taking GLP-1 medicines. We use them to run your account and subscription, tell you about the launch, fix problems and improve the app.</li>
        <li><strong>Totals:</strong> from sign-ups, whether a medicine is saved, and the dates of log entries, we count how many people finish setup, log and come back. The results are sums, without names. We use them to improve {BRAND}.</li>
      </ul>
);

export const Sources = () => (
      <ul>
        <li>You, when you type, tap, speak or take a photo.</li>
        <li>Apple Health, only if you turn it on: your weight and strength workouts.</li>
        <li>Your phone and the app: usage counts and error reports, only if you turn on &quot;Share usage stats&quot;.</li>
        <li>Apple, Google and our subscription provider: whether your subscription is active.</li>
        <li>Our own calculations from what you log, such as your plan for the day, and answers from the AI.</li>
      </ul>
);

export const Shared = () => (
    <>
      <p>We do not sell consumer health data, and we share it with no affiliates. These kinds of companies receive it, only to do the job listed:</p>
      <ul>
        <li><strong>AI provider (Anthropic),</strong> only after you say yes in the app: meal photos and descriptions, Coach messages, your medicine name, goals, plan for the day, meals and totals, side effects, water, shot days, strength sessions, food preferences and note.</li>
        <li><strong>Your phone&apos;s speech service (Apple&apos;s on iPhone, usually Google&apos;s on Android),</strong> only if you use the microphone: your voice, to turn it into text.</li>
        <li><strong>Database, hosting and backup providers (Neon and Vercel):</strong> everything we store, listed above.</li>
        <li><strong>Usage count provider (PostHog):</strong> usage counts, only while you have &quot;Share usage stats&quot; turned on.</li>
        <li><strong>Error report provider (Sentry):</strong> error reports from our server, and from the app only while &quot;Share usage stats&quot; is on.</li>
        <li><strong>Subscription and sign-in providers (RevenueCat, Apple and Google):</strong> your subscription, and your sign-in if you use theirs. RevenueCat also gets how you found us, only while &quot;Share usage stats&quot; is on. With each request it also gets your phone&apos;s model, its system and app version, your language, your app store&apos;s country and your internet address.</li>
        <li><strong>Email provider (Resend):</strong> your email address and the emails about your account, and the random ID of an account you delete.</li>
        <li><strong>Email inbox providers (ImprovMX and Google):</strong> what you write to us by email, and the random ID of an account you delete.</li>
      </ul>
    </>
);
