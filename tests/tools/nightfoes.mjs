// How well an enemy stands out by night in the attack on your base, beside noon: the same moment of the fight, each enemy looked at from
// the same places at each hour, in the built game on the real GPU. "Stands out": how far the pixels of an enemy are from those round it,
// in light and colour together, 0 to 255 (of its own the upper quarter's edge, so what shows of it counts, not its middle).
//
//   node tests/tools/nightfoes.mjs [--hours 0,18.6] [--far 60,150,300,500] [--foes 4] [--share 1] [--side compact] [--shots <dir>]
//
// Prints, for fliers and vehicles at each distance, noon's figure and each hour's, drawn as the hour asks (render/kitship.js
// NIGHT) and as if it were day. The limit: within about 10% of noon at midnight. `--share` tries another strength of it. `--shots`: a picture of the
// first enemy of each kind, by distance and hour, cut out about it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { builtPage, openGame } from './gamepage.mjs';

const o = { hours: '0', far: '60,150,300,500', foes: '4', share: '1', side: 'hegemony', shots: null }, argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 2) {
  if (!Object.hasOwn(o, argv[i].slice(2)) || argv[i + 1] === undefined) throw new Error(`what is ${argv[i]}? ${Object.keys(o)}`);
  o[argv[i].slice(2)] = argv[i + 1];
}
const hours = o.hours.split(',').map(Number), far = o.far.split(',').map(Number);

const PAGE = `
import { attackBase, f, fight, park, point, roll, run, sim, sw, until, v } from './kit.js';
roll({}, 60);
const TURNS = [0.4, 2.5, 4.6]; // round it, in radians
const out = document.createElement('canvas'), g = out.getContext('2d', { willReadFrequently: true });
let foes;
export const night = {
  /** The fight at the first moment with fliers and vehicles enough; how many there are of each. */
  begin(n, side) {
    sw.progress.side = sw.run.side = side === 'hegemony' ? 'compact' : 'hegemony';
    attackBase();
    const up = () => fight.fliers.filter((e) => e.alive && e.flight.position.y > 230), down = () => fight.vehicles.map((w) => w.ship).filter((e) => e.alive && fight.landings.every((k) => k.ship.flight.position.distanceTo(e.flight.position) > 70)); // well out of what brought them
    until(() => up().length >= 3 && down().length >= 4, 260);
    foes = { fliers: up().slice(0, n), vehicles: down().slice(0, n) };
    return [foes.fliers.length, foes.vehicles.length];
  },
  /** Enemy \`i\` of \`kind\`, \`away\` off from each of TURNS at \`hour\`: how far it stands out from each; drawn \`share\` as far as at that hour. */
  seen(kind, i, away, hour, share, picture) {
    const e = foes[kind][i], { gfx } = sw, W = innerWidth, H = innerHeight, S = 90, at = e.flight.position, found = [];
    let url = null;
    sw.day.set(hour);
    for (const turn of TURNS) {
      const rise = kind === 'fliers' ? 0.12 : 0.4, p = v(at.x + Math.cos(turn) * Math.cos(rise) * away, at.y + Math.sin(rise) * away, at.z + Math.sin(turn) * Math.cos(rise) * away);
      p.y = Math.max(p.y, sim.terrain.heightAt(p.x, p.z) + 12);
      f.position.copy(p); f.velocity.set(0, 0, 0); point(at);
      for (let k = 0; k < 30; k++) sw.advance(1 / 240); // no step of the sim: the camera comes round
      gfx.scene.traverse((m) => { const u = m.userData; if (!u.setNight) return; if (!u.asWas) { u.asWas = u.setNight; u.setNight = ({ dark, pale }) => u.asWas({ dark: dark * u.share, pale: pale * u.share }); } u.share = share; });
      for (let k = 0; k < 2; k++) sw.advance(1 / 240);
      gfx.render();
      const cam = gfx.camera, q = at.clone().project(cam), d = at.distanceTo(cam.position), R = Math.max(3, Math.min(130, 0.7 * e.radius / d / Math.tan(cam.fov * Math.PI / 360) * H / 2)), half = Math.ceil(R * 2.6), ratio = gfx.renderer.domElement.width / W;
      const x = (q.x + 1) * W / 2, y = (1 - q.y) * H / 2, wide = Math.max(half, S);
      out.width = out.height = wide * 2;
      g.drawImage(gfx.renderer.domElement, (x - wide) * ratio, (y - wide) * ratio, wide * 2 * ratio, wide * 2 * ratio, 0, 0, wide * 2, wide * 2);
      const { data } = g.getImageData(wide - half, wide - half, half * 2, half * 2), its = [], round = [];
      for (let j = 0; j < half * 2; j++) for (let n = 0; n < half * 2; n++) { const k = (j * half * 2 + n) * 4, r = Math.hypot(n - half, j - half); (r < R ? its : r > R * 1.7 && r < half ? round : []).push([data[k], data[k + 1], data[k + 2]]); }
      const mean = [0, 1, 2].map((c) => round.reduce((sum, px) => sum + px[c], 0) / round.length), off = its.map((px) => Math.hypot(...px.map((c, k) => c - mean[k]))).sort((a, b) => a - b);
      found.push(off[Math.floor(off.length * 0.75)]);
      if (picture && url === null) url = out.toDataURL('image/png');
    }
    return { found, url };
  },
};
window.night = night;`;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { outputFiles: [{ text }] } = await build({ stdin: { contents: PAGE, resolveDir: join(root, 'scripts/film') }, bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
if (o.shots) mkdirSync(resolve(o.shots), { recursive: true });

const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
try {
  const tab = await openGame(browser, builtPage(), { size: [1280, 720], ratio: 1 });
  await tab.addScriptTag({ content: text });
  const [fliers, vehicles] = await tab.evaluate((a) => night.begin(...a), [Number(o.foes), o.side]);
  console.log(`${fliers} fliers, ${vehicles} vehicles, each from 3 sides; stands out at noon, then at each hour as drawn and (as if by day), as a share of noon's`);
  for (const [kind, count] of [['fliers', fliers], ['vehicles', vehicles]]) for (const away of far) {
    const read = async (hour, share, tag) => {
      const all = [];
      for (let i = 0; i < count; i++) {
        const { found, url } = await tab.evaluate((a) => night.seen(...a), [kind, i, away, hour, share, Boolean(o.shots) && i === 0]);
        all.push(...found);
        if (url) writeFileSync(join(resolve(o.shots), `${kind}-${away}-${tag}.png`), Buffer.from(url.split(',')[1], 'base64'));
      }
      return all.reduce((a, b) => a + b) / all.length;
    };
    const noon = await read(12, 1, 'noon'), cells = [];
    for (const h of hours) { const lit = await read(h, Number(o.share), `${h}-lit`), dark = await read(h, 0, `${h}-dark`); cells.push(`${h} h: ${Math.round((lit / noon) * 100)}% (${Math.round((dark / noon) * 100)}%)`); }
    console.log(`${kind.padEnd(9)} ${String(away).padStart(4)} off: ${noon.toFixed(0).padStart(4)}   ${cells.join('   ')}`);
  }
} finally { await browser.close(); }
