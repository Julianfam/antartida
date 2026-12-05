import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
for (const [w,h,n] of [[1366,768,'desk'],[412,915,'phone']]) { const p=await b.newPage(); await p.setViewport({width:w,height:h});
await p.goto(process.argv[2]||'file:///workspace/hub/web/index.html'); await new Promise(r=>setTimeout(r,2500));
await p.evaluate(()=>{const e=[...document.querySelectorAll('*')].find(x=>x.children.length<8&&/Antártida/.test(x.textContent)&&x.offsetHeight>100); (e||document.body).scrollIntoView({block:'center'});}); await new Promise(r=>setTimeout(r,1200));
await p.screenshot({path:`/workspace/hub/qa/hub_antartida_${n}.png`}); }
await b.close();
