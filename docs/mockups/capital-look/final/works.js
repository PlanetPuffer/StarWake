// What the final drawings of the two capitals share: the turret family's guns on a mount that turns and lifts, hung armour,
// frames, masts. In the ship kit's units, ten of the world's to one; forward -z, up +y.
import * as THREE from 'three';
import { heavy, pointDefence } from '../../../../src/gen/shipkit/guns.js';
import { SIDES, hash, mix } from '../shapes.js';
import { brick } from '../parts.js';
import { beam } from './armour.js';

export const HIGH = (75 * Math.PI) / 180; // how far a main battery lifts

/** The frame of what stands at `at`, its up along `up`, its forward `rest` radians round that from the bow, `u` its unit: `put` a point of it, `turn` a way of it, both in the ship's. */
export function standing(at, up, rest, u) {
  const Y = new THREE.Vector3(...up).normalize(), Z = new THREE.Vector3(0, 0, 1);
  Z.addScaledVector(Y, -Z.dot(Y)).normalize().applyAxisAngle(Y, rest);
  const X = new THREE.Vector3().crossVectors(Y, Z), turn = ([x, y, z]) => [0, 1, 2].map((c) => x * X.getComponent(c) + y * Y.getComponent(c) + z * Z.getComponent(c));
  return { turn, put: (p) => turn(p).map((v, c) => at[c] + u * v) };
}
const quad = ([a, b, c, d]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));

const XS = [-0.56, 0, 0.56], LONG = 3.5;
/** The muzzles of a main battery in its own frame, laid level, and the height of the hinge they lift about. */
export const MUZZLES = { xs: XS, long: LONG, axis: 0.4 };
/** Kit `k` with its guns' orange kept to the strips on their roofs: their muzzles and sleeves in steel. */
const sober = (k) => ({ ...k, box: (size, at, o = {}) => k.box(size, at, o.paint === 'accent' && at[2] < -0.9 ? { ...o, paint: at[2] < -1.6 ? 'dark' : 'patch' } : o) });
/** Main battery `name` (the fitting that turns and lifts it) at `at`: the family's heavy gun, its roof slotted for its barrels to rise through, on a barbette `foot` deep, room for its breech to drop. */
export function mainBattery(k, side, { name, at, up, u, rest = 0, foot = 1.6, deep = 1 }) {
  const f = standing(at, up, rest, u), compact = side === 'compact';
  let depth = 0;
  const own = { ...sober(k), move(hinge, pose, draw, o) {
    const first = depth++ === 0;
    k.move(hinge, (s) => { const { turn, slide } = pose({ turrets: [s.fittings[name]] }); return { turn: turn && f.turn(turn), slide: slide && f.turn(slide) }; }, (on) => { draw(on); if (first) slots(); else for (const x of XS) beam(k, [x, MUZZLES.axis, -0.5 * deep - 0.675], [x, MUZZLES.axis, -0.5 * deep + 0.675], [0, 1, 0], 0.28, 0.28, 'dark'); }, o); // (each barrel's breech, on its trunnion: what shows under it when it is raised)
    depth--;
  } };
  const slots = () => {
    const roof = (compact ? [[-1.27, 0.5], [-0.56, 0.9], [0.24, 0.925]] : [[-1.03, 0.62], [-0.5, 0.92], [0.06, 0.93]]).map(([z, y]) => [z * deep, y + 0.035]);
    for (const x of XS) {
      for (let i = 0; i < 2; i++) { const [[z0, y0], [z1, y1]] = [roof[i], roof[i + 1]]; k.other(quad([[x - 0.2, y0, z0], [x + 0.2, y0, z0], [x + 0.2, y1, z1], [x - 0.2, y1, z1]]), 'soot'); }
      for (const s of SIDES) k.rod([x + s * 0.24, roof[1][1], roof[1][0] - 0.1], [x + s * 0.24, roof[2][1], roof[2][0]], 0.05, { seg: 4, paint: 'dark' });
    }
  };
  k.turned(f.put, () => {
    k.drum([0, 0], [[-foot, 1.78, 1.78, 'patch'], [-0.46, 1.62, 1.62, 'body'], [-0.34, 1.5, 1.5, 'dark'], [-0.22, 1.5, 1.5, 'body'], [-0.04, 1.42, 1.42, 'dark'], [-0.04, 0.02, 0.02, 'dark']], { stand: [0, 0], seg: compact ? 16 : 12, both: false });
    if (foot > 0.8) for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; brick(k, [0.24, foot - 0.5, 0.24], [Math.sin(a) * 1.66, -0.46 - (foot - 0.5) / 2, Math.cos(a) * 1.66], 'dark'); }
    heavy(own, side, { axis: MUZZLES.axis, long: LONG, xs: XS, back: 0.45 * u, deep, masts: false });
  });
}
/** Kit `k` with nothing in it moving: every moving part drawn turned as the gun state `t` would have it, and as the kit draws far off. */
const laid = (k, t) => {
  const v = new THREE.Vector3(), e = new THREE.Matrix4();
  return { ...k, fine: false, detail: () => {}, move(hinge, pose, draw) {
    const m = new THREE.Matrix4().copy(e.makeRotationFromEuler(new THREE.Euler(...(pose({ turrets: [{ kick: 0, ...t }] }).turn ?? [0, 0, 0]))));
    k.turned((p) => { v.set(p[0] - hinge[0], p[1] - hinge[1], p[2] - hinge[2]).applyMatrix4(m); return [v.x + hinge[0], v.y + hinge[1], v.z + hinge[2]]; }, draw);
  } };
};
/** A terrace battery: the family's heavy gun with four short barrels. */
export const terrace = (k, side, at, up, u, yaw, pitch = 0.16) => k.turned(standing(at, up, 0, u).put, () => heavy(sober(laid(k, { yaw, pitch })), side, { axis: 0.3, long: 2.3, xs: [-0.72, -0.24, 0.24, 0.72], masts: false }));
/** A point-defence turret, the family's light one, in a collar of its own. */
export function pointGun(k, side, at, up, u, yaw = 0, pitch = 0.35, seg = 12) {
  k.turned(standing(at, up, 0, u).put, () => {
    k.drum([0, 0], [[-0.9, 1.7, 1.7, 'patch'], [-0.1, 1.45, 1.45, 'body'], [-0.02, 1.35, 1.35, 'dark'], [-0.02, 0.02, 0.02, 'dark']], { stand: [0, 0], seg, both: false });
    pointDefence(sober(laid(k, { yaw, pitch })), side, { axis: 0.3, quad: false, x: 0.24, back: 0 });
  });
}

/** A point of hull `h` on `side`; `twin`, of a hull drawn as a pair. */
export const spot = (h, side, z, s, off = 0, twin = false) => { if (!twin) return h.at(z, side * s, off); const q = h.at(z, s, off); return [side * q[0], q[1], q[2]]; };
/**
 * Hung armour: `n` great slabs along `h` from z0 to z1 over stations s0 to s1 of both flanks, each a little off the dark
 * frame it hangs on and no two dressed alike: a second plate bolted over it, a vent, a hatch, lugs along its upper edge.
 */
export function slabs(k, h, [z0, z1], n, [s0, s1], { rise = 0.34, gap = 0.34, salt = 0, paint = 'body', slant = 0, lap = 0, twin = false, dress = true, lugs = true, skip = null } = {}) {
  const long = (z1 - z0) / n, w = s1 - s0;
  for (let i = 0; i < n; i++) {
    const a = z0 + i * long + gap / 2, b = z0 + (i + 1) * long - gap / 2, r = rise * (0.9 + 0.3 * hash(i, salt)), pick = Math.floor(hash(i, salt + 5) * 5);
    if (skip?.(a, b)) continue;
    const own = typeof paint === 'function' ? paint(i) : paint === 'body' && hash(i, salt + 9) < 0.2 ? 'patch' : paint, s = (t) => s0 + w * t, z = (t) => a + (b - a) * t, over = (t0, t1, u0, u1, up, name) => k.plate(h, [z(t0), z(t1)], [s(u0), s(u1)], { both: true, slant, rise: r + lap + up, paint: name });
    k.plate(h, [a, b], [s0, s1], { both: true, slant, rise: r, lift: r + lap, paint: own });
    if (dress && pick === 0) over(0.1, 0.62, 0.14, 0.86, 0.13, own);
    if (dress && pick === 1) { over(0.52, 0.9, 0.12, 0.52, 0.12, own === 'body' ? 'patch' : 'body'); over(0.12, 0.44, 0.62, 0.7, 0.05, 'dark'); }
    if (dress && pick === 2) for (let j = 0; j < 4; j++) over(0.2 + j * 0.13, 0.27 + j * 0.13, 0.3, 0.72, 0.07, 'dark');
    if (dress && pick === 3) over(0.3, 0.94, 0.5, 0.9, 0.15, own);
    if (lugs) for (const side of SIDES) for (const [u, v] of [[0.05, 0.08], [0.95, 0.08]]) brick(k, [0.2, 0.2, 0.24], spot(h, side, z(u), s(v), r + lap * u + 0.04, twin), 'dark');
  }
}
/** Frames standing proud of `h` across stations s0 to s1 at each of `zs`: what the armour hangs from. */
export function frames(k, h, zs, [s0, s1], { wide = 0.4, rise = 0.5, paint = 'dark' } = {}) { for (const z of zs) k.plate(h, [z - wide / 2, z + wide / 2], [s0, s1], { rise, both: true, paint }); }
/** The works behind the armour, seen in a trench along station `s` of `h`: boxes, tanks and short pipes in soft tones, a warm light now and then. */
export function trench(k, h, [z0, z1], s, { every = 0.9, salt = 0, lights = 0.1, twin = false, big = 0.6, skip = null } = {}) {
  for (const side of SIDES) for (let z = z0, i = 0; z < z1 - every * 0.6; z += every, i++) {
    if (skip?.(z)) continue;
    const at = spot(h, side, z + every * 0.5, s, 0.1, twin), p = hash(i, salt + side);
    if (p < 0.72) brick(k, [0.3 + big * hash(i, salt + 1), 0.4 + big * hash(i, salt + 2), every * (0.4 + 0.5 * hash(i, salt + 3))], at, ['metal', 'patch', 'dark', 'patch'][Math.floor(hash(i, salt + 4) * 4)]);
    else if (p > 1 - lights) brick(k, [0.24, 0.16, every * 0.6], at, 'vein');
  }
}
/** A lattice mast: a raked spar on a back leg, crossed yards with whips, a lamp at its tip. */
export function lattice(k, [x, y, z], h, { rake = 0.12, yards = [[0.5, 0.2], [0.72, 0.14], [0.88, 0.08]], r = 0.14 } = {}) {
  const p = (t) => [x, y + h * t, z + h * rake * t];
  k.rod(p(0), p(1), r, { r1: r * 0.3, seg: 6, paint: 'metal' });
  k.rod([x, y, z + h * 0.22], p(0.62), r * 0.7, { r1: r * 0.4, seg: 5, paint: 'dark' });
  for (let i = 1; i < 4; i++) { const t = i * 0.15; k.rod(p(t), [x, y + h * t * 0.9, z + h * mix(0.22, rake * 0.62, t / 0.62)], r * 0.3, { seg: 4, paint: 'metal' }); }
  for (const [t, w] of yards) { const q = p(t); brick(k, [h * w * 2, r * 0.6, r * 0.8], q, 'metal'); for (const s of SIDES) k.rod([x + s * h * w, q[1], q[2]], [x + s * h * w, q[1] + h * 0.1, q[2]], r * 0.22, { seg: 4, paint: 'metal' }); }
  brick(k, [0.2, 0.2, 0.2], p(1.01), 'lamp');
}
/** A dish on a post, looking out along `yaw`, tipped up by `pitch`. */
export function dish(k, [x, y, z], r, { yaw = 0, pitch = 0.5 } = {}) {
  const c = Math.cos(yaw), n = Math.sin(yaw), at = ([a, b, d]) => { const [b1, d1] = [b * Math.cos(pitch) - d * Math.sin(pitch), b * Math.sin(pitch) + d * Math.cos(pitch)]; return [x + a * c + d1 * n, y + b1 + r * 0.8, z - a * n + d1 * c]; };
  k.rod([x, y, z], [x, y + r * 0.85, z], r * 0.16, { seg: 6, paint: 'metal' });
  k.rod(at([0, 0, 0]), at([0, 0, -r * 0.4]), r * 0.35, { r1: r, seg: 14, paint: 'body' });
  k.rod(at([0, 0, -r * 0.39]), at([0, 0, -r * 0.42]), r * 0.92, { seg: 14, paint: 'dark' });
  k.rod(at([0, 0, -r * 0.4]), at([0, 0, -r]), r * 0.06, { seg: 4, paint: 'metal' });
}
/** Bolt heads on `h`: `n` along station line from [z0, s0] to [z1, s1], `off` proud. */
export function bolts(k, h, [z0, s0], [z1, s1], n, off, { size = 0.34, paint = 'dark', twin = false } = {}) { for (const side of SIDES) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; brick(k, [size, size, size], spot(h, side, mix(z0, z1, t), mix(s0, s1, t), off, twin), paint); } }

/** A gun no longer than a ship's boat, in its tub at `at`, its up along `up`, looking `yaw` round from the bow: what tells how big the hull under it is. */
export function tinyGun(k, at, up, yaw = 0, u = 0.42) {
  k.turned(standing(at, up, yaw, u).put, () => {
    k.drum([0, 0], [[-0.5, 1.3, 1.3, 'patch'], [0.42, 1.3, 1.3, 'body'], [0.42, 1.08, 1.08, 'dark'], [0.1, 1.08, 1.08, 'dark'], [0.1, 0.02, 0.02, 'dark']], { stand: [0, 0], seg: 8, both: false });
    brick(k, [0.8, 0.7, 1.0], [0, 0.55, 0.1], 'patch');
    for (const x of [-0.2, 0.2]) k.rod([x, 0.62, -0.3], [x, 1.0, -2.1], 0.09, { seg: 4, paint: 'dark' });
  });
}
/** A handrail along the points of `way`, `h` high, a post every `every`. */
export function rail(k, way, { h = 0.42, every = 1.1, paint = 'metal' } = {}) {
  for (let i = 0; i < way.length - 1; i++) {
    const a = way[i], b = way[i + 1], l = Math.hypot(...a.map((v, c) => b[c] - v)), n = Math.max(1, Math.round(l / every)), p = (t, y) => a.map((v, c) => mix(v, b[c], t) + (c === 1 ? y : 0));
    k.rod(p(0, h), p(1, h), 0.035, { seg: 3, paint });
    for (let j = 0; j <= n; j++) k.rod(p(j / n, 0), p(j / n, h), 0.03, { seg: 3, paint });
  }
}

const STROKES = { 1: ['ru', 'rd'], 4: ['lu', 'm', 'ru', 'rd'], 7: ['t', 'ru', 'rd'], 2: ['t', 'ru', 'm', 'ld', 'b'], 3: ['t', 'ru', 'm', 'rd', 'b'] }; // each digit's bars: which side of it, which half
/** The ship's number `digits` in block figures on both flanks of `h`, read from outside, its middle at `z`, over stations s0 to s1 (s1 the lower), each figure `w` along the ship, `off` proud. */
export function number(k, h, digits, z, [s0, s1], w, off, { paint = 'mark', twin = false } = {}) {
  const t = w * 0.26, mid = (s0 + s1) / 2, bar = (t * (s1 - s0)) / (1.75 * w), all = digits.length * w * 1.35 - w * 0.35;
  for (const side of SIDES) digits.forEach((d, i) => {
    // read left to right, it runs aft on the ship's left flank and forward on its right
    const x0 = i * w * 1.35 - all / 2, put = (a, b, u, v) => { const [e, f] = [z - side * (x0 + a), z - side * (x0 + b)], q = [[Math.min(e, f), u], [Math.max(e, f), u], [Math.max(e, f), v], [Math.min(e, f), v]].map(([p, q]) => spot(h, side, p, q, off, twin)); k.other(quad(side > 0 ? q : [q[1], q[0], q[3], q[2]]), paint); };
    const make = { t: () => put(0, w, s0, s0 + bar), b: () => put(0, w, s1 - bar, s1), m: () => put(0, w, mid - bar / 2, mid + bar / 2), lu: () => put(0, t, s0, mid), ld: () => put(0, t, mid, s1), ru: () => put(w - t, w, s0, mid), rd: () => put(w - t, w, mid, s1) };
    for (const b of STROKES[d]) make[b]();
  });
}
/** `digits` in the same block figures on a flat plate: from its upper left corner `o`, along unit ways `u` (right) and `v` (up) as read, each `w` wide and `h` high. */
export function figures(k, digits, o, u, v, w, h, { paint = 'mark' } = {}) {
  const t = w * 0.26, p = (x, y) => o.map((c, i) => c + u[i] * x - v[i] * y);
  digits.forEach((d, i) => {
    const x = i * w * 1.35, put = (a, b, c, e) => k.other(quad([p(x + a, e), p(x + b, e), p(x + b, c), p(x + a, c)]), paint);
    const make = { t: [0, w, 0, t], b: [0, w, h - t, h], m: [0, w, (h - t) / 2, (h + t) / 2], lu: [0, t, 0, h / 2], ld: [0, t, h / 2, h], ru: [w - t, w, 0, h / 2], rd: [w - t, w, h / 2, h] };
    for (const b of STROKES[d]) put(...make[b]);
  });
}
