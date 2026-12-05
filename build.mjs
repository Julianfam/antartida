import * as esbuild from 'esbuild';
import fs from 'fs';
fs.mkdirSync('dist', { recursive: true });
await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', outfile: 'dist/app.js', minify: true, target: 'es2019', legalComments: 'eof', logLevel: 'info' });
for (const f of ['index.html', 'styles.css', 'favicon.svg', 'hubnav.js', 'models.js']) fs.copyFileSync("src/" + f, 'dist/' + f);
fs.cpSync('src/audio', 'dist/audio', { recursive: true }); fs.copyFileSync('CREDITS.md', 'dist/CREDITS.md'); fs.copyFileSync('LICENCIA-three.txt', 'dist/LICENCIA-three.txt');
