// uso: node tools/clip.mjs "query&step" salida.mp4 segundos_sim  (escritorio 960x540; paso fijo 1/24 s, captura a 12 fps)
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { execSync } from 'child_process';
const [q = '', out = 'clip.mp4', secs = '14'] = process.argv.slice(2); const dir = out + '_f'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.setViewport({ width: 960, height: 540 });
await p.goto((process.env.BASE || 'file:///workspace/antartida/dist/index.html') + '?' + q, { waitUntil: 'load', timeout: 120000 });
await p.waitForFunction('window.__ready === true', { timeout: 120000 }).catch(() => errs.push('no ready')); await p.evaluate(() => document.documentElement.classList.add('noui'));
await p.waitForFunction('window.__models', { timeout: 120000 }).catch(() => errs.push('no models')); await new Promise((r) => setTimeout(r, 1500));
const N = Math.round(+secs * 12), pre = +(process.env.PRE || 0); if (pre) await p.evaluate((n) => window.__step(n), Math.round(pre * 24)); let i = 0;
for (; i < N; i++) { await p.evaluate(() => window.__step(2)); await p.screenshot({ path: `${dir}/f${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 85 }); }
execSync(`ffmpeg -y -loglevel error -framerate 12 -i ${dir}/f%04d.jpg -vf "fps=24,format=yuv420p" -c:v libx264 -crf 22 ${out}`);
console.log(JSON.stringify({ frames: i, errs })); await b.close();
