// The public landing page at sately.vercel.app. Plain HTML forms (no client JS): POST /api/waitlist, which
// redirects back here with ?joined=1 or ?err=... . Once 1.0 is approved, set PREORDER_URL (the apps.apple.com
// link) in Vercel and every form becomes a "Pre-order on the App Store" button.
// Launch day: set APP_STORE_URL (same kind of link) and the page says "Out now on iPhone" with a download button. It wins
// over PREORDER_URL, and the email form stays, for Android and the free protein list.
// Version 1.1.0's release day: set SITE_PLAN=2 for the $12.99 / $79.99 prices the "all AI is Pro" texts
// and the headline "Sately makes protein simple."
import type { Metadata } from "next";
import { BRAND } from "@/lib/brand.ts";
import { landingCss } from "./landing-css.ts";
import { ProteinList } from "./protein-list.tsx";

export async function generateMetadata(): Promise<Metadata> {
  const live = !!storeUrl("APP_STORE_URL");
  // 1.1.0's headline puts the name first (Alejandro, Dec 23); GLP-1 stays in the smaller line under it.
  const claim = process.env.SITE_PLAN === "2" ? `${BRAND} makes protein simple.` : "Eat enough protein while losing weight.";
  return {
    title: `${BRAND}: the GLP-1 AI meal coach`,
    description: `${claim} A calm AI meal coach for ${process.env.SITE_PLAN === "2" ? "people taking GLP-1 medicines" : "GLP-1 medicines"}, ${live ? "out now on iPhone" : "coming to iPhone in January 2027"}.`,
    openGraph: {
      title: `${BRAND}: the GLP-1 AI meal coach`,
      description: `${claim} ${live ? "Out now on iPhone." : "Coming to iPhone, January 2027."}`,
      images: ["/landing/today-phone.webp"],
    },
  };
}

/** Only an App Store link is accepted, so a typo in Vercel can't send visitors somewhere else. */
function storeUrl(name: "PREORDER_URL" | "APP_STORE_URL"): string {
  const raw = (process.env[name] ?? "").trim();
  return /^https:\/\/apps\.apple\.com\//.test(raw) ? raw : "";
}

const ERRORS: Record<string, string> = {
  email: "That email doesn't look right. Please check it and try again.",
  busy: "Too many tries from this network. Please try again in an hour.",
  down: "Something went wrong on our side. Please try again in a minute.",
};

type State = { joined: "" | "new" | "already"; err: string; preorder: string; live: string; src: string };

/** Where the visitor came from (bio links use ?src=ig etc.), so we can see which channel brings sign-ups. */
const SRC = new Set(["ig", "tiktok", "fb", "youtube"]);

/** Apple counts downloads per channel when the link has our provider token (pt) and a campaign name (ct). */
function withCampaign(url: string, src: string): string {
  if (!url) return "";
  const u = new URL(url);
  if (u.searchParams.has("pt")) u.searchParams.set("ct", src || "site");
  return u.toString();
}

function Join({ source, state }: { source: string; state: State }) {
  // Once the app is out, the download button stays at the top, also for someone who just joined the list.
  if (state.live && source === "hero") return <>{state.joined && <p className="note" role="status">You&apos;re on the list. Your free protein list is below.</p>}<p><a className="btn" href={state.live}>Download on the App Store</a></p><p className="fine">Free to start on iPhone.</p></>;
  if (!state.live && state.preorder) return <p><a className="btn" href={state.preorder}>Pre-order on the App Store</a></p>;
  if (state.joined === "new") return <p className="note" role="status">You&apos;re on the list. {state.live ? <>We&apos;ll email you once, when {BRAND} is out on Android.</> : <>We&apos;ll email you once, the day {BRAND} launches.</>} Your free protein list is below.</p>;
  if (state.joined === "already") return <p className="note" role="status">You&apos;re already on the list. {state.live ? <>We&apos;ll email you when {BRAND} is out on Android.</> : <>We&apos;ll email you the day {BRAND} launches.</>} Your free protein list is below.</p>;
  return (
    <>
      {state.err && <p className="note err" role="alert">{ERRORS[state.err] ?? ERRORS.down}</p>}
      <form className="join" method="post" action="/api/waitlist" data-join>
        <label className="sr" htmlFor={`email-${source}`}>Email address</label>
        <input id={`email-${source}`} type="email" name="email" required maxLength={254} placeholder="Your email" autoComplete="email" />
        <input type="hidden" name="source" value={state.src || source} />
        {/* Honeypot: people never see or fill it; form bots do. */}
        <label className="hp" aria-hidden="true">Company<input type="text" name="company" tabIndex={-1} autoComplete="off" /></label>
        <button className="btn" type="submit">{state.live ? "Send me the list" : "Join the waitlist"}</button>
      </form>
      <p className="fine">Get our free list of 30 easy protein foods right away, then one email when {BRAND} {state.live ? "is out on Android" : "launches"}.</p>
    </>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const state: State = { joined: one(sp.joined) === "1" ? "new" : one(sp.joined) === "2" ? "already" : "", err: one(sp.err), preorder: storeUrl("PREORDER_URL"), live: "", src: SRC.has(one(sp.src)) ? one(sp.src) : "" };
  state.live = withCampaign(storeUrl("APP_STORE_URL"), state.src);
  const plan2 = process.env.SITE_PLAN === "2";
  const formBelow = !!state.live && !state.joined; // the sign-up form (and its error message) is only at the bottom then

  return (
    <div className="landing">
      <style>{landingCss}</style>
      <div className="lw">
        <header>
          <img src="/landing/lockup.svg" alt={BRAND} width={189} height={36} />
          {state.live ? <a className="hlink" href={state.live}>Get the app</a> : !state.preorder && <a className="hlink" href="#join">Join the waitlist</a>}
        </header>

        <div className={state.joined ? "hero joined" : "hero"} id={formBelow ? undefined : "join"}>
          <div>
            <span className="when">{state.live ? "Out now on iPhone" : state.preorder ? "Pre-order now. Out on iPhone January 12, 2027" : "Coming to iPhone, January 2027"}</span>
            <h1>{plan2 ? <>{BRAND} makes <em>protein simple.</em></> : <>Eat enough protein <em>while losing weight.</em></>}</h1>
            <p className="lede">{plan2
              ? <>A calm AI meal coach for people taking GLP&#8209;1 medicines. Track your protein, shots and rough days for free. With Pro, it estimates meals from a photo and helps you decide what to eat.</>
              : <>A calm AI meal coach for GLP&#8209;1 medicines. Snap a meal to estimate its protein, ask what to eat, and get through the rough days after your shot.</>}</p>
            <Join source="hero" state={state} />
          </div>
          <img className="phone" src="/landing/today-phone.webp" width={724} height={1498}
            alt={`${BRAND} Today screen: 52 of 110 g protein, a How do you feel today check-in and meals`} />
        </div>

        {state.joined && <ProteinList />}

        <section>
          <h2>A little help throughout your week</h2>
          <div className="feat">
            <figure><img src="/landing/photo-phone.webp" alt="" loading="lazy" width={724} height={1498} /><div><h3>Estimate protein from a photo</h3><p>One photo logs the meal and estimates its protein.{plan2 && " Part of Pro."}</p></div></figure>
            <figure><img src="/landing/rough-phone.webp" alt="" loading="lazy" width={724} height={1498} /><div><h3>Find gentler meals</h3><p>{plan2 ? "Tell your AI coach you feel queasy and it suggests easy foods that still count. Part of Pro." : "Tell it you feel queasy and it suggests easy foods that still count."}</p></div></figure>
            <figure><img src="/landing/shot-phone.webp" alt="" loading="lazy" width={724} height={1498} /><div><h3>Track your shots</h3><p>See when and where you logged your last shot.</p></div></figure>
            <figure><img src="/landing/progress-phone.webp" alt="" loading="lazy" width={724} height={1498} /><div><h3>See your progress</h3><p>Weight, protein streaks and a summary you can show your doctor.</p></div></figure>
          </div>
          <div className="dots" aria-hidden="true"><i className="on" /><i /><i /><i /></div>
        </section>

        <section className="coachwrap">
          <div className="coach">
            <div>
              <h2>Ask your AI coach</h2>
              <p>Not sure what to eat? Ask. Had dinner already? Just tell it, and the coach logs it for you. It knows your protein target and how you feel today.</p>
              <ul>
                <li>&ldquo;What should I have for dinner?&rdquo;</li>
                <li>&ldquo;I had grilled salmon with quinoa.&rdquo;</li>
                <li>&ldquo;I feel sick today, what can I eat?&rdquo;</li>
              </ul>
              <p className="aside">{BRAND}&apos;s coach is AI, not a person or a medical professional.{plan2 && " The coach is part of Pro."}</p>
            </div>
            <img src="/landing/coach-phone.webp" loading="lazy" width={724} height={1498}
              alt={`${BRAND} Coach chat suggesting a salmon dinner`} />
          </div>
        </section>

        <section className="why">
          <div>
            <div className="stat">9.7%</div>
            <p className="src">In a STEP 1 substudy, participants taking semaglutide lost an average of 9.7% of their starting lean body mass over 68 weeks. Lean mass includes more than muscle. (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8089287/">Wilding et al., J Endocr Soc, 2021</a>)</p>
          </div>
          <div>
            <h2>Why protein matters</h2>
            <p>When you eat a lot less, some of what comes off can be lean mass, not just fat. Enough protein, spread through the day, plus some strength work can help you hold on to muscle. {BRAND} makes protein simple on the days you can barely eat.</p>
          </div>
        </section>

        <section className="price">
          <div>
            <h2>Simple pricing</h2>
            {plan2 ? <>
              <p><b>Free:</b> log your shots, water, weight and side effects. Search foods, scan barcodes and save your usuals. Exports and your doctor summary are free too.</p>
              <p><b>Pro:</b> everything that uses AI. Estimates from photos, labels and meals you describe, with portion ranges. An AI coach that remembers your food preferences, with up to 20 chats a day. Meal ideas, a plan for the days after each shot, and the full Monday note.</p>
            </> : <>
              <p><b>Free:</b> log meals, shots, water and weight, 3 photo estimates to try, and 3 coach messages a day.</p>
              <p><b>Pro:</b> plan your week. A full Monday note from your AI coach, a gentle plan for the days after each shot, a coach that remembers what works for you with up to 20 messages a day, and photo estimates every day, with portion ranges.</p>
            </>}
          </div>
          <div>
            <div className="cards">
              <div className="pcard"><span className="tag">Yearly &middot; Save {plan2 ? "48" : "58"}%</span><b>{plan2 ? "$79.99" : "$49.99"} / year</b><span className="src">{plan2 ? <>7 days free, then about $6.67&nbsp;a&nbsp;month, billed yearly</> : <>7 days free, then about $4.17&nbsp;a&nbsp;month</>}</span></div>
              <div className="pcard"><span className="tag">Monthly</span><b>{plan2 ? "$12.99" : "$9.99"} / month</b><span className="src">{plan2 ? "No free trial. Cancel anytime" : "Cancel anytime"}</span></div>
            </div>
            <p className="terms">{plan2 && "US prices. "}The 7-day free trial is for eligible new subscribers on the yearly plan. Renews automatically until you cancel in your iPhone&apos;s Settings, at least 24 hours before renewal.</p>
          </div>
        </section>

        <section className="faq">
          <h2>Questions</h2>
          <dl>
            <div className="col">
              <div><dt>Which medicines is it for?</dt> <dd>People taking GLP&#8209;1 or GIP/GLP&#8209;1 medicines, like semaglutide or tirzepatide, as weekly shots or daily pills. It tracks food and habits; it doesn&apos;t change how your medicine works.</dd></div>
              <div><dt>Is the coach a real person?</dt> <dd>No. The coach is AI. It answers food questions and can log meals for you, and it never gives advice about your medicine or dose.</dd></div>
              <div><dt>What&apos;s free?</dt> <dd>{plan2 ? "Tracking is free: shots, water, weight, side effects, food search, barcode scans and your saved usuals. Your export, doctor summary and every safety feature are always free. Everything that uses AI is part of Pro: photo, label and described-meal estimates, the coach, meal ideas, the plan for the days after each shot, and the full Monday note. New yearly subscribers can try Pro free for 7 days." : <>Logging meals, shots, water and weight is free, with 3 photo estimates to try and 3 coach messages a day. Your export and doctor summary are always free. Pro adds the full Monday note, a plan for the days after each shot, coach memory, photo estimates every day and up to 20 coach messages a day.</>}</dd></div>
            </div>
            <div className="col">
              <div><dt>Is this medical advice?</dt> <dd>No. {BRAND} is a food and habit tracker. It never tells you what dose to take. Follow your doctor&apos;s plan. Can&apos;t keep fluids down? Call your doctor.</dd></div>
              <div><dt>What happens to my photos and chats?</dt> <dd>Meal photos and coach messages, with what the answer needs (like your goals, recent protein and where you are in your shot week), are sent to our AI provider, Anthropic, to write the answer, and aren&apos;t used to train its models. We don&apos;t keep your photos or your coach chat on our servers; the chat history is saved on your phone and in its backup, if you make one. We never sell data or show ads. <a href="/privacy">Privacy policy</a></dd></div>
              <div><dt>Is there an Android version?</dt> <dd>Not yet. {BRAND} is iPhone only for now. {state.live ? "Leave your email below and we'll write once, when the Android app is out." : state.preorder ? "Pre-order now; it downloads on January 12, 2027." : "It arrives in January 2027."}</dd></div>
            </div>
          </dl>
        </section>

        <section className="cta" id={formBelow ? "join" : undefined}>
          <h2>{state.live ? "On Android, or just want the food list?" : "Get notified at launch."}</h2>
          <Join source="footer" state={state} />
        </section>

        <footer>
          <nav><a href="/privacy">Privacy</a><a href="/health-data-privacy">Consumer health data privacy</a><a href="/nevada-health-data-privacy">Nevada health data privacy</a><a href="/terms">Terms</a><a href="/support">Support</a><a href="/delete-account">Delete account</a><a href="mailto:hello@erlanandco.com">hello@erlanandco.com</a></nav>
          <p>Not medical advice. Talk to your doctor about your medicine.<br />&copy; {new Date().getFullYear()} Erlan &amp; Co. LLC</p>
        </footer>
      </div>
      {/* Loading state: the button says so and can't be pressed twice. Works without it too. */}
      <script dangerouslySetInnerHTML={{ __html: `document.querySelectorAll("form[data-join]").forEach(function(f){f.addEventListener("submit",function(){var b=f.querySelector("button");b.disabled=true;b.textContent="${state.live ? "Sending" : "Joining"}\u2026";});});var g=document.querySelector(".landing .feat"),d=document.querySelectorAll(".landing .dots i");if(g&&d.length){g.addEventListener("scroll",function(){var i=Math.round(g.scrollLeft/(g.scrollWidth-g.clientWidth||1)*(d.length-1));d.forEach(function(x,k){x.className=k===i?"on":"";});},{passive:true});}` }} />
    </div>
  );
}
