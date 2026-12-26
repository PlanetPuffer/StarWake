// The vehicles' page: the game with its base, Cairn, on screen, and `yard.look` to stand vehicles and a dropship on its
// ground and take a picture from anywhere. Flat outlines are `yard.outline`.
import '../../../src/main.js';
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { topAt } from '../../../src/gen/baseplan.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { SIDE_ROLES, planSideShip } from '../../../src/gen/sidekits.js';
import { pickSidePalette } from '../../../src/gen/sidepaints.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { BASE_VIEWS } from '../../../src/render/base/showing.js';
import { assembleKitShip } from '../../../src/render/kitship.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { KIT_BASE, kitState } from '../../../scripts/studio/check.js';
import { MODELS } from './design.js';

const kept = new Map(), stood = new THREE.Group();

function geometryOf(name, fine = true) {
  const key = `${name}|${fine}`;
  if (!kept.has(key)) { const k = createKit({ fine }), m = MODELS.find((x) => x.name === name); m.draw(k); kept.set(key, { geometry: k.finish(), parts: k.parts, palette: m.palette, triangles: k.size() }); }
  return kept.get(key);
}
function vehicle(name, { act = 1, turret = 0 } = {}) {
  const { geometry, parts, palette } = geometryOf(name), ship = assembleKitShip({ geometry, flames: null, parts }, { palette });
  ship.pose(kitState({ ...KIT_BASE, act, turretYaw: turret }), 0);
  return ship.object;
}
const discs = new Map();
/** The dark under a thing on the ground, `r` half across. */
function under(x, z, r, yaw, long = 1, ink = '24,22,34', dark = 0.62) {
  if (!discs.has(ink)) { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 6, 32, 32, 32); f.addColorStop(0, `rgba(${ink},${dark})`); f.addColorStop(0.6, `rgba(${ink},${dark * 0.68})`); f.addColorStop(1, `rgba(${ink},0)`); g.fillStyle = f; g.fillRect(0, 0, 64, 64); discs.set(ink, new THREE.CanvasTexture(c)); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r * long).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: discs.get(ink), transparent: true, depthWrite: false }));
  m.position.set(x, topAt(x, z) + 0.4, z);
  const lie = new THREE.Vector3(topAt(x - r, z) - topAt(x + r, z), 2 * r, topAt(x, z - r) - topAt(x, z + r)).normalize(); // as the ground slopes there
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lie).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  return m;
}

/**
 * What `things` stand on Cairn's ground ({ name: a model's, or a ship's, `gunboat hegemony`, at: [x, z], yaw, up: how high off it, act,
 * turret, roll; or `seen`: [right, up, ahead] of the eye }) seen from `eye` to `look`; with `state` of the base.
 */
function look({ things, eye, look: to, fov = 70, state = 'middle', part = null }, [width, height]) {
  const { gfx } = starwake, camera = new THREE.PerspectiveCamera();
  for (const m of [...stood.children]) stood.remove(m);
  camera.position.set(...eye); camera.lookAt(...to); camera.updateMatrixWorld(true);
  for (const { name, at = [0, 0], seen, yaw = 0, up = 0, act = 1, turret = 0, roll = 0 } of things) {
    const [x, z] = at;
    const [kind, side] = [name.split(' ')[0], name.split(' ').at(-1)], drop = kind === 'dropship', flier = drop || name.split(' ').length === 2;
    const o = flier ? buildShipMesh(SIDE_ROLES.has(kind) ? planSideShip(createRng(2), kind, side) : planShip(createRng(2), kind), pickSidePalette(createRng(3), side, kind), { builder: side, far: false }) : vehicle(name, { act, turret });
    if (flier) for (let i = 0; i < 40; i++) o.userData.fly?.(0.1, { ...o.userData.state, speed: drop ? 0.2 : 0.8, act: drop ? act : 0 });
    o.position.set(x, topAt(x, z) + up, z); o.rotation.set(0, yaw, roll);
    if (seen) o.position.set(seen[0], seen[1], -seen[2]).applyMatrix4(camera.matrixWorld);
    stood.add(o);
    if (!seen && (!flier || up < 12)) stood.add(under(x, z, drop ? 14 : 5.6, yaw, drop ? 1.7 : 1.25));
    if (name.startsWith('B ') && act) stood.add(under(x, z, 8, yaw, 1.1, '206,192,172', 0.24)); // the dust its engines blow out
  }
  Object.assign(BASE_VIEWS.wide, { eye, look: to, fov });
  starwake.showBase(state, 'wide');
  gfx.scene.add(stood); // (a scene of its own each time)
  starwake.view.redraw(); starwake.view.redraw();
  const c = Object.assign(document.createElement('canvas'), { width, height }), g = c.getContext('2d'), { width: W, height: H } = gfx.renderer.domElement;
  gfx.render();
  const [mx, my, zoom] = part ?? [0.5, 0.5, 1], k = Math.min(W / width, H / height) / zoom, clamp = (v, most) => Math.max(0, Math.min(most, v)); // `part`: only what is round this place of it, so many times larger
  g.imageSmoothingQuality = 'high'; g.drawImage(gfx.renderer.domElement, clamp(W * mx - (width * k) / 2, W - width * k), clamp(H * my - (height * k) / 2, H - height * k), width * k, height * k, 0, 0, width, height);
  return c.toDataURL('image/jpeg', 0.93);
}

/** The outline of a model alone, black on pale, `from` 'above' or 'side', `scale` pixels a unit, at its true relative size. */
function outline(name, from, [width, height], scale, act = 1) {
  const { renderer } = starwake.gfx, scene = new THREE.Scene().add(vehicle(name, { act }));
  const cam = new THREE.OrthographicCamera(-width / 2 / scale, width / 2 / scale, height / 2 / scale, -height / 2 / scale, 0.1, 200);
  if (from === 'above') { cam.position.set(0, 60, 0); cam.up.set(1, 0, 0); cam.lookAt(0, 0, 0); } else { cam.position.set(-60, height / 2 / scale - 1, 0); cam.up.set(0, 1, 0); cam.lookAt(0, height / 2 / scale - 1, 0); }
  const target = new THREE.WebGLRenderTarget(width, height, { samples: 4 }), px = new Uint8Array(width * height * 4);
  const [tone, was] = [renderer.toneMapping, renderer.getRenderTarget()];
  const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, px);
  renderer.setRenderTarget(was); renderer.setClearColor(clear, alpha); renderer.toneMapping = tone; target.dispose();
  const c = Object.assign(document.createElement('canvas'), { width, height }), g = c.getContext('2d'), d = g.createImageData(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const a = px[((height - 1 - y) * width + x) * 4 + 3] / 255, i = (y * width + x) * 4; [[26, 233], [32, 236], [48, 242]].forEach(([dark, pale], n) => { d.data[i + n] = pale + (dark - pale) * a; }); d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  return c.toDataURL('image/png');
}

/** Triangles of each model, as drawn near and far, and its size packed and out; then of the ships they come with, to compare. */
const facts = () => [...MODELS.map((m) => {
  const near = geometryOf(m.name), size = (act) => { const o = vehicle(m.name, { act }), hull = o.children[0], p = hull.geometry.attributes.position, b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) b.expandByPoint(hull.userData.standAt(i, v.fromBufferAttribute(p, i)) ?? v); const s = b.getSize(new THREE.Vector3()); return [s.x, s.y, s.z].map((n) => +n.toFixed(1)); };
  return { name: m.name, near: near.triangles, far: geometryOf(m.name, false).triangles, parts: near.parts.length, packed: size(0), out: size(1) };
}), ...['dropship', 'gunboat', 'dart'].map((role) => { const o = buildShipMesh(role === 'dropship' ? planShip(createRng(2), role) : planSideShip(createRng(2), role, 'hegemony'), pickSidePalette(createRng(3), 'hegemony', role), { builder: 'hegemony', far: false }); let n = 0; o.traverse((q) => { if (q.isMesh) n += (q.geometry.index?.count ?? q.geometry.attributes.position.count) / 3; }); return { name: role, near: n }; })];
window.yard = { look, outline, facts, height: (x, z) => topAt(x, z) };
