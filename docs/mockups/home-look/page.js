// The home base's page: the game with the base stood in its renderer as it is in a state (`home.show`), seen from anywhere
// (`home.look`). The land beyond, water, defences and ships are the game's; the base is base.js.
import '../../../src/main.js';
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { planSideShip } from '../../../src/gen/sidekits.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { GROUND } from '../../../src/gen/shipkit/ground.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { GROUND_DETAIL } from '../../../src/render/grounddetail.js';
import { createSurfaceWorld, sunDirection } from '../../../src/render/surface.js';
import { groundMesh, openSky } from './ground.js';
import { ACCENT, LEVEL, LOTS, BUILT, SPOTS, STRIP, VIEWS, terrain } from './places.js';
import { plants } from './plants.js';
import { buildBase } from './base.js';
import { HIGH } from './buildings.js';
import { createDome, createSmoke } from './smoke.js';
import { createSoup, paint } from './shapes.js';
import { STATES } from './states.js';
import { createMist, createSky, skinMaterial } from './skin.js';

// The land's own detail in place of the ocean's it is hung on.
Object.assign(GROUND_DETAIL.ocean, { grain: 0.2, patch: { scale: 130, shade: [0.78, 0.9, 0.7], strength: 0.75 }, strata: { spacing: 24, contrast: 0.12 } });
Object.assign(GROUND_DETAIL.ocean.sea, { shallow: [0.5, 0.78, 0.74], deep: [0.1, 0.24, 0.42], depth: 22 });

const root = new THREE.Group(), stands = {};
let world = null, own = null, green = null, ships = [], patrol = false; // patrol: whether it owns ships to have in the air
const SHIP_PAINT = { body: 0xefe6da, accent: ACCENT };
const palette = { body: 0xe6d9c4, patch: 0xcdbda6, dark: 0x4a443f, metal: 0x9b9186, accent: ACCENT, concrete: 0xbfae98, fire: 0xffb060, glow: 0xffe0b0, rim: 0x3a342e, finish: 'clean', glare: 0.55 };

/** A ship far off: her hull, wings and glow in two dozen triangles, in the base's own paint. */
let farShip = null;
function plainShip() {
  if (farShip) return farShip.clone();
  const s = createSoup(), white = paint(0xefe6da), rose = paint(ACCENT), dark = paint(0x3a3632);
  s.hull([[-3, 0.9, 0.7], [0.6, 0.8, 0.7], [3.4, 0.15, 0.15]], (z) => (z > 1.4 ? rose : white), { ends: [dark, null] });
  for (const k of [-1, 1]) s.fan([[k * 0.6, 0, 1], [k * 3, 0, -1.4], [k * 3, 0, -2.6], [k * 0.6, 0, -2.4]], white);
  s.fan([[0, 0.5, -0.6], [0, 1.9, -2.6], [0, 0.5, -2.8]], rose);
  return (farShip = new THREE.Mesh(s.finish(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))).clone();
}

function show(key) {
  const { scene, bake, renderer } = starwake.gfx;
  scene.clear();
  root.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.uniforms?.uSky?.value.dispose(); if (o.isLight) o.shadow?.dispose(); });
  root.clear();
  scene.add(root);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const sim = { terrain, seed: 5, plan: { star: { color: 0xffdcb0 } }, landmark: null, landing: null, clearings: [{ x: 0, z: 0, r: 9000 }], stands: [], player: { flight: { position: new THREE.Vector3(0, LEVEL, 0) } }, objective: null, domes: [], enemies: [] };
  world = createSurfaceWorld(sim, root, scene, bake);
  const horizon = scene.fog.color, sun = sunDirection(terrain.plan), t0 = performance.now();
  root.children.find((o) => o.geometry?.type === 'SphereGeometry').visible = false; // the game's own sky, till this one is chosen
  own = new THREE.Group();
  const state = STATES[key], c = buildBase(state), sky = openSky([c.s.pos]), skin = skinMaterial(null, c.burns.slice(0, 24));
  const worn = (soup, plain) => {
    const g = soup.finish(), p = g.attributes.position, n = g.attributes.normal, open = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { const at = (k) => sky(p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k + 0.4, p.getZ(i) + n.getZ(i) * k); open[i] = plain ? 1 : 0.42 + 0.58 * Math.max(at(1.8), at(-1.8)) ** 0.8; }
    g.setAttribute('open', new THREE.BufferAttribute(open, 1));
    return g;
  };
  const base = new THREE.Mesh(worn(c.s), skin), vines = new THREE.Mesh(worn(c.vines), skin), ground = groundMesh(c, sky, (map) => skinMaterial(map, c.burns.slice(0, 24)));
  green = plants(c, sky);
  const lights = new THREE.Mesh(c.glow.finish(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  own.add(base, vines, ground, green.group, lights, createSky(renderer, horizon, sun), createMist(terrain, horizon), halo(c.heart));
  for (const m of [base, vines, ground]) { m.castShadow = m !== ground; m.receiveShadow = true; m.material.shadowSide = THREE.DoubleSide; }
  if (c.smoke.length) own.add(createSmoke(c.smoke, sun));
  for (const [x, y, z, R] of c.fires) own.add(halo({ at: [x, y, z], R }));
  if (state.dome) { const [x, z] = SPOTS.inside[0]; own.add(createDome([x, LEVEL, z], 96)); }
  patrol = state.pads > 0;
  ships = c.ships.map(({ id, at, yaw }) => { // the defenders at rest, each as she is and as she is far off
    const plan = planShip(createRng(3), id), near = buildShipMesh(plan, { ...wornPalette(createRng(3), 'compact'), ...SHIP_PAINT }), far = plainShip();
    for (const [o, turn] of [[near, Math.PI], [far, 0]]) { o.position.set(at[0], at[1] + (o === far ? 1.1 : 1.5), at[2]); o.rotation.y = yaw + turn; own.add(o); }
    return [near, far];
  });
  for (const { id, x, y, z, yaw } of c.guns) {
    const plan = planShip(createRng(3), id), gun = buildShipMesh(plan, palette, { ground: true });
    gun.position.set(x, y + (GROUND[id].foot * plan.radius) / GROUND[id].reach, z);
    gun.rotation.y = yaw + Math.PI;
    own.add(gun);
  }
  for (const i of [0, 1]) own.add((stands[i] = buildShipMesh(planSideShip(createRng(3), 'gunboat', 'compact'), { ...palette, dark: 0x3a3632 }, { builder: 'compact' })));
  own.add((stands.you = buildShipMesh(planShip(createRng(3), 'wayfarer', null, { primary: { id: 'pulse', level: 5 }, secondaries: [{ id: 'seeker', level: 5 }] }), wornPalette(createRng(3), 'compact'))));
  stands.you.position.set(STRIP.from + 36, c.strip.top + 1.7, STRIP.z);
  stands.you.rotation.y = -Math.PI / 2;
  root.add(own);
  // The sun's shadows, drawn once: nothing of the base moves.
  const light = root.children.find((o) => o.isDirectionalLight), mid = new THREE.Vector3(10, LEVEL - 20, 40);
  light.castShadow = true;
  light.position.copy(sun).multiplyScalar(1000).add(mid); light.target.position.copy(mid);
  light.shadow.mapSize.set(4096, 4096); light.shadow.bias = -0.0016; light.shadow.radius = 1.6;
  Object.assign(light.shadow.camera, { left: -540, right: 540, top: 500, bottom: -500, near: 300, far: 1700 });
  light.shadow.camera.updateProjectionMatrix();
  for (const el of document.body.children) if (el.tagName !== 'CANVAS' && !el.querySelector?.('canvas')) el.style.display = 'none';
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return { triangles: { base: c.s.pos.length / 9, vines: c.vines.pos.length / 9 }, plants: green.count, guns: c.guns.length, seconds: ((performance.now() - t0) / 1000).toFixed(1) };
}
/** The soft light round the tower's heart. */
function halo({ at, R }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = canvas.getContext('2d'), fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [[0, 0.42], [0.25, 0.26], [0.55, 0.08], [1, 0]]) fade.addColorStop(t, `rgba(255,170,130,${a})`);
  g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.position.set(...at); s.scale.setScalar(R * 5.4);
  return s;
}

/** The picture from `eye` to `to`; `you`: how far along the strip your ship is; `flown`: the two defenders, each { at: [right, up, ahead] of the eye, yaw }. */
function look({ eye, look: to, fov, you = STRIP.from + 36, ships: flown = [] }, [width, height]) {
  const { gfx } = starwake, { camera, renderer } = gfx;
  stands.you.position.x = you;
  camera.position.set(...eye);
  camera.up.set(0, 1, 0);
  camera.lookAt(...to);
  camera.fov = fov;
  camera.far = 12000;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  for (const i of [0, 1]) { stands[i].visible = !!flown[i] && patrol; if (flown[i]) { stands[i].position.set(...flown[i].at).applyMatrix4(camera.matrixWorld); stands[i].rotation.set(0.04, flown[i].yaw, i ? 0.18 : -0.12); } }
  green.update(camera.position);
  for (const [near, far] of ships) { near.visible = near.position.distanceTo(camera.position) < 200; far.visible = !near.visible; }
  for (let i = 0; i < 3; i++) world.update(40, camera, 'high', 0);
  gfx.scene.fog.near = 700; gfx.scene.fog.far = 2150;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  gfx.render();
  gfx.render();
  const out = Object.assign(document.createElement('canvas'), { width, height }), g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const { width: W, height: H } = renderer.domElement, wide = Math.min(W, (H * width) / height); // its middle, where the picture is narrower than the frame
  g.drawImage(renderer.domElement, (W - wide) / 2, 0, wide, H, 0, 0, width, height);
  return out.toDataURL('image/jpeg', 0.93);
}

/** Triangles and draws of the wide view's frame with the base and without, and the frame's milliseconds on this graphics card. */
async function cost() {
  look(VIEWS.wide, [100, 46]);
  const { gfx } = starwake, { renderer } = gfx, gl = renderer.getContext(), px = new Uint8Array(4), out = {};
  renderer.info.autoReset = false;
  for (const [name, visible] of [['with', true], ['without', false], ['with again', true], ['without again', false]]) {
    own.visible = visible;
    renderer.info.reset();
    gfx.render();
    const { triangles, calls } = renderer.info.render, times = [];
    for (let k = 0; k < 40; k++) { const t = performance.now(); for (let i = 0; i < 4; i++) gfx.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); times.push((performance.now() - t) / 4); }
    out[name] = { triangles, calls, ms: times.sort((a, b) => a - b)[20].toFixed(2) };
  }
  own.visible = true;
  return { ...out, pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
}

/** The view of one building on its lot, from its front and above. */
const lotView = (name, level) => { const [x, z, yaw] = LOTS[BUILT.indexOf(name)], h = Math.max(24, HIGH[name][level - 1]), d = 50 + h * 0.75; return { eye: [x + Math.sin(yaw + 0.3) * d, LEVEL + 26 + h * 0.5, z + Math.cos(yaw + 0.3) * d], look: [x, LEVEL + 2 + h * 0.42, z], fov: 48 }; };
window.home = { show, look, cost, lotView, built: BUILT, views: VIEWS, titles: Object.fromEntries(Object.entries(STATES).map(([k, v]) => [k, v.title])) };
