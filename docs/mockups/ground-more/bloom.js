// The Bloom on the ground, redrawn: grown, but on bone, armour, ribs and sinew, as the Ovarch and the Hive-ark are. In
// the units of today's own plans (src/gen/shipplan.js), the pod and the spire in the world's; -z is ahead, y up from
// the ground. `pose(state, parts)` moves one and gives back its lights: { glow: the brood's, lamp: the acid's }.
import { TAU, ngon, stack, loft, stand, block } from '../ground-look/parts.js';
import { at, beam, curve, hash, leaf, shell } from './grow.js';

const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const each = (n, off, f) => { for (let i = 0; i < n; i++) f(((i + off) / n) * TAU, i); };
const shift = (line, x, z) => line.map(([a, b]) => [a + x, b + z]);
/** Clawed roots that grip the ground: `n` of them out from `r0` to `r1`, up to `h`. */
const claws = (k, n, r0, r1, h, w, off = 0.5, paint = (b, j) => (b < 3 ? 'body' : 'patch')) => each(n, off, (a) => beam(k, curve([at(a, r0, h * 0.86), at(a, (r0 * 1.3 + r1) / 2.3, h), at(a + 0.05, r1 * 0.94, h * 0.42), at(a + 0.08, r1, -0.35)]), [[w, w * 0.8], [w * 1.05, w * 0.8], [w * 0.75, w * 0.6], [w * 0.2, w * 0.2]], { paint, ends: ['dark', null] }));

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
const spitter = {
  name: 'Spitter', foot: 0.5, rest: 0.66,
  pieces: {
    base: { draw: spitterFoot }, turn: { draw: spitterYoke }, lift: { draw: spitterBody, on: 'turn', at: [0, NECK, 0] }, acid: { draw: acid, on: 'lift', at: [0, 0.12, 0.62] },
    ...Object.fromEntries([0, 1, 2].map((i) => [`jaw${i}`, { draw: jaw, on: 'lift', at: [0, 0, -0.86], stood: [0, 0, (i / 3) * TAU] }])),
  },
  /** `yaw`, `pitch`; `open` 0 to 1 its jaws; `charge` the acid's light; `kick` as it spits. */
  pose({ yaw = 0, pitch = 0.66, open = 0, charge = 0, kick = 0, time = 0 }, p) {
    const breath = 0.5 + 0.5 * Math.sin(time * 1.9);
    p.turn.rotation.y = yaw; p.lift.rotation.x = pitch; p.lift.position.z = kick * 0.25;
    for (let i = 0; i < 3; i++) p[`jaw${i}`].rotation.x = 0.05 + 0.03 * breath + 0.62 * ease(open);
    const q = 1 + 0.03 * breath + 0.16 * charge - 0.2 * kick; p.acid.scale.set(q, q, 1 + 0.06 * charge);
    return { glow: 0.8, lamp: 0.5 + 0.14 * breath + 0.7 * charge, fire: 0.42 + 0.1 * breath + 2.2 * charge * charge };
  },
};

// ---------- the hive, broad and tall ----------

/** A throat the spores leave by, `h` high, `d` out at angle `a`, leaning by `lean`: ribbed flesh, hooks of bone round a dark mouth with the light far down it. */
function chimney(k, a, d, h, r, lean) {
  stand(k, at(a, d, 0), [-lean * Math.cos(a), 0, -lean * Math.sin(a)], () => {
    const n = 8;
    stack(k, [[1.2, ngon(n, r * 1.05)], [h * 0.6, ngon(n, r * 0.74)], [h - 0.1, ngon(n, r * 0.84)], [h, ngon(n, r * 0.62)]], { paint: (b, j) => (b === 2 ? 'dark' : j % 2 ? 'flesh' : 'accent'), ends: [null, null] });
    stack(k, [[h, ngon(n, r * 0.62)], [h - 0.35, ngon(n, r * 0.5)], [h - 0.6, ngon(n, r * 0.3)]], { paint: (b) => (b ? 'vein' : 'dark'), ends: [null, 'vein'] });
    for (const q of [0.46, 0.64, 0.82]) stack(k, [[h * q, ngon(n, r * (1.16 - q * 0.22))], [h * q + 0.09, ngon(n, r * (1.16 - q * 0.22))], [h * q + 0.24, ngon(n, r * 0.8)]], { paint: (b) => (b ? 'body' : 'metal'), ends: ['dark', null] });
    each(4, 0.5, (b) => beam(k, curve([at(b, r * 0.92, h * 0.78), at(b, r * 1.12, h - 0.06), at(b, r * 0.86, h + 0.34), at(b, r * 0.4, h + 0.56)]), [[0.34, 0.16], [0.36, 0.17], [0.26, 0.13], [0.06]], { paint: 'body', ends: ['dark', null] }));
  });
}
function hiveFoot(k) {
  stack(k, [[-0.6, ngon(12, 2.75)], [0.16, ngon(12, 2.55)], [0.4, ngon(12, 2.2)]], { paint: 'accent', ends: [null, 'dark'] });
  each(12, 0, (a) => beam(k, curve([at(a, 2.42, 0.1), at(a, 2.46, 0.66), at(a, 2.14, 1.2), at(a, 1.66, 1.75)], 2), [[0.24, 0.26], [0.22, 0.22], [0.18, 0.18], [0.14, 0.14]], { paint: 'body', ends: [null, null] })); // ribs all round, the brood's light between them
  stack(k, [[0.36, ngon(12, 2.02)], [1.2, ngon(12, 1.9)], [1.75, ngon(12, 1.5)]], { paint: (b, j) => (hash(j, 3) > 0.25 ? 'vein' : 'flesh'), ends: [null, null] });
  each(3, 0.17, (a) => beam(k, curve([at(a, 2.3, 0.4), at(a, 2.8, 0.5), at(a, 2.95, -0.2)]), [[0.5, 0.36], [0.4, 0.3], [0.1]], { paint: 'body', ends: [null, null] }));
}
/** The carapace, that lifts off the light as it swells. */
function hiveShell(k) {
  // Six plates that lap one over the next round the shoulders, each keeled, and what hangs down inside them.
  each(6, 0.5, (a, i) => { leaf(k, a, [[2.56 - 0.04 * (i % 2), 1.0, 0.56], [2.36, 1.42, 0.55], [1.86, 1.95, 0.55], [1.1, 2.3, 0.5]], 0.13, { paint: (r) => (r === 0 ? 'accent' : 'body') }, 3); beam(k, curve([at(a, 2.5, 1.14), at(a, 2.36, 1.62), at(a, 1.5, 2.3)]), [[0.1, 0.16], [0.16, 0.24], [0.08, 0.1]], { paint: 'patch', ends: ['dark', 'dark'] }); });
}
function hiveLungs(k) {
  stack(k, [[1.3, ngon(9, 1.7)], [2.3, ngon(9, 1.42)], [2.7, ngon(9, 0.7)]], { paint: (b, j) => (j % 3 === 1 && b === 0 ? 'vein' : j % 2 ? 'flesh' : 'accent'), ends: [null, 'accent'] });
  chimney(k, 0, 0, 4.2, 0.86, 0);
  each(4, 0.5, (a, i) => chimney(k, a, 0.98, 2.95 + 0.3 * (i % 2), 0.56, 0.42));
}
const swell = ({ send = 0, time = 0 }, part) => { const b = 0.5 + 0.5 * Math.sin(time * 1.4), q = 1 + 0.025 * b + 0.13 * ease(send); part.scale.set(q, 1 + 0.02 * b + 0.06 * ease(send), q); return { glow: 0.66 + 0.16 * b + 1.9 * ease(send), lamp: 0.7 }; };
const hive = { name: 'Hive', design: 'mound', foot: 1.0, pieces: { base: { draw: hiveFoot }, shell: { draw: hiveShell }, lungs: { draw: hiveLungs } }, pose(s, p) { const l = swell(s, p.lungs), o = ease(s.send ?? 0); p.shell.position.y = 0.03 * Math.sin((s.time ?? 0) * 1.4) + 0.34 * o; p.lungs.position.y = 0.3 * o; p.shell.scale.setScalar(1 + 0.05 * o); return l; } };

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
  stack(k, [[5.4, ngon(10, 0.62)], [6.1, ngon(10, 0.74)], [6.6, ngon(10, 1.2)], [6.72, ngon(10, 1.22)], [6.7, ngon(10, 0.98)], [6.3, ngon(10, 0.72)], [5.95, ngon(10, 0.4)]], { paint: (b) => ['body', 'body', 'patch', 'patch', 'dark', 'vein'][b], ends: ['dark', 'vein'] });
  each(5, 0.5, (a) => beam(k, curve([at(a, 0.8, 5.7), at(a, 1.34, 6.4), at(a, 1.24, 7.1), at(a, 0.72, 7.5)]), [[0.36, 0.2], [0.42, 0.2], [0.26, 0.15], [0.05]], { paint: 'body', ends: [null, null] })); // the crown of hooks at its lip
}
/** What it is about to send, a bulge of light that climbs the throat. */
const gulp = (k) => { stack(k, [[-0.95, ngon(9, 0.5)], [-0.45, ngon(9, 0.95)], [0.25, ngon(9, 0.98)], [0.9, ngon(9, 0.5)]], { paint: (b, j) => ((b + j) % 4 ? 'vein' : 'flesh'), ends: [null, null] }); };
const stack2 = {
  name: 'Tall hive', role: 'hive', design: 'spire', foot: 1.8, pieces: { base: { draw: bent(stalkFoot) }, lungs: { draw: bent(stalkThroat) }, gulp: { draw: gulp } },
  pose(s, p) { const l = swell(s, p.lungs), o = ease(s.send ?? 0), y = 1.4 + 4.1 * o, q = 0.62 + 0.5 * Math.sin(Math.min(1, o * 1.15) * 2.6); p.gulp.position.set(0, y, -0.031 * y * y); p.gulp.rotation.x = -0.062 * y; p.gulp.scale.setScalar(q); return l; },
};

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
  each(5, 0, (a) => beam(k, curve([at(a, 2.0, 0.3), at(a, 2.7, 0.42), at(a, 3.05, -0.2)]), [[0.4, 0.3], [0.32, 0.24], [0.08]], { paint: 'body', ends: [null, null] }));
}
/** What is about to come out: a brood in its water, dark veins over the light. */
const yolk = (k) => { const rows = [[0, 0.8], [0.8, 1.12], [1.9, 1.08], [2.8, 0.66], [3.2, 0.2]]; stack(k, rows.map(([y, r]) => [y, ngon(9, r)]), { paint: 'vein', ends: [null, 'vein'] }); each(6, 0.2, (a, i) => beam(k, rows.map(([y, r], j) => at(a + 0.16 * Math.sin(i * 2 + j * 1.7), r + 0.02, y)), [[0.26, 0.12], [0.12, 0.08], [0.09, 0.07], [0.07, 0.06], [0.05, 0.05]], { paint: 'flesh', ends: [null, null] })); };
/** One of the four leaves that shut over it: broad, keeled, hooked at the tip. */
function sepal(k) {
  const row = (y, r, w) => Array.from({ length: 5 }, (_, j) => { const a = -w + (j / 4) * 2 * w; return [Math.sin(a) * r, y, 1.15 - Math.cos(a) * r]; });
  shell(k, [row(0, 1.18, 0.72), row(1.0, 1.42, 0.74), row(2.1, 1.3, 0.72), row(3.1, 0.8, 0.62), row(3.75, 0.24, 0.4)], [0, 1.7, 1.15], 0.12, { paint: (i, j) => (j === 1 || j === 2 ? 'body' : 'patch'), inner: 'flesh' });
  beam(k, [[0, 0.1, -0.06], [0, 1.1, -0.36], [0, 2.3, -0.2], [0, 3.4, 0.5], [0, 4.1, 1.0]], [[0.22, 0.2], [0.2, 0.22], [0.16, 0.2], [0.12, 0.14], [0.04]], { side: [1, 0, 0], paint: 'metal', ends: [null, null] });
}
const eggsac = {
  name: 'Egg sac', foot: 0.6,
  pieces: { base: { draw: clutchFoot }, yolk: { draw: yolk, at: [0, 0.4, 0] }, ...Object.fromEntries([0, 1, 2, 3].map((i) => [`leaf${i}`, { draw: sepal, at: at(((i + 0.5) / 4) * TAU, 1.15, 0.42), stood: [0, -((i + 0.5) / 4) * TAU, 0] }])) },
  pose(s, p) { const l = swell(s, p.yolk), o = ease(s.send ?? 0); for (let i = 0; i < 4; i++) p[`leaf${i}`].rotation.x = -(0.07 + 0.015 * Math.sin((s.time ?? 0) * 1.4) + (0.5 + 0.07 * (i % 2)) * o); return l; },
};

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
    [-0.2, 1.05, 2.25, 3.35].forEach((z, i) => { for (const s of [1, -1]) beam(k, curve([[s * 1.0, 1.7, z], [s * 1.42, 2.7, z], [s * 1.02, 4.0 - 0.35 * (i === 3 || i === 0), z + 0.15], [s * 0.28, 4.7 - 0.5 * (i === 3 || i === 0), z + 0.4]]), [[0.34, 0.24], [0.36, 0.24], [0.26, 0.18], [0.06]], { side: [0, 0, 1], paint: 'body', ends: [null, null] }); });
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
/** `walk`: how far it has gone (in its own units): three feet stand still on the ground while the other three step. */
const STRIDE = 1.5;
const crawler = (humped) => ({
  name: humped ? 'Crawler, laden' : 'Crawler', role: 'crawler', design: humped ? 'humped' : 'long', foot: 0.8,
  pieces: { body: { draw: crawlerBody(humped) }, ...Object.fromEntries(HIP.flatMap((z, i) => [1, -1].map((s) => [`leg${i}${s > 0 ? 'r' : 'l'}`, { draw: leg, on: 'body', at: [s * 0.86, 1.34, z], stood: [0, s > 0 ? 0 : Math.PI, 0] }]))) },
  pose({ walk = 0, time = 0 }, p) {
    const reach = 1.1;
    HIP.forEach((_, i) => [1, -1].forEach((s) => {
      const u = ((walk / (2 * STRIDE) + (((i + (s > 0 ? 0 : 1)) % 2) ? 0.5 : 0)) % 1 + 1) % 1, stands = u < 0.5, z = stands ? -STRIDE / 2 + 2 * u * STRIDE : STRIDE / 2 - ease((u - 0.5) * 2) * STRIDE, h = stands ? 0 : Math.sin((u - 0.5) * TAU);
      const l = p[`leg${i}${s > 0 ? 'r' : 'l'}`]; l.rotation.set(0, -s * Math.asin((z * 0.62) / reach), 0.42 * h, 'YXZ');
    }));
    p.body.position.y = 0.05 * Math.sin((walk / STRIDE) * TAU); p.body.rotation.z = 0.02 * Math.sin((walk / STRIDE) * Math.PI);
    return { glow: 0.75 + 0.3 * Math.sin(time * 1.7), lamp: 0.9 };
  },
});

// ---------- the pod and the spire, in the world's units ----------

/** A pod that goes up when it is hit: acid under a skin that has split its shell, thorns out of it on every side. */
function pod(k) {
  const lean = (y) => 0.05 * y, o = (y, r, n = 9) => shift(ngon(n, r), lean(y) * 1.5, 0), skin = [[0.4, 1.9], [1.9, 2.75], [3.6, 2.95], [5.2, 2.2], [6.3, 1.1], [6.9, 0.3]];
  stack(k, [[-1, ngon(8, 2.8)], [0.5, ngon(8, 2.6)], [1.2, ngon(8, 1.8)]], { paint: 'accent', ends: [null, null] });
  stack(k, skin.map(([y, r]) => [y, o(y, r)]), { paint: (b, j) => (b > 2 && hash(b, j) > 0.55 ? 'flesh' : 'lamp'), ends: [null, 'flesh'] });
  each(7, 0.2, (a, i) => beam(k, skin.map(([y, r], j) => { const p = at(a + 0.2 * Math.sin(i * 2.1 + j * 1.9), r + 0.05, y); return [p[0] + lean(y) * 1.5, p[1], p[2]]; }), [[0.7, 0.4], [0.44, 0.24], [0.3, 0.2], [0.34, 0.2], [0.3, 0.2], [0.2, 0.2]], { paint: 'flesh', ends: [null, null] }));
  // The shell it has split: four broken plates of unlike height, a thorn standing off each.
  [[0.3, 4.6], [1.75, 3.3], [3.3, 5.2], [4.75, 3.7]].forEach(([a, h]) => { leaf(k, a, [[3.0, -0.8, 0.6], [3.4, 1.2, 0.62], [3.5, h * 0.62, 0.46], [3.1, h, 0.07]], 0.3, { paint: (r) => (r ? 'body' : 'accent') }); beam(k, curve([at(a, 3.3, h * 0.3), at(a, 3.9, h * 0.5), at(a, 4.5, h * 0.95)]), [[0.8, 0.6], [0.5, 0.4], [0.1]], { paint: 'metal', ends: [null, null] }); });
  for (const [a, y, r] of [[1.0, 4.4, 2.6], [2.5, 4.9, 2.3], [4.1, 4.5, 2.6], [5.5, 5.3, 2.1], [0.1, 6.2, 1.1]]) { const p = at(a, r, y), q = at(a, r + 1.3, y + 1.3); beam(k, [p, q].map((v) => [v[0] + lean(y) * 1.5, v[1], v[2]]), [[0.5, 0.5], [0.06]], { paint: 'metal', ends: [null, null] }); }
}
/** A spire: a dead giant's spine stood on end, waisted bones on dark discs, their long spurs hanging down its outer side; it curves as today's does. */
function spire(k) {
  const mid = (y) => 1.5 * (y / 40) ** 2, wide = (y) => 4 - (2.8 * y) / 40, o = (y, q, n = 8) => shift(ngon(n, wide(y) * q), mid(y), 0);
  claws(k, 5, 2.4, 4.9, 3.4, 1.5);
  let y = 0;
  for (let i = 0; i < 9; i++) {
    const h = 5.9 - i * 0.42, w = wide(y), m = mid(y + h * 0.6);
    stack(k, [[y - 0.3, o(y, 0.72)], [y + h * 0.14, o(y, 0.72)]], { paint: 'flesh', ends: [null, null] });
    stack(k, [[y + h * 0.12, o(y, 0.94)], [y + h * 0.28, o(y, 0.9)], [y + h * 0.6, o(y + h / 2, 0.62)], [y + h * 0.84, o(y + h, 0.86)], [y + h * 0.96, o(y + h, 0.84)]], { paint: (b) => (b === 0 || b === 3 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
    beam(k, curve([[m - w * 0.4, y + h * 0.72, 0], [m - w * 1.05, y + h * 0.62, 0], [m - w * (1.72 - i * 0.05), y + h * 0.02, 0]]), [[w * 0.62, w * 0.34], [w * 0.5, w * 0.3], [0.2, 0.2]], { side: [0, 1, 0], paint: (b) => (b < 2 ? 'body' : 'metal'), ends: [null, null] });
    if (i % 2 === 0) for (const s of [1, -1]) beam(k, [[m, y + h * 0.7, s * w * 0.4], [m + w * 0.2, y + h * 0.78, s * w * 1.02], [m + w * 0.35, y + h * 1.12, s * w * 1.3]], [[w * 0.4], [w * 0.28], [0.12]], { side: [1, 0, 0], paint: 'metal', ends: [null, null] });
    y += h * 0.97;
  }
  beam(k, curve([[mid(y - 1), y - 1, 0], [mid(y) + 0.3, y + (40 - y) * 0.5, 0], [0.7, 40, 0]]), [[1.7, 1.7], [1.0, 1.0], [0.15]], { paint: 'body', ends: [null, null] });
}
const still = () => ({ glow: 0.6, lamp: 0.7 });
export const BLOOM = { hive, tallhive: stack2, spitter, eggsac, crawler: crawler(false), laden: crawler(true), pod: { name: 'Spore pod', world: 6, pieces: { all: { draw: pod } }, pose: ({ time = 0 }) => ({ glow: 0.6, lamp: 0.62 + 0.14 * Math.sin(time * 2) }) }, spire: { name: 'Bone spire', world: 14, pieces: { all: { draw: spire } }, pose: still } };
