// uso: node tools/shot.mjs "query" salida.png [espera_ms] [ancho] [alto] [movil 0/1]
import puppeteer from 'puppeteer-core';
const [q = '', out = 'qa/shot.png', wait = '4000', W = '1280', H = '720', mob = '0'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await browser.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
if (mob === '1') { await page.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36'); await page.setViewport({ width: +W, height: +H, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: +W > +H }); }
else if (mob === '2') { await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'); await page.setViewport({ width: +W, height: +H, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: +W > +H }); }
else await page.setViewport({ width: +W, height: +H });
await page.goto((process.env.BASE || 'file:///workspace/polonorte/dist/index.html') + '?qa=1&' + q, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.__ready === true', { timeout: 120000 }).catch((e) => errs.push('no ready'));
await new Promise((r) => setTimeout(r, +wait));
if (process.env.EVAL) console.log('eval', JSON.stringify(await page.evaluate(process.env.EVAL)));
if(0)0;
const info = await page.evaluate(() => ({ fps: window.__fps, errors: window.__errors, tier: window.__tier() }));
await page.screenshot({ path: out });
console.log(JSON.stringify({ out, ...info, console: errs.slice(0, 10) }));
await browser.close();
