#!/usr/bin/env node
// Render a video template (studio/videos/<name>.html) to an MP4.
//
//   node studio/videos/render.mjs bold                 -> studio/videos/out/bold.mp4
//   node studio/videos/render.mjs calm --out my.mp4
//   node studio/videos/render.mjs bold --keys          -> a few still frames to check the layout first
//
// Needs Node 18+, ffmpeg, and Playwright with Chromium (npm i -g playwright && npx playwright install chromium).
// Add --gpu on a computer with a graphics card (faster); without it the 3D is drawn in software, which works anywhere.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith('--')) || 'bold';
const flag = (f) => args.includes(f);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const page = path.join(HERE, `${name}.html`);
if (!fs.existsSync(page)) { console.error(`No template ${page}`); process.exit(1); }
const FPS = +opt('--fps', 30);
const out = path.resolve(opt('--out', path.join(HERE, 'out', `${name}${flag('--keys') ? '-keys' : ''}${flag('--keys') ? '' : '.mp4'}`)));

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch { try { ({ chromium } = createRequire(path.join(process.cwd(), 'x'))('playwright')); } catch { console.error('Playwright not found. Run: npm i -g playwright && npx playwright install chromium'); process.exit(1); } }

// A tiny static server for the repo, so the template can load /fonts and /js/vendor/three.module.min.js
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/studio/videos/${name}.html`;

const launchArgs = flag('--gpu') ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args: launchArgs });
const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
tab.on('pageerror', (e) => console.error('page error:', e.message));
await tab.goto(url);
await tab.waitForFunction(() => window.ready, null, { timeout: 120000 });
const DUR = await tab.evaluate(() => window.DUR);

const frames = fs.mkdtempSync(path.join(os.tmpdir(), `video-${name}-`));
const times = flag('--keys') ? Array.from({ length: 12 }, (_, i) => +(((i + 0.5) * DUR) / 12).toFixed(2)) : Array.from({ length: Math.round(DUR * FPS) }, (_, i) => i / FPS);
const started = Date.now();
for (const [i, t] of times.entries()) {
  await tab.evaluate((t) => window.renderFrame(t), t);
  await tab.screenshot({ path: path.join(frames, `f${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 95 });
  if (i % 30 === 29) process.stdout.write(`\r${i + 1}/${times.length} frames`);
}
await browser.close();
server.close();

if (flag('--keys')) {
  fs.mkdirSync(out, { recursive: true });
  for (const [i, t] of times.entries()) fs.copyFileSync(path.join(frames, `f${String(i).padStart(4, '0')}.jpg`), path.join(out, `${String(i).padStart(2, '0')}-${t}s.jpg`));
  console.log(`\nKey frames in ${out}`);
} else {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(frames, 'f%04d.jpg'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', out], { stdio: 'inherit' });
  console.log(`\n${out}  (${DUR}s, ${times.length} frames, ${Math.round((Date.now() - started) / 1000)}s to render)`);
}
fs.rmSync(frames, { recursive: true, force: true });
