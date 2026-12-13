// Styles for the public landing page (app/page.tsx). Scoped under .landing so the legal pages keep their own look.
// Warm minimal brand: Design's tokens (bg #F7F2EB, ink #1C1427, accent #C2582B, night #1C1427, sun #FFB155). No green.
export const landingCss = `
.landing{--surface:#FFFDF9;--ink-2:#5E5566;--line:rgba(28,20,39,.10);--accent:#C2582B;--night:#1C1427;--sun:#FFB155;
  font:17px/1.55 -apple-system,"SF Pro Text",system-ui,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;letter-spacing:-.01em}
.landing a{color:inherit}
.landing .lw{max-width:1080px;margin:0 auto;padding:0 24px}
.landing header{padding:28px 0}
.landing header img{height:34px;width:auto;display:block}
.landing .hero{display:grid;grid-template-columns:1.1fr .9fr;gap:56px;align-items:center;padding:40px 0 72px}
.landing h1{font:700 clamp(2.3rem,4.4vw,3.2rem)/1.06 -apple-system,"SF Pro Display",system-ui,"Helvetica Neue",Arial,sans-serif;letter-spacing:-.025em;margin:0 0 20px;text-wrap:balance}
.landing h1 em,.landing h2 em{font-style:normal;color:var(--accent)}
.landing .lede{font-size:1.18rem;color:var(--ink-2);max-width:30em;margin:0 0 32px}
.landing form.join{display:flex;gap:10px;max-width:460px}
.landing form.join input[type=email]{flex:1;min-width:0;font:inherit;font-size:16px;padding:15px 18px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}
.landing form.join input:focus{outline:2px solid var(--accent);outline-offset:1px}
.landing .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.landing .btn{font:600 16px/1 inherit;font-family:inherit;border:0;border-radius:999px;padding:16px 24px;background:var(--ink);color:#fff;cursor:pointer;white-space:nowrap;text-decoration:none;display:inline-block}
.landing .btn:hover{background:#3a3043}
.landing .fine{font-size:.82rem;color:var(--ink-2);margin:12px 0 0}
.landing .note{font-size:.95rem;margin:0 0 14px;padding:12px 16px;border-radius:14px;background:var(--surface);border:1px solid var(--line);max-width:460px}
.landing .note.err{border-color:var(--accent)}
.landing .when{display:inline-block;font-size:.85rem;font-weight:600;color:var(--accent);margin:0 0 18px;letter-spacing:.02em}
.landing .phone{width:100%;height:auto;max-width:340px;justify-self:center;filter:drop-shadow(0 30px 40px rgba(28,20,39,.22));display:block}
.landing section{padding:72px 0;border-top:1px solid var(--line)}
.landing h2{font:700 clamp(1.8rem,3.4vw,2.6rem)/1.1 -apple-system,"SF Pro Display",system-ui,"Helvetica Neue",Arial,sans-serif;letter-spacing:-.02em;margin:0 0 16px;text-wrap:balance}
.landing .why{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}
.landing .stat{font:700 clamp(4rem,9vw,6.5rem)/1 -apple-system,"SF Pro Display",system-ui,sans-serif;letter-spacing:-.04em;color:var(--accent)}
.landing .src{font-size:.8rem;color:var(--ink-2)}
.landing .feat{display:grid;grid-template-columns:repeat(4,1fr);gap:28px;margin-top:36px}
.landing .feat figure{margin:0}
.landing .feat img{width:100%;height:auto;filter:drop-shadow(0 18px 24px rgba(28,20,39,.18));display:block}
.landing .feat h3{font-size:1.05rem;margin:18px 0 6px}
.landing .feat p{margin:0;color:var(--ink-2);font-size:.95rem}
.landing .coachwrap{border:0;padding-top:24px}
.landing .coach{background:var(--night);color:#F7F2EB;border-radius:36px;padding:64px;display:grid;grid-template-columns:1fr 300px;gap:56px;align-items:center}
.landing .coach h2 em{color:var(--sun)}
.landing .coach p{color:rgba(247,242,235,.75)}
.landing .coach img{width:100%;height:auto;filter:drop-shadow(0 0 1px rgba(247,242,235,.35)) drop-shadow(0 24px 40px rgba(0,0,0,.45));display:block}
.landing .coach ul{padding:0;margin:24px 0 0;list-style:none}
.landing .coach li{padding:10px 0;border-top:1px solid rgba(247,242,235,.12)}
.landing .price{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}
.landing .faq dl{display:grid;grid-template-columns:1fr 1fr;column-gap:56px}

.landing .cards{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.landing .pcard{background:var(--surface);border:1px solid var(--line);border-radius:24px;padding:28px}
.landing .pcard b{font-size:1.6rem;display:block;letter-spacing:-.02em}
.landing .tag{font-size:.78rem;font-weight:600;color:var(--accent);min-height:1.2em;display:block}
.landing dl{margin:0}
.landing dt{font-weight:600;margin:20px 0 4px}
.landing dd{margin:0;color:var(--ink-2)}
.landing .cta{text-align:center}
.landing .cta form.join,.landing .cta .note{margin:28px auto 0}
.landing footer{padding:40px 0 56px;border-top:1px solid var(--line);font-size:.85rem;color:var(--ink-2);display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap}
.landing footer a{margin-right:18px}
@media (max-width:860px){
 .landing .hero,.landing .why,.landing .price,.landing .coach{grid-template-columns:1fr}
 .landing .faq dl{grid-template-columns:1fr}
 .landing .hero{gap:40px;padding-top:16px}
 .landing .feat{grid-template-columns:1fr 1fr}
 .landing .coach{padding:40px 28px;border-radius:28px}
 .landing .coach img{max-width:280px;margin:0 auto}
}
@media (max-width:520px){
 .landing form.join{flex-direction:column}.landing .btn{width:100%;text-align:center}
 .landing .feat{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:78%;overflow-x:auto;scroll-snap-type:x mandatory;gap:16px;padding-bottom:8px}.landing .feat figure{scroll-snap-align:center;max-width:none}.landing .cards{grid-template-columns:1fr}
}`;
