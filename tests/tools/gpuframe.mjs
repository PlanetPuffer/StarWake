// The GPU time of a frame, scene by scene: `npm run gpuframe` (or `node tests/tools/gpuframe.mjs`) opens the built game
// in a headless Chrome on the real GPU at 1728x1000 and ratio 2 (a MacBook Pro's screen), sets up each scene the same way
// every time, draws it over and over and prints the milliseconds a frame takes at each quality.
//
//   --scenes a,b        only these (--list names them)            --quality high,low   the qualities (default both)
//   --rounds N          rounds, interleaved (default 5)           --frames N           frames a round (default 6)
//   --ratio N           the device pixel ratio (default 2)        --size WxH           the window (default 1728x1000)
//   --html a=x.html,b=y.html   compare builds (each a dist/starwake.html) instead of this checkout's: drawn in turn, so a
//                       busy machine slows them alike; build the other with `npm run build` in its own checkout
//   --shots dir         also save each scene's canvas as a PNG, with (for two builds) how far their pixels differ and an
//                       image of the difference, ten times as bright; the PNGs are of the first quality given
//
// The budget: at most 12 ms on High in every scene on an M2 Pro with nothing else running, never past 16.6. The `best` of
// the rounds is the reading to trust; the `median` shows how busy the machine was. It is wall time with the GPU waited
// for, so a frame the GPU makes in a millisecond or two (Low's) may read as what the CPU took to ask for it. The pages are
// served to the browser from this process, so no port is used and no save is touched.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome, isStale, seededRandomSource } from '../../scripts/shot-lib.mjs';
import { STAR_HEAT_RANGE, seedFor } from '../../src/gen/scene.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SEED = 7, SECTOR = 9;

/** Page code: sector `n` again with `changes` (no planet, twist or battle unless they say so), then `seconds` of play. */
const SPACE = (environment, seconds, then = '') => `
  if (!sw.jumpToSector(${SECTOR}, { planet: false, twist: null, battle: null, capital: null, sectorSeed: ${seedFor(environment, 4242)} })) throw new Error('no sector');
  sw.sim.invincible = true; sw.advance(${seconds}); ${then}`;
/** Page code: your ship held at \`at\` (a page expression for { x, y, z }) facing \`to\`, for half a second. */
const FACE = (at, to) => `{
  const f = sw.sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  for (let step = 0; step < 40; step++) {
    const a = ${at}, b = ${to};
    f.position.set(a.x, a.y, a.z); f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, new V(b.x, b.y, b.z), new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
}`;
/** Page code: down to a surface of `biome`, your ship held `up` over its ground looking out across it, or as `then` has it. */
const SURFACE = (biome, up, then = FACE(`{ x: 0, y: sw.sim.terrain.surfaceAt(0, 0) + ${up}, z: 0 }`, `{ x: 400, y: sw.sim.terrain.surfaceAt(0, 0) + ${up - 30}, z: 60 }`)) => `
  if (!sw.jumpToSector(${SECTOR}, { twist: null, battle: null, capital: null, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
  for (let i = 0; i < 12 && sw.sim.terrain?.plan.biome !== '${biome}'; i++) key('KeyL');
  if (sw.sim.terrain?.plan.biome !== '${biome}') throw new Error('no ${biome} surface');
  sw.sim.invincible = true; sw.advance(2); ${then}`;
/** Page code: by the first of a desert's `kind` ('storms', its walls of dust; 'spouts', its tornadoes), `s` in the expressions `at` and `to`. */
const STORM = (kind, at, to) => SURFACE('desert', 0, `{
  const s = sw.sim.hazards.${kind}[0], { mean } = sw.sim.terrain, c = Math.cos(s.heading), n = Math.sin(s.heading), out = s.radius * 0.625 + 60;
  ${FACE(at, to)}
}`);
const XYZ = ([x, y, z]) => ({ x, y, z });
const AT = (arr) => `(${XYZ})(${arr})`;
/** Page code: your ship \`far\` off the middle of the first capital ship that \`pick\` holds for, looking at its side. */
const BY_CAPITAL = (pick, far) => FACE(
  `(() => { const c = sw.sim.capitals.find(${pick}) ?? sw.sim.capitals[0]; return c.flight.position.clone().add(c.flight.position.clone().set(${far}, ${far * 0.3}, ${far * 0.35}).applyQuaternion(c.flight.quaternion)); })()`,
  `(sw.sim.capitals.find(${pick}) ?? sw.sim.capitals[0]).flight.position`);

/** Each scene: page code over `sw` (window.starwake) and `chord(code)`, a debug key with Tab held; every one starts from its own sector. */
const SCENES = {
  space: SPACE('belt', 12),
  planet: SPACE('ringed', 6, FACE('{ x: 0, y: 0, z: 0 }', AT('sw.sim.plan.planets.reduce((a, b) => (a.radius / Math.hypot(...a.pos) > b.radius / Math.hypot(...b.pos) ? a : b)).pos'))),
  star: SPACE('corona', 6, `{ const s = sw.sim.plan.star, k = 1 - s.radius * ${STAR_HEAT_RANGE} / Math.hypot(...s.pos); ${FACE('{ x: s.pos[0] * k, y: s.pos[1] * k, z: s.pos[2] * k }', AT('s.pos'))} }`), // close by, at the edge of its heat
  orbit: `
    if (!sw.jumpToSector(${SECTOR}, { planet: true, spaceWaves: 0, twist: null, battle: null, capital: null, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
    sw.sim.invincible = true; sw.advance(1);
    { const p = sw.sim.plan.planets[sw.sim.plan.descent], at = sw.sim.player.flight.position.clone(); ${FACE('at', '{ x: p.pos[0], y: p.pos[1], z: p.pos[2] }')} }`,
  nebula: SPACE('nebula', 8),
  wrecks: SPACE('wrecks', 8),
  blasts: SPACE('belt', 4, `{ // a dozen ships blown up in your face
    const f = sw.sim.player.flight, V = f.position.constructor;
    for (let i = 0; i < 12; i++) sw.view.effects.explosion(new V((i % 4) * 12 - 18, Math.floor(i / 4) * 10 - 10, -40 - i * 4).applyQuaternion(f.quaternion).add(f.position), 2.5);
    sw.advance(0.25);
  }`),
  flak: SPACE('belt', 1, `{ // a carrier 300 off in its last stand, a flak ring just drawn round you
    const s = sw.sim, at = s.player.flight.position.clone(), out = at.clone().set(0, 40, -300).add(at);
    const boss = s.spawnBoss(out, 'carrier');
    for (const p of boss.parts) if (p.role === 'hangar') p.alive = false;
    for (let t = 0, was = 0; t < 20; t += 0.1) {
      if (boss.ai.flak > was && t > 6) break;
      was = boss.ai.flak;
      sw.advance(0.1);
    }
    sw.advance(0.2);
  }`),
  battle: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(14);`,
  capital: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(12); ${BY_CAPITAL('(c) => c.side === sw.sim.player.side', 420)}`,
  bastion: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(12); ${BY_CAPITAL('(c) => c.side !== sw.sim.player.side', 420)}`,
  rocky: SURFACE('rocky', 220),
  ice: SURFACE('ice', 60),
  desert: SURFACE('desert', 60),
  sandstorm: STORM('storms', '{ x: s.x, y: mean + 60, z: s.z }', '{ x: s.x + 100, y: mean + 50, z: s.z }'), // deep in a wall of dust
  stormwall: STORM('storms', '{ x: s.x + c * out, y: mean + 90, z: s.z + n * out }', '{ x: s.x, y: mean + 100, z: s.z }'), // it filling the view
  tornado: STORM('spouts', '{ x: s.x + 150, y: s.y + 60, z: s.z }', '{ x: s.x, y: s.y + 110, z: s.z }'),
  lava: SURFACE('lava', 60),
  ocean: SURFACE('ocean', 60),
  city: SURFACE('city', 60),
  dome: SURFACE('city', 0, `{ const d = sw.sim.domes[0]; ${FACE('{ x: d.center.x, y: d.center.y + d.radius * 0.2, z: d.center.z }', '{ x: d.center.x + 400, y: d.center.y + d.radius * 0.2, z: d.center.z }')} }`), // a shield dome round the view
  alien: SURFACE('alien', 60),
  warp: `${SPACE('belt', 2)} sw.warpToRoute(); sw.advance(2);`, // last: its keys are the route screen's
};

function options(argv) {
  const o = { scenes: Object.keys(SCENES), quality: ['high', 'low'], rounds: 5, frames: 6, ratio: 2, size: [1728, 1000], html: null, shots: null };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
    if (flag === '--list') { console.log(Object.keys(SCENES).join('\n')); process.exit(0); }
    else if (flag === '--scenes') o.scenes = value().split(',');
    else if (flag === '--quality') o.quality = value().split(',');
    else if (flag === '--rounds') o.rounds = Number(value());
    else if (flag === '--frames') o.frames = Number(value());
    else if (flag === '--ratio') o.ratio = Number(value());
    else if (flag === '--size') o.size = value().split('x').map(Number);
    else if (flag === '--html') o.html = value().split(',').map((s) => s.split('='));
    else if (flag === '--shots') o.shots = resolve(value());
    else throw new Error(`unknown option ${flag}`);
  }
  for (const s of o.scenes) if (!SCENES[s]) throw new Error(`no scene "${s}"; there are: ${Object.keys(SCENES).join(', ')}`);
  return o;
}

/**
 * Page code: three draws its objects' ids from Math.random too, so a build that makes one object more would scatter its
 * dust and sparks elsewhere and its picture could not be compared. The ids get numbers of their own.
 */
const IDS_APART = `(() => {
  const random = Math.random;
  let id = 0;
  Error.stackTraceLimit = 3;
  Math.random = () => (new Error().stack.includes('generateUUID') ? (++id * 0.6180339887) % 1 : random());
})()`;

/** A page playing the build in `file`, in a run, paused. */
async function openGame(browser, file, o) {
  const context = await browser.newContext({ viewport: { width: o.size[0], height: o.size[1] }, deviceScaleFactor: o.ratio, serviceWorkers: 'block' });
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>body{margin:0}[hidden]{display:none!important}</style></head><body>${readFileSync(file, 'utf8')}</body></html>`;
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'localhost' && url.pathname === '/') return route.fulfill({ body: page, contentType: 'text/html' });
    const lib = join(root, 'node_modules', 'three', url.pathname.replace('/npm/three@0.170.0/', ''));
    return url.hostname === 'cdn.jsdelivr.net' && existsSync(lib) ? route.fulfill({ path: lib, contentType: 'text/javascript' }) : route.abort();
  });
  await context.addInitScript(seededRandomSource(SEED));
  await context.addInitScript(IDS_APART);
  const tab = await context.newPage();
  tab.on('pageerror', (e) => console.log(`page error: ${e.message}`));
  tab.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) console.log(`console: ${m.text()}`); });
  await tab.goto('http://localhost/');
  await tab.waitForFunction(() => window.starwake?.sim);
  await tab.click('#screen');
  await tab.click('#sides button[data-side="compact"]');
  await tab.waitForTimeout(400);
  await tab.evaluate(() => {
    document.querySelector('.dock-launch').click();
    starwake.loop.setPaused(true);
  });
  return tab;
}

const setScene = (tab, code) => tab.evaluate(`(() => {
  const sw = starwake;
  __shotReseed(${SEED});
  const send = (type, code, more) => window.dispatchEvent(new KeyboardEvent(type, { code, ...more }));
  const chord = (code) => { // marked Shift too, the debug layer of the builds before Tab (--html before=…)
    send('keydown', 'Tab');
    for (const type of ['keydown', 'keyup']) send(type, code, { shiftKey: true });
    send('keyup', 'Tab');
  };
  if (sw.gfx.quality !== 'high') sw.gfx.setQuality('high');
  ${code}
  sw.loop.setPaused(true);
})()`);

/** Milliseconds a frame as the tab's scene stands at `quality`: `frames` drawn back to back, the GPU waited for. */
const time = (tab, quality, frames) => tab.evaluate(([quality, frames]) => {
  const { gfx, view } = starwake, gl = gfx.renderer.getContext(), pixel = new Uint8Array(4);
  if (gfx.quality !== quality) { gfx.setQuality(quality); view.redraw(); }
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  gfx.render();
  wait();
  const t = performance.now();
  for (let i = 0; i < frames; i++) gfx.render();
  wait();
  return (performance.now() - t) / frames;
}, [quality, frames]);

const shoot = (tab, quality) => tab.evaluate((quality) => {
  const { gfx, view } = starwake;
  if (gfx.quality !== quality) gfx.setQuality(quality);
  view.redraw();
  return gfx.renderer.domElement.toDataURL('image/png');
}, quality);

/** Two PNGs compared: the mean and largest step (of 255) a channel is off, the share of pixels off by more than 2 and 8 steps, and the difference as a PNG, ten times as bright. */
const compare = (tab, a, b) => tab.evaluate(async ([a, b]) => {
  const pixels = async (url) => {
    const bitmap = await createImageBitmap(await (await fetch(url)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), g = canvas.getContext('2d');
    g.drawImage(bitmap, 0, 0);
    return g.getImageData(0, 0, bitmap.width, bitmap.height);
  };
  const [x, y] = [await pixels(a), await pixels(b)], out = new ImageData(x.width, x.height);
  let sum = 0, max = 0, over2 = 0, over8 = 0;
  for (let i = 0; i < x.data.length; i += 4) {
    let worst = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(x.data[i + c] - y.data[i + c]);
      sum += d;
      worst = Math.max(worst, d);
      out.data[i + c] = d * 10;
    }
    out.data[i + 3] = 255;
    max = Math.max(max, worst);
    if (worst > 2) over2++;
    if (worst > 8) over8++;
  }
  const n = x.data.length / 4, canvas = document.createElement('canvas');
  canvas.width = x.width;
  canvas.height = x.height;
  canvas.getContext('2d').putImageData(out, 0, 0);
  return { mean: sum / n / 3, max, over2: over2 / n * 100, over8: over8 / n * 100, url: canvas.toDataURL('image/png') };
}, [a, b]);

const o = options(process.argv.slice(2));
if (!o.html) {
  const dist = join(root, 'dist', 'starwake.html');
  if (isStale(dist, [join(root, 'src'), join(root, 'build.mjs'), join(root, 'package.json')])
    && spawnSync(process.execPath, [join(root, 'build.mjs')], { cwd: root, stdio: 'inherit' }).status !== 0) throw new Error('the build failed: nothing measured');
  o.html = [['now', dist]];
}
const save = (name, url) => writeFileSync(join(o.shots, name), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
if (o.shots) mkdirSync(o.shots, { recursive: true });
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: [...chromeArgs({ gpu: true }), '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const tabs = [];
  for (const [name, file] of o.html) tabs.push({ name, tab: await openGame(browser, file, o) });
  const columns = tabs.flatMap(({ name }) => o.quality.map((q) => (tabs.length > 1 ? `${name} ${q}` : q)));
  console.log(`ms a frame, best (median) of ${o.rounds}, ${o.size.join('x')} at ${o.ratio}x`);
  console.log(['scene'.padEnd(10), ...columns.map((c) => c.padStart(16))].join(''));
  for (const scene of o.scenes) {
    for (const { tab } of tabs) await setScene(tab, SCENES[scene]);
    if (o.shots) {
      const urls = [];
      for (const { name, tab } of tabs) {
        urls.push(await shoot(tab, o.quality[0]));
        save(`${scene}-${name}.png`, urls.at(-1));
      }
      if (urls.length === 2) {
        const d = await compare(tabs[0].tab, ...urls);
        save(`${scene}-diff.png`, d.url);
        console.log(`${scene.padEnd(10)} differs by ${d.mean.toFixed(3)} of 255 on average, ${d.max} at most; ${d.over2.toFixed(2)}% of pixels by over 2, ${d.over8.toFixed(3)}% by over 8`);
      }
    }
    if (o.rounds === 0) continue;
    const times = new Map(columns.map((c) => [c, []]));
    for (let r = 0; r < o.rounds; r++) {
      let c = 0;
      for (const { tab } of tabs) for (const q of o.quality) times.get(columns[c++]).push(await time(tab, q, o.frames));
    }
    const cell = (list) => { list.sort((a, b) => a - b); return `${list[0].toFixed(1)} (${list[list.length >> 1].toFixed(1)})`; };
    console.log([scene.padEnd(10), ...columns.map((c) => cell(times.get(c)).padStart(16))].join(''));
  }
} finally {
  await browser.close();
}
