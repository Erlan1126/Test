import { BRAND } from "@/lib/brand.ts";

export const metadata = { title: `${BRAND} privacy policy` };

export default function Privacy() {
  return (
    <main className="wrap">
      <h1>{BRAND} privacy policy</h1>
      <p className="muted">Last updated December 23, 2026. Operated by Erlan &amp; Co. LLC.</p>
      <h2>What we keep</h2>
      <ul>
        <li>Your email, a scrambled (hashed) password and the name you enter.</li>
        <li>What you log: meal names with their protein, fiber and calories; water; shot days with the label you type; side effects you rate; weight, waist and strength sessions; your goals, goal weight, medicine name and whether you are taking, tapering or stopped.</li>
      </ul>
      <h2>Meal checks and meal ideas</h2>
      <p>To check a meal or suggest what to eat, the photo or words you choose are sent to our AI provider (Anthropic) with what the answer needs: your goals, today's meals and side effects, your food preferences, your first name, your medicine's name and where you are in your shot week. Photos are thrown away after the meal is read. We never store your photos. Anthropic does not use this data to train its models.</p>
      <h2>How the app is used</h2>
      <p>To make the app better we count steps like opening the app, finishing setup, seeing the subscription screen, logging a meal and buying a plan. These counts are tied to a random ID made on your phone (and to your account ID once you sign in). They never include what you ate, your weight, your medicine, your photos or anything you type. Our server keeps them, and passes the same counts to PostHog, our product analytics provider, so we can see where people get stuck. PostHog receives no IP address or location from us, and we do not use it for advertising. You can turn off "Share usage stats" in Settings, and then the counts stay on our server only.</p>
      <p>When something breaks, the app and our server send an error report to Sentry, our crash reporting provider: what failed, where in the code, the app version and the phone model. Reports never include your meals, photos, coach messages, health numbers, email or name.</p>
      <p>When you scan a barcode or search for a food that Open Food Facts doesn't know, the barcode or the words you typed are looked up in the U.S. Department of Agriculture's FoodData Central database. Nothing about you is sent with them.</p>
      <p>For each AI request we also keep its size, cost, speed and whether it worked, so we can keep the service fast and affordable. Not the photo or the words.</p>
      <p>These usage counts and AI request records are deleted after 13 months, or right away when you delete your account. Counts already passed to PostHog stay there under the random ID; write to us and we remove those too.</p>
      <h2>Barcode lookups</h2>
      <p>When you scan a barcode, only the barcode number is sent to Open Food Facts, a free public food database, to look up the product. Nothing about you is sent with it.</p>
      <h2>Website waitlist</h2>
      <p>If you join the waitlist on our website, we keep only your email address, which sign-up form you used and when. We use it to email you when {BRAND} is available, and nothing else. To be removed, write to <a href="mailto:hello@erlanandco.com">hello@erlanandco.com</a>.</p>
      <h2>Feedback and surveys</h2>
      <p>If you send feedback or answer the short in-app survey, we keep what you write and choose, the screen you sent it from, the app version, and a screenshot only if you attach one. It is linked to your account, used only to improve {BRAND}, and deleted when you delete your account.</p>
      <h2>Your coach</h2>
      <p>If you tell the coach foods you like or avoid, or add a short note about yourself, we keep it so meal ideas and your Monday note fit you. Each Monday we may write a short note from your past week's totals (protein, fiber, water, weights, shot days, side effects and workouts). To write it, those totals and your coach notes are sent to our AI provider, Anthropic, which does not use them to train its models. You can change or clear what the coach knows at any time, and it is deleted when you delete your account.</p>
      <h2>Coach conversations</h2>
      <p>When you write or speak to the Coach, your message, the last few messages of the conversation, and what the answer needs (your goals, today's meals and side effects, your protein for the last 7 days, your plan and where you are in your shot week, food preferences, first name and medicine name) are sent to our AI provider, Anthropic, to write the reply, then not kept by us. Anthropic does not use this data to train its models. The conversation itself is saved only on your phone, and you can clear it in the app. If the Coach logs a meal for you, that meal is saved like any other meal you log. Messages about a crisis, urgent symptoms or your medicine dose get a fixed answer and are never sent to the AI.</p>
      <p>Anthropic keeps the photos and words we send it, and its answers, for 30 days, then deletes them. It can keep them longer (up to 2 years) if its safety systems flag them, or if the law requires it.</p>
      <h2>Speaking to the Coach</h2>
      <p>If you use the microphone, your phone turns your words into text. On iPhone, Apple's speech recognition does this on the phone or on Apple's servers, under Apple's privacy policy. On Android, your phone's speech service does it, usually Google's, on the phone or on its servers, under that company's privacy policy. {BRAND} receives only the text, and only sends it when you tap send.</p>
      <h2>Progress photos</h2>
      <p>Progress photos stay on your phone. They are never uploaded.</p>
      <h2>Apple Health</h2>
      <p>Apple Health is off unless you turn it on in the app. If you do, {BRAND} saves the weights you log to Apple Health, and reads your weight and strength workouts from it to fill in days you didn't log. Those entries are stored with your other logs. {BRAND} also reads your steps and the day's workouts to show them on Today. Steps, and workouts other than strength, stay on your phone and are not sent to our servers or to the AI. Data from Apple Health is never used for advertising or marketing, never sold, and never shared with anyone. You can turn it off in the app or in the Health app at any time.</p>
      <h2>Your data, your copy</h2>
      <p>You can export your last three months as a spreadsheet, or share a summary with your doctor, from the Progress tab at no cost.</p>
      <h2>What we never do</h2>
      <p>We do not sell your data, show ads, or share your health logs with anyone. We use no advertising or cross-app tracking in the app, and we never use your data to track you across other companies' apps or websites.</p>
      <h2>Subscriptions</h2>
      <p>Apple handles payment on iPhone, and Google Play on Android. RevenueCat tells us whether your subscription is active, whether it is a trial, and when it started, ended, was cancelled or refunded, using a random user ID. We never see your card.</p>
      <h2>Password reset emails</h2>
      <p>If you ask to reset your password, we send a one-time code to your email through our email provider, Resend. It receives only your email address and the code. The code works for 30 minutes and we keep only a scrambled copy of it.</p>
      <h2>Security and backups</h2>
      <p>Everything travels encrypted (HTTPS) and is stored encrypted by our database provider. Each night we save an encrypted backup so your log survives a mistake or outage. Backups are kept for 35 days and then deleted.</p>
      <h2>Deleting your data</h2>
      <p>In the app: the You tab, then Account, then Delete account. Without the app: see <a href="/delete-account">how to delete your account</a>. Your account, every log and any feedback you sent are deleted right away from the live service, and drop out of the encrypted backups within 35 days.</p>
      <h2>Contact</h2>
      <p>Questions: write to <a href="mailto:hello@erlanandco.com">hello@erlanandco.com</a>.</p>
    </main>
  );
}
