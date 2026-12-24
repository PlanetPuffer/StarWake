// The ships' design page: the new ships and today's in the game's own light, sky, bloom and tone mapping, from its own
// chase camera. `node docs/mockups/ship-looks/build.mjs` bundles it into ship-looks.html; pictures.mjs takes the pictures.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { ROLE_RADIUS } from '../../../src/gen/shipplan.js';
import { hardwareParts } from '../../../src/gen/hardware.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { playerLook } from '../../../src/gen/playerlook.js';
import { createBackdrop } from '../../../src/render/backdrop.js';
import { createHighFrame } from '../../../src/render/highframe.js';
import { FLAME } from '../../../src/render/flames.js';
import { buildShipMesh, partGeometries } from '../../../src/render/ships.js';
import { createFilm } from './film.js';
import { arm } from './arsenal.js';
import { createKit } from './kit.js';
import { createMoves, restState } from './motion.js';
import { flameMesh, flamesOf, paintsOf, shipMaterial, spotsOn, woundsOf } from './paint.js';
import { DRAW, overgrow } from './ships.js';

const GUNS = { primary: { id: 'pulse', level: 1 } };
const mid = (id) => (ROLE_RADIUS[id][0] + ROLE_RADIUS[id][1]) / 2;
/** What a ship carries unless told otherwise. */
const STOCK = { primary: 'pulse', secondaries: [{ id: 'seeker', charges: 2 }] };
const SLOT_OF = { glow: 'lamp', heat: 'dark', droneHull: 'body', droneGlow: 'lamp' };

/** Ship `id` as the game would put it together: its hull, its fires and what is fitted; `pose(state, flame length)` stands it as it flies. */
function redrawn(id, { side = 'compact', shade = 3, loadout = STOCK, fine = true, turrets = 2, ally = false, hurt = 0, spent = [], hidden = [] } = {}) {
  const k = createKit({ fine }), made = DRAW[id](k, { turrets });
  if (side === 'bloom') { const rng = createRng(shade + 5); overgrow(k, spotsOn(k.finish({ shade: false }), rng, { count: 7, apart: 0.8, faces: (n) => n.y > 0.5, clear: [...made.guns.map(({ at: [x, y, z], u }) => ({ at: [x, y, z + u], u })), ...made.secondary] }), rng); }
  arm(k, made, loadout);
  if (loadout.shield || loadout.modules) {
    const { parts } = hardwareParts({ ...made.hardpoints, guns: [], secondary: [] }, { shield: loadout.shield && { id: loadout.shield }, modules: loadout.modules?.map((m) => m && { id: m }), moduleSlots: loadout.modules?.length ?? 0 });
    for (const p of parts) for (const g of partGeometries(p)) k.other(g, SLOT_OF[p.material] ?? p.material);
  }
  const palette = wornPalette(createRng(shade), side === 'none' ? null : side, ally), geometry = k.finish(), moves = createMoves(k.parts);
  const material = shipMaterial(paintsOf(palette, { night: id === 'nightjar' }), { moves, rim: palette.rim ?? null, wounds: woundsOf(geometry, createRng(shade + 11)) });
  material.userData.u.uHurt.value = hurt;
  spent.forEach((n, slot) => moves.stock(slot, n));
  hidden.forEach((name) => moves.hide(name));
  const object = new THREE.Group(), hull = new THREE.Mesh(geometry, material);
  const flame = flameMesh(flamesOf(k.engines, { fine }), palette.engine ?? palette.glow, mid(id), made.flame, moves);
  hull.frustumCulled = false;
  object.add(hull, flame);
  object.userData.pose = (state, length) => { moves.set(state); material.userData.u.uFire.value = flame.userData.set(length); };
  object.userData.made = made;
  object.userData.glow = palette.engine ?? palette.glow;
  object.userData.count = { tris: geometry.attributes.position.count / 3, flame: flame.geometry.index.count / 3, draws: 2, moving: k.parts.length };
  return object;
}

/** Ship `id` as it is in the game today. */
function today(id, { side = 'compact', seed = 5, loadout = GUNS, turrets = 2 } = {}) {
  const { plan, palette } = playerLook({ id, seed, side: side === 'none' ? null : side, perks: {}, bars: 0, ...(id === 'ironclad' && { turrets: { count: turrets, arc: 20, traverse: 120 } }) }, loadout);
  const mesh = buildShipMesh(plan, palette), object = new THREE.Group();
  mesh.scale.setScalar(mid(id) / plan.radius);
  object.add(mesh);
  object.userData.pose = (state, length) => {
    mesh.userData.setEngines(length, Math.min(length, FLAME.top));
    plan.pivots?.forEach((_, i) => mesh.userData.setPivot(i, state.turrets[i].yaw, state.turrets[i].pitch, 0));
  };
  let tris = 0, draws = 0;
  mesh.traverse((o) => { if (o.isMesh || o.isSprite) { draws++; tris += o.isSprite ? 2 : (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
  object.userData.count = { tris, draws };
  return object;
}

const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const frame = createHighFrame();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.5, 20000);
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0, 0);
const sky = createBackdrop({ colors: [0x14304e, 0x2a1c44], density: 0.5 }, 7);
sky.bake(renderer);
scene.add(sky.object);
// A sector's light (render/view.js buildSpaceWorld).
const sun = new THREE.DirectionalLight(0xfff1dd, 2.6);
scene.add(sun, sun.target, new THREE.AmbientLight(0x2a3550, 0.9), new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6));
const stage = new THREE.Group();
scene.add(stage);

const FLAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
/**
 * One picture, `w` by `h`: `ships` ({ id, old, side, at, turn, length, state, … }) from `eye` toward `aim`. `sunAt` the
 * sun's way. `flat`: white outlines on black. Drawn on the canvas.
 */
function draw({ ships, eye, aim, fov = 70, w, h, ratio = 2, sunAt = [-0.55, 0.7, 0.45], up = [0, 1, 0], flat = false }) {
  stage.clear();
  for (const s of ships) {
    const o = window.guests?.[s.id]?.() ?? (s.old ? today(s.id, s) : redrawn(s.id, s));
    o.position.set(...(s.at ?? [0, 0, 0]));
    o.rotation.set(...(s.turn ?? [0, 0, 0]), 'YXZ');
    if (!window.guests?.[s.id]) o.userData.pose({ ...restState(), ...s.state }, s.length ?? FLAME.top);
    if (flat) o.traverse((m) => { if (m.name === 'flame' || m.isSprite) m.visible = false; else if (m.isMesh) m.material = FLAT; });
    stage.add(o);
  }
  sky.object.visible = !flat;
  sun.position.set(...sunAt).multiplyScalar(1000);
  size(w, h, ratio);
  camera.fov = fov;
  camera.up.set(...up);
  camera.position.set(...eye);
  camera.lookAt(...aim);
  camera.updateProjectionMatrix();
  sky.object.position.copy(camera.position);
  if (flat) renderer.render(scene, camera); else frame.render(renderer, scene, camera);
}
/** Several pictures on one sheet `w` by `h`: `tiles` ({ x, y, w, h, label, …what `draw` takes }). Its data URL. */
function sheet({ tiles, w, h, ratio = 2, type = 'image/png' }) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w;
  c.height = h;
  for (const t of tiles) {
    draw({ ratio, ...t });
    g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, t.x, t.y, t.w, t.h);
    if (t.label) { g.font = `500 ${t.size ?? 26}px -apple-system, sans-serif`; g.fillStyle = 'rgba(215,225,240,0.85)'; g.fillText(t.label, t.x + 22, t.y + 40); }
  }
  return c.toDataURL(type, 0.92);
}

function size(w, h, ratio) {
  renderer.setPixelRatio(1);
  renderer.setSize(w * ratio, h * ratio, false);
  frame.setSize(w * ratio, h * ratio);
  camera.aspect = w / h;
}
/** What `ships` cost a frame, today's or redrawn: draws, triangles, and milliseconds to build them and to draw them (the median of 60 frames, the GPU waited for). */
function cost(ships) {
  const pixel = new Uint8Array(4), t0 = performance.now();
  draw({ ships, eye: [0, 8, 34], aim: [0, 0, 0], fov: 50, w: 1600, h: 900, ratio: 1 });
  const first = performance.now() - t0, gl = renderer.getContext(), times = [];
  for (let i = 0; i < 90; i++) { const t = performance.now(); frame.render(renderer, scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); if (i >= 30) times.push(performance.now() - t); }
  const all = stage.children.map((o) => o.userData.count);
  return { draws: all.reduce((n, c) => n + c.draws, 0), tris: all.reduce((n, c) => n + c.tris + (c.flame ?? 0), 0), first: +first.toFixed(1), ms: +times.sort((a, b) => a - b)[30].toFixed(2) };
}
window.shipLooks = { cost, sheet, film: createFilm({ canvas, renderer, frame, scene, camera, sky, sun, size, stage, redrawn }), redrawn, today, drawn: Object.keys(DRAW), FLAME, mid, THREE };
