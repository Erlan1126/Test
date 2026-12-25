import { BRAND } from "@/lib/brand.ts";

export const metadata = { title: `${BRAND} privacy policy` };

export default function Privacy() {
  return (
    <main className="wrap">
      <h1>{BRAND} privacy policy</h1>
      <p className="muted">Last updated December 24, 2026. Operated by Erlan &amp; Co. LLC.</p>
      <h2>What we collect, how and why</h2>
      <p>You give us most of it by typing, tapping, speaking or taking a photo in the app. Some comes from Apple Health if you turn it on, and the app itself sends usage counts and error reports if you turn them on. We use it to run your log and your coach, keep your account safe, fix problems and improve the app. Nothing is used to show you ads.</p>
      <ul>
        <li>Your email, a scrambled (hashed) password and the name you enter.</li>
        <li>If you sign in with Apple or Google: the user ID they give us for you, your email and your name. With Apple you can hide your email. Google's answer can also include your profile picture, which we don't use or keep. We use these only to sign you in and run your account, and we never see your Apple or Google password.</li>
        <li>What you log: meal names with their protein, fiber and calories; water; shot days with the label you type; side effects you rate; weight, waist and strength sessions; your goals, goal weight, medicine name and whether you are taking, tapering or stopped.</li>
        <li>Foods you like or avoid and the note about yourself, if you tell the coach.</li>
        <li>A scrambled (hashed) form of your internet address, only to block too many sign-in or sign-up tries. We do not keep the address itself.</li>
      </ul>
      <h2>AI features and Anthropic</h2>
      <p>The AI features use one AI company: Anthropic, which makes the Claude models. Nothing is sent to it until you say yes to the AI question in the app. You can say no and still log meals by hand, and you can turn AI off at any time in the app. After that, nothing more is sent. This is all that is sent, feature by feature:</p>
      <ul>
        <li><strong>Meal check:</strong> the photo you take or the words you type about the meal. For a nutrition label, only the photo.</li>
        <li><strong>Meal ideas:</strong> the protein and fiber you still need today, the side effects you logged today, your plan for the day (it depends on your shot day and side effects), the food preferences and note you saved, and anything you add.</li>
        <li><strong>Coach:</strong> your message and the last few messages of the conversation, your first name, medicine name, protein and fiber goals, today&apos;s meals and totals, your plan for the day, your protein and number of meals for the last 7 days, the food preferences and note you saved, and today&apos;s date.</li>
        <li><strong>Monday note:</strong> for each day of your past week, the number of meals, protein, fiber, water, whether it was a shot day, side effects and strength sessions you logged, with your goals, medicine name, and the food preferences and note you saved.</li>
      </ul>
      <p>We never send Anthropic your email, password, last name, weight, dose amounts, progress photos or anything read from Apple Health, unless you type it into a message or note yourself. Messages about a crisis, urgent symptoms or your medicine dose get a fixed answer and are not sent to the AI.</p>
      <p>Anthropic uses this data to write the answer, and does not use it to train its models. It keeps what we send and its answers for 30 days, then deletes them. It can keep them longer (up to 2 years) if its safety systems flag them, or if the law requires it. We throw meal photos away after the meal is read and never store them.</p>
      <p>Health advice in the app shows links to its sources. Opening one takes you to that public website, and we send nothing about you with it.</p>
      <h2>How the app is used</h2>
      <p>&quot;Share usage stats&quot; is off until you turn it on. The app asks you once, at the end of setup or after an update, and only &quot;Yes, share&quot; turns it on. {BRAND} works the same either way. You can change it any time in the You tab, under AI and privacy. Until you say yes we record none of the steps below, and steps from before your answer are never sent. After a yes, we count steps like opening the app, seeing the subscription screen, logging a meal and starting Pro. These counts are tied to a random ID made on your phone (and to your account ID once you sign in), not to your name or email. They can show that you use an app made for people taking GLP-1 medicines. They never include what you ate, your weight, your medicine, your photos or anything you type. Our server keeps them, and passes the same counts to PostHog, our product analytics provider, so we can see where people get stuck. PostHog receives no IP address or location from us, and we do not use it for advertising. You can turn it off again at any time. From then on we count none of these steps, on our server or at PostHog.</p>
      <p>When something breaks, our server sends an error report to Sentry, our crash reporting provider: what failed, where in the code, the app version, the phone model and its system version. The app sends such reports only while &quot;Share usage stats&quot; is on. Reports never include your meals, photos, coach messages, health numbers, email or name.</p>
      <p>When you search for a food by name, or scan a barcode that Open Food Facts doesn't know, our server looks up the words or the barcode in the U.S. Department of Agriculture's FoodData Central database. Nothing about you is sent with them. We save the words or barcode with the result, without your name or account, so the next lookup is faster. We delete them after about 30 days.</p>
      <p>For each AI request we also keep its size, cost, speed and whether it worked, so we can keep the service fast and affordable. Not the photo or the words.</p>
      <p>These usage counts and AI request records are deleted after 13 months, or right away when you delete your account. When you delete your account, we also have the counts at PostHog deleted, within 30 days.</p>
      <p>Whether it is on or off, we also count totals from what our server already keeps to run the app, such as how many accounts and subscriptions there are, how many people finish setup, log a meal and come back to log again, and what the AI costs. For this, our server looks at sign-ups, subscriptions, whether a medicine is saved, and the dates of log entries. The results are sums, without names. We do not send them to PostHog.</p>
      <h2>How you found us</h2>
      <p>If you tell us where you heard about {BRAND}, we keep that answer and pass it to RevenueCat, our subscription provider, but only while &quot;Share usage stats&quot; is on. Otherwise it stays on your phone. You can skip the question. RevenueCat may work out your country from your internet address. We use this to see which channels bring people who subscribe, not to show you ads.</p>
      <h2>Barcode lookups</h2>
      <p>When you scan a barcode, only the barcode number is sent to Open Food Facts, a free public food database, to look up the product. Nothing about you is sent with it.</p>
      <h2>Website waitlist</h2>
      <p>If you join the waitlist on our website, we keep only your email address, which sign-up form you used and when. We use it to email you when {BRAND} is available, and nothing else. To be removed, write to <a href="mailto:hello@erlanandco.com">hello@erlanandco.com</a>.</p>
      <h2>Feedback and surveys</h2>
      <p>If you send feedback or answer the short in-app survey, we keep what you write and choose, the screen you sent it from, the app version, and a screenshot only if you attach one. If you report a Coach answer, we keep that one answer and the reason you pick, not your own messages. It is linked to your account, used only to improve {BRAND}, and deleted when you delete your account.</p>
      <h2>Your coach</h2>
      <p>If you tell the coach foods you like or avoid, or add a short note about yourself, we keep it so meal ideas and your Monday note fit you. You can change or clear it at any time, and it is deleted when you delete your account. Coach conversations are saved on your phone, not on our servers, and you can clear them in the app. If you back up your phone, that backup can include them. If the Coach logs a meal for you, that meal is saved like any other meal you log.</p>
      <h2>Your settings</h2>
      <p>So that a new phone starts where the old one stopped, we keep your dose schedule, units, reminder choices and times, the weight range you want to stay in, your usual foods with their protein, fiber and calories, the dates you earned milestones, the days you reached your protein goal, and your yes or no to &quot;Share usage stats&quot;. They are not sent to the AI, and they are deleted when you delete your account.</p>
      <h2>Speaking to the Coach</h2>
      <p>If you use the microphone, your phone turns your words into text. On iPhone, Apple's speech recognition does this on the phone or on Apple's servers, under Apple's privacy policy. On Android, your phone's speech service does it, usually Google's, on the phone or on its servers, under that company's privacy policy. {BRAND} receives only the text, and only sends it when you tap send.</p>
      <h2>Progress photos</h2>
      <p>Progress photos stay on your phone. They are never uploaded.</p>
      <h2>Apple Health</h2>
      <p>Apple Health is off unless you turn it on in the app. If you do, {BRAND} saves the weights you log to Apple Health, and reads your weight and strength workouts from it to fill in days you didn't log. Those entries are stored with your other logs. {BRAND} also reads your steps and the day's workouts to show them on Today. Steps, and workouts other than strength, stay on your phone and are not sent to our servers. Nothing read from Apple Health is sent to the AI, used for advertising or marketing, or sold. The weights and strength workouts you import are held only by the companies that store our data for us (Neon and Vercel, below). You can turn it off in the app or in the Health app at any time.</p>
      <h2>Your age range</h2>
      <p>Where a law requires it, {BRAND} may ask your phone or its app store for your age range. The app uses the answer only to follow that law and to keep {BRAND} for people 18 or older. It does not keep the range, and does not send it to us or anyone else. The only thing it keeps, on your phone, is a note: that the check is done, after an answer of 18 or older, the day it last asked, or that the answer was under 18. After an answer under 18, it asks again each time you open the app, and keeps that note, also after you log out, until the answer is 18 or older.</p>
      <h2>Your data, your copy</h2>
      <p>You can export your last three months as a spreadsheet, or share a summary with your doctor, from the Progress tab at no cost.</p>
      <h2>What we never do</h2>
      <p>We do not sell your data or show ads in the app. Your health logs go only to the companies listed below, only for the job written next to each one. We never use your data to track you across other companies' apps or websites.</p>
      <h2>Who receives data, and what for</h2>
      <ul>
        <li><strong>Anthropic:</strong> the AI features, only after you say yes, as listed above.</li>
        <li><strong>Neon:</strong> stores our database, which holds your account and your logs.</li>
        <li><strong>Vercel:</strong> runs our server and keeps the encrypted nightly backups.</li>
        <li><strong>PostHog:</strong> usage counts, only if you turn them on, never what you log.</li>
        <li><strong>Sentry:</strong> error reports, never what you log.</li>
        <li><strong>RevenueCat, Apple and Google:</strong> your subscription. RevenueCat also gets what we list under &quot;How you found us&quot;. With each request it also gets your phone&apos;s model, its system and app version, your language, your app store&apos;s country and your internet address.</li>
        <li><strong>Apple or Google:</strong> your sign-in, if you choose to sign in with them. They learn that you use {BRAND}, never what you log.</li>
        <li><strong>Resend:</strong> your email address, for the emails about your account: codes, a notice when your email or password changes, and the random ID of an account you delete.</li>
        <li><strong>Email inbox providers (ImprovMX and Google):</strong> what you write to us by email, and the random ID of an account you delete.</li>
        <li><strong>USDA FoodData Central:</strong> the food words or barcode you look up, with nothing about you.</li>
        <li><strong>Open Food Facts:</strong> the barcode you scan, with nothing about you.</li>
      </ul>
      <p>Each company that handles your personal data for us must give it the same or equal protection as this policy, and may use it only for the job above.</p>
      <h2>Subscriptions</h2>
      <p>Apple handles payment on iPhone, and Google Play on Android. RevenueCat tells us whether your subscription is active, whether it is a trial, and when it started, ended, was cancelled or refunded, using a random user ID. We never see your card.</p>
      <h2>Emails about your account</h2>
      <p>If you ask to reset your password or change your email, we send a one-time code through our email provider, Resend. The code works for 30 minutes and we keep only a scrambled copy of it. When your email or password changes in the app, we send a short notice, to your old address if the email changed. Resend receives only the email address and the message.</p>
      <p>After an email change we keep a scrambled copy of your old address for 30 days, so we can help if someone else changed it.</p>
      <h2>Security and backups</h2>
      <p>Everything travels encrypted (HTTPS) and is stored encrypted by our database provider. Each night we save an encrypted backup so your log survives a mistake or outage. Backups are kept for 35 days and then deleted.</p>
      <p>If your data is ever exposed, we tell you by email and post a notice on this website. If you would rather get a letter, write to us with your address.</p>
      <h2>Deleting your data</h2>
      <p>In the app: the You tab, then Account, then Delete account. Without the app: see <a href="/delete-account">how to delete your account</a>. Your account, every log and any feedback you sent are deleted right away from the live service, and drop out of the encrypted backups within 35 days. We keep only the random ID of the account, to have what PostHog and RevenueCat hold under it deleted within 30 days. It stays in our database for up to 60 days, and in an email to ourselves.</p>
      <h2>Washington and Nevada</h2>
      <p>If you live there, you have more rights over your health data: see our <a href="/health-data-privacy">consumer health data privacy policy</a> for Washington and <a href="/nevada-health-data-privacy">the one for Nevada</a>.</p>
      <h2>Contact</h2>
      <p>Questions: write to <a href="mailto:hello@erlanandco.com">hello@erlanandco.com</a>.</p>
    </main>
  );
}
