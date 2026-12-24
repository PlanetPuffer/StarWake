// The Switchblade's picture and film: node docs/mockups/switchblade/pictures.mjs <out dir> [picture|bare|film|frames] [side]
// Drawn on the GPU with the game's own renderer code; the film needs ffmpeg. `bare`: the picture with no words
// on it, for a fresh eye. `frames`: every twelfth frame of the film, to check it by, with its time, speed and wings printed.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const [out, what = 'picture', side = 'compact'] = process.argv.slice(2), RATE = 30;
const SIZE = 1080, FILM = { side, w: SIZE * 2, h: SIZE * 2, frameShip: 0.52 }; // drawn at a sharp screen's two pixels to one
const here = (name) => fileURLToPath(new URL(name, import.meta.url)), bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

/** One tall picture for a phone: folded and open, from behind, beside the Wayfarer at the same scale, with other guns, and in each side's colours. */
function picture(bare) {
  const W = 1200, id = 'switchblade', loadout = { primary: 'pulse', secondaries: [{ id: 'seeker', charges: 4 }, { id: 'flak', charges: 3 }] };
  const folded = { length: 4, state: { act: 0, boost: 1, speed: 1 } }, open = { length: 1.3, state: { act: 1, speed: 0.4 } };
  const quarter = { eye: [-4.7, 3.6, 6.6], aim: [0, -0.2, 0.1], fov: 38 }, behind = { eye: [0, 3.2, 11], aim: [0, -0.2, 0], fov: 38 }, above = { eye: [0, 13, 0.01], aim: [0, 0, 0.2], up: [0, 0, -1], fov: 36 };
  const rows = [
    [560, { ...quarter, label: 'Folded', ships: [{ id, side, loadout, ...folded }] }],
    [560, { ...quarter, label: 'Open', ships: [{ id, side, loadout, ...open }] }],
    [430, { ...behind, label: 'From behind: folded', ships: [{ id, side, loadout, ...folded }] }, { ...behind, label: 'Open', ships: [{ id, side, loadout, ...open }] }],
    [400, { ...above, label: 'Folded, the Wayfarer, and open, at true scale', eye: [0, 19, 0.01], ships: [{ id, side, loadout, ...folded, length: 2.6, at: [-6.6, 0, 0] }, { id: 'wayfarer', side, length: 2.1, at: [0, 0, 0] }, { id, side, loadout, ...open, at: [7, 0, 0] }] }],
    [360, ...[['Rail driver, lance', 'rail', 'lance', 'flak'], ['Mass driver, penetrators', 'massdriver', 'penetrator', 'emp'], ['Scatter gun, spore pods', 'scatter', 'sporepod', 'mines']].map(([label, primary, a, b]) => ({ ...behind, eye: [-3.1, 3.3, 5.4], aim: [0, 0, -0.2], fov: 44, label, ships: [{ id, side, ...open, loadout: { primary, secondaries: [{ id: a, charges: 2 }, { id: b, charges: 3 }] } }] }))],
    [360, ...['hegemony', 'bloom', 'none'].map((s, i) => ({ ...quarter, eye: [-4.4, 3.5, 5.4], sunAt: [-0.7, 0.6, 0.8], fov: 44, label: ['Hegemony', 'Bloom', 'Independent'][i], ships: [{ id, side: s, loadout, ...open }] }))],
  ];
  let y = 0;
  const tiles = rows.flatMap(([h, ...row]) => { const at = y; y += h + 6; return row.map((t, i) => ({ size: 24, ...t, ...(bare && { label: undefined }), x: (i * (W + 6)) / row.length, y: at, w: (W + 6) / row.length - 6, h })); });
  return { tiles, w: W, h: y - 6, type: 'image/jpeg' };
}

mkdirSync(out, { recursive: true });
const file = join(out, 'switchblade.html');
const { outputFiles } = await build({ entryPoints: [here('look.js')], bundle: true, minify: true, write: false, format: 'iife', legalComments: 'none' });
writeFileSync(file, readFileSync(here('../ship-looks/page.html'), 'utf8').replace('/*SCRIPT*/', () => outputFiles[0].text.replaceAll('</script', '<\\/script')));
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const stop = setTimeout(() => browser.close(), 540000);
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
  page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 1500)); });
  page.on('pageerror', (e) => console.log('error', e.stack.slice(0, 800)));
  await page.goto(`file://${encodeURI(file)}`);
  if (what === 'picture' || what === 'bare') writeFileSync(join(out, `switchblade${what === 'bare' ? '-bare' : ''}.jpg`), bytes(await page.evaluate((o) => window.shipLooks.sheet(o), picture(what === 'bare'))));
  else {
    const seconds = await page.evaluate((o) => (window.film = window.switchblade.film(o)).seconds, FILM);
    const next = async () => bytes(await page.evaluate((r) => window.film.next(r), RATE));
    if (what === 'film') {
      const encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=${SIZE}:-1:flags=lanczos`, '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'switchblade.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
      for (let i = 0; i < seconds * RATE; i++) if (!encoder.stdin.write(await next())) await new Promise((ok) => encoder.stdin.once('drain', ok));
      encoder.stdin.end();
      await done;
    } else {
      const every = 12;
      for (let i = 0; i < seconds * RATE; i++) {
        const shot = await next();
        if (i % every) continue;
        writeFileSync(join(out, `f${String(i).padStart(3, '0')}.jpg`), shot);
        const { time, speed, open } = await page.evaluate(() => window.film.now);
        console.log(i, time.toFixed(2), 'speed', speed.toFixed(2), 'open', open.toFixed(2));
      }
    }
  }
} finally {
  clearTimeout(stop);
  await browser.close();
  rmSync(file, { force: true });
}
