// The public landing page at sately.vercel.app. Plain HTML forms (no client JS): POST /api/waitlist, which
// redirects back here with ?joined=1 or ?err=... . Once 1.0 is approved, set PREORDER_URL (the apps.apple.com
// link) in Vercel and every form becomes a "Pre-order on the App Store" button.
import type { Metadata } from "next";
import { BRAND } from "@/lib/brand.ts";
import { landingCss } from "./landing-css.ts";

export const metadata: Metadata = {
  title: `${BRAND}: the GLP-1 meal coach`,
  description: "Support your muscle while you lose. A calm meal coach for GLP-1 medicines, coming to iPhone in January 2027.",
  openGraph: {
    title: `${BRAND}: the GLP-1 meal coach`,
    description: "Support your muscle while you lose. Coming to iPhone, January 2027.",
    images: ["/landing/today-phone.webp"],
  },
};

/** Only an App Store link is accepted, so a typo in Vercel can't send visitors somewhere else. */
function preorderUrl(): string {
  const raw = (process.env.PREORDER_URL ?? "").trim();
  return /^https:\/\/apps\.apple\.com\//.test(raw) ? raw : "";
}

const ERRORS: Record<string, string> = {
  email: "That email doesn't look right. Please check it and try again.",
  busy: "Too many tries from this network. Please try again in an hour.",
  down: "Something went wrong on our side. Please try again in a minute.",
};

type State = { joined: boolean; err: string; preorder: string; src: string };

/** Where the visitor came from (bio links use ?src=ig etc.), so we can see which channel brings sign-ups. */
const SRC = new Set(["ig", "tiktok", "fb", "youtube"]);

function Join({ source, state }: { source: string; state: State }) {
  if (state.preorder) return <p><a className="btn" href={state.preorder}>Pre-order on the App Store</a></p>;
  if (state.joined) return <p className="note" role="status">You&apos;re on the list. We&apos;ll email you the day {BRAND} is out.</p>;
  return (
    <>
      {state.err && <p className="note err" role="alert">{ERRORS[state.err] ?? ERRORS.down}</p>}
      <form className="join" method="post" action="/api/waitlist">
        <input type="email" name="email" required maxLength={254} placeholder="Your email" autoComplete="email" aria-label="Email" />
        <input type="hidden" name="source" value={state.src || source} />
        {/* Honeypot: people never see or fill it; form bots do. */}
        <label className="hp" aria-hidden="true">Company<input type="text" name="company" tabIndex={-1} autoComplete="off" /></label>
        <button className="btn" type="submit">Join the waitlist</button>
      </form>
    </>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const state: State = { joined: one(sp.joined) === "1", err: one(sp.err), preorder: preorderUrl(), src: SRC.has(one(sp.src)) ? one(sp.src) : "" };
  const open = !state.preorder && !state.joined;

  return (
    <div className="landing">
      <style>{landingCss}</style>
      <div className="lw">
        <header><img src="/landing/lockup.svg" alt="sately." width={109} height={34} /></header>

        <div className="hero" id="join">
          <div>
            <span className="when">{state.preorder ? "Pre-order now. Out on iPhone January 12, 2027" : "Coming to iPhone, January 2027"}</span>
            <h1>Support your muscle<br /><em>while you lose.</em></h1>
            <p className="lede">A calm meal coach for GLP-1 medicines. Snap a meal to see its protein, ask your AI coach what to eat, and get through the rough days after your shot.</p>
            <Join source="hero" state={state} />
            {open && <p className="fine">One email when {BRAND} is ready, plus launch pricing. No spam.</p>}
          </div>
          <img className="phone" src="/landing/today-phone.webp" width={720} height={1494}
            alt={`${BRAND} Today screen: 52 of 110 g protein, a How do you feel today check-in and meals`} />
        </div>

        <section className="why">
          <div>
            <div className="stat">9.7%</div>
            <p className="src">Lean mass lost over 68 weeks on semaglutide, STEP 1 body-composition substudy (Wilding et al., NEJM 2021).</p>
          </div>
          <div>
            <h2>Losing weight is the easy part to measure.</h2>
            <p>When you eat a lot less, some of what comes off can be muscle. Enough protein, spread through the day, plus a little strength work helps you keep it. {BRAND} makes that simple on the days you can barely eat.</p>
          </div>
        </section>

        <section>
          <h2>Everything for your GLP-1 week, nothing extra.</h2>
          <div className="feat">
            <figure><img src="/landing/photo-phone.webp" alt="" loading="lazy" width={720} height={1494} /><h3>Snap your plate</h3><p>One photo logs the meal and shows its protein.</p></figure>
            <figure><img src="/landing/rough-phone.webp" alt="" loading="lazy" width={720} height={1494} /><h3>Gentle on rough days</h3><p>Tell it you feel queasy and it switches to easy foods that still count.</p></figure>
            <figure><img src="/landing/shot-phone.webp" alt="" loading="lazy" width={720} height={1494} /><h3>Your dose week</h3><p>Log each shot and site. {BRAND} suggests where to rotate next.</p></figure>
            <figure><img src="/landing/progress-phone.webp" alt="" loading="lazy" width={720} height={1494} /><h3>Progress you can keep</h3><p>Weight, streaks and a summary you can show your doctor.</p></figure>
          </div>
        </section>

        <section className="coachwrap">
          <div className="coach">
            <div>
              <h2>Ask your <em>AI coach</em>.</h2>
              <p>Not sure what to eat? Ask. Had dinner already? Just tell it, and the coach logs it for you. It knows your protein target and how you feel today.</p>
              <p className="fine">Sately&apos;s coach is AI, not a person or a medical professional.</p>
              <ul>
                <li>&ldquo;What should I have for dinner?&rdquo;</li>
                <li>&ldquo;I had grilled salmon with quinoa.&rdquo;</li>
                <li>&ldquo;I feel sick today, what can I eat?&rdquo;</li>
              </ul>
            </div>
            <img src="/landing/coach-phone.webp" loading="lazy" width={720} height={1494}
              alt={`${BRAND} Coach chat suggesting a salmon dinner with about 38 g of protein`} />
          </div>
        </section>

        <section className="price">
          <div>
            <h2>Simple pricing.</h2>
            <p>Free to download and start. Pro unlocks unlimited photo checks and more time with the AI coach. New subscribers get the first week free.</p>
          </div>
            <div className="cards">
              <div className="pcard"><span className="tag">Best value</span><b>$49.99 / year</b><span className="src">About $4.17 a month</span></div>
              <div className="pcard"><span className="tag">&nbsp;</span><b>$9.99 / month</b><span className="src">Cancel anytime</span></div>
            </div>
        </section>

        <section className="faq">
          <h2>Questions</h2>
          <dl>
            <div className="col">
              <div><dt>Which medicines does it work with?</dt> <dd>Any GLP-1 or GIP/GLP-1 medicine, like semaglutide or tirzepatide, weekly shots or daily pills.</dd></div>
              <div><dt>Is the coach a real person?</dt> <dd>No. The coach is AI. It answers food questions and can log meals for you, and it never gives advice about your medicine or dose.</dd></div>
            </div>
            <div className="col">
              <div><dt>Is this medical advice?</dt> <dd>No. {BRAND} is a food and habit tracker. It never tells you what dose to take. Follow your doctor&apos;s plan.</dd></div>
              <div><dt>What happens to my data?</dt> <dd>Your meals and notes are yours. We don&apos;t sell data or show ads. <a href="/privacy">Privacy policy</a></dd></div>
              <div><dt>When can I get it?</dt> <dd>{state.preorder ? "Pre-order now and it downloads to your iPhone on January 12, 2027." : "January 2027 on iPhone. Join the waitlist and we'll email you the day it's out."}</dd></div>
            </div>
          </dl>
        </section>

        <section className="cta">
          <h2>Be first in line.</h2>
          <Join source="footer" state={state} />
          <p className="fine">Not medical advice. Talk to your doctor about your medicine.</p>
        </section>

        <footer>
          <div><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/support">Support</a><a href="mailto:hello@erlanandco.com">hello@erlanandco.com</a></div>
          <div>&copy; 2026 Erlan &amp; Co. LLC</div>
        </footer>
      </div>
    </div>
  );
}
