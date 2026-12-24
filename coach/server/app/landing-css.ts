// Styles for the public landing page (app/page.tsx). Scoped under .landing so the legal pages keep their own look.
// Warm minimal brand: cream, ink, one burnt amber (#B4501F on cream, 4.9:1) and its brighter tint on ink. No green.
export const landingCss = `
.landing{--surface:#FFFDF9;--ink-2:#5A5262;--line:rgba(28,20,39,.10);--accent:#B4501F;--accent-on-ink:#EE9466;--night:#1C1427;
  font:17px/1.55 -apple-system,"SF Pro Text",system-ui,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;letter-spacing:-.01em}
.landing a{color:inherit}
.landing .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.landing .lw{max-width:1080px;margin:0 auto;padding:0 24px}
.landing header{padding:24px 0;display:flex;align-items:center;justify-content:space-between}
.landing header img{height:36px;width:auto;display:block}
.landing .hlink{font-weight:600;font-size:.95rem;text-decoration:none;padding:12px 0;color:var(--ink)}
.landing .hlink:hover{color:var(--accent)}
.landing .hero{display:grid;grid-template-columns:1.15fr .85fr;gap:56px;align-items:center;padding:32px 0 88px}
.landing h1{font:700 clamp(2.15rem,4.6vw,3.3rem)/1.06 -apple-system,"SF Pro Display",system-ui,"Helvetica Neue",Arial,sans-serif;letter-spacing:-.025em;margin:0 0 20px;text-wrap:balance}
.landing h1 em,.landing h2 em{font-style:normal;color:var(--accent)}
.landing h1 em{display:block}
.landing .lede{font-size:1.15rem;color:var(--ink-2);max-width:30em;margin:0 0 32px}
.landing form.join{display:flex;gap:10px;max-width:460px}
.landing form.join input[type=email]{flex:1;min-width:0;font:inherit;font-size:16px;padding:15px 18px;border-radius:999px;border:1px solid rgba(28,20,39,.18);background:var(--surface);color:var(--ink)}
.landing form.join input:focus-visible,.landing .btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.landing .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.landing .btn{font:600 16px/1 inherit;font-family:inherit;border:0;border-radius:999px;padding:16px 24px;background:var(--ink);color:#fff;cursor:pointer;white-space:nowrap;text-decoration:none;display:inline-block;transition:background .15s}
.landing .btn:hover{background:#3a3043}
.landing .btn:disabled{opacity:.6;cursor:default}
.landing .fine{font-size:.875rem;color:var(--ink-2);margin:12px 0 0}
.landing .note{font-size:1rem;margin:0;padding:14px 18px;border-radius:14px;background:var(--surface);border:1px solid var(--line);max-width:460px}
.landing .note.err{border-color:var(--accent);margin-bottom:14px}
.landing .when{display:inline-block;font-size:.875rem;font-weight:600;color:var(--accent);margin:0 0 18px;letter-spacing:.01em}
.landing .phone{width:100%;height:auto;max-width:315px;justify-self:center;filter:drop-shadow(0 20px 24px rgba(28,20,39,.14));display:block}
.landing section{padding:88px 0}
.landing h2{font:600 clamp(1.9rem,3.3vw,2.5rem)/1.12 -apple-system,"SF Pro Display",system-ui,"Helvetica Neue",Arial,sans-serif;letter-spacing:-.02em;margin:0 0 16px;text-wrap:balance}
.landing .feat{display:grid;grid-template-columns:1fr 1fr;gap:64px 48px;margin-top:48px;justify-items:center}
.landing .feat figure{margin:0;width:100%;max-width:340px}
.landing .feat img{width:280px;max-width:100%;height:auto;filter:drop-shadow(0 12px 16px rgba(28,20,39,.12));display:block;margin:0 auto}
.landing .feat h3{font-size:1.15rem;margin:24px 0 6px;letter-spacing:-.015em;white-space:nowrap}
.landing .feat p{margin:0;color:var(--ink-2);font-size:1rem}
.landing .dots{display:none}
.landing .coachwrap{padding-top:8px}
.landing .coach{background:var(--night);color:#F7F2EB;border-radius:36px;padding:64px;display:grid;grid-template-columns:1fr 300px;gap:56px;align-items:center}
.landing .coach h2 em{color:var(--accent-on-ink)}
.landing .coach p{color:rgba(247,242,235,.78)}
.landing .coach .aside{font-size:.875rem;color:rgba(247,242,235,.62);margin-top:24px}
.landing .coach img{width:100%;height:auto;filter:drop-shadow(0 0 1px rgba(247,242,235,.35)) drop-shadow(0 18px 28px rgba(0,0,0,.35));display:block}
.landing .coach ul{padding:0;margin:24px 0 0;list-style:none}
.landing .coach li{padding:6px 0;color:#F7F2EB;font-style:italic}
.landing .why{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}
.landing .stat{font:700 64px/1 -apple-system,"SF Pro Display",system-ui,sans-serif;letter-spacing:-.03em;color:var(--accent);margin-bottom:12px}
.landing .src{font-size:.875rem;line-height:1.35;color:var(--ink-2)}.landing .pcard .src{display:block}
.landing .src a{text-decoration:underline;text-underline-offset:2px}
.landing .price{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center;border-top:1px solid var(--line)}
.landing .price p b{color:var(--ink)}
.landing .cards{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.landing .pcard{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:24px}
.landing .pcard b{font-size:1.5rem;display:block;letter-spacing:-.02em;margin:4px 0 2px}
.landing .tag{font-size:.875rem;font-weight:600;color:var(--accent);display:block}
.landing .terms{font-size:.875rem;color:var(--ink-2);margin:14px 0 0}
.landing .faq dl{display:grid;grid-template-columns:1fr 1fr;column-gap:56px;margin:8px 0 0}
.landing dt{font-weight:600;margin:24px 0 4px}
.landing dd{margin:0;color:var(--ink-2)}
.landing .cta{text-align:center;border-top:1px solid var(--line)}
.landing .cta form.join,.landing .cta .note{margin:28px auto 0}
.landing footer{padding:32px 0 48px;border-top:1px solid var(--line);font-size:.875rem;color:var(--ink-2);display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap}
.landing footer nav{display:flex;flex-wrap:wrap}
.landing footer a{display:inline-flex;align-items:center;min-height:44px;margin-right:20px}
.landing footer p{margin:10px 0 0;text-align:right}
.landing .gift{padding:8px 0 72px}
.landing .giftlede{color:var(--ink-2);margin:0 0 32px;max-width:34em}
.landing .giftgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:40px 48px}
.landing .gift h3{font-size:1.15rem;margin:0;letter-spacing:-.015em}
.landing .gift .src{margin:2px 0 8px}
.landing .gift ul{list-style:none;margin:0;padding:0}
.landing .gift li{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:9px 0;border-top:1px solid var(--line);font-size:1rem;line-height:1.3}
.landing .gift li b{font-weight:600;color:var(--accent);white-space:nowrap;font-variant-numeric:tabular-nums}
.landing .gift small{font-size:.875rem;color:var(--ink-2);white-space:nowrap}
.landing .gifttip{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:24px;align-self:start}
.landing .gifttip p{font-size:.95rem;color:var(--ink-2);margin:10px 0 0}
@media (max-width:860px){
 .landing .giftgrid{grid-template-columns:1fr;gap:36px}
 .landing .hero.joined .phone{display:none}
 .landing .hero.joined{padding-bottom:40px}
 .landing .gift{padding:0 0 48px}
 .landing .hero,.landing .why,.landing .price,.landing .coach{grid-template-columns:1fr}
 .landing .faq dl{grid-template-columns:1fr}
 .landing .hero{gap:40px;padding:16px 0 4px}
 .landing .phone{max-width:290px}
 .landing section{padding:60px 0}
 .landing .coach{padding:40px 28px;border-radius:28px}
 .landing .coach img{max-width:280px;margin:0 auto}
 .landing .stat{font-size:48px}
 .landing footer p{text-align:left}
}
@media (max-width:359px){.landing header img{height:28px}}
@media (max-width:520px){
 .landing h1{font-size:2.15rem}
 .landing form.join{flex-direction:column}.landing .btn{width:100%;text-align:center}
 .landing .feat{display:grid;grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:80%;overflow-x:auto;scroll-snap-type:x mandatory;gap:16px;
   padding:8px 24px 28px;margin:24px -24px 0;scroll-padding:0 24px;scrollbar-width:none;justify-items:stretch}
 .landing .feat::-webkit-scrollbar{display:none}
 .landing .feat figure{scroll-snap-align:start;max-width:none}
 .landing .feat img{width:100%;max-width:280px;margin:0}
 .landing .feat h3{white-space:normal}
 .landing .dots{display:flex;gap:8px;justify-content:center;margin-top:4px}
 .landing .dots i{width:6px;height:6px;border-radius:3px;background:rgba(28,20,39,.2)}
 .landing .dots i.on{background:var(--ink)}
 .landing .cards{grid-template-columns:1fr}
 .landing .pcard{padding:20px}
}`;
