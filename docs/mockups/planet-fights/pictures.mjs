// The pictures and the film of the planet fights, drawn by the game's own renderer on its own ground (GPU):
//   node docs/mockups/planet-fights/pictures.mjs <out dir> [all|<sheet>,<sheet>|film|bare] ; `bare`: every picture by itself, no words
//   node docs/mockups/planet-fights/pictures.mjs x cost    (what each thing costs a frame)
//   node docs/mockups/planet-fights/pictures.mjs <out.jpg> try '<shot>' ... ; or eval '<expression>'
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const here = (n) => fileURLToPath(new URL(n, import.meta.url));
const DUST = { biome: 'desert', seed: 8, spot: [160, 1060], from: 2.1 }, SAND = { biome: 'desert', seed: 9, spot: [-980, 280], from: 0 }, ROCK = { biome: 'rocky', seed: 11, spot: [-20, -20], from: 2.1 }, ICE = { biome: 'ice', seed: 11, spot: [-200, 880], from: 2.1 }, SEA = { biome: 'ocean', seed: 7, spot: [0, -300], from: 0 };
const w = (id, o = {}) => ({ make: 'walker', id, still: true, ...o }), flyer = (id, o = {}) => ({ make: 'flyer', id, ...o });
const near = (o) => ({ quality: 0.9, ...o });
/** Each sheet's pictures, top to bottom: [label, shot]. */
const SHEETS = {
  'walker-shapes': [
    ['A: the keep', { ...DUST, dist: 230, up: 62, lookUp: 78, aside: 30, models: [w('keep', { yaw: 0.6 })] }],
    ['B: the gantry', { ...DUST, dist: 230, up: 62, lookUp: 78, aside: 30, models: [w('gantry', { yaw: 4.6 })] }],
    ['C: the siege gun (my pick)', { ...DUST, dist: 255, up: 62, lookUp: 78, aside: -8, models: [w('siege', { yaw: 4.3 })] }],
  ],
  'walker-grounds': [
    ['On rock', { ...ROCK, from: 3.7, dist: 250, aside: 10, models: [w('siege', { yaw: 6.1, still: false, walked: 3.2, pitch: 0.1 })] }],
    ['In dust, from far off', { ...SAND, dist: 620, up: 70, lookUp: 80, aside: 60, models: [w('siege', { yaw: 2.2, still: false, walked: 1.2, dust: 0xc09468, side: 'rogue' })] }],
    ['On ice', { ...ICE, dist: 240, aside: 40, models: [w('siege', { yaw: 4.4, still: false, walked: 2.1, side: 'compact' })] }],
  ],
  'walker-fight': [
    ['It plants its feet and fires', { ...DUST, dist: 240, aside: 12, models: [w('siege', { yaw: 4.75, kneel: 0.12, pitch: 0.1, fire: 1, recoil: 0.6, dust: 0xc09468 })] }],
    ['Its legs broken, on its knees', { ...ICE, dist: 185, up: 110, lookUp: 32, aside: -34, models: [w('siege', { yaw: 4.2, kneel: 1, broken: [0, 1, 3, 5], settle: 0xd4d6e2, open: 1, pitch: -0.1 })] }],
    ['The core, open behind', { ...DUST, dist: 165, up: 108, lookUp: 36, aside: 44, models: [w('siege', { yaw: 2.9, kneel: 1, broken: [3, 4, 5], settle: 0xc09468, open: 1, pitch: -0.1 })] }],
  ],
  'diving-warship': [
    ['Up to fire, its vents open', { ...SEA, dist: 200, up: 62, lookUp: 22, aside: 25, models: [{ make: 'diver', yaw: 2.3, fire: 1 }] }],
    ['The vents, from behind', { ...SEA, dist: 170, up: 85, lookUp: 0, aside: -20, models: [{ make: 'diver', yaw: 0.75 }] }],
    ['Under water', { ...SEA, dist: 230, up: 95, lookUp: 20, aside: 50, models: [{ make: 'diver', yaw: 1.9, under: true }] }],
  ],
  'sky-fortress': [
    ['Over a city, sending up fighters', { biome: 'city', seed: 7, spot: [0, -300], dist: 330, up: 290, lookUp: 250, aside: 20, models: [{ make: 'fortress', yaw: 2.7, up: 260, launch: 3 }] }],
    ['Three lift engines out, its core bare', { biome: 'lava', seed: 7, spot: [0, -300], dist: 330, up: 130, lookUp: 185, aside: 40, models: [{ make: 'fortress', yaw: 2.5, up: 205, down: [0, 2, 4], open: 1 }] }],
  ],
  'planet-ships': [
    ['Grazers', { ...SAND, dist: 32, up: 15, lookUp: 11, aside: 4, models: [flyer('grazer', { up: 9, yaw: 2.4, wake: 0xb08050 }), flyer('grazer', { at: [-998, 270], up: 9, yaw: 2.4, wake: 0xb08050 })] }],
    ['Grazers at fighting distance', { ...SAND, from: 3.3, dist: 46, up: 17, lookUp: 11, aside: 5, models: [flyer('grazer', { up: 9, yaw: 2.9, wake: 0xb08050 }), flyer('grazer', { at: [-1012, 262], up: 9, yaw: 2.9, wake: 0xb08050 })] }],
    ['The warden', { ...ICE, spot: [-200, 660], sector: 5, dist: 44, up: 40, lookUp: 36, aside: 10, models: [flyer('warden', { up: 36, yaw: 4.5 })] }],
    ['A rogue warden, at fighting distance', { ...ICE, spot: [-200, 660], from: 0.6, dist: 72, up: 30, lookUp: 30, aside: 12, models: [flyer('warden', { up: 30, yaw: 3.9, side: 'rogue' })] }],
  ],
  airfield: [
    ['An airfield, from far off', { ...SAND, from: 0.4, dist: 480, up: 95, lookUp: 40, models: [{ make: 'airfield', yaw: -2.2 }, flyer('fighter', { at: [-880, 420], up: 70, yaw: 2.6, flame: 4 })] }],
    ['Its strip and sheds', { ...SAND, from: 0.4, dist: 200, up: 80, lookUp: 8, aside: 20, models: [{ make: 'airfield', yaw: -2.2 }] }],
  ],
  'clouds-sea-sand': [
    ['Ocean, today', { ...SEA, dist: 300, up: 150, lookUp: 170, sky: 'old' }], ['Ocean, new', { ...SEA, dist: 300, up: 150, lookUp: 170 }],
    ['Desert, today', { ...DUST, dist: 300, up: 150, lookUp: 160, sky: 'old' }], ['Desert, new, with a war further off', { ...DUST, dist: 300, up: 150, lookUp: 160, models: [{ make: 'war' }] }],
  ],
  'clouds-rock-lava': [
    ['Rock, today', { ...ROCK, dist: 260, up: 150, lookUp: 170, sky: 'old' }], ['Rock, new, with a war further off', { ...ROCK, dist: 260, up: 150, lookUp: 170, models: [{ make: 'war' }] }],
    ['Lava, today', { biome: 'lava', seed: 7, spot: [0, -300], up: 130, lookUp: 170, sky: 'old' }], ['Lava, new', { biome: 'lava', seed: 7, spot: [0, -300], up: 130, lookUp: 170 }],
  ],
  landmarks: [
    ['Desert: the fallen ring', { ...SAND, dist: 420, up: 110, lookUp: 110, models: [{ make: 'landmark', id: 'ring', yaw: 1.1 }] }],
    ['Desert: the dead walker', { ...SAND, dist: 250, up: 75, lookUp: 30, models: [{ make: 'landmark', id: 'dead', yaw: 2.2 }] }],
    ['Ocean: the broken warship', { ...SEA, dist: 300, up: 90, lookUp: 50, models: [{ make: 'landmark', id: 'beached', yaw: 0.7 }] }],
    ['Ocean: the needles', { ...SEA, dist: 480, up: 130, lookUp: 130, aside: 30, models: [{ make: 'landmark', id: 'needles', yaw: 0.4 }] }],
  ],
  'new-worlds': [
    ['Gas giant: the works over the cloud', { ...SEA, dist: 300, up: 290, lookUp: 190, sky: 'none', models: [{ make: 'gas', rigs: [[0, -300, 1], [-420, -900, 1], [620, -1150, 1]] }] }],
    ['Gas giant: down among them', { ...SEA, dist: 600, up: 150, lookUp: 190, sky: 'none', models: [{ make: 'gas', rigs: [[-120, -300, 1], [-420, -900, 1], [320, -750, 1]] }] }],
    ['Forest', { biome: 'rocky', seed: 12, spot: [-500, 280], dist: 330, from: 5.3, up: 130, lookUp: 60, sky: 'forest', models: [{ make: 'forest', clearings: [[-500, 280, 70]] }, w('siege', { yaw: 7.3 })] }],
  ],
};

const [out, what = 'all', ...jobs] = process.argv.slice(2), bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const { outputFiles } = await build({ entryPoints: [here('look.js')], bundle: true, write: false, format: 'iife', legalComments: 'none', logLevel: 'error' });
const file = join(tmpdir(), `planet-fights-${process.pid}.html`);
writeFileSync(file, readFileSync(here('page.html'), 'utf8').replace('/*SCRIPT*/', () => outputFiles[0].text.replaceAll('</script', '<\\/script')));
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) }), stop = setTimeout(() => browser.close(), 570000);
try {
  const cost = what === 'cost', page = await browser.newPage({ viewport: cost ? { width: 1728, height: 1000 } : { width: 1200, height: 675 }, deviceScaleFactor: cost ? 2 : 1.5 });
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1200)); });
  page.on('pageerror', (e) => console.log(e.stack.slice(0, 1500)));
  await page.goto(`file://${encodeURI(file)}`);
  const shoot = (o) => page.evaluate((s) => window.stage.shot(s), near(o));
  if (what === 'eval') for (const j of jobs) console.log(JSON.stringify(await page.evaluate(j)));
  else if (what === 'try') for (const [i, j] of jobs.entries()) writeFileSync(out.replace('.jpg', `-${i + 1}.jpg`), bytes(await page.evaluate(`window.stage.shot(${j})`)));
  else if (cost) console.log(JSON.stringify(await page.evaluate((s) => window.stage.cost(s), Object.fromEntries(Object.entries(SHEETS).map(([k, v]) => [k, v.map((x) => x[1])]))), null, 1));
  else if (what === 'film') {
    const RATE = 30, seconds = await page.evaluate(() => window.stage.seconds);
    const encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=1280:720', '-c:v', 'libx264', '-crf', '21', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
    for (let i = 0; i < seconds * RATE; i++) if (!encoder.stdin.write(bytes(await page.evaluate((r) => window.stage.film(r), RATE)))) await new Promise((ok) => encoder.stdin.once('drain', ok));
    encoder.stdin.end();
    await done;
  } else {
    mkdirSync(out, { recursive: true });
    let n = 0;
    for (const [name, rows] of Object.entries(SHEETS)) {
      if (what !== 'all' && what !== 'bare' && !what.split(',').includes(name)) continue;
      const shots = [];
      for (const [label, o] of rows) { const url = await shoot(o); if (what === 'bare') writeFileSync(join(out, `${String(++n).padStart(2, '0')}.jpg`), bytes(url)); shots.push([label, url]); }
      if (what === 'bare') continue;
      writeFileSync(join(out, `${name}.jpg`), bytes(await page.evaluate(async (rows_) => {
        const W = 1200, H = 675, BAR = 62, c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = W; c.height = rows_.length * (H + BAR);
        g.fillStyle = '#14161a'; g.fillRect(0, 0, W, c.height);
        for (const [i, [label, url]] of rows_.entries()) { const im = new Image(); im.src = url; await im.decode(); g.drawImage(im, 0, i * (H + BAR) + BAR, W, H); g.fillStyle = '#f2f2ee'; g.font = '600 34px system-ui, sans-serif'; g.fillText(label, 20, i * (H + BAR) + 43); }
        return c.toDataURL('image/jpeg', 0.84);
      }, shots)));
    }
  }
} finally { clearTimeout(stop); await browser.close(); rmSync(file, { force: true }); }
