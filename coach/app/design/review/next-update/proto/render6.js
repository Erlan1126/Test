const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const out=process.argv[2]||'ext';
 const go=async(url,file,vw,vh,dsf,sel)=>{const p=await b.newPage({viewport:{width:vw,height:vh},deviceScaleFactor:dsf});
  await p.goto('http://localhost:8769/'+url);await p.waitForSelector('body[data-ready]');await p.waitForTimeout(150);
  const el=sel?await p.$(sel):null; await (el||p).screenshot({path:`${out}/${file}`,...(el?{}:{fullPage:true})});await p.close();};
 for(const s of ['light','dark']){
  await go(`extras.html?view=widget&scheme=${s}`,`widget-after-${s}.png`,620,400,2,'.wall');
  await go(`extras.html?view=widget&scheme=${s}`,`widget-after-${s}@3.png`,620,400,3,'.wall');
  for(let f=0;f<6;f++) await go(`extras.html?view=reveal&f=${f}&scheme=${s}`,`reveal-${s}-${f}.png`,393,852,2,'.frame');
  for(let n=0;n<6;n++) await go(`extras.html?view=store&n=${n}&scheme=${s}`,`store-${s}-${n+1}.png`,440,956,3,'.store');
 }
 await b.close();})();
