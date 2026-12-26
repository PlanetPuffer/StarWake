// The map's small pictures, drawn from the game's own models: planets, the star, hulks, rocks, capitals, a boss, cruisers
// and your ship, each alone on nothing. Bundled and run by bake.mjs; `bakeAll()` gives them as { name: data URL }.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { createPlanet, createStar } from '../../../src/render/bodies.js';
import { createWrecks } from '../../../src/render/wrecks.js';
import { rockGeometry } from '../../../src/render/asteroids.js';
import { createCapitalView } from '../../../src/render/capitalview.js';
import { createWarship } from '../../../src/render/warship.js';
import { createCruiser } from '../../../src/render/cruiser.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { previewLights } from '../../../src/render/preview.js';
import { planHulks } from '../../../src/gen/hulks.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { groundPalettes } from '../../../src/gen/terrain.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';

const GAS = [[0xd9a066, 0xa8623a, 0xf2d6a2], [0x6fa3c9, 0x2f5c8a, 0xbfe0f0]];
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0, 0);

const shot = (scene, camera, w, h) => {
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/webp', 0.9);
};

/** `object` seen from `from`, fitted to the picture by its box. */
function stood(object, from, w = 640, h = 400, near = 1) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, w / h, 0.1, 1e5);
  scene.add(...previewLights(), object);
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object), c = box.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(...from).normalize();
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
  let d = box.getSize(new THREE.Vector3()).length();
  camera.near = d / 50; camera.far = d * 20;
  for (let i = 0; i < 12; i++) { // nearer or further until its box just fills the picture
    camera.position.copy(c).addScaledVector(dir, d);
    camera.lookAt(c);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const most = Math.max(...corners.map((p) => { const q = p.clone().project(camera); return Math.max(Math.abs(q.x), Math.abs(q.y)); }));
    d *= most / (0.97 * near);
  }
  return shot(scene, camera, w, h);
}

function planet(type, colors, rings = false, size = 420) {
  const p = createPlanet({ type, radius: 400, pos: [0, 0, 0], colors, rings, axis: new THREE.Vector3(0.28, 0.92, 0.3).normalize().toArray() }, [-3000, 2200, 2600]);
  p.object.children[1].visible = false; // its halo adds light, which a see-through picture cannot hold: the page glows it
  p.bake(renderer);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 10, 20000);
  scene.add(p.object);
  const reach = rings ? 980 : 455;
  camera.position.set(0, rings ? 700 : 0, reach / Math.tan(Math.PI / 18));
  camera.lookAt(0, 0, 0);
  return shot(scene, camera, rings ? size * 2 : size, rings ? size * 2 : size);
}

export async function bakeAll() {
  const out = {};
  for (const type of ['rocky', 'ice', 'desert', 'lava', 'ocean', 'city', 'alien']) out[type] = planet(type, groundPalettes(type)[0]);
  out.gas = planet('gas', GAS[1]);
  out.ringed = planet('gas', GAS[0], true);
  {
    const s = createStar({ pos: [0, 0, 0], radius: 100, color: 0xffd27a });
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 1, 9000);
    scene.add(s.object);
    camera.position.set(0, 0, 1500);
    camera.lookAt(0, 0, 0);
    out.star = shot(scene, camera, 420, 420);
  }
  const hulks = planHulks(createRng(5), 5);
  hulks.forEach((h, i) => { out[`hulk${i}`] = stood(createWrecks([h]).object, [0.5, 0.35, 1], 420, 300); });
  for (let i = 0; i < 4; i++) out[`rock${i}`] = stood(new THREE.Mesh(rockGeometry(40 + i), new THREE.MeshStandardMaterial({ vertexColors: true, color: [0x9a8a76, 0x8d8378, 0x7b6f69, 0xa38f7a][i], roughness: 0.95 })), [0.3, 0.4, 1], 160, 160);
  for (const [name, design, from] of [['meridian', 'meridian', [-0.9, 0.4, 0.62]], ['bastion', 'bastion', [0.9, 0.4, 0.62]], ['hiveark', 'hiveark', [0.9, 0.4, 0.62]]]) {
    const v = createCapitalView({ design, broken: [] });
    v.frame(0.016, 760, 420);
    out[name] = stood(v.model, from, 760, 420);
  }
  const boss = createWarship(DREADNOUGHTS[2]);
  boss.pose?.();
  out.dreadnought = stood(boss.object, [0.85, 0.35, 0.6], 760, 420);
  for (const id of ['vigil', 'bombard']) {
    const c = createCruiser(id);
    c.pose();
    out[id] = stood(c.object, [id === 'vigil' ? -0.9 : 0.9, 0.35, 0.6], 420, 260);
  }
  const mine = buildShipMesh(planShip(createRng(3), 'wayfarer', null, null), wornPalette(createRng(3), 'compact'));
  mine.traverse((o) => { if (o.material?.blending === THREE.AdditiveBlending || o.material?.type === 'ShaderMaterial') o.visible = false; }); // its flames: light again
  out.you = stood(mine, [-0.28, 0.75, 1], 300, 220);
  return out;
}
window.bakeAll = bakeAll;
