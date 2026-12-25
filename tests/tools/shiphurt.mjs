// The ship you fly, hurt, in the built game on the GPU, from behind as it is flown, its smoke and fire with it: for a
// change to a kit ship's wounds (render/kitship.js, gen/shipkit/spots.js) or to what burns from them (render/damagelook.js).
//
//   node tests/tools/shiphurt.mjs <out folder> [sheets] [hulls] [film] [--sky blue|rose|dark] [--boost] [--near n]
//
// `sheets` (what it makes with none named) a picture a side, `hurt-<side>.jpg`: its ship whole, hurt, badly hurt and nearly
// gone; `hulls` the nine ships, a row each at the five steps, `hulls.jpg`; `film` 15 seconds of one ship hurt step by step
// and mended, `hurt.mp4` (needs ffmpeg). `--sky`: gamepage.mjs SKIES. `--boost`: boosting all
// the while. `--near` (2.6): how many times nearer the ship is cut out of the picture on the sheets.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SECTOR, SKIES, builtPage, openGame, setScene } from './gamepage.mjs';

const o = { out: null, sky: 'blue', near: 2.6, boost: false, want: [] };
for (const argv = process.argv.slice(2); argv.length;) {
  const a = argv.shift();
  if (a === '--sky') o.sky = argv.shift();
  else if (a === '--near') o.near = Number(argv.shift());
  else if (a === '--boost') o.boost = true;
  else if (['sheets', 'hulls', 'film'].includes(a)) o.want.push(a);
  else if (a.startsWith('--') || o.out) throw new Error(`unknown option ${a}`);
  else o.out = resolve(a);
}
if (!o.out || !SKIES[o.sky]) throw new Error('usage: node tests/tools/shiphurt.mjs <out folder> [sheets] [hulls] [film] [--sky blue|rose|dark] [--boost] [--near n]');
if (!o.want.length) o.want.push('sheets');
mkdirSync(o.out, { recursive: true });

const FLOWN = { // each ship with weapons in all its seats, and the Grafter with four stolen guns, each of a side's ship
  wayfarer: ['Wayfarer', 'compact', 'pulse', ['seeker', 'swarm', 'mines']], interceptor: ['Interceptor', 'compact', 'pulse', ['seeker', 'mines', 'swarm']],
  gunship: ['Gunship', 'compact', 'scatter', ['swarm', 'lance', 'penetrator']], tendership: ['Tender', 'compact', 'rail', ['seeker', 'flak']], shepherd: ['Shepherd', 'compact', 'pulse', ['seeker', 'lance']],
  nightjar: ['Nightjar', 'hegemony', 'pulse', ['penetrator', 'emp']], mattock: ['Mattock', 'hegemony', 'scatter', ['swarm', 'seeker', 'siegemortar', 'mines']], ironclad: ['Ironclad', 'hegemony', 'scatter', ['siegemortar', 'emp', 'seeker']],
  grafter: ['Grafter', 'bloom', 'pulse', ['seeker', 'mines'], [['cannon', 'compact'], ['cannon', 'hegemony'], ['lance', 'compact'], ['repeater', 'hegemony']]],
};
const SIDES = { compact: ['Compact', 'wayfarer'], hegemony: ['Hegemony', 'ironclad'], bloom: ['Bloom', 'grafter'] };
const STATES = [['Whole', 1], ['Hurt', 0.45], ['Badly hurt', 0.2], ['Nearly gone', 0.06]];
const RATE = 30;

/** Page code: `ship` flown in an empty sector, `hurt.fly(share, seconds)` on it with that much of its hull left and `hurt.snap(near)` a JPEG of what is on screen, cut to its middle. */
const FLY = (ship) => {
  const [, side, primary, secondaries, stolen = null] = FLOWN[ship], at = (id) => ({ id, level: 5 });
  return `
    sw.progress.side = sw.run.side = '${side}';
    sw.progress.fleet['${ship}'] = { tracks: { hull: 3, engines: 3, boost: 3, tractor: 1, rate: 3, range: 3, damage: 3, mounts: 3, sap: 3 }, secondarySlots: ${secondaries.length}, moduleSlots: 1 };
    for (const id of ${JSON.stringify([primary, ...secondaries])}) sw.progress.items[id] = 5;
    ${stolen ? `sw.progress.mastery['${ship}'] = { points: 60, perks: ['a', 'a', 'a'] };` : ''}
    sw.run.ship = '${ship}';
    sw.run.loadouts['${ship}'] = ${JSON.stringify({ primary: at(primary), secondarySlots: secondaries.length, secondaries: secondaries.map(at), shield: null, moduleSlots: 1, modules: [null] })};
    if (!sw.jumpToSector(${SECTOR}, { planet: false, twist: null, battle: null, capital: null, boss: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${SKIES[o.sky]} })) throw new Error('no sector');
    for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
    const { sim } = sw, p = sim.player, Q = p.flight.quaternion.constructor, V = p.flight.position.constructor, X = new V(1, 0, 0), Y = new V(0, 1, 0), q = new Q(), start = p.flight.position.clone(), star = new V(...sim.plan.star.pos);
    const ahead = start.clone().sub(star).setY(0).normalize(), base = Math.atan2(-ahead.x, -ahead.z) - 0.7; // the star behind you and to a side, so what is seen of the ship is lit
    sim.invincible = true;
    ${stolen ? `{
      const paints = Object.fromEntries(['compact', 'hegemony'].map((side) => [side, sim.spawnEnemy('dart', new V(0, 5000, 0), undefined, 7, { side }).palette]));
      sim.rack.guns = ${JSON.stringify(stolen)}.map(([kind, side]) => ({ kind, paint: paints[side] }));
    }` : ''}
    let time = 0;
    window.hurt = {
      fly(share, seconds, weave = 0) {
        if (!weave) p.flight.position.copy(start);
        for (let k = 0; k < Math.max(1, Math.round(seconds * 60)); k++) {
          time += 1 / 60;
          for (const e of sim.enemies) e.alive = false;
          p.dmg.shield = 0; p.dmg.regenTimer = 9; p.dmg.hull = p.dmg.hullMax * share;
          p.flight.throttle = 1;
          ${o.boost ? "p.flight.boost = sim.playerParams.boostMax; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));" : ''}
          sw.aim.reset(q.setFromAxisAngle(Y, base + weave * 0.5 * Math.sin(time * 0.8)).multiply(new Q().setFromAxisAngle(X, weave * 0.22 * Math.sin(time * 1.3))));
          if (!weave) p.flight.quaternion.copy(q);
          sw.advance(1 / 60);
        }
      },
      snap(near) {
        const from = sw.gfx.renderer.domElement, c = document.createElement('canvas'), w = from.width / near, h = from.height / near;
        sw.gfx.render();
        c.width = from.width / 2; c.height = from.height / 2;
        c.getContext('2d').drawImage(from, (from.width - w) / 2, Math.min(from.height - h, from.height * 0.62 - h / 2), w, h, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.95);
      },
    };
    hurt.fly(1, 1.5);`;
};

const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const tab = await openGame(browser, builtPage(), { size: [1280, 720], ratio: 2 });
  /** `cells` ({ label, url }) side by side, \`cols\` a row, each \`w\` wide, as \`file\`. */
  async function sheet(file, cells, cols, w) {
    const url = await tab.evaluate(async ({ cells, cols, w }) => {
      const h = Math.round((w * 9) / 16), c = document.createElement('canvas'), g = c.getContext('2d'), size = Math.round(w / 21);
      c.width = cols * (w + 6) - 6; c.height = Math.ceil(cells.length / cols) * (h + 6) - 6;
      for (const [i, { label, url }] of cells.entries()) {
        const img = new Image(), x = (i % cols) * (w + 6), y = Math.floor(i / cols) * (h + 6);
        img.src = url;
        await img.decode();
        g.drawImage(img, x, y, w, h);
        g.font = `500 ${size}px -apple-system, sans-serif`;
        g.fillStyle = '#e6edf7';
        g.fillText(label, x + size * 0.7, y + size * 1.4);
      }
      return c.toDataURL('image/jpeg', 0.9);
    }, { cells, cols, w });
    writeFileSync(join(o.out, file), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`wrote ${join(o.out, file)}`);
  }
  /** `ship` at each of `states`, a cell each. */
  const cellsOf = async (ship, states, label) => {
    await setScene(tab, FLY(ship));
    const cells = [];
    for (const [name, share] of states) cells.push({ label: label(name), url: await tab.evaluate(([share, near]) => { hurt.fly(share, 2.5); return hurt.snap(near); }, [share, o.near]) });
    return cells;
  };
  if (o.want.includes('sheets')) for (const [side, [name, ship]] of Object.entries(SIDES)) await sheet(`hurt-${side}.jpg`, await cellsOf(ship, STATES, (state) => (state === 'Whole' ? `${name}, ${FLOWN[ship][0]}: whole` : state)), 1, 1000);
  if (o.want.includes('hulls')) {
    const cells = [];
    for (const ship of Object.keys(FLOWN)) cells.push(...await cellsOf(ship, [[FLOWN[ship][0], 1], ['70%', 0.7], ['45%', 0.45], ['20%', 0.2], ['6%', 0.06]], (l) => l));
    await sheet('hulls.jpg', cells, 5, 480);
  }
  if (o.want.includes('film')) {
    await setScene(tab, FLY('wayfarer'));
    const film = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(o.out, 'hurt.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => film.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
    const at = (t) => (t < 1.5 ? 1 : t < 4 ? 0.68 : t < 6.5 ? 0.45 : t < 9 ? 0.2 : t < 11.5 ? 0.06 : Math.min(1, 0.06 + (t - 11.5) * 0.4)); // hurt step by step, then mended
    for (let f = 0; f < 15 * RATE; f++) {
      const url = await tab.evaluate(([share, dt]) => { hurt.fly(share, dt, 1); return hurt.snap(1.25); }, [at(f / RATE), 1 / RATE]);
      if (!film.stdin.write(Buffer.from(url.split(',')[1], 'base64'))) await new Promise((ok) => film.stdin.once('drain', ok));
    }
    film.stdin.end();
    await done;
    console.log(`wrote ${join(o.out, 'hurt.mp4')}`);
  }
} finally {
  await browser.close();
}
