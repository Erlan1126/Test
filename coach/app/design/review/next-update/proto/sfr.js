const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
for(const s of ['light','dark'])for(let n=0;n<6;n++){
 const c=await b.newContext({viewport:{width:440,height:956},deviceScaleFactor:3,colorScheme:s});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto(`http://localhost:8772/storeframe.html?view=store&n=${n}&scheme=${s}`);await p.waitForTimeout(900);
 await (await p.$('.store')).screenshot({path:`sfo/sately-${s}-${n+1}.png`});await c.close();}
await b.close();console.log('done');})();
