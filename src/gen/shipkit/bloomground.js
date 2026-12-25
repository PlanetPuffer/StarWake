// The Bloom on the ground, drawn into the kit (kit.js): grown, but on bone, armour, ribs and sinew, as the Ovarch and
// the Hive-ark are (docs/superpowers/specs/2026-12-25-ground-defences-design.md). The spitter, the hive (broad and tall),
// the egg sac and the crawler (plain and laden), each with its moving parts; and a nest's spore pod and bone spire.
// Units are each creature's drawing's (the pod's and the spire's the world's), y up from the ground, -z ahead.
import { Quaternion, Euler, Vector3 } from 'three';
import { TAU, block, loft, ngon, stack, stand } from './groundparts.js';
import { at, beam, curve, hash, leaf, shell } from './growparts.js';
const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const each = (n, off, f) => { for (let i = 0; i < n; i++) f(((i + off) / n) * TAU, i); };
const shift = (line, x, z) => line.map(([a, b]) => [a + x, b + z]);
/**
 * A limb of bone that grips the ground, from the body at `from` to its tip at `to` (both [radius, height]) round angle
 * `a`, `w` thick: it stands up in a knee, swells at each joint and drives its tip in, so it reads as bone that has grown
 * there and not as a pale line across the ground.
 */
function rootbone(k, a, [r0, y0], [r1, y1], w) {
  const span = r1 - r0, knee = Math.max(y0, w) + w * 0.9, side = [Math.cos(a), 0, Math.sin(a)];
  beam(k, curve([at(a, r0, y0), at(a, r0 + span * 0.36, knee), at(a + 0.05, r0 + span * 0.7, w * 0.62), at(a + 0.08, r1 - span * 0.04, w * 0.55), at(a + 0.08, r1, y1)]), [[w * 0.9], [w * 1.45], [w * 0.62], [w * 1.05], [w * 0.22]], { n: 6, side, paint: (b, j) => (b >= 2 && b < 5 ? 'patch' : 'body'), ends: [null, 'dark'] });
  beam(k, curve([at(a, r0, y0 + w * 0.5), at(a, r0 + span * 0.2, knee + w * 0.15), at(a + 0.04, r0 + span * 0.5, knee * 0.75)]), [[w * 0.3], [w * 0.42], [w * 0.1]], { side, paint: 'flesh', ends: [null, null] }); // the sinew over its knee
}
/** `n` of them, from `r0` out to `r1`, leaving the body at `h`. */
const claws = (k, n, r0, r1, h, w, off = 0.5, tip = -0.35) => each(n, off, (a) => rootbone(k, a, [r0, h * 0.86], [r1, tip], w));

// ---------- the spitter ----------

const NECK = 3.0;
function spitterFoot(k) {
  stack(k, [[-0.5, ngon(8, 1.6)], [0.22, ngon(8, 1.35)], [0.62, ngon(8, 0.8)]], { paint: 'accent', ends: [null, 'accent'] });
  claws(k, 4, 0.55, 1.95, 0.85, 0.52);
  each(4, 0, (a) => beam(k, [at(a, 0.6, 0.6), at(a, 1.2, 0.34), at(a, 1.62, -0.1)], [[0.2], [0.13], [0.06]], { paint: 'flesh', ends: [null, null] }));
  // The neck: sinew inside a stack of collars that lap downward, a spur of bone behind each.
  stack(k, [[0.5, ngon(7, 0.52)], [2.6, ngon(7, 0.4)]], { paint: (b, j) => (j % 2 ? 'flesh' : 'accent'), ends: [null, null] });
  [[0.78, 0.86], [1.34, 0.78], [1.9, 0.7]].forEach(([y, r], i) => {
    stack(k, [[y, shift(ngon(8, r), 0, 0.03)], [y + 0.12, shift(ngon(8, r), 0, 0.03)], [y + 0.5, ngon(8, r * 0.62)]], { paint: (b, j) => (b ? (j === 3 || j === 4 ? 'patch' : 'body') : 'metal'), ends: ['dark', null] });
    beam(k, [[0, y + 0.3, r * 0.7], [0, y + 0.42, r + 0.2], [0, y + 0.3, r + 0.42 - i * 0.06]], [[0.2, 0.26], [0.13, 0.16], [0.04]], { paint: 'patch', side: [1, 0, 0], ends: [null, null] });
  });
}
function spitterYoke(k) {
  stack(k, [[2.36, ngon(8, 0.6)], [2.52, ngon(8, 0.66)], [2.66, ngon(8, 0.5)]], { paint: (b) => (b ? 'body' : 'metal'), ends: ['dark', 'dark'] });
  for (const s of [1, -1]) beam(k, curve([[s * 0.4, 2.45, 0.1], [s * 0.78, 2.6, 0.06], [s * 0.84, 3.05, 0], [s * 0.7, 3.42, 0.1]]), [[0.34, 0.2], [0.44, 0.2], [0.42, 0.18], [0.12, 0.1]], { side: [0, 0, 1], paint: 'body' });
}
function spitterBody(k) {
  // The breech: plum flesh under a saddle of three plates, the throat out of its front.
  loft(k, [[-0.95, ngon(8, 0.44)], [-0.5, ngon(8, 0.58)], [0.55, ngon(8, 0.6)], [0.95, ngon(8, 0.42)]], { paint: (b, j) => (j % 2 ? 'accent' : 'flesh'), ends: ['dark', 'dark'] });
  for (const [z, l, r] of [[-0.98, 0.72, 0.6], [-0.4, 0.74, 0.72], [0.2, 0.8, 0.74]]) shell(k, [0, 0.5, 1].map((t) => Array.from({ length: 5 }, (_, j) => { const a = (-1.35 + (j / 4) * 2.7), q = r * (1 - 0.18 * t); return [Math.sin(a) * q, Math.cos(a) * q, z + t * l]; })), [0, -0.3, z + l / 2], 0.09, { paint: (i, j) => (j === 1 || j === 2 ? 'body' : 'accent') });
  // The cage that holds the acid behind it: four ribs that meet in a spur.
  each(4, 0.5, (a) => { const p = (r, z) => [Math.sin(a) * r, Math.cos(a) * r, z]; beam(k, curve([p(0.54, 0.4), p(0.9, 0.85), p(0.92, 1.4), p(0.5, 2.0)]), [[0.42, 0.18], [0.42, 0.18], [0.28, 0.14], [0.05]], { paint: 'body', ends: [null, 'dark'] }); });
  // The gullet that runs out between the jaws, lit from inside as the gob comes up it.
  loft(k, [[-1.95, ngon(8, 0.2)], [-1.6, ngon(8, 0.3)], [-0.9, ngon(8, 0.33)]], { paint: (b, j) => (b ? (j % 2 ? 'fire' : 'flesh') : 'fire'), ends: ['fire', null] });
}
const acid = (k) => { loft(k, [[0, ngon(10, 0.42)], [0.25, ngon(10, 0.66)], [0.7, ngon(10, 0.74)], [1.15, ngon(10, 0.54)], [1.42, ngon(10, 0.2)]], { paint: 'lamp', ends: [null, 'flesh'] }); each(5, 0, (a) => { const p = (r, z) => [Math.sin(a) * r, Math.cos(a) * r, z]; beam(k, [p(0.44, 0), p(0.7, 0.26), p(0.78, 0.7), p(0.58, 1.16), p(0.16, 1.45)], [[0.16, 0.1], [0.1, 0.08], [0.08, 0.07], [0.07, 0.06], [0.1, 0.08]], { paint: 'flesh', ends: [null, null] }); }); };
/** One of three long jaws that make its muzzle: a trough of bone, keeled, hooked at the tip, its lining the throat's. */
function jaw(k) {
  const row = (z, r, w, y = 0) => Array.from({ length: 5 }, (_, j) => { const a = -w + (j / 4) * 2 * w; return [Math.sin(a) * r, Math.cos(a) * r + y, z]; });
  shell(k, [row(0.05, 0.5, 0.94), row(-0.75, 0.5, 0.9), row(-1.6, 0.42, 0.78), row(-2.3, 0.22, 0.5, 0.02)], [0, 0, -0.9], 0.09, { paint: (i, j) => (j === 1 || j === 2 ? 'body' : 'patch'), inner: 'flesh' });
  beam(k, [[0, 0.5, -0.1], [0, 0.6, -0.9], [0, 0.46, -1.9], [0, 0.08, -2.65]], [[0.14, 0.18], [0.15, 0.22], [0.12, 0.17], [0.04]], { side: [1, 0, 0], paint: 'metal', ends: ['dark', null] });
}
// ---------- the hive, broad and tall ----------

/** A throat the spores leave by, `h` high, `d` out at angle `a`, leaning by `lean`: ribbed flesh, hooks of bone round a dark mouth with the light far down it. */
function chimney(k, a, d, h, r, lean) {
  stand(k, at(a, d, 0), [-lean * Math.cos(a), 0, -lean * Math.sin(a)], () => {
    const n = 8;
    stack(k, [[1.2, ngon(n, r * 1.05)], [h * 0.6, ngon(n, r * 0.74)], [h - 0.1, ngon(n, r * 0.84)], [h, ngon(n, r * 0.62)]], { paint: (b, j) => (b === 2 ? 'dark' : j % 2 ? 'flesh' : 'accent'), ends: [null, null], turned: true });
    stack(k, [[h, ngon(n, r * 0.62)], [h - 0.35, ngon(n, r * 0.5)], [h - 0.6, ngon(n, r * 0.3)]], { paint: (b) => (b ? 'vein' : 'dark'), ends: [null, 'vein'], turned: true });
    for (const q of [0.46, 0.64, 0.82]) stack(k, [[h * q, ngon(n, r * (1.16 - q * 0.22))], [h * q + 0.09, ngon(n, r * (1.16 - q * 0.22))], [h * q + 0.24, ngon(n, r * 0.8)]], { paint: (b) => (b ? 'body' : 'metal'), ends: ['dark', null] });
    each(4, 0.5, (b) => beam(k, curve([at(b, r * 0.92, h * 0.78), at(b, r * 1.12, h - 0.06), at(b, r * 0.86, h + 0.34), at(b, r * 0.4, h + 0.56)]), [[0.34, 0.16], [0.36, 0.17], [0.26, 0.13], [0.06]], { paint: 'body', ends: ['dark', null] }));
  });
}
function hiveFoot(k) {
  stack(k, [[-0.6, ngon(12, 2.75)], [0.16, ngon(12, 2.55)], [0.4, ngon(12, 2.2)]], { paint: 'accent', ends: [null, 'dark'] });
  each(12, 0, (a) => beam(k, curve([at(a, 2.42, 0.1), at(a, 2.46, 0.66), at(a, 2.14, 1.2), at(a, 1.66, 1.75)], 2), [[0.24, 0.26], [0.22, 0.22], [0.18, 0.18], [0.14, 0.14]], { paint: 'body', ends: [null, null] })); // ribs all round, the brood's light between them
  stack(k, [[0.36, ngon(12, 2.02)], [1.2, ngon(12, 1.9)], [1.75, ngon(12, 1.5)]], { paint: (b, j) => (hash(j, 3) > 0.25 ? 'vein' : 'flesh'), ends: [null, null] });
  claws(k, 3, 2.1, 3.0, 0.62, 0.34, 0.17);
}
/** The carapace, that lifts off the light as it swells. */
function hiveShell(k) {
  // Six plates that lap one over the next round the shoulders, each keeled, and what hangs down inside them.
  each(6, 0.5, (a, i) => { leaf(k, a, [[2.56 - 0.04 * (i % 2), 1.0, 0.56], [2.36, 1.42, 0.55], [1.86, 1.95, 0.55], [1.1, 2.3, 0.5]], 0.13, { paint: (r) => (r === 0 ? 'accent' : 'body') }, 3); beam(k, curve([at(a, 2.5, 1.14), at(a, 2.36, 1.62), at(a, 1.5, 2.3)]), [[0.1, 0.16], [0.16, 0.24], [0.08, 0.1]], { paint: 'patch', ends: ['dark', 'dark'] }); beam(k, [at(a, 2.3, 1.6), at(a, 1.75, 0.8)], [[0.2], [0.14]], { paint: 'flesh', ends: [null, 'dark'] }); }); // (and the sinew each plate stays joined by as it lifts)
}
function hiveLungs(k) {
  stack(k, [[1.3, ngon(9, 1.7)], [2.3, ngon(9, 1.42)], [2.7, ngon(9, 0.7)]], { paint: (b, j) => (j % 3 === 1 && b === 0 ? 'vein' : j % 2 ? 'flesh' : 'accent'), ends: [null, 'accent'] });
  chimney(k, 0, 0, 4.2, 0.86, 0);
  each(4, 0.5, (a, i) => chimney(k, a, 0.98, 2.95 + 0.3 * (i % 2), 0.56, 0.42));
}
/** It leans out over the ground as a trunk does, its mouth turned forward. */
const bent = (draw) => (k) => k.turned(([x, y, z]) => { const h = Math.max(0, y); return [x, y + z * 0.1 * h * 0.62, z - 0.05 * h * h * 0.62]; }, () => draw(k));
function stalkFoot(k) {
  stack(k, [[-0.7, ngon(9, 2.2)], [0.3, ngon(9, 1.8)], [1.1, ngon(9, 1.0)]], { paint: 'accent', ends: [null, 'accent'] });
  // Five buttresses climb it from their own claws, and lean in to hold the throat.
  each(5, 0.5, (a) => beam(k, curve([at(a, 2.35, -0.4), at(a, 2.15, 0.75), at(a, 1.25, 1.75), at(a, 0.86, 3.4), at(a, 0.84, 4.9)]), [[0.2, 0.3], [0.44, 0.5], [0.34, 0.42], [0.22, 0.26], [0.1, 0.12]], { paint: (b, j) => (b < 5 ? 'body' : 'patch'), ends: [null, 'dark'] }));
}
function stalkThroat(k) {
  stack(k, [[0.6, ngon(10, 1.0)], [2.2, ngon(10, 0.78)], [4.0, ngon(10, 0.58)], [5.7, ngon(10, 0.5)]], { paint: (b, j) => (j % 2 ? (hash(j, b) > 0.3 ? 'vein' : 'flesh') : 'accent'), ends: [null, null] });
  for (const [y, r] of [[2.0, 1.0], [3.3, 0.84], [4.5, 0.78]]) stack(k, [[y, ngon(10, r)], [y + 0.1, ngon(10, r)], [y + 0.34, ngon(10, r * 0.78)]], { paint: (b) => (b ? 'body' : 'metal'), ends: ['dark', 'dark'] });
  stack(k, [[5.4, ngon(10, 0.62)], [6.1, ngon(10, 0.74)], [6.6, ngon(10, 1.2)], [6.72, ngon(10, 1.22)], [6.7, ngon(10, 0.98)], [6.3, ngon(10, 0.72)], [5.95, ngon(10, 0.4)]], { paint: (b) => ['body', 'body', 'patch', 'patch', 'dark', 'vein'][b], ends: ['dark', 'vein'], turned: true });
  each(5, 0.5, (a) => beam(k, curve([at(a, 0.64, 5.7), at(a, 1.34, 6.4), at(a, 1.24, 7.1), at(a, 0.72, 7.5)]), [[0.36, 0.2], [0.42, 0.2], [0.26, 0.15], [0.05]], { paint: 'body', ends: [null, null] })); // the crown of hooks at its lip
}
/** What it is about to send, a bulge of light that climbs the throat. */
const gulp = (k) => { stack(k, [[-0.95, ngon(9, 0.5)], [-0.45, ngon(9, 0.95)], [0.25, ngon(9, 0.98)], [0.9, ngon(9, 0.5)]], { paint: (b, j) => ((b + j) % 4 ? 'vein' : 'flesh'), ends: [null, null] }); };
// ---------- the egg sac ----------

function clutchFoot(k) {
  stack(k, [[-0.5, ngon(10, 2.9)], [0.14, ngon(10, 2.7)], [0.42, ngon(10, 1.7)]], { paint: 'accent', ends: [null, 'accent'] });
  // Five eggs still shut, each in a cup of bone, a seam of light where its lid will part.
  each(5, 0.5, (a, i) => {
    const h = 1.75 + 0.5 * hash(i, 1), r = 0.62 + 0.1 * hash(i, 2), [x, , z] = at(a, 2.05, 0), o = (q) => shift(ngon(7, q), x, z);
    stack(k, [[0.1, o(r * 0.8)], [0.7, o(r)], [h * 0.68, o(r * 0.92)]], { paint: (b, j) => (b ? (j % 2 ? 'vein' : 'flesh') : 'accent'), ends: [null, null] });
    stack(k, [[h * 0.68, o(r * 0.92)], [h * 0.86, o(r * 0.6)], [h * 0.96, o(r * 0.16)]], { paint: 'vein', ends: [null, 'vein'] });
    for (let j = 0; j < 3; j++) { const b = a + (j / 3) * TAU, e = (q, y) => { const p = at(b, q, y); return [p[0] + x, y, p[2] + z]; }; beam(k, curve([e(r * 1.08, -0.1), e(r * 1.2, 0.6), e(r * 1.04, h * 0.7), e(r * 0.3, h * 1.12)]), [[r * 0.9, 0.14], [r * 1.25, 0.14], [r * 1.05, 0.13], [0.08, 0.08]], { paint: (b) => (b % 2 ? 'patch' : 'body'), ends: [null, null] }); }
    beam(k, curve([at(a, 1.5, 0.5), at(a + 0.1, 1.15, 0.85), at(a, 0.8, 0.6)]), [[0.2], [0.16], [0.2]], { n: 5, paint: 'flesh', ends: [null, null] });
  });
  claws(k, 5, 1.9, 3.1, 0.55, 0.3, 0);
}
/** What is about to come out: a brood in its water, dark veins over the light. */
const yolk = (k) => { const rows = [[0, 0.8], [0.8, 1.12], [1.9, 1.08], [2.8, 0.66], [3.2, 0.2]]; stack(k, rows.map(([y, r]) => [y, ngon(9, r)]), { paint: 'vein', ends: [null, 'vein'] }); each(6, 0.2, (a, i) => beam(k, rows.map(([y, r], j) => at(a + 0.16 * Math.sin(i * 2 + j * 1.7), r + 0.02, y)), [[0.26, 0.12], [0.12, 0.08], [0.09, 0.07], [0.07, 0.06], [0.05, 0.05]], { paint: 'flesh', ends: [null, null] })); };
/** One of the four leaves that shut over it: broad, keeled, hooked at the tip. */
function sepal(k) {
  const row = (y, r, w) => Array.from({ length: 5 }, (_, j) => { const a = -w + (j / 4) * 2 * w; return [Math.sin(a) * r, y, 1.15 - Math.cos(a) * r]; });
  shell(k, [row(0, 1.18, 0.72), row(1.0, 1.42, 0.74), row(2.1, 1.3, 0.72), row(3.1, 0.8, 0.62), row(3.75, 0.24, 0.4)], [0, 1.7, 1.15], 0.12, { paint: (i, j) => (j === 1 || j === 2 ? 'body' : 'patch'), inner: 'flesh' });
  beam(k, [[0, 0.1, -0.06], [0, 1.1, -0.36], [0, 2.3, -0.2], [0, 3.4, 0.5], [0, 4.1, 1.0]], [[0.22, 0.2], [0.2, 0.22], [0.16, 0.2], [0.12, 0.14], [0.04]], { side: [1, 0, 0], paint: 'metal', ends: [null, null] });
}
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
// ---------- the pod and the spire, in the world's units ----------

/** A pod that goes up when it is hit: acid under a skin that has split its shell, thorns out of it on every side. */
function pod(k) {
  const lean = (y) => 0.05 * y, o = (y, r, n = 9) => shift(ngon(n, r), lean(y) * 1.5, 0), skin = [[0.4, 1.9], [1.9, 2.75], [3.6, 2.95], [5.2, 2.2], [6.3, 1.1], [6.9, 0.3]];
  stack(k, [[0, ngon(8, 2.8)], [0.5, ngon(8, 2.6)], [1.2, ngon(8, 1.8)]], { paint: 'accent', ends: [null, null] });
  stack(k, skin.map(([y, r]) => [y, o(y, r)]), { paint: (b, j) => (b > 2 && hash(b, j) > 0.55 ? 'flesh' : 'lamp'), ends: [null, 'flesh'] });
  each(7, 0.2, (a, i) => beam(k, skin.map(([y, r], j) => { const p = at(a + 0.2 * Math.sin(i * 2.1 + j * 1.9), r + 0.05, y); return [p[0] + lean(y) * 1.5, p[1], p[2]]; }), [[0.7, 0.4], [0.44, 0.24], [0.3, 0.2], [0.34, 0.2], [0.3, 0.2], [0.2, 0.2]], { paint: 'flesh', ends: [null, null] }));
  // The shell it has split: four broken plates of unlike height, a thorn standing off each.
  [[0.3, 4.6], [1.75, 3.3], [3.3, 5.2], [4.75, 3.7]].forEach(([a, h]) => { leaf(k, a, [[3.0, 0.05, 0.6], [3.4, 1.2, 0.62], [3.5, h * 0.62, 0.46], [3.1, h, 0.07]], 0.3, { paint: (r) => (r ? 'body' : 'accent') }); beam(k, curve([at(a, 3.3, h * 0.3), at(a, 3.9, h * 0.5), at(a, 4.5, h * 0.95)]), [[0.8, 0.6], [0.5, 0.4], [0.1]], { paint: 'metal', ends: [null, null] }); });
  for (const [a, y, r] of [[1.0, 4.4, 2.6], [2.5, 4.9, 2.3], [4.1, 4.5, 2.6], [5.5, 5.3, 2.1], [0.1, 6.2, 1.1]]) { const p = at(a, r - 0.3, y - 0.3), q = at(a, r + 1.3, y + 1.3); beam(k, [p, q].map((v) => [v[0] + lean(y) * 1.5, v[1], v[2]]), [[0.5, 0.5], [0.06]], { paint: 'metal', ends: [null, null] }); }
}
/** A spire: a dead giant's spine stood on end, waisted bones on dark discs, their long spurs hanging down its outer side; it curves as today's does. */
function spire(k) {
  const mid = (y) => 1.5 * (y / 40) ** 2, wide = (y) => 4 - (2.8 * y) / 40, o = (y, q, n = 8) => shift(ngon(n, wide(y) * q), mid(y), 0);
  claws(k, 5, 2.4, 4.9, 3.4, 1.5, 0.5, 0.6); // (their tips on the ground, not in it: the sim's structures stop there)
  let y = 0;
  for (let i = 0; i < 9; i++) {
    const h = 5.9 - i * 0.42, w = wide(y), m = mid(y + h * 0.6);
    stack(k, [[Math.max(0, y - 0.3), o(y, 0.72)], [y + h * 0.14, o(y, 0.72)]], { paint: 'flesh', ends: [null, null] });
    stack(k, [[y + h * 0.12, o(y, 0.94)], [y + h * 0.28, o(y, 0.9)], [y + h * 0.6, o(y + h / 2, 0.62)], [y + h * 0.84, o(y + h, 0.86)], [y + h * 0.96, o(y + h, 0.84)]], { paint: (b) => (b === 0 || b === 3 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
    beam(k, curve([[m - w * 0.4, y + h * 0.72, 0], [m - w * 1.05, y + h * 0.62, 0], [m - w * (1.72 - i * 0.05), y + h * 0.02, 0]]), [[w * 0.62, w * 0.34], [w * 0.5, w * 0.3], [0.2, 0.2]], { side: [0, 1, 0], paint: (b) => (b < 2 ? 'body' : 'metal'), ends: [null, null] });
    if (i % 2 === 0) for (const s of [1, -1]) beam(k, [[m, y + h * 0.7, s * w * 0.4], [m + w * 0.2, y + h * 0.78, s * w * 1.02], [m + w * 0.35, y + h * 1.12, s * w * 1.3]], [[w * 0.4], [w * 0.28], [0.12]], { side: [1, 0, 0], paint: 'metal', ends: [null, null] });
    y += h * 0.97;
  }
  beam(k, curve([[mid(y - 1), y - 1, 0], [mid(y) + 0.3, y + (40 - y) * 0.5, 0], [0.7, 40, 0]]), [[1.7, 1.7], [1.0, 1.0], [0.15]], { paint: 'body', ends: [null, null] });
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

const breathOf = (s, rate) => 0.5 + 0.5 * Math.sin((s.time ?? 0) * rate);

function spitter(k) {
  spitterFoot(k);
  const gun = (s) => s.turrets[0], open = (s) => ease(Math.max(s.charge ?? 0, gun(s).kick));
  piece(k, [0, 0, 0], (s) => ({ turn: [0, gun(s).yaw, 0] }), () => {
    spitterYoke(k);
    piece(k, [0, NECK, 0], (s) => ({ turn: [gun(s).pitch, 0, 0], slide: [0, 0, 0.25 * gun(s).kick] }), () => {
      spitterBody(k);
      piece(k, [0, 0.12, 0.62], (s) => {
        const q = 1 + 0.03 * breathOf(s, 1.9) + 0.1 * (s.charge ?? 0) - 0.2 * gun(s).kick;
        return { size: [q, q, 1 + 0.06 * (s.charge ?? 0)] };
      }, () => acid(k));
      for (let i = 0; i < 3; i++) {
        const stood = [0, 0, (i / 3) * TAU];
        piece(k, [0, 0, -0.86], (s) => ({ turn: turnOf([0.05 + 0.03 * breathOf(s, 1.9) + 0.62 * open(s), 0, 0], stood) }), () => jaw(k), stood);
      }
    });
  });
}

/** What a hive or a sac does as it sends its young: breathing, swelling to `o` (0 to 1) as it comes due. */
const swell = (s) => ({ b: breathOf(s, 1.4), o: ease(s.charge ?? 0) });
const sac = (s, wider = 0.08) => { const { b, o } = swell(s), q = 1 + 0.025 * b + wider * o; return [q, 1 + 0.02 * b, q]; };

function hive(k) {
  hiveFoot(k);
  // It swells little, and mostly in its light: what is drawn must stay where a shot can meet it.
  piece(k, [0, 0, 0], (s) => ({ slide: [0, 0.03 * Math.sin((s.time ?? 0) * 1.4) + 0.02 * swell(s).o, 0] }), () => hiveShell(k));
  piece(k, [0, 0, 0], (s) => ({ size: sac(s, 0.04), slide: [0, 0.03 * swell(s).o, 0] }), () => hiveLungs(k));
}

function tallhive(k) {
  bent(stalkFoot)(k);
  piece(k, [0, 0, 0], (s) => ({ size: sac(s) }), () => bent(stalkThroat)(k));
  piece(k, [0, 0, 0], (s) => {
    const { o } = swell(s), y = 1.4 + 3.9 * o, q = 0.62 + 0.5 * Math.sin(Math.min(1, o * 1.15) * 2.6), turn = -0.062 * y;
    const c = Math.cos(turn), n = Math.sin(turn), z = -0.031 * y * y;
    return { size: [q, q, q], turn: [turn, 0, 0], slide: [0, y * c + z * n, z * c - y * n] }; // its place, told in its own turned axes
  }, () => gulp(k));
}

function eggsac(k) {
  clutchFoot(k);
  piece(k, [0, 0.4, 0], (s) => ({ size: sac(s) }), () => yolk(k));
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * TAU, stood = [0, -a, 0];
    const open = (s) => CLUTCH_REST + 0.015 * Math.sin((s.time ?? 0) * 1.4) + (0.5 + 0.07 * (i % 2)) * swell(s).o;
    piece(k, at(a, 1.15, 0.42), (s) => ({ turn: turnOf([-open(s), 0, 0], stood) }), () => sepal(k), stood);
  }
}
const CLUTCH_REST = 0.3; // its leaves stand this far open at rest, so its light shows from far off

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

/** How brightly a creature's brood light (`vein`), its acid (`lamp`) and its throat (`fire`) burn at `charge`, `time` on. */
const hiveLights = (charge, time, rest = 1) => ({ vein: (0.66 + 0.16 * breathOf({ time }, 1.4)) * rest + 1.9 * ease(charge), lamp: 0.7, fire: 0.3 });
const crawlerLights = (charge, time) => ({ vein: 0.75 + 0.3 * Math.sin(time * 1.7), lamp: 0.9, fire: 0.3 });
const SAC_GLOW = 3.8; // an egg sac's light burns at rest this much over a hive's, to be noticed from afar
const creature = (foot, reach, draw, lights, more = {}) => ({ foot, reach, rest: 0, guns: [], draw, lights, bloom: true, ...more });

/**
 * Every creature, as ground.js GROUND holds a defence: its drawing's `foot` and `reach`, its `guns` and `hinge`, its
 * `draw` and its `lights`. `bloom`: it wears the Bloom's paint, whoever holds the ground.
 */
export const CREATURES = Object.freeze({
  spitter: creature(1.45, 4.654, spitter, (charge, time) => {
    const b = breathOf({ time }, 1.9);
    return { vein: 0.8, lamp: 0.5 + 0.14 * b + 0.7 * charge, fire: 0.42 + 0.1 * b + 2.2 * charge * charge };
  }, { rest: 0.66, hinge: [0, NECK, 0], guns: [[0, NECK, -1.95]] }),
  hive: creature(1.0, 3.3, hive, hiveLights),
  tallhive: creature(1.8, 5.408, tallhive, hiveLights),
  eggsac: creature(0.6, 3.956, eggsac, (charge, time) => hiveLights(charge, time, SAC_GLOW)),
  crawler: creature(0.8, 4.575, crawler(false), crawlerLights),
  laden: creature(0.8, 4.575, crawler(true), crawlerLights),
});

/** A nest's structures, drawn in the world's units (works.js). */
export const NESTLINGS = Object.freeze({ pod, spire });
