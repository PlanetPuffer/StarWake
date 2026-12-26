// The second round's page: the game with its base, Cairn, on screen, and vehicles, dropships and ships stood on its ground
// with their weapons at work, under the base's own sun and its shadows. `yard.shot` draws one moment, `yard.outline` a flat outline.
import '../../../../src/main.js';
import * as THREE from 'three';
import { createRng } from '../../../../src/core/rng.js';
import { topAt } from '../../../../src/gen/baseplan.js';
import { planShip } from '../../../../src/gen/shipplan.js';
import { SIDE_ROLES, planSideShip } from '../../../../src/gen/sidekits.js';
import { pickSidePalette } from '../../../../src/gen/sidepaints.js';
import { createKit } from '../../../../src/gen/shipkit/kit.js';
import { MOVES } from '../../../../src/render/kitmoves.js';
import { assembleKitShip, paintsOf } from '../../../../src/render/kitship.js';
import { buildShipMesh } from '../../../../src/render/ships.js';
import { KIT_BASE, kitState } from '../../../../scripts/studio/check.js';
import { CHARGE, MODELS } from './design.js';

/** Another round's models, to stand beside these (round-3/page.js). */
export const addModels = (list) => MODELS.push(...list);

const shapes = new Map(), stood = new THREE.Group(), kept = new Map(), V = (p) => new THREE.Vector3(...p);
export const DROPSHIP = 1.7; // how many times today's length the dropship is, to hold three of these

function shapeOf(name, fine = true) {
  const key = `${name}|${fine}`;
  if (!shapes.has(key)) { const k = createKit({ fine }), m = MODELS.find((x) => x.name === name); m.draw(k); shapes.set(key, { geometry: k.finish(), parts: k.parts, palette: m.palette, triangles: k.size() }); }
  return shapes.get(key);
}
/** A vehicle as it stands; `stand(state)` poses and lights it. */
function vehicle(name) {
  const { geometry, parts, palette } = shapeOf(name), paints = { ...paintsOf(palette), vein: new THREE.Color(CHARGE[name.split(' ')[1]]) };
  const ship = assembleKitShip({ geometry, flames: null, parts }, { palette, paints }), u = ship.hull.material.userData.u;
  u.uShare.value = u.uShare.value.map((_, i) => (i < 5 ? (name.includes('compact') ? 0.2 : 0.42) : 0)); u.uFill.value = 0.05;
  // Its shadow, with its parts where they stand.
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, ship.moves.uniforms); s.vertexShader = s.vertexShader.replace('void main() {', `${MOVES}\nvoid main() {`).replace('#include <begin_vertex>', 'vec3 transformed = position, turnedN = vec3(0.0, 1.0, 0.0); if (part > -0.5) carry(transformed, turnedN); if (round > 0.5) { float r = round - 1.0, sl = floor(r / 16.0); if (r - 16.0 * sl > uStock[int(sl)] - 0.5) transformed = vec3(0.0); }'); };
  Object.assign(ship.hull, { castShadow: true, receiveShadow: true, customDepthMaterial: depth });
  ship.object.userData.stand = ({ yaw = 0, pitch = 0, kick = 0, turrets, act = 1, charge = 0, hot = 0, lamp = 1.5, coils = 0, ...more }) => {
    const st = { ...kitState({ ...KIT_BASE, act, turretYaw: yaw, turretPitch: pitch, turretKick: 0 }), kick, charge, spin: 0, feed: 0, time: 0, walk: 0, ...more };
    st.turrets = [{ yaw, pitch, kick }, { yaw: 0, pitch: 0, kick: 0, ...turrets?.[1] }, { yaw: 0, pitch: 0, kick: 0, ...turrets?.[2] }];
    ship.pose(st, 0);
    ship.moves.stock(0, coils);
    u.uVein.value = 0.35 + (name.includes('compact') ? 2.9 : 3.6) * charge; u.uHeat.value = hot; u.uLamp.value = lamp; u.uFire.value = 1.4;
  };
  ship.object.userData.carry = (at, part) => ship.moves.carry(V(at), part);
  return ship.object;
}
function flier(kind, side) {
  const o = buildShipMesh(SIDE_ROLES.has(kind) ? planSideShip(createRng(2), kind, side) : planShip(createRng(2), kind), pickSidePalette(createRng(3), side, kind), { builder: side, far: false });
  if (kind === 'dropship') o.scale.multiplyScalar(DROPSHIP);
  o.userData.stand = ({ act = 0, speed = 0.8 }) => { for (let i = 0; i < 6; i++) o.userData.fly?.(0.1, { ...o.userData.state, speed, act }); };
  return o;
}

// ---------- what its weapons do: glows, beams, puffs ----------
const ball = (() => { const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(0.18, 'rgba(255,255,255,.75)'); f.addColorStop(0.45, 'rgba(255,255,255,.2)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const cloud = (() => { const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'), r = createRng(5); for (let i = 0; i < 60; i++) { const a = r.range(0, 6.3), d = r.range(0, 34), q = r.range(10, 26), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, 'rgba(255,255,255,.17)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
const pool = { glow: [], puff: [], beam: [], flame: [], ring: [] }, used = { glow: 0, puff: 0, beam: 0, flame: 0, ring: 0 }, sparks = new THREE.Group();
const MAKE = {
  glow: () => new THREE.Sprite(new THREE.SpriteMaterial({ map: ball, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })),
  puff: () => new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, depthWrite: false, transparent: true, fog: false })),
  beam: () => new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })),
  flame: () => new THREE.Mesh(new THREE.CylinderGeometry(0.12, 1, 1, 14, 1, true), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })), // a jet's, from its mouth `at` to its point `to`
  ring: () => new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, side: THREE.DoubleSide })), // flat on the ground
};
const up = new THREE.Vector3(0, 1, 0);
function effect({ kind = 'glow', at, to, size = 1, tone = 0xffffff, power = 1, turn = 0, wide }) {
  const list = pool[kind], m = list[used[kind]] ?? (list[used[kind]] = sparks.add(MAKE[kind]()).children.at(-1));
  used[kind]++; m.visible = true;
  if (kind === 'ring') { m.position.set(...at); m.scale.set(size, 1, size); m.material.color.set(tone).multiplyScalar(power); return; }
  if (kind === 'beam' || kind === 'flame') { const a = V(at), d = V(to).sub(a); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.clone().normalize()); m.scale.set(size, d.length(), size); m.material.color.set(tone).multiplyScalar(power); return; }
  m.position.set(...at); m.scale.set(size * (wide ?? 1), size, 1); m.material.rotation = turn;
  if (kind === 'puff') { m.material.color.set(tone); m.material.opacity = power; } else m.material.color.set(tone).multiplyScalar(power);
}

let shown = null, sun = null, was = null;
/**
 * One moment: `things` ({ id, name: a model's or `gunboat hegemony`, at: [x, z], yaw, up, tilt: [x, z], scale, pose: what `stand` takes;
 * or `seen`: [right, up, ahead] of the eye }), `words` ([title, line]) written at its foot, `fx` (see effect; `on`: its `at` and `to` are places on thing `id`, on its moving part `part` where one is named), from `eye` to `look`.
 */
function shot({ things, fx = [], eye, look, fov = 50, state = 'middle', shade = null, part = null, quality = 0.92, sunny = null, words = null }, [width, height]) {
  const { gfx } = starwake;
  if (shown !== state) { starwake.showBase(state, 'wide'); shown = state; sun = null; gfx.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o; }); was = { at: sun.position.clone(), to: sun.target.position.clone() }; }
  if (stood.parent !== gfx.scene) gfx.scene.add(stood, sparks);
  const camera = new THREE.PerspectiveCamera(); camera.position.set(...eye); camera.lookAt(...look); camera.updateMatrixWorld(true);
  for (const m of stood.children) m.visible = false;
  const by = {};
  things.forEach(({ id, name, at = [0, 0], yaw = 0, up: high = 0, tilt = [0, 0], seen, scale = 1, pose = {} }, i) => {
    const key = `${id ?? i}|${name}`, kind = name.split(' ');
    if (!kept.has(key)) { const o = kind.length === 2 ? flier(...kind) : vehicle(name); o.userData.size = o.scale.x; kept.set(key, o); stood.add(o); }
    const o = kept.get(key); o.visible = true; o.userData.stand(pose);
    o.rotation.set(tilt[0], yaw, tilt[1], 'YXZ'); o.scale.setScalar(o.userData.size * scale);
    if (seen) o.position.set(seen[0], seen[1], -seen[2]).applyMatrix4(camera.matrixWorld); else o.position.set(at[0], topAt(at[0], at[1]) + high, at[1]);
    o.updateMatrixWorld(true); by[id ?? i] = o;
  });
  for (const k of Object.keys(used)) { used[k] = 0; for (const m of pool[k]) m.visible = false; }
  for (const e of fx) { const o = e.on !== undefined && !e.world && by[e.on], put = (p) => (p && o ? (e.part === undefined ? V(p) : o.userData.carry(p, e.part)).applyMatrix4(o.matrixWorld).toArray() : p); effect({ ...e, at: put(e.at), to: put(e.to) }); }
  // The base's sun; with `shade` ([x, z], half) its shadows drawn close about there, so they are fine.
  const cam = sun.shadow.camera, mid = shade ? new THREE.Vector3(shade[0][0], topAt(...shade[0]), shade[0][1]) : was.to, dir = sunny ? V(sunny).normalize().multiplyScalar(1000) : was.at.clone().sub(was.to), h = shade ? shade[1] : 540;
  sun.position.copy(mid).add(dir); sun.target.position.copy(mid); sun.target.updateMatrixWorld(); Object.assign(cam, { left: -h, right: h, top: h, bottom: -h }); cam.updateProjectionMatrix();
  sun.shadow.bias = shade ? -0.0004 : -0.0016; sun.shadow.normalBias = shade ? 0.04 : 0;
  gfx.renderer.shadowMap.needsUpdate = true;
  const own = gfx.camera; own.clearViewOffset(); own.position.set(...eye); own.up.set(0, 1, 0); own.lookAt(...look); own.fov = fov; own.updateProjectionMatrix(); own.updateMatrixWorld(true);
  starwake.view.redraw();
  gfx.render();
  const c = shot.c ??= document.createElement('canvas'); c.width = width; c.height = height;
  const g = c.getContext('2d'), { width: W, height: H } = gfx.renderer.domElement, [mx, my, zoom] = part ?? [0.5, 0.5, 1], k = Math.min(W / width, H / height) / zoom, hold = (v, most) => Math.max(0, Math.min(most, v));
  g.imageSmoothingQuality = 'high'; g.drawImage(gfx.renderer.domElement, hold(W * mx - (width * k) / 2, W - width * k), hold(H * my - (height * k) / 2, H - height * k), width * k, height * k, 0, 0, width, height);
  if (words) { g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 10; for (const [i, [size, bold]] of [[0.055, 700], [0.043, 500]].entries()) { g.font = `${bold} ${Math.round(height * size)}px system-ui`; g.fillText(words[i], width * 0.03, height * (0.885 + 0.062 * i)); } g.shadowBlur = 0; }
  return c.toDataURL('image/jpeg', quality);
}

/** The outline of a model alone, black on pale, `from` 'above' or 'side', `scale` pixels a unit, at its true relative size. */
function outline(name, from, [width, height], scale, pose = {}) {
  const o = vehicle(name), { renderer } = starwake.gfx, scene = new THREE.Scene().add(o); o.userData.stand(pose);
  const cam = new THREE.OrthographicCamera(-width / 2 / scale, width / 2 / scale, height / 2 / scale, -height / 2 / scale, 0.1, 200);
  if (from === 'above') { cam.position.set(0, 60, 0); cam.up.set(1, 0, 0); cam.lookAt(0, 0, 0); } else { cam.position.set(-60, height / 2 / scale - 1, 0); cam.lookAt(0, height / 2 / scale - 1, 0); }
  const target = new THREE.WebGLRenderTarget(width, height, { samples: 4 }), px = new Uint8Array(width * height * 4), [tone, had, clear, alpha] = [renderer.toneMapping, renderer.getRenderTarget(), renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()];
  renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, px);
  renderer.setRenderTarget(had); renderer.setClearColor(clear, alpha); renderer.toneMapping = tone; target.dispose();
  const c = Object.assign(document.createElement('canvas'), { width, height }), g = c.getContext('2d'), d = g.createImageData(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const a = px[((height - 1 - y) * width + x) * 4 + 3] / 255, i = (y * width + x) * 4; [[26, 233], [32, 236], [48, 242]].forEach(([dark, pale], n) => { d.data[i + n] = pale + (dark - pale) * a; }); d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  return c.toDataURL('image/png');
}

/** Each model's triangles near and far, its moving parts, and its size [wide, high, long] packed and out; then the dropship's. */
const facts = () => {
  const round = (s) => [s.x, s.y, s.z].map((n) => +n.toFixed(1));
  const list = MODELS.map(({ name }) => { const near = shapeOf(name), size = (act) => { const o = vehicle(name); o.userData.stand({ act }); const hull = o.children[0], p = hull.geometry.attributes.position, b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) b.expandByPoint(hull.userData.standAt(i, v.fromBufferAttribute(p, i)) ?? v); return round(b.getSize(new THREE.Vector3())); }; return { name, near: near.triangles, far: shapeOf(name, false).triangles, parts: near.parts.length, packed: size(0), out: size(1) }; });
  const d = flier('dropship', 'hegemony'), box = new THREE.Box3(), q = new THREE.Vector3(); d.updateMatrixWorld(true);
  d.traverse((m) => { const p = m.isMesh && m.geometry.attributes.position; if (p && m.geometry.attributes.slot) for (let i = 0; i < p.count; i += 3) box.expandByPoint(q.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); });
  return [...list, { name: 'dropship', size: round(box.getSize(q)), today: DROPSHIP }];
};
window.yard = { shot, outline, facts, height: (x, z) => topAt(x, z), names: () => MODELS.map((m) => m.name) };
