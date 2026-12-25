// The Bloom on the ground and the new defences, their pictures and films, drawn by the game's own renderer on its own ground (GPU):
//   node docs/mockups/ground-more/draw.mjs <out dir> [<sheet> ... | film <name> | counts]      every sheet, or those named
//   node docs/mockups/ground-more/draw.mjs <out.jpg> try '<expression of window.more giving a picture>' ...
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { SHEETS } from './sheets.mjs';

const here = (n) => fileURLToPath(new URL(n, import.meta.url)), bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const [out, ...what] = process.argv.slice(2);
const { outputFiles } = await build({ entryPoints: [here('stage.js')], bundle: true, write: false, format: 'iife', legalComments: 'none', logLevel: 'error' });
const file = join(tmpdir(), `ground-more-${process.pid}.html`);
writeFileSync(file, readFileSync(here('../planet-fights/page.html'), 'utf8').replace('/*SCRIPT*/', () => outputFiles[0].text.replaceAll('</script', '<\\/script')));
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) }), stop = setTimeout(() => browser.close(), 570000);
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 600 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1200)); });
  page.on('pageerror', (e) => console.log(e.stack.slice(0, 1500)));
  await page.goto(`file://${encodeURI(file)}`);
  if (what[0] === 'try') for (const [i, j] of what.slice(1).entries()) { const got = await page.evaluate(`(async () => ${j})()`); if (typeof got === 'string') writeFileSync(out.replace('.jpg', `-${i + 1}.jpg`), bytes(got)); else { if (got?.url) writeFileSync(out.replace('.jpg', `-${i + 1}.jpg`), bytes(got.url)); console.log(JSON.stringify({ ...got, url: undefined })); } }
  else if (what[0] === 'counts') console.log(JSON.stringify(await page.evaluate(() => window.more.counts())));
  else if (what[0] === 'film') {
    const RATE = 30, seconds = await page.evaluate((n) => window.more.films[n][0], what[1]);
    await page.setViewportSize({ width: 1280, height: 720 }); await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { window.more.gfx.resize(); ok(); })));
    const encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '22', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
    for (let i = 0; i < seconds * RATE; i++) if (!encoder.stdin.write(bytes(await page.evaluate(([f, n, r]) => window.more.films[f][1](n / r, 1 / r), [what[1], i, RATE])))) await new Promise((ok) => encoder.stdin.once('drain', ok));
    encoder.stdin.end();
    await done;
  } else {
    mkdirSync(out, { recursive: true });
    for (const [name, sheet] of Object.entries(SHEETS)) if (!what.length || what.includes(name)) { const t = Date.now(); writeFileSync(join(out, `${name}.jpg`), bytes(await sheet(page))); console.log(name, `${Date.now() - t} ms`); }
  }
} finally { clearTimeout(stop); await browser.close(); rmSync(file, { force: true }); }
