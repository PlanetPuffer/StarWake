// The pictures and the film of the two warships: node docs/mockups/warship-bosses/draw.mjs <out dir> [a scene's name, or part of one ...]
// The real game (src/main.js) in headless Chrome on the GPU, its page handed to the browser with no server, a warship of
// this folder stood in a sector it is flying (stage.js). `scenes.mjs` says what each picture is of.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome, seededRandomSource } from '../../../scripts/shot-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..', '..', '..');
export const ADDRESS = 'http://warships.test/';

/** The game's page with the stage in it. */
export async function page() {
  const made = await build({ entryPoints: [join(here, 'stage.js')], bundle: true, format: 'esm', write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
  return readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => made.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
}

/** A browser with the game launched for `side` and held: `{ p (the page), close }`. */
export async function open({ side = 'compact', width = 1280, height = 720, seed = 7, sector = 8, ratio = 1 } = {}) {
  const html = await page(), browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: ratio, serviceWorkers: 'block' });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url === ADDRESS) return route.fulfill({ body: html, contentType: 'text/html' });
    const three = url.match(/\/npm\/three@0\.170\.0\/(.*)$/), file = three && join(root, 'node_modules', 'three', three[1]);
    return file && existsSync(file) ? route.fulfill({ path: file, contentType: 'text/javascript' }) : route.abort();
  });
  await context.addInitScript(seededRandomSource(seed));
  const p = await context.newPage();
  p.on('console', (m) => { if (m.type() === 'log' && process.env.SAY) console.log(m.text()); });
  p.on('pageerror', (e) => console.error(`page error: ${e.message}`));
  await p.goto(ADDRESS, { waitUntil: 'load' });
  await p.waitForFunction(() => window.starwake?.sim, null, { timeout: 20000 });
  await p.click('#screen');
  await p.click(`#sides button[data-side="${side}"]`);
  await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); starwake.settleJump(); });
  await p.evaluate((n) => { starwake.jumpToSector(n); starwake.loop.setPaused(true); starwake.advance(1); starwake.sim.invincible = true; }, sector);
  return { p, close: () => browser.close() };
}
export const save = (file, url) => writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { SCENES } = await import('./scenes.mjs'), [out, ...only] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  const names = Object.keys(SCENES).filter((n) => !only.length || only.some((o) => n.includes(o)));
  const { p, close } = await open();
  const stop = setTimeout(close, 540000);
  try { for (const n of names) { const t = Date.now(); await SCENES[n](p, (name, url) => save(join(out, `${name}.jpg`), url), out); console.log(n, `${Date.now() - t} ms`); } } finally { clearTimeout(stop); await close(); }
}
