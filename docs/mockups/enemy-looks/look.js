// The enemy ships' design page: the new ships and today's in the game's own light, sky, bloom and tone mapping.
// Built from the ships' kit (../ship-looks: kit.js, motion.js, paint.js); pictures.mjs bundles it and takes the pictures.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../../../src/gen/shipplan.js';
import { SIDE_ROLES, planRole } from '../../../src/gen/sidekits.js';
import { ownSide } from '../../../src/sim/sides.js';
import { pickPalette } from '../../../src/gen/palettes.js';
import { pickSidePalette } from '../../../src/gen/sidepaints.js';
import { createBackdrop } from '../../../src/render/backdrop.js';
import { createHighFrame } from '../../../src/render/highframe.js';
import { FLAME } from '../../../src/render/flames.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { createKit, pieceOf } from '../ship-looks/kit.js';
import { createMoves, restState } from '../ship-looks/motion.js';
import { flameMesh, flamesOf, paintsOf, shipMaterial, woundsOf } from '../ship-looks/paint.js';
import { DRAW } from './enemies.js';
import { SECONDS, createFilm } from './film.js';

const mid = (id) => (ROLE_RADIUS[id][0] + ROLE_RADIUS[id][1]) / 2;
const sided = (id) => SIDE_ROLES.has(id) || ownSide(id) || id === 'dropship';
const paletteOf = (id, side, shade) => (sided(id) ? pickSidePalette(createRng(shade), side, id) : pickPalette(createRng(shade), 'raider', id));

/** An enemy's paints: its side's, its lamps its type's colour, `flesh` the red of a rogue's bounty ring. */
function enemyPaints(palette) {
  const p = paintsOf({ patch: 0x8d9094, ...palette });
  if (palette.mark !== undefined) p.body = p.body.clone().lerp(new THREE.Color(0x59616c), 0.14); // a rogue's black, just off it, so its shape is seen
  return { ...p, lamp: new THREE.Color(palette.glow), flesh: new THREE.Color(palette.mark ?? palette.dark) };
}

/** Role `id` redrawn as `side` builds it. `userData.pose(state, flame length)` stands it. */
export function redrawn(id, { side = 'compact', shade = 3, fine = true, hurt = 0, hidden = [], lamp = 1, scale = 1, dist = 40 } = {}) {
  const k = createKit({ fine }), made = DRAW[id](k, side) ?? {};
  const palette = paletteOf(id, side, shade), geometry = k.finish(), moves = createMoves(k.parts);
  const material = shipMaterial(enemyPaints(palette), { moves, rim: palette.rim ?? null, wounds: woundsOf(geometry, createRng(shade + 11)) });
  material.userData.u.uHurt.value = hurt;
  const far = Math.min(1, Math.max(0, (dist - 80) / 170)); // near, its paint says who built it; far off, its rim and its engines' glow say where and what it is
  material.userData.u.uRim.value.multiplyScalar(0.22 + 0.98 * far);
  hidden.forEach((name) => moves.hide(name));
  const object = new THREE.Group(), hull = new THREE.Mesh(geometry, material);
  hull.frustumCulled = false;
  object.add(hull);
  let flame = null;
  if (k.engines.length) object.add((flame = flameMesh(flamesOf(k.engines, { fine }), palette.engine ?? palette.glow, mid(id), made.flame ?? mid(id) * 0.35, moves)));
  if (flame) flame.material.uniforms.uHalo.value = 1 + 2.2 * far;
  object.scale.setScalar(scale);
  object.userData = {
    made, palette, moves, material, geometry, parts: k.parts,
    pose: (state, length) => { moves.set(state); material.userData.u.uLamp.value = lamp * (0.7 + 1.8 * state.act); if (flame) material.userData.u.uFire.value = flame.userData.set(length); },
    count: { tris: geometry.attributes.position.count / 3, flame: flame ? flame.geometry.index.count / 3 : 0, draws: flame ? 2 : 1, moving: k.parts.length },
  };
  return object;
}

/** Role `id` as it is in the game today. */
export function today(id, { side = 'compact', shade = 3, seed = 2 } = {}) {
  const plan = SIDE_ROLES.has(id) || ownSide(id) ? planRole(createRng(seed), id, side) : planShip(createRng(seed), id);
  const mesh = buildShipMesh(plan, paletteOf(id, side, shade)), object = new THREE.Group();
  mesh.scale.setScalar(mid(id) / plan.radius);
  object.add(mesh);
  let tris = 0, draws = 0;
  mesh.traverse((o) => { if (o.isMesh || o.isSprite) { draws++; tris += o.isSprite ? 2 : (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
  object.userData = { pose: (state, length) => mesh.userData.setEngines?.(length, Math.min(length, FLAME.top)), count: { tris, draws, flame: 0 } };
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
const sun = new THREE.DirectionalLight(0xfff1dd, 2.6); // a sector's light (render/view.js buildSpaceWorld)
scene.add(sun, sun.target, new THREE.AmbientLight(0x2a3550, 0.9), new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6));
const stage = new THREE.Group();
scene.add(stage);

const FLAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
/** One picture: `ships` ({ id, side, old, at, turn, state, length, hidden, ... }) from `eye` toward `aim`; `flat` their cut-outs, white on black. */
function draw({ ships, eye, aim, fov = 40, w, h, ratio = 2, sunAt = [-0.55, 0.7, 0.45], up = [0, 1, 0], flat = false }) {
  stage.clear();
  for (const s of ships) {
    const o = s.old ? today(s.id, s) : redrawn(s.id, s);
    o.position.set(...(s.at ?? [0, 0, 0]));
    o.rotation.set(...(s.turn ?? [0, 0, 0]), 'YXZ');
    o.userData.pose({ ...restState(), ...s.state }, s.length ?? 1.4);
    if (flat) o.traverse((m) => { if (m.name === 'flame' || m.isSprite) m.visible = false; else if (m.isMesh) m.material = cutout(m.material); });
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
  if (flat) { renderer.render(scene, camera); } else frame.render(renderer, scene, camera);
}
/** A ship's material as its bare outline: its moving parts still where they stand. */
function cutout(m) {
  if (!m.userData.u) return FLAT;
  const c = new THREE.MeshStandardMaterial({ map: m.map });
  c.userData.u = m.userData.u;
  c.onBeforeCompile = function (shader) { m.onBeforeCompile.call(this, shader); shader.fragmentShader = shader.fragmentShader.replace(/}\s*$/, 'gl_FragColor = vec4(1.0); }'); };
  c.customProgramCacheKey = () => 'ship-kit-cutout';
  return c;
}
/** Several pictures on one sheet `w` by `h`: `tiles` ({ x, y, w, h, label, ...what `draw` takes }), `ink` text on it. Its data URL. */
function sheet({ tiles, w, h, ratio = 2, type = 'image/png', texts = [] }) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w;
  c.height = h;
  for (const t of tiles) {
    draw({ ratio, ...t });
    g.imageSmoothingQuality = 'high';
    if (t.flat) g.filter = 'invert(1)';
    g.drawImage(canvas, t.x, t.y, t.w, t.h);
    g.filter = 'none';
    if (t.label) { g.font = `500 ${t.size ?? 26}px -apple-system, sans-serif`; g.fillStyle = t.flat ? '#333' : 'rgba(215,225,240,0.85)'; g.fillText(t.label, t.x + 18, t.y + (t.size ?? 26) + 12); }
  }
  for (const t of texts) { g.font = `500 ${t.size ?? 26}px -apple-system, sans-serif`; g.fillStyle = t.color ?? 'rgba(215,225,240,0.85)'; g.fillText(t.text, t.x, t.y); }
  return c.toDataURL(type, 0.92);
}
function size(w, h, ratio) {
  renderer.setPixelRatio(1);
  renderer.setSize(w * ratio, h * ratio, false);
  frame.setSize(w * ratio, h * ratio);
  camera.aspect = w / h;
}
/** What each builder's ship of role `id` costs, new (near and far off) and today's, and how far it reaches against its radius. */
function count(id, side) {
  const n = redrawn(id, { side }), p = n.userData.geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(p);
  let far = 0;
  for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
  const old = today(id, { side }), oldBox = new THREE.Box3();
  old.traverse((o) => { if (o.isMesh && !/flame|glow/.test(o.name)) oldBox.expandByObject(o); });
  const t0 = performance.now();
  redrawn(id, { side });
  const ms = +(performance.now() - t0).toFixed(0);
  return { id, side, today: old.userData.count, todayBox: [oldBox.min, oldBox.max].map((v) => v.toArray().map((n) => +n.toFixed(1))), fresh: n.userData.count, afar: redrawn(id, { side, fine: false }).userData.count, ms, radius: mid(id), reach: +far.toFixed(2), min: box.min.toArray().map((v) => +v.toFixed(1)), max: box.max.toArray().map((v) => +v.toFixed(1)) };
}
let reel = null;
/** The film's frame at `t` seconds, `w` by `h`. */
function filmAt(t, w, h) {
  if (!reel) { stage.clear(); reel = createFilm({ group: stage, camera, make: redrawn, pieceOf }); }
  sky.object.visible = true;
  sun.position.set(-550, 700, 450);
  size(w, h, 1);
  reel.at(t);
  camera.updateProjectionMatrix();
  sky.object.position.copy(camera.position);
  frame.render(renderer, scene, camera);
  return canvas.toDataURL('image/jpeg', 0.95);
}
window.enemyLooks = { SECONDS, filmAt, sheet, count, mid, drawn: Object.keys(DRAW), stage, scene, camera, sun, sky, renderer, frame, canvas, size, redrawn, today, pieceOf, restState, THREE };
