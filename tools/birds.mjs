import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'] });
const p = await b.newPage(); const errs=[]; p.on('pageerror', e=>errs.push(e.message)); await p.setViewport({width:800,height:500});
await p.goto((process.env.BASE||'file:///workspace/polonorte/dist/index.html')+'?'+(process.argv[2]||''), {timeout:120000}); await p.waitForFunction('window.__ready===true',{timeout:120000});
const mins=[]; for(let i=0;i<+(process.argv[3]||40);i++){ await new Promise(r=>setTimeout(r,1000)); const v=await p.evaluate(()=>window.__birds&&window.__birds()); if(v){ v.slice(0,-1).forEach((x,k)=>mins[k]=Math.min(mins[k]??99,x)); if(i%10==0) console.log(i, JSON.stringify(v)); } }
console.log('min clearance per bird', JSON.stringify(mins), errs); await b.close();
