// uso: node tools/shots.mjs outdir "q1" "q2" ...  (W,H env; móvil por defecto)
import puppeteer from 'puppeteer-core';
const [out, ...qs] = process.argv.slice(2); const W=+(process.env.W||412), H=+(process.env.H||915), mob=W<H;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'] });
for (const [i,q] of qs.entries()) { const p = await b.newPage(); const errs=[]; p.on('pageerror', e=>errs.push(e.message)); p.on('console', m=>{ if(m.type()==='error') errs.push(m.text()); });
  await p.setViewport({ width: W, height: H, deviceScaleFactor: 1, isMobile: mob, hasTouch: mob });
  await p.goto((process.env.BASE||'file:///workspace/antartida/dist/index.html')+'?'+q, { waitUntil:'load', timeout:120000 });
  await p.waitForFunction('window.__ready === true', { timeout: 120000 }).catch(()=>errs.push('no ready'));
  await new Promise(r=>setTimeout(r,+(process.env.WAIT||6000)));
  const name=`${out}/${String(i).padStart(2,'0')}.png`; await p.screenshot({ path: name });
  console.log(name, q, JSON.stringify(await p.evaluate(()=>({peng: window.__peng&&window.__peng(), m: window.__models, birds: window.__birds&&window.__birds()}))), errs.slice(0,3).join(' | ')); await p.close(); }
await b.close();
