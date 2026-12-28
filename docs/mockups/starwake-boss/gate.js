// The Gate, the story's last boss: one ring that has swallowed the warships of both navies. Six arcs of the Bloom's flesh under lapped
// plates; on every other one a great warship lies sunk to its back half in a sheath of plates that shuts over it while it sleeps, and
// between them three horns lie folded along the rim; a throat with a door of six petals, and the heart, a cocoon with a small ship in it.
// Kit lengths, 10 world units to one. The ring lies across z, its face to -z; its bows and horns lead toward +angle.
import * as THREE from 'three';
import { LOOK, block, horn, solid } from '../../../src/gen/warships/crescentkit.js';
import { TAU, clamp, ease, hash, mix } from './blocks.js';
import { paintsOf, skin, veins, warship } from './swallowed.js';

export const N = 6, R = 41, STEP = TAU / N, DOOR = 27, PETALS = 6;
const DEG = Math.PI / 180;
/** A place `r` out and `z` deep on the ring, `q` radians round from the arc's middle. */
export const on = (q, r, z) => [Math.cos(q) * r, Math.sin(q) * r, z];
/** The Bloom's paints on the Gate: the Crescent's, its plates in two shades of bone. */
const BLOOM = { ...LOOK.paints, body: 0x969092, mark: 0x7b7376, metal: 0xb2a89c, patch: 0x5e3362, accent: 0x7a3a70, flesh: 0x3c2140 };

// ---------- plates ----------

/**
 * One plate of its armour on a surface `S(d, q, up)`: its tail at `d0`, its head `long` further on, `wide` across the middle `q`. Its head lies on the flesh,
 * its tail stands `tall` off it with a thick ivory lip, blunt-pointed. `inner`: a second plate on it, as the Crescent's have, or 2 of them; `salt`: which of two bones; `plum`: a dark one between them.
 */
function scute(k, S, d0, long, q, wide, { tall = 2, thick = 0.9, inner = false, salt = 0, point = 0.09, lift = 0, tail = 0.74, plum = false } = {}) {
  const half = wide / 2, bow = 0.2 * tall, body = plum ? 'patch' : hash(salt, long) > 0.62 ? 'mark' : 'body';
  const rows = [[1, 0.88, 0.1], [0.7, 1, 0.5], [0.17, 0.98, 0.95], [0, tail, 1]].map(([v, w, h]) => {
    const us = [-1, -0.42, 0.42, 1], place = (u, up) => S(d0 + long * (v + (v < 0.5 && Math.abs(u) < 0.5 ? -point : 0)), q + u * w * half, up), top = (u) => lift + h * tall + (Math.abs(u) < 0.5 ? bow : 0);
    return [...us.map((u) => place(u, top(u))), ...us.toReversed().map((u) => place(u, Math.max(lift - 0.4, top(u) - thick)))];
  });
  solid(k, rows, { paint: (i, j) => (j < 3 ? (i === 2 ? 'metal' : body) : j === 3 || j === 7 ? 'patch' : i ? 'flesh' : null), ends: [null, 'patch'] });
  const at = (v, u, up) => S(d0 + long * v, q + u * half, lift + mix(1, 0.4, v) * tall + bow + up);
  for (const [a, b, c, d] of !inner ? [] : inner === 2 ? [[0.8, 0.6, 0.57, 0.68], [0.49, 0.68, 0.26, 0.7]] : [[0.8, 0.6, 0.27, 0.7]]) solid(k, [[a, b], [c, d]].map(([v, w]) => [at(v, -w, 0), at(v, w, 0), at(v, w * 0.84, 0.75), at(v, -w * 0.84, 0.75)]), { paint: (i, j) => (j === 2 ? body : plum ? 'accent' : 'metal'), ends: ['metal', 'metal'] });
}
/** A line of light in the flesh of `S` along `q`, from `d1` back to `d0`, in lengths with dark between. */
const lit = (k, S, q, d0, d1, step, { up = 0.5, w = 3, paint = 'vein', share = 0.75 } = {}) => {
  for (let d = d0; d < d1 - step * 0.4; d += step) { if (hash(d * 1.3, q) > share) continue; const e = d + step * 0.8; block(k, [S(d, q - w, -0.9), S(d, q + w, -0.9), S(e, q + w * 0.7, -0.9), S(e, q - w * 0.7, -0.9)], [S(d, q - w * 0.6, up), S(d, q + w * 0.6, up), S(e, q + w * 0.4, up), S(e, q - w * 0.4, up)], paint); }
};
/** A cluster of growths on `S` round (d, q): pods in cups of bone, the greatest in the middle, some with light in their mouths. `spread` [along, round]. */
function pods(k, S, d, q, r, { n = 5, spread = [6, 26], light = 'vein' } = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n - 1)) * TAU + hash(i, d), out = i ? 1 : 0, s = r * (i ? mix(0.42, 0.72, hash(i, q)) : 1), D = d + Math.cos(a) * spread[0] * out, Q = q + Math.sin(a) * spread[1] * out, at = S(D, Q, -s * 0.3), top = S(D, Q, s * 1.6), n1 = top.map((v, c) => (v - at[c]) / (s * 1.9)), ref = Math.abs(n1[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1];
    const u = new THREE.Vector3(...n1).cross(new THREE.Vector3(...ref)).normalize().toArray(), w = new THREE.Vector3(...u).cross(new THREE.Vector3(...n1)).toArray();
    k.turned(([x, y, z]) => [0, 1, 2].map((c) => at[c] + (x * u[c] + y * n1[c] + z * w[c]) * s), () => {
      k.drum([0, 0], [[-0.2, 0.7, 0.7, 'accent'], [0.45, 1, 1, 'accent'], [1.1, 0.82, 0.82, 'patch'], [1.5, 0.45, 0.45, 'metal'], [1.62, 0.34, 0.34, 'metal'], [1.3, 0.28, 0.28, i % 2 ? 'flesh' : light], [1.3, 0.01, 0.01, i % 2 ? 'flesh' : light]], { stand: [0, 0], seg: i ? 6 : 8, both: false });
      for (let j = 0; j < 4; j++) { const b = (j / 4) * TAU + i; k.rod([Math.cos(b) * 0.98, -0.1, Math.sin(b) * 0.98], [Math.cos(b) * 0.72, 1.25, Math.sin(b) * 0.72], 0.24, { r1: 0.1, seg: 4, paint: 'metal' }); }
    });
  }
}

// ---------- the ring ----------

/** The flesh of an arc: its middle line's place, and half its width and depth at `d` degrees round it: heavy at its tail, slim where it goes in under the next. */
const CORE = [R - 2.5, 3], girth = (d) => { const t = clamp((d + 34) / 70); return [mix(11.8, 9.6, t), mix(12.6, 10, t)]; };
/** A place on an arc: `d` degrees round the ring, `q` round it (0 the outside, -90 the front, 90 the back, 180 the hole's side), `up` off it. */
const ring = (d, q, up = 0) => { const [w, h] = girth(d), a = q * DEG; return on(d * DEG, CORE[0] + Math.cos(a) * (w + up), CORE[1] + Math.sin(a) * (h + up)); };
/** Its engines on the rim, one an arc, that keep it rolling: how far out, how deep, how wide. */
export const ENGINES = [[R + 5, 11.5, 4.4]];
/** Its great drives, one on the back of each arc with a warship: how far out, how deep its mouth is, how wide. */
export const DRIVE = [R - 2, 42, 8];
/** What each arc carries: a warship, or a horn. */
export const HOLDS = ['bastion', null, 'talon', null, 'last', null];
/** Which way a warship's deck faces: out and to the front. */
const LEAN = 1.02, UP = [Math.sin(LEAN), 0, -Math.cos(LEAN)], FRONT = -90;

const arc = (i) => (k) => {
  const held = HOLDS[i], salt = i * 17;
  // The flesh, and light deep in it.
  const steps = 9, seg = 14;
  solid(k, Array.from({ length: steps + 1 }, (_, n) => Array.from({ length: seg }, (_, j) => ring(mix(-33, 32, n / steps), (j / seg) * 360 + 12.86, 0))), { paint: (_, j) => (j % 3 ? 'patch' : 'accent'), ends: ['flesh', 'flesh'] });
  for (const [d, way] of [[-33, -1], [32, 1]]) { // its two ends, seen when the ring breaks: light behind ivory frames
    const [w, h] = girth(d), p = (x, z, e) => on((d + way * e) * DEG, CORE[0] + x * w, CORE[1] + z * h);
    for (const u of [-0.5, 0, 0.5]) { block(k, [p(u - 0.16, -0.62, 0), p(u + 0.16, -0.62, 0), p(u + 0.16, 0.62, 0), p(u - 0.16, 0.62, 0)], [p(u - 0.14, -0.58, 0.8), p(u + 0.14, -0.58, 0.8), p(u + 0.14, 0.58, 0.8), p(u - 0.14, 0.58, 0.8)], 'vein'); }
    for (const u of [-0.74, -0.25, 0.25, 0.74]) block(k, [p(u - 0.08, -0.72, 0), p(u + 0.08, -0.72, 0), p(u + 0.08, 0.72, 0), p(u - 0.08, 0.72, 0)], [p(u * 0.94 - 0.04, -0.66, 2.4), p(u * 0.94 + 0.04, -0.66, 2.4), p(u * 0.94 + 0.04, 0.66, 2.4), p(u * 0.94 - 0.04, 0.66, 2.4)], 'metal');
  }
  // Its armour, tails to the way it does not turn. By the hole, small and close; on its face, great ones or, under a warship, a cradle of claws.
  const row = (n, from, to, long, q, wide, o) => { for (let j = n - 1; j >= 0; j--) scute(k, ring, mix(from, to, n > 1 ? j / (n - 1) : 0), long, q, wide, { salt: salt + j * 3 + q, ...o }); };
  row(6, -35, 21, 14, 209, 46, { tall: 1.7, plum: true });
  if (held) {
    row(4, -35, 14, 21, -112, 50, { tall: 2.6, inner: true });
    row(5, -35, 18, 15, 28, 44, { tall: 2.6 });
  } else {
    row(3, -35, 7, 27, -98, 68, { tall: 4.2, thick: 1.4, inner: true });
    row(3, -28, 10, 21, -46, 30, { tall: 3, thick: 1.2, lift: 0.4, plum: true });
    row(4, -33, 15, 17, 34, 40, { tall: 2 });
  }
  lit(k, ring, held ? -143 : -141, -32, 31, 6.4, { up: 1.3, w: 3.2 });
  for (let j = 0; j < 6; j++) { const d = -27 + j * 11; for (const [q0, q1] of [[-62, -30], [-30, 2], [2, 34]]) { const cut = (q) => [ring(d - 1.7, q, -0.4), ring(d + 1.7, q, -0.4), ring(d + 1, q, 1.2), ring(d - 1, q, 1.2)]; block(k, cut(q0), cut(q1), 'metal'); } }
  for (const q of [-44, -14, 16]) lit(k, ring, q, -25, 30, 11, { up: 0.6, w: 5, share: 0.8 });
  // Growths, where the arcs meet.
  if (!held) { pods(k, ring, -28.5, -126, 4, { n: 5, spread: [5.6, 21], light: 'flesh' }); }
  else pods(k, ring, 25, -66, 3.8, { n: 5, spread: [5.4, 20], light: 'lamp' });
  back(k, i, held);
  // The engine that rolls it, under its tail.
  const fires = k.engines.length, a = -34 * DEG, c = Math.cos(a), s = Math.sin(a);
  for (const [r0, z0, r] of ENGINES) k.turned(([x, y, z]) => { const X = r0 + x, Y = -z; return [X * c - Y * s, X * s + Y * c, z0 + y]; }, () => k.coarser(0.7, () => horn(k, [0, 0, 2.5], r, 2.4)));
  k.engines.length = fires;
};
/** What an arc has behind: ribs of bone over dark flesh and light; and its great drives, or the root of its horn with a blade raked astern. */
function back(k, i, held) {
  const rib = (d, from, to, w, tall, paint) => { const n = 5; for (let j = 0; j < n; j++) { const [q0, q1] = [mix(from, to, j / n), mix(from, to, (j + 1) / n)], h = (q) => tall * (0.55 + 0.45 * Math.sin(((q - from) / (to - from)) * Math.PI)), cut = (q) => [ring(d - w, q, -0.4), ring(d + w, q, -0.4), ring(d + w * 0.6, q, h(q)), ring(d - w * 0.6, q, h(q))]; block(k, cut(q0), cut(q1), paint); } };
  for (let j = 0; j < 6; j++) { const d = -26 + j * 10.4; if (held && Math.abs(d) < 12) continue; rib(d, 60, 172, 2.1, 3.6, 'metal'); }
  for (const q of [82, 118, 150]) lit(k, ring, q, -26.5, 27, 9, { up: 0.6, w: 6, share: 0.85 });
  const fires = k.engines.length;
  if (held) { // a drive in a lapped sheath, as the Crescent's booms
    const [r, z1, w] = DRIVE, pod = (z, q, up = 0) => { const t = clamp((z - 8) / (z1 - 8)), g = w * mix(1.35, 0.98, t) + up, b = q * DEG, X = r + Math.cos(b) * g, Y = Math.sin(b) * g; return [X, Y, z]; };
    solid(k, [8, z1 - w].map((z) => Array.from({ length: 10 }, (_, j) => pod(z, j * 36, -0.3))), { paint: (_, j) => (j % 2 ? 'accent' : 'patch'), ends: ['flesh', 'flesh'] });
    const long = z1 - 8 - w * 0.4, rings = 3;
    for (let m = 0; m < rings; m++) for (let j = 0; j < 5; j++) scute(k, (z, q, up) => pod(z1 - w * 0.4 - (z - 8), q, up), 8 + (m * long) / rings, (long / rings) * 1.25, j * 72 + m * 36, 62, { tall: 0.22 * w, thick: 0.13 * w, salt: j + m * 5, inner: m === 0 });
    k.place([r, 0, 0], 1, () => horn(k, [0, 0, z1], w * 0.86, 2.2));
  } else {
    // The horn's root: a shoulder of flesh over the ring's back to the hole, under three broad plates.
    const S = (t, u, up) => ring(mix(6, HORNED.d - 2, t) + u * mix(0.62, 1, t), mix(164, 26, t), 1.6 + 3.4 * Math.sin(Math.PI * clamp(0.15 + t * 0.7)) + up);
    solid(k, [0, 0.34, 0.67, 1].map((t) => [[-13, -1.6], [-9, 0], [9, 0], [13, -1.6], [13, -6], [-13, -6]].map(([u, up]) => S(t, u, up))), { paint: () => 'accent', ends: ['patch', 'patch'] });
    for (const [t, long, w] of [[0.62, 0.42, 25], [0.31, 0.42, 23], [0, 0.42, 20]]) scute(k, S, t, long, 0, w, { tall: 2.4, thick: 1.2, salt: t * 10, inner: true });
    for (const [d, q, long, w] of [[-20, 74, 26, 12]]) for (const [f0, f1, p0, p1, paint] of [[0, 0.5, 1, 0.72, 'body'], [0.46, 1, 0.66, 0.08, 'metal']]) { const cut = (f, p) => { const m = d - 13 * f ** 1.4, z = mix(9, 9 + long, f), r = R + 5 - 5 * f, e = (a, t) => on((m + a) * DEG, r + t, z), t = 2.6 * p + 0.3; return [e(-w * p * 0.5, 0), e(0, t), e(w * p * 0.9, 0), e(0, -t)]; }; block(k, cut(f0, p0), cut(f1, p1), paint); }
    pods(k, ring, 24, 100, 3.4, { n: 4, spread: [5, 24], light: 'lamp' });
  }
  k.engines.length = fires;
}
/** Where an arc's grown gun has its mouth, in twos where a horn's arc meets a warship's: [degrees round, out, deep]. */
export const mouthOf = (i) => [i % 2 ? -21 : 21, R - 9.4, -21.5];
/** Its own great gun, grown out of the inner shoulder: a ribbed barrel to the front, dark in its mouth till it fires. Asleep it is drawn in. */
const grownGun = (i) => (k) => { const [d, r, z] = mouthOf(i), s = 1.02, a = d * DEG; k.turned(([x, y, z0]) => { const X = r + x * s, Y = y * s; return [X * Math.cos(a) - Y * Math.sin(a), X * Math.sin(a) + Y * Math.cos(a), z + 13 + z0 * s]; }, () => {
  k.drum([0, 0], [[-12.2, 0.6, 0.6, 'lamp'], [-12.2, 1.3, 1.3, 'dark'], [-13, 1.8, 1.8, 'metal'], [-11.8, 2.1, 2.1, 'metal'], [-11.4, 1.4, 1.4, 'dark'], [-8.6, 1.6, 1.6, 'patch'], [-8.2, 2.4, 2.4, 'metal'], [-7.2, 2.5, 2.5, 'accent'], [-6.8, 1.9, 1.9, 'accent'], [-3.6, 2.6, 2.6, 'body'], [-3.2, 3.6, 3.6, 'patch'], [6, 4.2, 4.2, 'patch']], { seg: 10, both: false });
  for (let j = 0; j < 4; j++) { const b = (j / 4) * TAU + 0.4; k.rod([Math.cos(b) * 3.9, Math.sin(b) * 3.9, 0], [Math.cos(b) * 1.9, Math.sin(b) * 1.9, -9.5], 0.7, { r1: 0.25, seg: 5, paint: 'metal' }); }
}); };

// ---------- the warships and their sheaths ----------

/** The place on an arc a warship turns about, the root of its sheath: degrees round, out, deep; `z`: that place along the ship; `s`: its size here. */
const SHIP = { d: -32, r: R + 5, z: -10 };
/** How far its bow leans out of the ring's plane, to the front. */
const NOD = 0.12;
const HELD = {
  talon: { name: 'talon', s: 0.76, root: 53, buried: 40, up: 22.7 * 0.76, shut: [1, 0.98, 0.78, 0.56], lines: [[34, -6, 0.6], [34, -20, 1.35], [30, 4, 2.4]] },
  bastion: { name: 'bastion', s: 0.7, root: 54, buried: 42, up: 22 * 0.7, shut: [1, 1.02, 0.98, 0.86], lines: [[32, 2, 0.6], [20, -16, 1.35], [32, -4, 2.5]] },
  last: { name: 'talon', s: 0.76, root: 53, buried: 6, up: 22.7 * 0.76, shut: [1, 0.98, 0.78, 0.56], lines: [[4, -30, 0.8], [4, -34, 2.2]] },
};
/** A warship's own frame on its arc: x to starboard, y off its deck, z astern. */
const FRAME = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeRotationX(-NOD).multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3(-Math.cos(LEAN), 0, -Math.sin(LEAN)), new THREE.Vector3(...UP), new THREE.Vector3(0, -1, 0))), 'YXZ').toArray().slice(0, 3);
/** `draw` in the ship's own measures, in the frame of its sheath. */
const aboard = (h, draw) => (k) => k.turned(([x, y, z]) => [x * h.s, y * h.s, (z - h.root) * h.s], () => draw(k));
/** What has grown over it and moves with it: plates that climb its flanks from the sheath and end ragged, flesh and light in its seams. */
const grip = (h) => aboard(h, (k) => {
  const side = skin(h.name), S = (z, q, up) => { const a = q * DEG, r = side(clamp(-z, -44, 44), a, 2) + up; return [Math.cos(a) * r, Math.sin(a) * r, -z]; }, end = -h.buried;
  // (Plates run toward the bow: along the ship they are laid by -z.)
  for (const [q, wide, n, long] of [[-26, 32, 3, 15], [6, 26, 2, 17], [172, 28, 3, 14], [204, 32, 2, 18]]) for (let j = 0; j < n; j++) scute(k, (z, a, up) => S(-z, a, up), -(end + 6 + j * long * 0.62 + long * 0.55), long, q, wide * (1 - 0.12 * j), { tall: 3.4 - j * 0.6, thick: 1.5, salt: q + j * 7, inner: j === 0, point: 0.2 });
  veins(k, h.name, h.lines);
});
/** The root of the sheath, in the arc: a ball of flesh it turns on, and a cowl of plates behind the hoods. */
const sheath = (h) => (k) => {
  const w = 19 * h.s, S = (z, q, up) => { const a = q * DEG, t = clamp((z + 9) / 17), g = mix(0.3, 0.95, t ** 0.6); return [Math.cos(a) * (w * g + up), 1.2 + Math.sin(a) * (w * 0.92 * g + up), -z]; };
  solid(k, [-9, -6, 0, 12].map((z) => Array.from({ length: 12 }, (_, j) => S(z, j * 30, -1.2))), { paint: (_, j) => (j % 2 ? 'accent' : 'patch'), ends: ['flesh', 'flesh'] });
  for (let j = 0; j < 4; j++) { const q = 38 + j * 90; k.rod(S(-10, q, -2), S(4, q, 3.4), 1.7, { r1: 1.1, seg: 5, paint: 'metal' }); }
  if (h === HELD.last) solid(k, [7, 20, 37].map((z, m) => Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * TAU, g = [0.8, 0.72, 0.56][m] * w; return [Math.cos(a) * g, Math.sin(a) * g, -z]; })), { paint: (_, j) => (j % 2 ? 'accent' : 'patch'), ends: ['flesh', 'flesh'] }); // all that is left of its stern half
  for (let j = 0; j < 7; j++) scute(k, (z, q, up) => S(-z, q, up), -9, 16, j * 51.4 + 12, 48, { tall: 2, thick: 1.3, salt: j, inner: true });
};
const HOODS = 4;
/** Each hood of a sheath, from the root: how long, how far forward its middle is when shut, how many plates it is laid in, how much narrower it is at its lip. */
const HOOD = [{ long: 22, mid: -2.5, plates: 3, lip: 1 }, { long: 20, mid: -22, plates: 4, lip: 1 }, { long: 18, mid: -39.5, plates: 5, lip: 0.96 }, { long: 27, mid: -59.5, plates: 3, lip: 0.74 }];
/** Hood `n` of a sheath, from the root: a collar of lapped plates open beneath, drawn in astern, whose tails reach over the ship; drawn about its own middle. */
const hood = (h, n) => (k) => {
  const { long, lip } = HOOD[n], plates = h === HELD.last ? [4, 3, 4, 4][n] : HOOD[n].plates, w = 20.5 * h.s, S = (z, q, up) => { const a = q * DEG, t = clamp((z + long / 2) / long), g = mix(n ? 0.9 : 0.62, 1, clamp(t * 1.6)) * mix(1, lip, t * t); return [Math.cos(a) * (w * g + up), -1 + Math.sin(a) * ((a > 0 && a < Math.PI ? h.up + 2.4 : 14 * h.s) * g + up), -z]; };
  const from = -32, to = 212, seg = 8, line = (z) => { const arch = (up) => Array.from({ length: seg + 1 }, (_, j) => S(z, mix(from, to, j / seg), up)); return [...arch(-0.3), ...arch(-1.3).toReversed()]; };
  solid(k, [line(-long / 2), line(long / 2 - 1.5)], { paint: (_, j) => (j < seg ? (j % 2 ? 'accent' : 'patch') : 'flesh'), ends: ['patch', 'patch'] });
  const wide = (to - from) / plates;
  for (let j = 0; j < plates; j++) scute(k, (z, q, up) => S(-z, q, up), -long / 2 - 1, long + 1.5, from + (j + 0.5) * wide, wide * 0.9, { tall: 2.2, thick: 1.4, salt: n * 5 + j, inner: plates > 3 ? 1 : 2, plum: h === HELD.last ? (n + j) % 3 === 0 : plates > 3 && j % 2 === 1, point: plates > 3 ? 0.06 : 0.12 });
  for (let j = 1; j < plates; j++) lit(k, S, from + j * wide, -long / 2 + 5, long / 2 - 1, 5, { up: 0.9, w: 2.2, share: 0.8 });
  if (h === HELD.last && n === 1) pods(k, S, 0, 62, 3.4, { n: 5, spread: [6, 24], light: 'vein' });
};
/** How hood `n` stands: `open` 0 out over the bow, 1 drawn back on the root: how far along the ship, how large, and how far drawn together. */
const hoodAt = (h, n, open) => { const u = clamp(open * 1.4 - (HOODS - 1 - n) * 0.13), last = h === HELD.last; return { z: mix(HOOD[n].mid, 0.5 - n * (last ? 7 : 1.3), ease(u)), long: mix(1, (last ? 17 : 12) / HOOD[n].long, ease(u)), g: mix(h.shut[n], last ? 1.2 - n * 0.07 : n === 3 ? 1.2 : 0.97, ease(u)) }; };

// ---------- the horns ----------

/** Where a horn turns, on its arc: degrees round, out, deep. */
const HORNED = { d: -14, r: R + 10, z: 4 };
/** The line a horn grows along, `s` from its root: round with the rim, then a little out of it. Its place and its way. */
const HORN = 60;
const LINE = [[0, 0, 0, 0]];
for (let s = 1; s <= HORN + 8; s++) { const [x, y, , a] = LINE[s - 1]; LINE.push([x - Math.sin(a), y + Math.cos(a), 3 * (s / HORN), a + (1 / 52) * (1 - 0.35 * (s / HORN))]); }
const along = (s) => { if (s <= 0) return [0, s, 0, 0]; const i = Math.min(LINE.length - 2, Math.floor(s)); return LINE[i].map((v, c) => mix(v, LINE[i + 1][c], s - i)); };
/** On a horn's side: `s` along it, `q` round it (0 its outer edge, -90 its front). */
const horned = (s, q, up = 0) => { const [x, y, z, a] = along(s), t = clamp((s + 6) / (HORN + 6)), w = mix(9.6, 0.7, t ** 1.2) + up, h = mix(8.6, 0.8, t ** 1.1) + up, b = q * DEG, o = Math.cos(b) * h; return [x + Math.cos(a) * o, y + Math.sin(a) * o, z + Math.sin(b) * w]; };
const crescent = (k) => {
  const stops = [-4, 6, 20, 34, 48, 60];
  solid(k, stops.map((s) => Array.from({ length: 10 }, (_, j) => horned(s, j * 36 + 18))), { paint: (_, j) => (j % 2 ? 'accent' : 'patch'), ends: ['patch', 'metal'] });
  // Lapped plates to its point, greater and fewer than the ring's: one along its edge, one to each side, a seam of light in its hollow.
  const n = 7; for (let i = n - 1; i >= 0; i--) { const s = -4 + i * 8.6, t = i / n; for (const [q, wide] of [[0, 78], [-78, 74], [78, 74]]) scute(k, horned, s, 13.5, q, wide, { tall: mix(2.6, 0.9, t), thick: mix(1.3, 0.6, t), salt: i * 3 + q, inner: i < 4 && q !== 0, plum: q === 78 }); }
  lit(k, horned, 180, 2, 52, 7, { up: 1.1, w: 12, share: 0.9 });
  for (const q of [-135, 135]) lit(k, horned, q, 4, 40, 8, { up: 0.5, w: 7, share: 0.6 });
  k.rod(along(56).slice(0, 3), along(HORN + 7).slice(0, 3), 1.5, { r1: 0.12, seg: 6, paint: 'metal' });
};
/**
 * A horn alive: the line it grows along as in `lash`, its place and three ways (out, along, across) every step from its root. `claw`: how much of its own curve is
 * left in it (1 all, under 0 bent the other way); `whip`: a bend that is mostly its point's, `lean`: one out of its plane (radians); `reach`: how far it stretches.
 */
function living({ claw = 1, whip = 0, lean = 0, reach = 1 }) {
  const line = [];
  let p = [0, 0, 0];
  for (let s = 0; s < LINE.length; s++) {
    const u = s / (LINE.length - 1), a = claw * LINE[s][3] + whip * u ** 3, b = lean * u, out = [Math.cos(a), Math.sin(a), 0], way = [-Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), Math.sin(b)];
    const side = [out[1] * way[2], -out[0] * way[2], out[0] * way[1] - out[1] * way[0]];
    line.push([p.map((v, c) => v + side[c] * LINE[s][2]), out, way, side]);
    p = p.map((v, c) => v + way[c] * reach);
  }
  return line;
}
/** The place `s` along such a line. */
const placeOn = (line, s) => { const i = Math.max(0, Math.min(line.length - 2, Math.floor(s))); return line[i][0].map((v, c) => mix(v, line[i + 1][0][c], s - i)); };
/** Where each point of a drawn horn lies on its line: how far along, then out, along and across of there; its normal the same way. */
function rigged(hinge) {
  const all = [];
  hinge.updateWorldMatrix(true, true);
  hinge.traverse((m) => {
    if (!m.isMesh) return;
    const g = (m.geometry = m.geometry.clone()), at = g.attributes.position, n = g.attributes.normal, here = new THREE.Matrix4().copy(hinge.matrixWorld).invert().multiply(m.matrixWorld);
    if (here.elements.some((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) > 1e-4)) throw new Error('a horn is drawn in its own frame, not moved in it');
    const points = Array.from({ length: at.count }, (_, i) => {
      const v = [at.getX(i), at.getY(i), at.getZ(i)];
      let s = 0, far = Infinity;
      LINE.forEach(([x, y], j) => { const d = (v[0] - x) ** 2 + (v[1] - y) ** 2; if (d < far) { far = d; s = j; } });
      const [x, y, z, a] = LINE[s], c = Math.cos(a), k = Math.sin(a), own = ([X, Y, Z]) => [X * c + Y * k, Y * c - X * k, Z];
      return { s, off: own([v[0] - x, v[1] - y, v[2] - z]), way: n && own([n.getX(i), n.getY(i), n.getZ(i)]) };
    });
    all.push({ g, points });
  });
  return all;
}
/** The drawn horn on `hinge` bent as `lash` says, or, with none, as it was drawn. */
function bend(hinge, lash) {
  if (!hinge.isObject3D || (!lash && !hinge.userData.bent)) return;
  hinge.userData.bent = !!lash;
  const line = living(lash ?? {}), turned = (ways, [o, w, d], c) => ways[1][c] * o + ways[2][c] * w + ways[3][c] * d;
  for (const { g, points } of (hinge.userData.rig ??= rigged(hinge))) {
    const { position, normal } = g.attributes;
    points.forEach(({ s, off, way }, i) => { const on = line[s]; position.setXYZ(i, ...[0, 1, 2].map((c) => on[0][c] + turned(on, off, c))); if (way) normal.setXYZ(i, ...[0, 1, 2].map((c) => turned(on, way, c))); });
    position.needsUpdate = true; if (normal) normal.needsUpdate = true; g.computeBoundingSphere();
  }
}
/** How far a warship's root slides out of its arc as it swings, for each radian. */
const SLIDE = 6;
const slid = (i, s) => (HOLDS[i] ? SLIDE * (swung(i, s) + SHUT) : 0);
/** How far a warship is turned in from the rim, asleep. */
const SHUT = 0.42;
/** How far what arc `i` carries stands swung out (radians): shut, along the rim; lifted once it wakes; right out unfolded; the horns out of the way of the arcs that go past as the ring breaks, then in again. */
export const swung = (i, { wake = 0, unfold = 0, apart = 0 }) => (i % 2 ? Math.max(0.5 * wake * (1 - 0.5 * apart), 1.16 * unfold, 1.16 * Math.sin(Math.PI * clamp(apart * 1.1)) ** 0.4) : -SHUT + Math.max(0.4 * wake, 1.36 * unfold));

// ---------- the throat, its door and the heart ----------

const throat = (k) => {
  k.drum([0, 0], [[-7, DOOR + 1.2, DOOR + 1.2, 'metal'], [-6.4, DOOR + 2.6, DOOR + 2.6, 'metal'], [-5, DOOR + 3.6, DOOR + 3.6, 'patch'], [5, DOOR + 4.4, DOOR + 4.4, 'patch'], [8, DOOR + 2, DOOR + 2, 'metal'], [7.4, DOOR + 0.9, DOOR + 0.9, 'dark'], [-6.4, DOOR + 0.9, DOOR + 0.9, 'dark'], [-7, DOOR + 1.2, DOOR + 1.2, 'dark']], { seg: 48, both: false });
  for (let i = 0; i < 24; i++) { // plain dark, between ivory frames: all the light in it is the road's
    const q = (i / 24) * TAU, w = 0.05, r = DOOR + 1.1; block(k, [on(q - w, r, -6.6), on(q + w, r, -6.6), on(q + w, r, 7.6), on(q - w, r, 7.6)], [on(q - w * 0.7, r - 1.5, -5.6), on(q + w * 0.7, r - 1.5, -5.6), on(q + w * 0.7, r - 1.5, 6.6), on(q - w * 0.7, r - 1.5, 6.6)], i % 4 ? 'patch' : 'metal');
  }
};
/** A petal of the door, its hinge at 0, lying toward -x: three plates that bulge forward, their tails to the middle, on a leaf of flesh with light along its back. */
const petal = (k) => {
  const half = Math.tan(Math.PI / PETALS), bulge = (x) => -8.5 * Math.sin((clamp(x, 0, DOOR) / DOOR) * 1.5) ** 1.2, wide = (x) => Math.max(0.35, (DOOR - 0.6 - x) * half), S = (d, q, up) => { const x = 25.6 - d; return [-x, q * wide(x), bulge(x) - 0.6 * (1 - q * q) * clamp(d / 12) - up]; };
  solid(k, [25.6, 17, 8.5, 0].map((x) => [-1, -0.33, 0.33, 1, 1, 0.33, -0.33, -1].map((q, j) => S(25.6 - x, q, j < 4 ? 0.2 : -1.3))), { paint: (_, j) => (j === 1 ? 'accent' : 'patch'), ends: ['patch', 'patch'] });
  for (const [d, long, w, tall] of [[14, 11.4, 1.8, 2.6], [5.6, 11, 1.66, 2.6], [0.2, 7, 1.3, 3.4]]) scute(k, S, d, long, 0, w, { tall, thick: 1, inner: d > 1, salt: d, tail: d > 1 ? 0.74 : 0.12 });
  for (const e of [1, -1]) block(k, [S(2, e * 0.55, 0), S(2, e * 0.95, 0), S(13, e * 0.97, 0), S(13, e * 0.86, 0)], [S(2, e * 0.6, 1.1), S(2, e * 0.9, 1.1), S(13, e * 0.95, 1.1), S(13, e * 0.9, 1.1)], 'vein');
  for (const [d0, d1, q] of [[13, 23, 0], [15, 23, 0.55], [15, 23, -0.55]]) { const b = (d, e, up) => { const [X, Y, Z] = S(d, q, 0); return [X, Y + e * (0.3 + d * 0.045), Z + up]; }; block(k, [b(d0, -1, 1), b(d0, 1, 1), b(d1, 1, 1), b(d1, -1, 1)], [b(d0, -1, 1.8), b(d0, 1, 1.8), b(d1, 1, 1.8), b(d1, -1, 1.8)], 'vein'); }
};
const HEART = { ...BLOOM, body: 0xb9ad9f, vein: 0xe0a060, lamp: 0xc98f55 };
/** The heart: a cocoon of ivory ribs round a gold light. */
const heart = (k) => k.place([0, 0, 0], 2, () => {
  k.drum([0, 0], [[-8.4, 0.9, 0.9, 'lamp'], [-3.6, 2.5, 2.5, 'lamp'], [0, 3.3, 3.3, 'lamp'], [3.6, 2.4, 2.4, 'lamp'], [8.4, 1.1, 1.1, 'lamp']], { seg: 10, both: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, p = (r, z, t = 0) => [Math.cos(a + t) * r, Math.sin(a + t) * r, z], line = [p(0.8, -8.5), p(3.4, -4.6, 0.12), p(4.5, 0, 0.25), p(3.5, 4.8, 0.4), p(1, 8.5, 0.55)]; for (let j = 0; j < 4; j++) k.rod(line[j], line[j + 1], [0.35, 0.8, 0.8, 0.6][j], { r1: [0.8, 0.8, 0.6, 0.3][j], seg: 5, paint: i % 2 ? 'metal' : 'body' }); }
  for (const z of [-3.4, 3.4]) k.drum([0, 0], [[z - 0.6, 3.7, 3.7, 'patch'], [z - 0.4, 4.3, 4.3, 'accent'], [z + 0.4, 4.3, 4.3, 'patch'], [z + 0.6, 3.7, 3.7, 'patch'], [z - 0.6, 3.7, 3.7, 'patch']], { seg: 16, both: false });
});
/** What holds it in the throat, once the door is gone from round it: three grown arms, lit along them. */
const arms = (k) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + TAU / 4 + 0.2, p = (r, t, z) => [Math.cos(a + t) * r, Math.sin(a + t) * r, z], line = [p(DOOR + 1.5, 0, 2), p(20, 0.12, 4), p(13, 0.3, 3), p(7, 0.5, 1)]; for (let j = 0; j < 3; j++) { k.rod(line[j], line[j + 1], [6, 4.4, 3.6][j], { r1: [4.4, 3.6, 3][j], seg: 6, paint: j % 2 ? 'accent' : 'patch' }); k.rod(line[j].map((v, c) => v - (c === 2 ? [5.6, 4.1, 3.3][j] : 0)), line[j + 1].map((v, c) => v - (c === 2 ? [4.1, 3.3, 2.7][j] : 0)), 0.5, { seg: 5, paint: 'vein' }); } } };

/** The armour the throat grows for itself when the ring is gone: flesh round it, under great plates and small. */
const collar = (k) => {
  const S = (d, q, up = 0) => { const a = q * DEG; return on(d * DEG, DOOR + 7 + Math.cos(a) * (6.6 + up), 1 + Math.sin(a) * (8.4 + up)); };
  solid(k, Array.from({ length: 25 }, (_, n) => Array.from({ length: 10 }, (_, j) => S(n * 15, j * 36 + 18))), { paint: (n, j) => (hash(n, j) > 0.6 ? 'accent' : 'patch'), ends: [null, null] });
  // Six great shells, one behind each blade, the lesser between them; plum ones round the outside; small ones to the hole.
  for (let i = 0; i < 6; i++) { scute(k, S, i * 60, 46, -58, 84, { tall: 4.6, thick: 1.6, salt: i, inner: true }); scute(k, S, i * 60 + 34, 34, -58, 62, { tall: 2.2, thick: 1.1, salt: i + 9, plum: true }); }
  for (let i = 0; i < 12; i++) { scute(k, S, i * 30 + 12, 36, 14, 56, { tall: 2.6, thick: 1.2, salt: i + 20, plum: i % 2 === 0 }); scute(k, S, i * 30 + 8, 34, 92, 56, { tall: 2, salt: i + 40 }); }
  for (let i = 0; i < 18; i++) scute(k, S, i * 20 + 4, 25, -136, 40, { tall: 1.5, salt: i + 60, plum: i % 3 === 1 });
  for (let i = 0; i < 6; i++) lit(k, S, -111, i * 60 + 4, i * 60 + 54, 8, { up: 1.4, w: 5, share: 0.95 });
};

// ---------- the whole ----------

const Z = new THREE.Vector3(0, 0, 1), LEANS = new THREE.Vector3(0.9, 0.44, 0), V = new THREE.Vector3(), Q = new THREE.Quaternion();
/** Where the heart lies in the throat's rim when the door is open. */
export const NEST = [0, DOOR - 2.5, -4];
/** How far the warships' arcs go out from the horns' as the ring breaks. */
const OUT = 48;
/**
 * How arc `i` stands: { turn, at }. With the ring `apart` (0 to 1) the arcs with a warship go out to a wider wheel, which leans over and turns against
 * the horns' by `roll`; `lost` (0 to 1): all adrift.
 */
export function stands(i, { apart = 0, roll = 0, spin = 0, lost = 0, loose = {} }) {
  const wide = i % 2 === 0, a = i * STEP + spin + (wide ? -roll : roll), u = ease(apart), tilt = Q.setFromAxisAngle(LEANS, wide ? 0.26 * u : -0.14 * u).clone(), go = u * (wide ? OUT : 3) + lost * (50 + 30 * hash(i, 3)) + (loose[i] ?? 0);
  const at = V.set(Math.cos(a) * go, Math.sin(a) * go, lost * 40 * (hash(i, 8) - 0.5)).applyQuaternion(tilt).toArray();
  return { at, turn: tilt.multiply(new THREE.Quaternion().setFromAxisAngle(Z, a)).multiply(new THREE.Quaternion().setFromAxisAngle(LEANS, lost * (hash(i, 5) - 0.5) * 2)) };
}
const petals = () => Object.fromEntries(Array.from({ length: PETALS }, (_, j) => { const a = (j / PETALS) * TAU; return [`petal${j}`, { draw: petal, ...(j % 2 && { paints: { ...BLOOM, body: 0x6a4568, mark: 0x5e3b5e } }), on: 'body', at: on(a, DOOR, -1.5), stood: [0, 0, a] }]; }));
/** What arc `i` is made of, by name, its middle `r0` out from where it is drawn. */
const arcPieces = (i, r0 = 0, n = i) => {
  const about = (draw) => (r0 ? (k) => k.turned(([x, y, z]) => [x - r0, y, z], () => draw(k)) : draw), root = ({ d, r, z }) => { const [x, y, c] = on(d * DEG, r, z); return [x - r0, y, c]; }, held = HELD[HOLDS[i]];
  return {
    [`arc${n}`]: { draw: about(arc(i)) },
    [`gun${n}`]: { draw: about(grownGun(i)), on: `arc${n}` },
    ...(held ? {
      [`root${n}`]: { draw: () => {}, on: `arc${n}`, at: root(SHIP), stood: [0, 0, SHIP.d * DEG] },
      [`sheath${n}`]: { draw: sheath(held), on: `root${n}`, stood: FRAME },
      [`ship${n}`]: { draw: (k) => warship(k, held.name, held), paints: paintsOf(held.name), on: `sheath${n}` },
      [`grip${n}`]: { draw: grip(held), on: `ship${n}` },
      ...Object.fromEntries(Array.from({ length: HOODS }, (_, m) => [`hood${n}${m}`, { draw: hood(held, m), on: `sheath${n}` }])),
    } : { [`horn${n}`]: { draw: crescent, on: `arc${n}`, at: root(HORNED), stood: [0, 0, HORNED.d * DEG] } }),
  };
};
/** Arc `i`'s parts as in state `s`. */
function poseArc(p, i, s, n = i) {
  const { wake = 0, guns = wake } = s, w = clamp(wake * 1.25 - (i % 3) * 0.1), held = HELD[HOLDS[i]];
  p[`gun${n}`].position.z = 11 * (1 - Math.max(w, guns));
  const root = p[held ? `root${n}` : `horn${n}`]; root.rotation.z = -swung(i, s); root.position.x = slid(i, s);
  if (!held) { const lash = s.lash?.[i]; if (lash) root.quaternion.fromArray(lash.turn); bend(root, lash); }
  if (held) for (let m = 0; m < HOODS; m++) { const { z, g, long } = hoodAt(held, m, w); p[`hood${n}${m}`].position.z = z; p[`hood${n}${m}`].scale.set(g, g, long); }
}
/** What is meant in the warship and sheath of arc `i`, its parts numbered `n`. */
const meant = (i, n = i) => (HOLDS[i] ? [...['hull', 'plate', 'box', 'drum', 'rod', 'other'].map((shape) => ({ kind: 'flat', part: `${shape} of ship${n}`, why: 'what of the warship lies in the living hull is left out' })), { kind: 'loose', part: `ship${n}`, why: 'a small plate whose bracket is too small to draw' }, ...Array.from({ length: HOODS }, (_, m) => ({ kind: 'carried', part: `hood${n}${m}`, why: 'the hoods run out along each other, each from under the last' }))] : []);
export const GATE = {
  name: 'Gate', travel: { wake: [0, 1], door: [0, 1], unfold: [0, 1], apart: [0, 1] }, origin: true, unit: 10, radius: 60, paints: BLOOM,
  allow: [...HOLDS.flatMap((_, i) => meant(i)), ...['carried', 'loose'].map((kind) => ({ kind, part: 'heart', why: 'hangs in the light behind the door, on nothing' })), ...Array.from({ length: N }, (_, i) => ({ kind: 'carried', part: `arc${i}`, why: 'the ring breaks: its arcs fly on their own engines' }))],
  pieces: { body: { draw: throat }, ...Object.assign({}, ...Array.from({ length: N }, (_, i) => arcPieces(i))), ...petals(), heart: { draw: heart, paints: HEART, on: 'body' } },
  /**
   * `wake`: the hoods drawn back off the warships, horns and guns up; `door`: 0 shut, 1 its petals back and the heart in the rim; `unfold`: horns and ships swung
   * right out; `apart`, `roll`, `lost`, `spin`: `stands`; `out`: arcs that are away; `lash`: by its arc, a horn that moves by itself, `turn` (a quaternion) about its root and bent (`living`); `husk`: its arcs alone, the heart gone out of them.
   */
  pose(s, p) {
    const { door = 0, spin = 0, out = [], husk = false } = s;
    p.body.rotation.z = spin;
    p.body.visible = !husk;
    for (let i = 0; i < N; i++) {
      const { at, turn } = stands(i, s), a = p[`arc${i}`];
      a.visible = !out.includes(i);
      a.position.fromArray(at); a.quaternion.copy(turn);
      poseArc(p, i, s);
    }
    for (let j = 0; j < PETALS; j++) { const u = clamp(door * 1.12 - (j % 2) * 0.1); p[`petal${j}`].rotation.y = u * 1.72; p[`petal${j}`].position.x = -4.2 * u; }
    p.heart.position.set(NEST[0] * door, NEST[1] * door, mix(19, NEST[2], door));
    p.heart.rotation.y = door * Math.PI / 2;
    p.heart.scale.setScalar(mix(1, 0.42, door));
  },
};
/** What is left when the ring is gone: the throat in armour it has grown for itself, the door thrown wide behind it, the heart bare on three arms. */
export const HEART_BARE = {
  name: 'the heart', allow: [{ kind: 'cuts', part: 'collar', into: 'body', why: 'its coat grows out of the throat' }, ...Array.from({ length: PETALS }, (_, j) => [['cuts', `petal${j}`, 'body'], ['cuts', 'arms', `petal${j}`], ['cuts', 'collar', `petal${j}`], ['carried', `petal${j}`]].map(([kind, part, into]) => ({ kind, part, into, why: 'a petal\'s root turns in the throat, and stands in the coat once it is grown' }))).flat()], origin: true, unit: 10, radius: 45, paints: BLOOM, travel: { grown: [0, 1] },
  pieces: { body: { draw: throat }, ...petals(), arms: { draw: arms, on: 'body' }, collar: { draw: collar, on: 'body' }, heart: { draw: heart, paints: HEART, on: 'arms' } },
  /** `grown`: 0 as the door stood, 1 its petals thrown wide, grown out into long blades, and its armour grown; `spin`. */
  pose({ grown = 1, spin = 0 }, p) {
    p.body.rotation.z = spin;
    p.collar.scale.setScalar(mix(0.86, 1, grown));
    p.heart.scale.setScalar(mix(1, 1.45, grown));
    for (let j = 0; j < PETALS; j++) { p[`petal${j}`].rotation.y = 1.5 + grown * 1.22; p[`petal${j}`].scale.set(mix(1, 1.6, grown), mix(1, 0.62, grown), 1.15); p[`petal${j}`].position.x = mix(-4.2, 12, grown); }
  },
};
/** The arc of the Compact's great ship loose of the ring, drawn about its own middle, its bow to +y: awake. */
export const LOOSE = { name: 'loose arc', allow: meant(2, 0), origin: true, unit: 10, radius: 40, paints: BLOOM, pieces: arcPieces(2, R, 0), 
  /** `wreck`: 0 whole, 1 her hull torn out of its sheath and the plates off it. */
  pose({ wreck = 0 }, p) {
    poseArc(p, 2, { wake: 1, unfold: 0.45 }, 0);
    if (!wreck) return;
    const u = 1 - (1 - wreck) ** 2; p.root0.position.y += 26 * u; p.root0.position.x += 9 * u; p.root0.rotation.x += 0.5 * u; p.root0.rotation.z += 0.35 * u; p.gun0.position.z -= 34 * u; p.gun0.rotation.y = 2 * u;
    for (let m = 0; m < HOODS; m++) { const h = p[`hood0${m}`]; h.position.x += (m % 2 ? 1 : -1) * (14 + 7 * m) * u; h.position.y += (hash(m, 3) - 0.3) * 44 * u; h.rotation.x += 2.2 * u * (hash(m, 5) - 0.5); h.rotation.z += 2.6 * u * (hash(m, 7) - 0.5); }
  } };
/** Arc `i` loose of the ring as `LOOSE` is, whole and still: a great piece of the wreck. */
export const pieceOf = (i) => ({ name: `piece ${i}`, origin: true, unit: 10, radius: 40, paints: BLOOM, pieces: arcPieces(i, R, i), pose(_, p) { poseArc(p, i, { wake: 1, unfold: 0.3 }); } });
const FORE = new THREE.Vector3(0, 0, 1), about = (a) => new THREE.Quaternion().setFromAxisAngle(FORE, a), ROOTED = about(HORNED.d * DEG);
/** Where the horn of arc `i` is `q` along from its root, in the arc's own frame. */
export const hornAt = (i, s, q) => { const { turn, ...lash } = s.lash?.[i] ?? {}; return new THREE.Vector3(...placeOn(living(lash), q)).applyQuaternion(turn ? new THREE.Quaternion(...turn) : about(-swung(i, s))).applyQuaternion(ROOTED).add(new THREE.Vector3(...on(HORNED.d * DEG, HORNED.r, HORNED.z))).toArray(); };
/** The `turn` of arc `i`'s horn that sets it off along `way` with its outer edge to `out` (across it), both in the ring's own frame. */
export const hornTurn = (i, s, way, out) => { const X = new THREE.Vector3(...out), Y = new THREE.Vector3(...way), W = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y))); return stands(i, s).turn.clone().multiply(ROOTED).invert().multiply(W).toArray(); };
/** The `turn` it has when it does nothing. */
export const hornRest = (i, s) => about(-swung(i, s)).toArray();
/** Where the point of arc `i`'s bow or horn is, in the arc's own frame, as in state `s`; `short` of it: a place back along it. */
export const bowPoint = (i, s, short = 0) => {
  const held = HELD[HOLDS[i]]; if (!held) return hornAt(i, s, HORN + 6 - short);
  const root = SHIP, [u, v, w] = [3, (held.root + 45) * held.s - short, -2], a = root.d * DEG - swung(i, s), [x, y, z] = on(root.d * DEG, root.r + slid(i, s), root.z);
  return [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v, z + w];
};
/** Where the great guns of arc `i`'s warship stand, in the arc's own frame. */
export const shipGun = (i, s) => { const q = bowPoint(i, s, 20); return [q[0] + UP[0] * 9, q[1], q[2] + UP[2] * 9]; };
