// The Bloom on the ground, drawn into the kit (kit.js): grown, but on bone, armour, ribs and sinew, as the Ovarch and
// the Hive-ark are (docs/superpowers/specs/2026-12-25-ground-defences-design.md). The crawler, plain and laden, with its
// moving parts; and beside it what is rooted, in shell (bloomshells.js). Units are the drawing's, y up from the ground, -z ahead.
import { Quaternion, Euler, Vector3 } from 'three';
import { TAU, loft, ngon, stack, stand } from './groundparts.js';
import { SHELLED } from './bloomshells.js';
import { beam, curve, shell } from './growparts.js';
const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const shift = (line, x, z) => line.map(([a, b]) => [a + x, b + z]);
// ---------- the crawler ----------

const HIP = [-2.35, -0.05, 2.25];
const crawlerBody = (humped) => (k) => {
  const back = (z) => (humped ? 2.55 + 1.05 * Math.exp(-(((z - 1.2) / 1.5) ** 2)) : 2.5 + 0.35 * Math.cos((z - 0.3) / 2.6)), wide = (z) => 1.32 - 0.05 * z * z * (z < 0 ? 0.9 : 0.55);
  // The keel it is slung on, and the hold: ribs down each side, the brood's light between them.
  loft(k, [[-3.1, ngon(6, 0.42, 1.1, 0.8).map(([x, y]) => [x, y + 1.2])], [-1.6, ngon(6, 0.62, 1.2, 0.7).map(([x, y]) => [x, y + 1.02])], [2.4, ngon(6, 0.62, 1.2, 0.7).map(([x, y]) => [x, y + 1.02])], [3.7, ngon(6, 0.2).map(([x, y]) => [x, y + 1.3])]], { paint: (b, j) => (j % 2 ? 'accent' : 'flesh'), ends: ['dark', 'dark'] });
  const Z = [-2.0, -1.05, -0.1, 0.85, 1.8, 2.75];
  Z.slice(0, -1).forEach((z, i) => { const m = z + 0.47, w = wide(m) * 0.74, h = back(m) - 0.24; loft(k, [[z + 0.1, [[-w * 0.6, 1.0], [w * 0.6, 1.0], [w * 0.8, 1.6], [w * 0.5, h], [-w * 0.5, h], [-w * 0.8, 1.6]]], [m, [[-w * 0.8, 0.9], [w * 0.8, 0.9], [w * 1.08, 1.6], [w * 0.7, h], [-w * 0.7, h], [-w * 1.08, 1.6]]], [z + 0.84, [[-w * 0.6, 1.0], [w * 0.6, 1.0], [w * 0.8, 1.6], [w * 0.5, h], [-w * 0.5, h], [-w * 0.8, 1.6]]]], { paint: (b, j) => (j === 1 || j === 2 || j === 4 || j === 5 ? 'vein' : 'flesh'), ends: ['flesh', 'flesh'] }); });
  for (const z of Z) for (const s of [1, -1]) { const w = wide(z); beam(k, curve([[s * w * 0.72, back(z) - 0.3, z], [s * w * 1.04, 1.75, z], [s * w * 0.7, 0.86, z - 0.05]]), [[0.24, 0.16], [0.26, 0.2], [0.18, 0.14]], { side: [0, 0, 1], paint: 'body', ends: ['dark', 'dark'] }); }
  // Its back: five plates, each lapped over the one behind, a keel on every other one.
  (humped ? [-3.5, -2.2, -1.0] : [-3.5, -2.0, -0.6, 0.75, 2.0]).forEach((z) => {
    const arc = (q, lift, w) => Array.from({ length: 5 }, (_, j) => { const u = (j / 4) * 2 - 1; return [u * w, back(q) + lift - 0.72 * Math.abs(u) ** 1.8, q]; });
    shell(k, [arc(z, 0.02, wide(z) * 1.04), arc(z + 0.8, 0.12, wide(z + 0.8) * 1.16), arc(z + 1.6, 0.2, wide(z + 1.6) * 1.12)], [0, 0.6, z + 0.8], 0.12, { paint: (r, c) => (c === 0 || c === 3 ? 'accent' : 'body') });
    beam(k, [[0, back(z + 0.3) + 0.08, z + 0.3], [0, back(z + 1.1) + 0.36, z + 1.15], [0, back(z + 1.7) + 0.42, z + 1.95]], [[0.12, 0.12], [0.2, 0.3], [0.05]], { side: [1, 0, 0], paint: 'metal', ends: [null, null] });
  });
  // Laden, its back is open: three great eggs stand up out of it, hooped in with bone.
  if (humped) {
    [[0.45, 1.0, 4.3], [1.65, 1.12, 4.75], [2.8, 0.86, 4.0]].forEach(([z, r, h]) => { stack(k, [[1.7, shift(ngon(8, r * 0.7), 0, z)], [2.5, shift(ngon(8, r), 0, z)], [h - 0.75, shift(ngon(8, r * 0.84), 0, z)], [h, shift(ngon(8, r * 0.2), 0, z)]], { paint: (b, j) => ((b * 3 + j) % 5 ? 'vein' : 'flesh'), ends: [null, 'flesh'] }); });
    [-0.2, 1.05, 2.25, 3.35].forEach((z, i) => { for (const s of [1, -1]) beam(k, curve([i < 3 ? [s * 1.0, 1.7, z] : [s * 0.55, 1.35, z - 0.55], [s * 1.42, 2.7, z], [s * 1.02, 4.0 - 0.35 * (i === 3 || i === 0), z + 0.15], [s * 0.28, 4.7 - 0.5 * (i === 3 || i === 0), z + 0.4]]), [[0.34, 0.24], [0.36, 0.24], [0.26, 0.18], [0.06]], { side: [0, 0, 1], paint: 'body', ends: [null, null] }); });
  }
  // Ahead, a ram of bone with no face to it: two plates that meet in an edge, and the tusks that feel the way.
  shell(k, [[-2.7, 1.06, 2.5, 0.95], [-3.5, 0.98, 2.18, 0.8], [-4.2, 0.66, 1.66, 0.7], [-4.85, 0.16, 0.98, 0.62]].map(([z, w, y, f]) => [[-w, f, z + 0.25], [-w * 0.85, y - 0.4, z], [0, y, z - 0.1], [w * 0.85, y - 0.4, z], [w, f, z + 0.25]]), [0, 1.0, -3.3], 0.13, { paint: (r, c) => (r === 1 ? 'patch' : 'body') });
  beam(k, [[0, 2.42, -2.9], [0, 2.38, -3.6], [0, 1.5, -4.6], [0, 0.95, -5.1]], [[0.3, 0.2], [0.36, 0.34], [0.24, 0.24], [0.05]], { side: [1, 0, 0], paint: 'metal', ends: [null, null] });
  loft(k, [[-4.3, [[-0.3, 0.86], [0.3, 0.86], [0.3, 1.25], [-0.3, 1.25]]], [-2.9, [[-0.7, 0.8], [0.7, 0.8], [0.7, 1.8], [-0.7, 1.8]]]], { paint: 'accent', ends: ['dark', null] });
  for (const s of [1, -1]) { beam(k, curve([[s * 0.72, 0.95, -3.2], [s * 0.98, 0.72, -4.1], [s * 0.5, 0.42, -4.95]]), [[0.3, 0.24], [0.24, 0.2], [0.05]], { side: [0, 1, 0], paint: 'metal', ends: ['dark', null] }); beam(k, [[s * 0.62, 1.94, -3.55], [s * 0.98, 1.62, -3.75], [s * 0.72, 1.3, -4.35]], [[0.24, 0.16], [0.26, 0.2], [0.08]], { side: [0, 0, 1], paint: 'metal', ends: [null, null] }); beam(k, [[s * 0.9, 1.4, -3.55], [s * 0.76, 1.2, -4.1]], [[0.13, 0.13], [0.05]], { paint: 'lamp', ends: ['lamp', 'lamp'] }); }
  beam(k, curve([[0, 1.35, 3.4], [0, 1.6, 4.0], [0, 1.0, 4.5]]), [[0.4, 0.3], [0.24, 0.2], [0.05]], { side: [1, 0, 0], paint: 'body', ends: [null, null] });
};
/** A leg out to +x from its hip: a thigh up under its own plate, a shin down to a two-toed hoof. */
function leg(k) {
  beam(k, curve([[0, 0, 0], [0.42, 0.42, 0], [0.8, 0.52, 0]]), [[0.44, 0.4], [0.5, 0.44], [0.4, 0.36]], { side: [0, 0, 1], paint: 'flesh', ends: [null, null] });
  shell(k, [0, 0.5, 1].map((t) => [-0.27, 0, 0.27].map((z) => [0.1 + 0.86 * t, 0.26 + 0.5 * Math.sin(t * 1.5) - Math.abs(z) * 0.5, z * (1 - 0.25 * t)])), [0.4, -0.3, 0], 0.09, { paint: 'patch' });
  beam(k, curve([[0.74, 0.56, 0], [0.98, 0.1, 0], [0.92, -0.7, 0], [0.98, -1.16, 0]]), [[0.46, 0.4], [0.5, 0.42], [0.3, 0.26], [0.4, 0.34]], { side: [0, 0, 1], paint: (b) => (b < 4 ? 'body' : 'metal'), ends: ['dark', 'dark'] });
  for (const z of [-0.12, 0.12]) beam(k, [[0.92, -1.06, z], [1.12, -1.2, z * 1.7], [1.24, -1.34, z * 2]], [[0.2, 0.2], [0.18, 0.16], [0.06]], { side: [0, 0, 1], paint: 'metal', ends: ['dark', null] });
}
// ---------- how each moves and glows ----------

// A creature's state is a defence's (ground.js): `turrets[0]` its mount's yaw, pitch and kick, `charge` (0 to 1) what it
// is about to do, `time` the seconds it has breathed and `walk` how far a crawler has gone, in its drawing's units.
const _q = new Quaternion(), _stood = new Quaternion(), _e = new Euler(), _v = new Vector3();
/** The turn vector (motion.js) of a hinge turned `[x, y, z]` in `order`, on a piece stood `[x, y, z]` (as `stand` stands it). */
function turnOf(hinge, stood = [0, 0, 0], order = 'XYZ') {
  _stood.setFromEuler(_e.set(...stood, 'YXZ'));
  _q.setFromEuler(_e.set(...hinge, order)).premultiply(_stood).multiply(_stood.invert());
  if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
  const sine = Math.hypot(_q.x, _q.y, _q.z), by = sine > 1e-9 ? (2 * Math.atan2(sine, _q.w)) / sine : 0;
  return [_q.x * by, _q.y * by, _q.z * by];
}
/** What `draw` puts down, stood at `at` (turned `stood`) and moved as `pose` says, on what it is drawn inside. */
const piece = (k, at, pose, draw, stood = [0, 0, 0]) => stand(k, at, stood, () => k.move([0, 0, 0], pose, draw, { far: true }));

const STRIDE = 1.5; // a crawler's step
/** Three feet stand still on the ground while the other three step. */
const crawler = (humped) => (k) => {
  piece(k, [0, 0, 0], (s) => {
    const u = (s.walk ?? 0) / STRIDE;
    return { slide: [0, 0.05 * Math.sin(u * TAU), 0], turn: [0, 0, 0.02 * Math.sin(u * Math.PI)] };
  }, () => {
    crawlerBody(humped)(k);
    HIP.forEach((z, i) => [1, -1].forEach((side) => {
      const stood = [0, side > 0 ? 0 : Math.PI, 0], off = (i + (side > 0 ? 0 : 1)) % 2 ? 0.5 : 0;
      piece(k, [side * 0.86, 1.34, z], (s) => {
        const u = ((((s.walk ?? 0) / (2 * STRIDE) + off) % 1) + 1) % 1, stands = u < 0.5;
        const reach = stands ? -STRIDE / 2 + 2 * u * STRIDE : STRIDE / 2 - ease((u - 0.5) * 2) * STRIDE, lift = stands ? 0 : Math.sin((u - 0.5) * TAU);
        return { turn: turnOf([0, -side * Math.asin((reach * 0.62) / 1.1), 0.42 * lift], stood, 'YXZ') };
      }, () => leg(k), stood);
    }));
  });
};

const crawlerLights = (charge, time) => ({ vein: 0.75 + 0.3 * Math.sin(time * 1.7), lamp: 0.9, fire: 0.3 });
const walking = (draw) => ({ foot: 0.8, reach: 4.575, rest: 0, guns: [], draw, lights: crawlerLights, bloom: true });

/**
 * Every creature, as ground.js GROUND holds a defence: its drawing's `foot` and `reach`, its `guns` and `hinge`, its
 * `draw` and its `lights`, or its `shell` (bloomshells.js). `bloom`: it wears the Bloom's paint, whoever holds the ground.
 */
export const CREATURES = Object.freeze({ ...SHELLED, crawler: walking(crawler(false)), laden: walking(crawler(true)) });
