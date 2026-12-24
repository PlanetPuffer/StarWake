// Every weapon of the ship kit on a plain test hull (tests/kithull.js), on one sheet: each primary from behind, each
// secondary from over a shoulder, and a rack spent, drawn headless on the GPU with the game's own light, sky and bloom.
// Look at it after a change to gen/shipkit or render/kit*.js; docs/mockups/ship-looks/arsenal.jpg is the approved look.
//
//   node tests/tools/arsenal.mjs <out.jpg> [--side compact|hegemony|bloom] [--far]
//
// `--far` draws the far-off version of each. CHROME names the browser when it is not in the usual place.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';

const args = process.argv.slice(2), out = args.find((a) => a.endsWith('.jpg'));
if (!out) throw new Error('usage: node tests/tools/arsenal.mjs <out.jpg> [--side compact|hegemony|bloom] [--far]');
const options = { side: args.includes('--side') ? args[args.indexOf('--side') + 1] : 'compact', fine: !args.includes('--far') };

const PAGE = `
import * as THREE from 'three';
import { createRng } from './src/core/rng.js';
import { createKit } from './src/gen/shipkit/kit.js';
import { arm } from './src/gen/shipkit/arsenal.js';
import { restState } from './src/gen/shipkit/motion.js';
import { wornPalette } from './src/gen/palettes.js';
import { ITEMS, statsFor } from './src/sim/arsenal.js';
import { buildKitShip } from './src/render/kitship.js';
import { createBackdrop } from './src/render/backdrop.js';
import { createHighFrame } from './src/render/highframe.js';
import { testHull } from './tests/kithull.js';

window.sheet = ({ side, fine }) => {
  const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const frame = createHighFrame(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(25, 1, 0.5, 20000);
  scene.background = new THREE.Color(0x000000);
  const sky = createBackdrop({ colors: [0x14304e, 0x2a1c44], density: 0.5 }, 7);
  sky.bake(renderer);
  // A sector's light (render/view.js buildSpaceWorld).
  const sun = new THREE.DirectionalLight(0xfff1dd, 2.6);
  sun.position.set(-550, 700, 450);
  scene.add(sky.object, sun, sun.target, new THREE.AmbientLight(0x2a3550, 0.9), new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6));

  const W = 400, H = 330, COLS = 3;
  renderer.setSize(W * 2, H * 2, false);
  frame.setSize(W * 2, H * 2);
  camera.aspect = W / H;
  const load = (primary, ...secondaries) => ({ primary, secondaries: secondaries.map(([id, charges]) => ({ id, charges })) });
  const of = (kind) => Object.keys(ITEMS).filter((id) => ITEMS[id].kind === kind);
  const behind = { eye: [0, 4.6, 10], aim: [0, 0.05, 0], fov: 25 }, over = { eye: [2.2, 5.0, 7.4], aim: [0.55, 0.15, 0.1], fov: 22 };
  const rack = (id, n, left) => ({ label: left === undefined ? ITEMS[id].name : ITEMS[id].name + ', ' + (left || 'none') + ' left', ...over, loadout: load('pulse', [id, n], [id, n]), left });
  const tiles = [
    ...of('primary').map((id) => ({ label: ITEMS[id].name, ...behind, loadout: load(id) })),
    ...of('secondary').map((id) => rack(id, statsFor(id, 5).charges)),
    ...[4, 2, 0].map((left) => rack('seeker', 4, left)),
  ];
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d');
  sheet.width = W * COLS;
  sheet.height = H * Math.ceil(tiles.length / COLS);
  tiles.forEach((tile, i) => {
    const kit = createKit({ fine });
    const made = testHull(kit);
    arm(kit, made, tile.loadout);
    const ship = buildKitShip(kit, { palette: wornPalette(createRng(3), side), radius: 3, flame: made.flame });
    if (tile.left !== undefined) [0, 1].forEach((slot) => ship.moves.stock(slot, tile.left));
    ship.pose(restState(), 0.8);
    scene.add(ship.object);
    camera.fov = tile.fov;
    camera.position.set(...tile.eye);
    camera.lookAt(...tile.aim);
    camera.updateProjectionMatrix();
    sky.object.position.copy(camera.position);
    frame.render(renderer, scene, camera);
    const x = (i % COLS) * W, y = Math.floor(i / COLS) * H;
    g.drawImage(renderer.domElement, x, y, W, H);
    g.font = '500 20px -apple-system, sans-serif';
    g.fillStyle = 'rgba(215,225,240,0.85)';
    g.fillText(tile.label, x + 18, y + 34);
    scene.remove(ship.object);
    for (const mesh of ship.object.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
  });
  return sheet.toDataURL('image/jpeg', 0.9);
};
`;

const root = fileURLToPath(new URL('../..', import.meta.url));
const { outputFiles: [{ text }] } = await build({ stdin: { contents: PAGE, resolveDir: root }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const stop = setTimeout(() => browser.close(), 120000);
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 800)); });
  page.on('pageerror', (e) => console.log(e.message));
  await page.setContent('<!DOCTYPE html><html><body></body></html>');
  await page.addScriptTag({ content: text });
  const url = await page.evaluate((o) => window.sheet(o), options);
  writeFileSync(resolve(out), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  console.log(resolve(out));
} finally {
  clearTimeout(stop);
  await browser.close();
}
