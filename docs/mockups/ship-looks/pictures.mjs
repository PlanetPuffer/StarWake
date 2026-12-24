// The pictures and films of the redrawn ships: node docs/mockups/ship-looks/pictures.mjs <out dir> [ship,ship] [pictures|films|bare]
// Drawn on the GPU with the game's own renderer code. `bare`: the pictures with no words on them, for a fresh eye.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { buildPage } from './build.mjs';

const [out, only, what = 'pictures'] = process.argv.slice(2), RATE = 30;
/** The side each ship is shown in: its own, or by turns. */
const SIDE = { wayfarer: 'compact', interceptor: 'none', gunship: 'hegemony', tendership: 'compact', nightjar: 'none', mattock: 'hegemony', shepherd: 'compact', ironclad: 'hegemony' };
const NAME = { tendership: 'Tender' };

mkdirSync(out, { recursive: true });
const file = join(out, 'ship-looks.html');
await buildPage(file);
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const stop = setTimeout(() => browser.close(), 540000);
const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

/** A ship's sheet for a phone: the ship; it as you fly it, cruising and boosting, over today's the same; today's and its front. */
function sheet(id, bare) {
  const side = SIDE[id], name = NAME[id] ?? id[0].toUpperCase() + id.slice(1), W = 1200, words = (label) => (bare ? undefined : label);
  const turrets = [-0.5, 0.5, -0.35, 0.35].map((yaw) => ({ yaw, pitch: 0.1, kick: 0, load: 0 }));
  const ship = (o = {}) => [{ id, side, length: 2.1, ...o, state: { turrets, speed: 0.8, ...o.state } }];
  const chase = (fov) => ({ eye: [0, 3.2, 11], aim: [0, 0, 0], fov }), quarter = (k) => ({ eye: [-6.5 * k, 4.4 * k, 8.3 * k], aim: [0, -0.1, 0.7], fov: 34 });
  const boost = { length: 5.6, state: { boost: 1, speed: 1 } };
  const rows = [
    [{ h: 760, label: `${name}, redrawn`, ...quarter(0.78), ships: ship() }],
    [{ h: 450, label: 'New: cruising', ...chase(33), ships: ship() }, { h: 450, label: 'New: boosting', ...chase(42), ships: ship(boost) }],
    [{ h: 450, label: 'Today: cruising', ...chase(33), ships: ship({ old: true }) }, { h: 450, label: 'Today: boosting', ...chase(42), ships: ship({ old: true, ...boost }) }],
    [{ h: 450, label: 'Today', ...quarter(1.05), ships: ship({ old: true }) }, { h: 450, label: 'New: from ahead', eye: [6.6, 3.6, -8.4], aim: [0, -0.1, 0], fov: 34, sunAt: [0.55, 0.7, -0.45], ships: ship({ length: 1.4 }) }],
  ];
  let y = 0;
  const tiles = rows.flatMap((row) => { const at = y; y += row[0].h + 6; return row.map((t, i) => ({ ...t, label: words(t.label), x: (i * (W + 6)) / row.length, y: at, w: (W - 6 * (row.length - 1)) / row.length })); });
  return { tiles, w: W, h: y - 6 };
}

/** Films `page`'s ship to `to`, its frames handed to ffmpeg as they are drawn. */
async function film(page, id, to) {
  const seconds = await page.evaluate((o) => { window.shipLooks.film.start(o); return window.shipLooks.film.seconds; }, { id, side: SIDE[id], w: 1080, h: 1080, zoom: 0.46 });
  const encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', to], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
  for (let i = 0; i < seconds * RATE; i++) {
    const shot = bytes(await page.evaluate((r) => window.shipLooks.film.next(r), RATE));
    if (!encoder.stdin.write(shot)) await new Promise((ok) => encoder.stdin.once('drain', ok));
  }
  encoder.stdin.end();
  await done;
  await page.evaluate(() => window.shipLooks.film.stop());
}

try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
  page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 1500)); });
  page.on('pageerror', (e) => console.log('error', e.stack.slice(0, 800)));
  await page.goto(`file://${encodeURI(file)}`);
  const ids = only && only !== 'all' ? only.split(',') : await page.evaluate(() => window.shipLooks.drawn);
  for (const id of ids) {
    if (what === 'films') await film(page, id, join(out, `${id}.mp4`));
    else writeFileSync(join(out, `${id}${what === 'bare' ? '-bare' : ''}.jpg`), bytes(await page.evaluate((o) => window.shipLooks.sheet({ ...o, type: 'image/jpeg' }), sheet(id, what === 'bare'))));
  }
} finally {
  clearTimeout(stop);
  await browser.close();
  rmSync(file, { force: true });
}
