// uso: node tools/seq.mjs "query" prefijo n intervalo_ms  (móvil Android, sin qa)
import puppeteer from 'puppeteer-core';
const [q='', pre='qa/seq/f', n='12', iv='2500'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'] });
const p = await b.newPage(); const errs=[]; p.on('pageerror', e=>errs.push(e.message));
await p.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36');
await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await p.goto((process.env.BASE||'file:///workspace/antartida/dist/index.html')+'?'+q, { waitUntil:'load', timeout:120000 });
await p.waitForFunction('window.__ready === true', { timeout: 120000 }).catch(()=>errs.push('no ready'));
await new Promise(r=>setTimeout(r,1500)); await p.evaluate(()=>{ for (const b of document.querySelectorAll('button')) if (/Saltar|Skip/.test(b.textContent)) b.click(); });
for (let i=0;i<+n;i++){ await new Promise(r=>setTimeout(r,+iv)); await p.screenshot({ path: `${pre}${String(i).padStart(2,'0')}.png` }); if (process.env.DBG) console.log(i, JSON.stringify(await p.evaluate(()=>window.__pn&&window.__pn()))); }
console.log(JSON.stringify({ tier: await p.evaluate(()=>window.__tier&&window.__tier()), fps: await p.evaluate(()=>window.__fps), errs }));
await b.close();
