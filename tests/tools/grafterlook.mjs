// The Grafter on one sheet, drawn headless on the GPU with the game's own light and sky: from three sides bare and with
// three and with four stolen guns, its bow open, hurt, with each kind of primary and secondary, and each stolen gun near. Look at it
// after a change to gen/shipkit/grafter.js or the kit; `npm run shot -- grafter` shows it in the game.
//
//   node tests/tools/grafterlook.mjs <out.jpg> [views|guns|weapons]
//
// CHROME names the browser when it is not in the usual place.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';

const args = process.argv.slice(2), out = args.find((a) => a.endsWith('.jpg'));
const which = args.find((a) => !a.endsWith('.jpg')) ?? 'views';
if (!out || !['views', 'guns', 'weapons'].includes(which)) throw new Error('usage: node tests/tools/grafterlook.mjs <out.jpg> [views|guns|weapons]');

const PAGE = `
import * as THREE from 'three';
import { createRng } from './src/core/rng.js';
import { playerLook } from './src/gen/playerlook.js';
import { wornPalette } from './src/gen/palettes.js';
import { ITEMS } from './src/sim/arsenal.js';
import { shipStats, startingProgress } from './src/sim/progress.js';
import { restOf } from './src/sim/pivots.js';
import { STOLEN_KINDS } from './src/sim/rack.js';
import { buildShipMesh } from './src/render/ships.js';
import { stolenGun } from './src/render/lash.js';
import { createBackdrop } from './src/render/backdrop.js';
import { createHighFrame } from './src/render/highframe.js';

window.sheet = (which) => {
  const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const frame = createHighFrame(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(25, 1, 0.5, 20000);
  scene.background = new THREE.Color(0x000000);
  const sky = createBackdrop({ colors: [0x14304e, 0x2a1c44], density: 0.5 }, 7);
  sky.bake(renderer);
  const sun = new THREE.DirectionalLight(0xfff1dd, 2.6);
  sun.position.set(-550, 700, 450);
  scene.add(sky.object, sun, sun.target, new THREE.AmbientLight(0x2a3550, 0.9), new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6));
  const W = 560, H = 420, COLS = 3; const NEARER = 0.72;
  renderer.setSize(W * 2, H * 2, false);
  frame.setSize(W * 2, H * 2);
  camera.aspect = W / H;
  const at = (id) => id && { id, level: 5 };
  const kit = (primary = 'pulse', secondaries = ['seeker'], modules = ['drone']) => ({ primary: at(primary), secondarySlots: secondaries.length, secondaries: secondaries.map(at), shield: at('bulwark'), moduleSlots: modules.length, modules: modules.map(at) });
  const EYES = { chase: [0, 5, 13], side: [14, 2, 0], front: [-7, 4, -13], above: [5, 13, 6], under: [6, -9, -9], left: [-13, 5, 5] };
  const three = [['repeater', 'compact'], ['cannon', 'hegemony'], ['lance', 'hegemony']];
  const four = [...three, ['launcher', 'compact']];
  const all = (kind) => Object.keys(ITEMS).filter((id) => ITEMS[id].kind === kind);
  const tiles = which === 'views' ? [
    ...['chase', 'side', 'front'].map((eye) => ({ label: eye, eye })), ...['chase', 'side', 'front'].map((eye) => ({ label: eye + ', three stolen', eye, guns: three })),
    ...['chase', 'side', 'above'].map((eye) => ({ label: eye + ', four stolen', eye, guns: four })), { label: 'above, three', eye: 'above', guns: three }, { label: 'left, launcher', eye: 'left', guns: [['launcher', 'hegemony'], ['launcher', 'compact'], ['repeater', 'compact']] },
    { label: 'under', eye: 'under', kit: kit('pulse', ['seeker', 'mines']) }, { label: 'bow open', eye: 'front', act: 1 }, { label: 'hurt', eye: 'chase', hurt: 1 }, { label: 'hurt, above', eye: 'above', hurt: 1 },
  ] : which === 'guns' ? STOLEN_KINDS.flatMap((kind) => ['chase', 'side', 'front'].map((eye) => ({ label: kind + ', ' + eye, eye, near: true, guns: [null, null, [kind, kind === 'lance' ? 'compact' : 'hegemony']] })))
    : [...all('primary').flatMap((id) => [{ label: id, eye: 'front', kit: kit(id) }]), ...all('secondary').flatMap((id) => [{ label: id, eye: 'chase', kit: kit('pulse', [id, id]) }, { label: id + ', under', eye: 'under', kit: kit('pulse', [id, id]) }]), { label: 'empty slots', eye: 'under', kit: kit('pulse', [null, null], [null, null]) }];
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d');
  sheet.width = W * COLS;
  sheet.height = H * Math.ceil(tiles.length / COLS);
  const flown = (perks) => shipStats({ ...startingProgress(5), side: 'bloom', ship: 'grafter', fleet: { grafter: { tracks: {}, secondarySlots: 2, moduleSlots: 2 } }, mastery: { grafter: { points: 60, perks } } }, 'grafter');
  tiles.forEach((tile, i) => {
    const { plan, palette } = playerLook(flown(tile.guns?.length > 3 ? ['a', 'a', 'a'] : []), tile.kit ?? kit());
    const mesh = buildShipMesh(plan, palette);
    for (let k = 0; k < 120; k++) mesh.userData.fly(1 / 30, { speed: 0.6, act: tile.act ?? 0, hurt: tile.hurt ?? 0 });
    mesh.userData.setEngines(3);
    (tile.guns ?? []).forEach((worn, k) => {
      if (!worn) return;
      const gun = stolenGun(worn[0], wornPalette(createRng(k + 2), worn[1]), plan.radius), spec = plan.pivots[k];
      gun.object.position.fromArray(spec.at);
      gun.object.quaternion.copy(restOf(spec));
      gun.object.scale.setScalar(gun.size);
      gun.pose([0.5, -0.35, 0.1, -0.15][k], 0.12, 0);
      mesh.add(gun.object);
    });
    scene.add(mesh);
    const eye = new THREE.Vector3(...EYES[tile.eye]), aim = new THREE.Vector3(0, 0.1, 0);
    eye.multiplyScalar(NEARER);
    if (tile.near) { aim.fromArray(plan.pivots[2].at).add(new THREE.Vector3(0, 0.3, -0.4)); eye.multiplyScalar(0.55).add(aim); }
    camera.fov = 32;
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    frame.render(renderer, scene, camera);
    g.drawImage(renderer.domElement, (i % COLS) * W, Math.floor(i / COLS) * H, W, H);
    g.fillStyle = '#fff';
    g.font = '16px sans-serif';
    g.fillText(tile.label, (i % COLS) * W + 10, Math.floor(i / COLS) * H + 22);
    scene.remove(mesh);
  });
  return sheet.toDataURL('image/jpeg', 0.9);
};
`;
const root = fileURLToPath(new URL('../..', import.meta.url));
const { outputFiles } = await build({ stdin: { contents: PAGE, resolveDir: root }, bundle: true, write: false, format: 'iife', logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e));
  await page.setContent('<canvas></canvas>');
  await page.addScriptTag({ content: outputFiles[0].text });
  const url = await page.evaluate((w) => window.sheet(w), which);
  writeFileSync(resolve(out), Buffer.from(url.split(',')[1], 'base64'));
  console.log(`wrote ${out}`);
} finally {
  await browser.close();
}
