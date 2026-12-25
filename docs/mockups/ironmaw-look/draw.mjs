// The pictures and the film: node docs/mockups/ironmaw-look/draw.mjs <out dir> [a scene's name, or part of one ...]
// LOOK=prism-look draws that mockup's stage.js and scenes.mjs instead.
// The real game in headless Chrome on the GPU, its page handed to the browser with no server (stage.js).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome, seededRandomSource } from '../../../scripts/shot-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..', '..', '..'), ADDRESS = 'http://ironmaw.test/';
const look = resolve(here, '..', process.env.LOOK ?? 'ironmaw-look'), { SCENES } = await import(join(look, 'scenes.mjs'));
const made = await build({ entryPoints: [join(look, 'stage.js')], bundle: true, format: 'esm', write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
const html = readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => made.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));

const [out, ...only] = process.argv.slice(2), names = Object.keys(SCENES).filter((n) => !only.length || only.some((o) => n.includes(o)));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const stop = setTimeout(() => browser.close(), 580000);
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, serviceWorkers: 'block' });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url === ADDRESS) return route.fulfill({ body: html, contentType: 'text/html' });
    const three = url.match(/\/npm\/three@0\.170\.0\/(.*)$/), file = three && join(root, 'node_modules', 'three', three[1]);
    return file && existsSync(file) ? route.fulfill({ path: file, contentType: 'text/javascript' }) : route.abort();
  });
  await context.addInitScript(seededRandomSource(7));
  const p = await context.newPage();
  p.on('pageerror', (e) => console.error(`page error: ${e.message}`));
  await p.goto(ADDRESS, { waitUntil: 'load' });
  await p.waitForFunction(() => window.starwake?.sim, null, { timeout: 20000 });
  await p.click('#screen');
  await p.click('#sides button[data-side="compact"]');
  await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); starwake.settleJump(); starwake.jumpToSector(8); starwake.loop.setPaused(true); starwake.advance(1); starwake.sim.invincible = true; });
  const save = (name, url) => writeFileSync(join(out, `${name}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  for (const n of names) { const t = Date.now(); await SCENES[n](p, save, out); console.log(n, `${Date.now() - t} ms`); }
} finally { clearTimeout(stop); await browser.close(); }
