// The enemy fighters, common and odd, as the game draws them, this checkout's beside another's, headless on the GPU in the game's
// own light: for a change to gen/shipkit/raiders.js or oddraiders.js, their paint (gen/sidepaints.js) or how they are lit
// (render/raiderlook.js).
//
//   node tests/tools/raiderlooks.mjs <out folder> [--before <checkout, or origin's branch or commit>] [--roles dart,gunboat]
//        [--away 250] [--act 0..1] [--squad] [--seen]
//
// A picture a role, `<role>.jpg`: a row for each side that builds it, close by, then `--away` off (the game's own 70
// degrees and pixels, enlarged three times) against black space and against a bright sky; `--before`'s on the left.
// `--squad`: instead, the first seven that every side builds at once that far off, a picture a side and background. `--act`: their tells at that height.
// `--seen`: no pictures: how far each stands out at 300 and 600 off, over four ways it may face and every side that builds it, on black space,
// a nebula and a rock: the light it adds to the picture and the pixels it changes by a twentieth of white or more; and how light its
// hull is at 300 on black, as half its pixels' CIE L* and the share of them near black (under 10).
//
// CHROME names the browser when it is not in the usual place.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { checkout } from './checkout.mjs';

const BUILDERS = { aegis: ['compact'], tether: ['hegemony'], reaver: ['rogue'], tender: ['rogue'] }; // any other: all three
const ROLES = ['dart', 'strafer', 'rammer', 'sniper', 'minelayer', 'frigate', 'gunboat', 'dropship', 'shielder', 'pulsedrone', 'scavenger', 'buzzsaw', 'courier', ...Object.keys(BUILDERS)];
const NAMES = { compact: 'Compact', hegemony: 'Hegemony', rogue: 'Rogue' };
const o = { out: null, before: null, roles: ROLES, away: 250, act: 0, squad: false, seen: false };
for (let argv = process.argv.slice(2); argv.length;) {
  const a = argv.shift(), value = () => argv.shift() ?? (() => { throw new Error(`${a} needs a value`); })();
  if (a === '--before') o.before = value();
  else if (a === '--roles') o.roles = value().split(',');
  else if (a === '--away') o.away = Number(value());
  else if (a === '--act') o.act = Number(value());
  else if (a === '--squad') o.squad = true;
  else if (a === '--seen') o.seen = true;
  else if (a.startsWith('--') || o.out) throw new Error(`unknown option ${a}`);
  else o.out = resolve(a);
}
if (!o.out && !o.seen) throw new Error('usage: node tests/tools/raiderlooks.mjs <out folder> [--before <checkout>] [--roles a,b] [--away n] [--act n] [--squad], or --seen');

// Bundled in each checkout from its own sources. `draw({ ships, away, sky, w, h })` is a JPEG of `ships` ({ role, side, at, turn }).
const PAGE = `
import * as THREE from 'three';
import { createRng } from './src/core/rng.js';
import { planShip } from './src/gen/shipplan.js';
import { SIDE_ROLES, planSideShip } from './src/gen/sidekits.js';
import { pickPalette } from './src/gen/palettes.js';
import { ownSide } from './src/sim/sides.js';
import { SEAT, createMount } from './src/sim/boss.js';
import { bossParts } from './src/sim/bossparts.js';
import { pickSidePalette } from './src/gen/sidepaints.js';
import { buildShipMesh } from './src/render/ships.js';
import { createBackdrop } from './src/render/backdrop.js';
import { createHighFrame } from './src/render/highframe.js';
const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const frame = createHighFrame(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.5, 20000), seen = new THREE.PerspectiveCamera(70, 1.78, 0.5, 20000);
const sky = createBackdrop({ colors: [0x14304e, 0x2a1c44], density: 0.5 }, 7);
sky.bake(renderer);
const sun = new THREE.DirectionalLight(0xfff1dd, 2.6);
sun.position.set(-550, 700, 450);
scene.add(sky.object, sun, sun.target, new THREE.AmbientLight(0x2a3550, 0.9), new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6));
/** \`ships\` as they fly \`away\` off (0: close by), their tells at \`act\`, and the biggest's radius. */
const stand = ({ ships, away, act }) => {
  const stage = new THREE.Group();
  let radius = 1;
  for (const { role, side, at = [0, 0, 0], turn = [0, 0, 0] } of ships) {
    const host = new THREE.Group(), sided = SIDE_ROLES.has(role) || ownSide(role) !== null;
    const plan = sided ? planSideShip(createRng(2), role, side) : planShip(createRng(2), role), palette = sided || role === 'dropship' ? pickSidePalette(createRng(3), side, role) : pickPalette(createRng(3), 'raider', role);
    radius = plan.radius;
    host.position.set(...at);
    host.rotation.set(...turn, 'YXZ');
    stage.add(host);
    /** A ship of \`plan\` on the host, as the game would draw it that far off, its tell at \`act\`. */
    const add = (plan) => {
      let ship = buildShipMesh(plan, palette, { builder: side, far: false });
      if (ship.userData.kit && away && plan.radius * 1080 / (away * Math.tan(35 * Math.PI / 180)) < 80) {
        ship = buildShipMesh(plan, palette, { builder: side, far: true });
        for (let i = 0; i < 2000 && ship.userData.version !== 'far'; i++) { window.slices?.(); ship.position.set(0, 0, -away); ship.updateMatrixWorld(true); ship.userData.lod(seen, 1080); }
        ship.position.set(0, 0, 0);
      }
      host.add(ship);
      return ship;
    };
    const body = add(plan), carried = plan.mounts ? bossParts(plan, 1) : (plan.slots ?? []).filter((_, i) => i % 3 === 0).map((mount, i) => ({ role: 'scrap', plan: planShip(createRng(i), 'scrap', mount.size * plan.radius), mount })); // a Reaver with two of its plates on
    const all = [body, ...carried.map(({ role, plan, mount }) => {
      const part = add(plan), on = createMount(null, mount);
      part.position.copy(on.offset).addScaledVector(on.normal, plan.radius * SEAT[role]);
      part.quaternion.copy(on.rest);
      if (part.userData.raider && on.offset.x < 0) part.scale.x = -1;
      return part;
    })];
    host.updateMatrixWorld(true);
    for (const ship of all) {
      for (let i = 0; i < 90; i++) ship.userData.fly?.(1 / 30, { speed: 0.7, act });
      ship.userData.setHeat?.(0.45 + act);
      ship.userData.lod?.(seen, 1080);
      ship.userData.setEngines?.(away ? 1.8 : 1.4);
    }
  }
  return { stage, radius };
};
window.draw = ({ ships, away, act, bright, w, h }) => {
  const close = !away, { stage, radius } = stand({ ships, away, act });
  scene.add(stage);
  scene.background = new THREE.Color(bright ? 0x7f97a8 : 0x000000);
  sky.object.visible = !bright;
  const ratio = close ? 2 : 2 / 3; // far off, one of the game's points is three of the picture's
  renderer.setPixelRatio(1);
  renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
  frame.setSize(Math.round(w * ratio), Math.round(h * ratio));
  camera.aspect = w / h;
  camera.fov = close ? 27 : 2 * Math.atan((h / 3) * Math.tan(35 * Math.PI / 180) / 1080) * 180 / Math.PI;
  if (close) camera.position.set(-0.6, 0.42, 0.72).multiplyScalar(radius * 3.7); else camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, close ? 0 : -1);
  camera.updateProjectionMatrix();
  sky.object.position.copy(camera.position);
  frame.render(renderer, scene, camera);
  scene.remove(stage);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(renderer.domElement, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.95);
};
const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(70, 3), new THREE.MeshStandardMaterial({ color: 0x6d655c, roughness: 1, flatShading: true }));
const WAYS = [[0.1, 2.6, 0.2], [0, 1.4, 0], [0.2, 0.4, -0.3], [-0.3, -2.0, 0.4]], SEEN = 240;
const lstar = (r, g, b) => { // CIE L* of a screen colour (0 to 255 each)
  const lin = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
};
/** What a raider adds to the picture \`away\` off \`behind\` it 'space', 'nebula' or 'rock': its light, the pixels it changes, its hull's pixels as L*. */
window.seen = ({ role, side, away, behind }) => {
  const g = new OffscreenCanvas(SEEN, SEEN).getContext('2d', { willReadFrequently: true }), out = { light: 0, lit: 0, hull: [] };
  const read = (back) => { scene.background = new THREE.Color(back); frame.render(renderer, scene, camera); g.drawImage(renderer.domElement, 0, 0); return g.getImageData(0, 0, SEEN, SEEN).data; };
  sky.object.visible = false;
  renderer.setPixelRatio(1);
  renderer.setSize(SEEN, SEEN, false);
  frame.setSize(SEEN, SEEN);
  camera.aspect = 1;
  camera.fov = 2 * Math.atan(SEEN * Math.tan(35 * Math.PI / 180) / 2160) * 180 / Math.PI; // the game's own pixels, two to a point
  camera.position.set(0, 0, 0);
  camera.rotation.set(0, 0, 0);
  camera.updateProjectionMatrix();
  rock.position.set(0, 0, -away - 90);
  const back = behind === 'nebula' ? 0x2c3f63 : 0x000000; // a nebula's brightest wash
  if (behind === 'rock') scene.add(rock);
  const DIM = 0x46505c, bare = read(back), dim = behind === 'space' ? read(DIM) : null; // under what the bloom spreads
  for (const turn of WAYS) {
    const { stage } = stand({ ships: [{ role, side, at: [0, 0, -away], turn }], away, act: 0 });
    scene.add(stage);
    const with_ = read(back), over = dim && read(DIM);
    scene.remove(stage);
    for (let i = 0; i < bare.length; i += 4) {
      const d = Math.abs(0.2126 * (with_[i] - bare[i]) + 0.7152 * (with_[i + 1] - bare[i + 1]) + 0.0722 * (with_[i + 2] - bare[i + 2])) / 255;
      out.light += d / WAYS.length;
      if (d >= 0.05) out.lit += 1 / WAYS.length;
      if (over && over[i + 1] - with_[i + 1] < 0.2 * (dim[i + 1] - bare[i + 1])) out.hull.push(lstar(with_[i], with_[i + 1], with_[i + 2])); // the same on black and on grey: hull
    }
  }
  scene.remove(rock);
  return out;
};
`;
/** `root`'s page, with its kit's builder in reach (a ship's far version is only ever built by and by). */
async function bundle(root) {
  const { outputFiles } = await build({ stdin: { contents: `${PAGE}\nimport { buildSlices } from './src/render/kitbuild.js';\nwindow.slices = () => buildSlices(50);`, resolveDir: root }, bundle: true, write: false, format: 'iife', logLevel: 'silent' });
  return outputFiles[0].text;
}
const W = 1200, GAP = 6, here = resolve(import.meta.dirname, '../..');
if (o.out) mkdirSync(o.out, { recursive: true });
const base = o.before ? checkout(o.before) : null, browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const open = async (root) => {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e));
    await page.setContent('<canvas></canvas>');
    await page.addScriptTag({ content: await bundle(root) });
    return page;
  };
  const pages = [...(base ? [['Before', await open(base.root)]] : []), ['Now', await open(here)]];
  /** A JPEG of `rows` ({ h, label, ...what draw takes }), a column a page. */
  async function sheet(file, rows) {
    const w = Math.floor((W - GAP * (pages.length - 1)) / pages.length), cells = [];
    let y = 0;
    for (const { h, label, ...what } of rows) {
      for (const [i, [name, page]] of pages.entries()) cells.push({ x: i * (w + GAP), y, w, h, label: pages.length > 1 ? `${name}: ${label}` : label, dark: !what.bright, url: await page.evaluate((s) => window.draw(s), { ...what, act: o.act, w, h }) });
      y += h + GAP;
    }
    const url = await pages[0][1].evaluate(async ({ cells, W, H }) => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = W; c.height = H;
      for (const t of cells) {
        const img = new Image();
        img.src = t.url;
        await img.decode();
        g.drawImage(img, t.x, t.y);
        g.font = '500 26px -apple-system, sans-serif';
        g.fillStyle = t.dark ? '#d7e1f0' : '#10141a';
        g.fillText(t.label, t.x + 16, t.y + 36);
      }
      return c.toDataURL('image/jpeg', 0.9);
    }, { cells, W, H: y - GAP });
    writeFileSync(join(o.out, file), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`wrote ${join(o.out, file)}`);
  }
  if (o.seen) {
    for (const role of o.roles) {
      const sides = BUILDERS[role] ?? Object.keys(NAMES), hulls = pages.map(() => []);
      for (const behind of ['space', 'nebula', 'rock']) for (const away of [300, 600]) {
        const sums = [];
        for (const [i, [, page]] of pages.entries()) {
          const all = await page.evaluate((list) => list.map((s) => window.seen(s)), sides.map((side) => ({ role, side, away, behind })));
          sums.push(Object.fromEntries(['light', 'lit'].map((k) => [k, all.reduce((n, s) => n + s[k], 0) / all.length])));
          if (away === 300 && behind === 'space') hulls[i] = all.flatMap((s) => s.hull).sort((a, b) => a - b);
        }
        const last = sums.at(-1);
        console.log(`${role.padEnd(10)} ${behind.padEnd(6)} ${away}  light ${sums.map((s) => s.light.toFixed(1)).join(' -> ').padEnd(16)} pixels ${sums.map((s) => s.lit.toFixed(0)).join(' -> ').padEnd(16)}${base ? `${(last.light / sums[0].light).toFixed(2)} times the light, ${(last.lit / sums[0].lit).toFixed(2)} the pixels` : ''}`);
      }
      console.log(`${role.padEnd(10)} hull at 300: half its pixels over L* ${hulls.map((h) => h[h.length >> 1].toFixed(0)).join(' -> ')}, near black ${hulls.map((h) => `${Math.round((100 * h.filter((v) => v < 10).length) / h.length)}%`).join(' -> ')}`);
    }
  } else if (o.squad) {
    const small = o.roles.filter((r) => r !== 'dropship' && !BUILDERS[r]).slice(0, 7);
    for (const side of Object.keys(NAMES)) for (const bright of [false, true]) {
      const ships = small.map((role, i) => ({ role, side, at: [...[[-0.08, 0.07], [0, 0.07], [0.08, 0.07], [-0.055, 0], [0.055, 0], [-0.055, -0.075], [0.055, -0.075]][i].map((v) => v * o.away), -o.away], turn: [[0.1, -0.35, 0.2, 0.15, -0.2, 0.25, -0.15][i], [2.6, -2.3, 2.9, 1.2, 2.3, -2.4, -0.8][i], [0.2, -0.3, 0.1, 0.15, -0.2, 0.25, 0.1][i]] }));
      await sheet(`squad-${side}-${bright ? 'bright' : 'dark'}.jpg`, [{ h: 560, label: NAMES[side], ships, away: o.away, bright }]);
    }
  } else for (const role of o.roles) await sheet(`${role}.jpg`, (BUILDERS[role] ?? Object.keys(NAMES)).flatMap((side) => {
    const off = { ships: [{ role, side, at: [0, 0, -o.away], turn: [0.25, 2.5, 0.2] }], away: o.away, h: 200 };
    return [{ h: 400, label: NAMES[side], ships: [{ role, side }] }, { label: `${o.away} off`, ...off }, { label: `${o.away} off`, bright: true, ...off }];
  }));
} finally {
  await browser.close();
  base?.gone();
}
