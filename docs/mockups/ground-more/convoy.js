// The convoy again, from no road on Earth and no war either: plain working machines, loads first. One frame carries all
// four: a box spine, two sills, and iron cradles that clamp whatever rides on it. Goods are cut-cornered crates in a
// row; fuel is round tanks in a row. The trucks run on short fat tracks under hoods; the wagons on shoes that clamp the
// rail, each driving itself (the game leaves ten units of open air between them, so nothing couples them).
// In the units of today's own plans (gen/shipplan.js truckDesign, railcarDesign), inside their boxes, their loads' tops
// where a flak gun rides (`deck`): a truck 3.1 by 8.4, a wagon 3.1 by 10.4; -z is ahead, y up from the ground.
import * as THREE from 'three';
import { CONVOYS } from '../../../src/gen/convoys.js';
import { poseAt, stepConvoy } from '../../../src/sim/convoys.js';
import { drawFrame, flyTo, gfx, surface } from '../planet-fights/stage.js';
import { newSky, oldClouds } from '../planet-fights/air.js';
import { puffs, shade } from '../planet-fights/fx.js';
import { kindOf, model, today } from '../ground-look/model.js';
import { block, loft, ngon, pipe, plate, stack, stand } from '../ground-look/parts.js';
import { cut } from './carriers.js';
import { beam } from './grow.js';
import { LINK, clamp, ease, hoop, links, mod, slab } from './defences.js';
import { rig } from './rig.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- what they share ----------

/** The spine, the sills and the floor, from z0 to z1. */
function frame(k, z0, z1) {
  const mid = (z0 + z1) / 2, long = z1 - z0;
  block(k, [1.0, 0.5, long], [0, 0.72, mid], { paint: 'dark' });
  // What drives it, slung low between the running gear.
  const gap = long > 9 ? 1.6 : 0.8; block(k, [2.1, 0.5, gap * 2], [0, 0.3, 0], { paint: 'dark', cut: 0.1 }); for (const s of [1, -1]) block(k, [0.36, 0.62, gap * 1.7], [s * 1.28, 0.38, 0], { paint: 'patch', cut: 0.08 });
  for (const s of [1, -1]) block(k, [0.32, 0.36, long], [s * 1.3, 0.98, mid], { paint: 'body', cut: 0.07 });
  block(k, [2.6, 0.12, long - 0.1], [0, 1.2, mid], { paint: 'dark' });
}
/** An iron cradle across the frame at `z`, its horns `h` high, a pale latch on each. */
function cradle(k, z, h) {
  block(k, [3.0, 0.22, 0.3], [0, 1.02, z], { paint: 'metal' });
  for (const s of [1, -1]) {
    slab(k, [[z - 0.17, 1.05], [z + 0.17, 1.05], [z + 0.12, h], [z - 0.12, h]], s * 1.37, s * 1.55, { paint: 'metal', ends: ['metal', 'metal'] });
    block(k, [0.12, 0.3, 0.42], [s * 1.53, h - 0.55, z], { paint: 'accent' });
  }
}
/** A hood over running gear at `z`, `half` long each way: a plain cover whose skirts hang low on both sides. */
function hood(k, z, half, low) {
  block(k, [2.9, 0.2, half * 2], [0, 1.0, z], { paint: 'dark' });
  for (const s of [1, -1]) {
    const f = slab(k, [[z - half, 0.86], [z - half + 0.34, low], [z + half - 0.34, low], [z + half, 0.86], [z + half, 1.3], [z - half, 1.3]], s * 1.4, s * 1.55, { paint: 'body', ends: ['body', 'body'] });
    block(k, [0.06, 0.34, half * 0.9], [s * 1.57, low + 0.24, z], { paint: 'patch' });
    if (f) k.detail(() => { for (const d of [-1, 1]) block(k, [0.08, 0.1, 0.1], [s * 1.57, 1.1, z + d * half * 0.7], { paint: 'metal' }); });
  }
}
/** Where it drives and looks from: no cab, a plain sealed block to one side, `h` high, and a low step with its coolant drum beside it. */
function drive(k, z0, z1, h) {
  const long = z1 - z0, mid = (z0 + z1) / 2;
  slab(k, [[z0 + 0.1, 0.55], [z1, 0.55], [z1, 1.38], [z0 + 0.42, 1.38], [z0, 1.1]], -1.5, 1.5, { paint: 'patch', ends: ['patch', 'patch'] });
  slab(k, [[z0 + 0.24, 1.3], [z1, 1.3], [z1, h], [z0 + 0.95, h], [z0 + 0.24, h - 0.4]], -1.5, 0.1, { paint: 'body', ends: ['body', 'body'] });
  block(k, [0.3, 0.06, long * 0.6], [-0.35, h, mid + long * 0.12], { paint: 'accent' });
  if (long > 1.5) { pipe(k, [0.82, 1.68, z0 + 0.7], [0.82, 1.68, z1 - 0.25], 0.42, { n: 8, paint: 'metal', ends: [true, true], cap: 'dark' }); for (const q of [0.3, 0.72]) block(k, [1.0, 0.8, 0.14], [0.82, 1.36, z0 + long * q + 0.15], { paint: 'dark' }); }
  // The eye: one slit, in the block's own slope, and a stub of a mast behind it.
  block(k, [0.95, 0.24, 0.12], [-0.72, h - 0.66, z0 + 0.22], { paint: 'dark' }); block(k, [0.5, 0.08, 0.06], [-0.88, h - 0.58, z0 + 0.15], { paint: 'lamp' });
  block(k, [0.26, 0.34, 0.26], [-1.2, h, z1 - 0.35], { paint: 'dark' });
}

// ---------- what it carries ----------

/** A crate from z0 to z1, its corners cut, ribbed, a pale bar with its number on the lid. */
function crate(k, z0, z1, top, paint) {
  const o = (q) => cut(2.66 - q, top - 1.32 - q, 0.22, 0, (top + 1.32) / 2), b = loft(k, [[z0, o(0.1)], [z0 + 0.08, o(0)], [z1 - 0.08, o(0)], [z1, o(0.1)]], { paint, ends: [paint, paint] }), n = 3;
  for (const j of [2, 6, 4]) for (let i = 0; i < n; i++) plate(k, b.face(1, j), [0.08, 0.92], [0.05 + (i * 0.92) / n, 0.02 + ((i + 1) * 0.92) / n], { paint: j === 4 && i === 1 ? 'accent' : paint === 'body' ? 'patch' : 'body', rise: 0.05 });
}
/** A flat strap `w` wide through `line` ([x, y] each), across the vehicle. */
const strap = (k, line, w) => beam(k, line.map(([x, y]) => [x, y, 0]), [[w, 0.1]], { paint: 'body', side: [0, 0, 1] });
/** A round tank of radius `r` about (0, y, z): pale, a coloured belt and a strap over it, held in a ring. */
function tank(k, y, z, r) {
  const g = stand(k, [0, y, z], [0, 0, 0], () => {
    const rows = [-0.98, -0.8, -0.42, -0.12, 0.2, 0.56, 0.86, 0.985].map((q) => [q * r, ngon(12, r * Math.sqrt(1 - q * q))]);
    stack(k, rows, { paint: (i) => (i === 3 ? 'body' : i === 0 ? 'dark' : 'accent'), ends: ['dark', 'accent'] });
    hoop(k, 12, r * 1.0, r * 1.1, -0.4 * r, -0.22 * r);
    // A strap right over the top, from side to side; no round cap, which from the air made an eye of it.
    const arc = (q, a) => [Math.sin(a) * r * q, Math.cos(a) * r * q];
    strap(k, Array.from({ length: 9 }, (_, n) => arc(1.05, (n / 8 - 0.5) * 2.9)), r * 0.34);
  });
  for (const s of [1, -1]) for (const d of [-0.62, 0.62]) block(k, [0.22, y - 0.25 * r - 1.1, 0.22], [s * r * 0.86, 1.1, z + d * r * 0.86], { paint: 'metal' });
  return g;
}

// ---------- the four ----------

/** The trucks' tracks: four short fat units under the hoods, [x, from, to, width, height] each; no wheel shows. */
const TRACKS = [-1, 1].flatMap((s) => [[s * 0.82, -4.05, -1.05, 1.2, 0.95], [s * 0.82, 1.05, 4.05, 1.2, 0.95]]);
function tracks(k) {
  for (const [x, a, b, w, h] of TRACKS) {
    slab(k, [[a + 0.62, 0.04], [b - 0.62, 0.04], [b, 0.5], [b - 0.2, h], [a + 0.2, h], [a, 0.5]], x - w / 2, x + w / 2, { paint: 'dark', ends: ['dark', 'dark'] });
    const o = x + Math.sign(x) * (w / 2 + 0.02); slab(k, [[a + 0.8, 0.18], [b - 0.8, 0.18], [b - 0.4, 0.5], [a + 0.4, 0.5]], Math.min(o, o + Math.sign(x) * 0.06), Math.max(o, o + Math.sign(x) * 0.06), { paint: 'metal', ends: ['metal', 'metal'] });
    for (const [z, y] of [[a + 0.3, 0.24], [b - 0.3, 0.24]]) block(k, [w + 0.06, 0.12, 0.26], [x, y, z], { paint: 'metal' });
  }
}
function truck(k) {
  frame(k, -3.9, 4.15); tracks(k);
  hood(k, -2.54, 1.66, 0.74); hood(k, 2.54, 1.6, 0.74);
  drive(k, -4.2, -1.5, 2.05);
  block(k, [2.3, 0.36, 0.2], [0, 0.84, 4.12], { paint: 'dark' }); block(k, [0.5, 0.09, 0.06], [-0.8, 1.0, 4.23], { paint: 'lamp' });
}
const GAUGE = 1.44, RAIL = 0.5; // the game's rails, 2.6 out and 0.9 up, at a wagon's size
/** A shoe that rides on one rail and clasps it, hung from the hood on two struts. */
function shoe(k, s, z) {
  block(k, [0.74, 0.26, 2.7], [s * GAUGE, RAIL + 0.03, z], { paint: 'dark', top: [0.86, 0.94] });
  for (const d of [-0.36, 0.36]) block(k, [0.13, 0.5, 2.5], [s * GAUGE + d, 0.1, z], { paint: 'metal' });
  for (const d of [-0.8, 0.8]) block(k, [0.5, 0.5, 0.4], [s * 1.18, 0.66, z + d], { paint: 'metal' });
}
function wagon(k) {
  frame(k, -4.95, 4.95);
  for (const z of [-3.3, 3.3]) { hood(k, z, 1.62, 0.74); for (const s of [1, -1]) shoe(k, s, z); }
  drive(k, -5.2, -4.3, 2.3);
  block(k, [2.5, 0.9, 0.3], [0, 1.1, 4.95], { paint: 'body', cut: 0.1 }); block(k, [0.5, 0.09, 0.06], [-0.8, 1.6, 5.12], { paint: 'lamp' });
}
const ROW = [-1.2, 0.52, 2.24, 3.96], LONG = [-4.1, -2.0, 0.1, 2.2, 4.3 + 0.35];
const goodsLoad = (k) => { ['body', 'patch', 'body', 'patch'].forEach((p, i) => crate(k, LONG[i] + 0.1, LONG[i + 1] - 0.1, 3.95, p)); for (const z of LONG) cradle(k, z, 2.75); };
const pose = ({ drive: d = 0 }, p) => { if (p.under) p.under.position.z = mod(d, LINK); return { fire: 0, lamp: 0.75, glow: 0 }; };
export const CONVOY = {
  hauler: { name: 'Hauler', convoy: true, role: 'truck', was: 'truck', foot: 1.2, wide: 5, pose, pieces: { base: { draw: truck }, load: { draw: (k) => { ['body', 'patch', 'body'].forEach((p, i) => crate(k, ROW[i] + 0.1, ROW[i + 1] - 0.1, 2.8, p)); for (const z of ROW) cradle(k, z, 2.3); } }, under: { draw: links(TRACKS, false) } } },
  tanker: { name: 'Tanker', convoy: true, role: 'truck', was: 'tanker', foot: 1.2, wide: 5, pose, pieces: { base: { draw: truck }, load: { draw: (k) => { for (const z of [0.02, 2.72]) tank(k, 2.5, z, 1.27); for (const z of [-1.3, 1.37, 4.0]) cradle(k, z, 1.9); } }, under: { draw: links(TRACKS, false) } } },
  goods: { name: 'Goods wagon', convoy: true, role: 'railcar', was: 'railcar', foot: 1, wide: 6, pose, pieces: { base: { draw: wagon }, load: { draw: goodsLoad } } },
  fuel: { name: 'Tank wagon', convoy: true, role: 'railcar', was: 'railtank', foot: 1, wide: 6, pose, pieces: { base: { draw: wagon }, load: { draw: (k) => { for (const z of [-2.75, 0.15, 3.05]) tank(k, 2.6, z, 1.4); for (const z of [-4.2, -1.3, 1.6, 4.5]) cradle(k, z, 1.95); } } } },
};
const NEW = { hauler: 'hauler', tanker: 'tanker', 'box car': 'goods', 'tank car': 'fuel' }; // by today's plans

// ---------- the pictures: today's beside the new, and a real convoy of the game's on its own road ----------

const stood = new Map(), standing = (id, side, s) => { const key = `${id} ${side} ${s}`; if (!stood.has(key)) stood.set(key, rig(CONVOY[id], side, s)); return stood.get(key); };
/** `id` alone on `place`'s ground, seen from `eye` to `aim` (its own units): as it is `today`, or as `side` paints the new one. */
export function alone(bare, id, { place, side = null, yaw = -0.2, eye = [-9.5, 6, -9.5], aim = [0, 1.3, 0], fov = 33 }) {
  const s = bare(place), t = today(CONVOY[id].was), m = side ? standing(id, side, t.s) : t, [x, z] = place.spot, y = s.terrain.surfaceAt(x, z), at = ([a, b, c]) => V(x + a * t.s, y + b * t.s, z + c * t.s);
  m.group.position.set(x, y, z); m.group.rotation.y = yaw; s.extra.add(m.group, shade(s.terrain, [x, z], 5.5 * t.s, 0.4));
  if (CONVOY[id].role === 'railcar') { // on a stretch of rail, as the game lays it (render/convoy.js: two 2.6 out, 0.9 up)
    const rail = new THREE.MeshStandardMaterial({ color: 0x8b8d92, roughness: 0.6 }), wood = new THREE.MeshStandardMaterial({ color: 0x4a3c30, roughness: 1 }), lay = (w, h, d, a, b, c, mat) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); q.position.set(a, b, c); bed.add(q); }, bed = new THREE.Group();
    for (const a of [-2.6, 2.6]) lay(1, 0.9, 34, a, 0.45, 0, rail);
    for (let c = -16; c <= 16; c += 4) lay(9.2, 0.4, 1.8, 0, 0.2, c, wood);
    bed.position.copy(m.group.position); bed.rotation.y = yaw; s.extra.add(bed);
  }
  flyTo(s, [x + 900, z + 900, 200], V(x, y, z)); drawFrame(s, new THREE.Quaternion(), { settle: 40, camera: { eye: at(eye), aim: at(aim), fov } });
  gfx.render();
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
const RUNS = { trucks: { biome: 'ice', seed: 19, side: 'hegemony' }, train: { biome: 'desert', seed: 19, side: 'compact' } };
let R = null;
/** The convoy of `kind` on its road, `from` along it, its vehicles the new ones, the approved flak gun riding the last. */
function run(kind, from) {
  if (R?.kind === kind && R.s === surface({ biome: RUNS[kind].biome, seed: RUNS[kind].seed, sector: 9 })) return R;
  const { biome, seed, side } = RUNS[kind], s = surface({ biome, seed, sector: 9 }), { sim } = s, { drive: d, ships, gun } = sim.convoy;
  s.extra.clear(); oldClouds(s, false); s.extra.add(newSky(s)); s.yours.visible = false;
  const cars = ships.map((e) => { const id = NEW[e.plan.design], m = rig(CONVOY[id], side, e.plan.foot / CONVOY[id].foot); s.extra.add(m.group); return { m, e }; });
  const flak = model('flak', side, gun.plan.foot / kindOf('flak').foot), dust = new THREE.Group(); s.extra.add(flak.group, dust);
  for (const v of d.vehicles) { v.s = (v.start ??= v.s) + from; v.v = CONVOYS[kind].top * 0.8; }
  return (R = { kind, s, d, cars, flak, dust, side });
}
/** Every vehicle put where its drive has it, as the sim's poseConvoy does. */
function place(r, t) {
  const p = {}, q = {};
  r.cars.forEach(({ m, e }, i) => {
    const v = r.d.vehicles[i], reach = e.plan.radius * 0.6, up = V(), a = poseAt(r.d, Math.min(r.d.length, v.s + reach), p);
    up.set(a.nx, a.ny, a.nz); const b = poseAt(r.d, Math.max(0, v.s - reach), q); up.add(V(b.nx, b.ny, b.nz)).normalize();
    const o = poseAt(r.d, v.s, {}), f = V(o.dx, 0, o.dz); f.addScaledVector(up, -f.dot(up)).normalize();
    m.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(f, up), up, f.clone().negate())); m.group.position.set(o.x, o.y, o.z);
    m.set({ drive: v.s / m.s });
    if (i === r.cars.length - 1) { r.flak.group.position.copy(m.group.position).addScaledVector(up, e.plan.deck + e.plan.foot); r.flak.group.quaternion.copy(m.group.quaternion); r.flak.set({ yaw: 2.6, pitch: 0.5 }); }
  });
  r.dust.traverse((o) => { if (o.isSprite) o.material.dispose(); }); r.dust.clear();
  if (r.kind === 'trucks') for (const { m } of r.cars) for (let i = 0; i < 14; i++) { const u = (t * 0.8 + i / 14) % 1, x = i % 2 ? 1 : -1, b = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity: 0.3 * (1 - u) * clamp(u * 5), color: 0xe4e2ea, rotation: i * 2.1 })); b.position.copy(V(x * (1.2 + u), 0.3 + 0.9 * u, 3.9 + 5 * u).applyMatrix4(m.group.matrixWorld)); b.scale.setScalar(2 + 6 * u); r.dust.add(b); }
  return r.cars[1].m.group;
}
/** Where the eye is about the convoy: `turn` round from its tail, `out` and `up`, in the world's units. */
const look = (mid, turn, out, up) => { const a = new THREE.Euler().setFromQuaternion(mid.quaternion, 'YXZ').y + turn; return mid.position.clone().add(V(Math.sin(a) * out, up, Math.cos(a) * out)); };
export function road(kind, { from = 260, turn = 0.9, out = 90, up = 95, aim = 0, fov = 46 } = {}) {
  R = null; const r = run(kind, from), mid = place(r, 0.4); s2(r, mid, look(mid, turn, out, up), V(0, aim, 0), fov, 0.0001, 40);
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
function s2(r, mid, eye, off, fov, dt, settle) {
  const { s } = r; r.s.extra.updateMatrixWorld(true); eye.y = Math.max(eye.y, s.terrain.surfaceAt(eye.x, eye.z) + 5);
  flyTo(s, V(eye.x, eye.y + 300, eye.z), V(eye.x + 1, eye.y + 300, eye.z)); drawFrame(s, new THREE.Quaternion(), { dt, settle, camera: { eye, aim: mid.position.clone().add(off), fov } });
  for (const e of [...s.sim.convoy.ships, s.sim.convoy.gun]) { const m = s.view.meshOf?.(e) ?? s.view.poseOf(e); if (m.isObject3D) m.visible = false; } // today's own stay out of the picture
  gfx.render();
}
export const CONVOY_SECONDS = 11.4;
const CUT = 5.7;
/** The film: the trucks pass low and close, then from the air as you would come at them; the train the same. */
export function convoyFilm(t, dt) {
  if (t === 0) R = null;
  const kind = t < CUT ? 'trucks' : 'train', u = t < CUT ? t : t - CUT, r = run(kind, kind === 'trucks' ? 200 : 300);
  stepConvoy(r.d, dt); const mid = place(r, t), up = ease((u - 1.6) / 2.2), train = kind === 'train' ? 1.2 : 1;
  s2(r, mid, look(mid, 2.35 - 1.5 * ease(u / 5.7), (44 + 26 * up) * train, 9 + 62 * up), V(0, 3, 0), 52, dt, u === 0 || dt === 0 ? 30 : 0);
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
