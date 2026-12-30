// The satellite over Cairn (docs/superpowers/specs/2026-12-28-satellite-design.md): "the Lantern", which grows upright round one lit core, as Cairn's own tower stands. I a
// dish, two sails and a berth; II four gun arms in a cross; III a ring round it with four berths; IV four keeps on the ring and the great gun hung under it. Each is one
// geometry in the ship kit; broken, its top level is in pieces and its lights are out. Up +y is away from the planet, its front -z; `unit` the world's units to one of its own.
import { inOneGo } from '../../core/steps.js';
import { DEFENCE_PAINTS } from '../palettes.js';
import { TAU, beam, block, pipe, plate, run, solid } from './groundparts.js';
import { createKit } from './kit.js';
import { restState } from './motion.js';
import { BERTH_SIZE } from '../satplan.js';
import { band, berth, createRig, dish, drum, emitter, greatGun, pane, polar, rack, sail, tiles, turret } from './satparts.js';

const quarter = (i, off = 0.5) => ((i + off) / 4) * TAU;

/** The core: keel, plated waist, the lit room round it and the roof; `s` how stout. */
function core(r, s, { top = 2.4, keel = -3.6 } = {}) {
  const { k } = r;
  drum(r, [[keel, 0.55 * s], [keel + 0.9, 0.95 * s], [-1.7, 1.25 * s], [-1.1, 1.9 * s], [0.55, 2.0 * s], [0.95, 1.95 * s], [1.45, 1.9 * s], [2.0, 1.35 * s], [top, 1.1 * s]], { lit: [5], accent: (b, i) => b === 3 && i % 2 === 0, salt: s });
  for (let i = 0; i < 4; i++) { // its four legs, up its waist from the keel
    const a = quarter(i), side = [Math.cos(a), 0, Math.sin(a)];
    beam(k, [polar(a, 1.1 * s, keel + 1.0), polar(a, 1.9 * s, -1.6), polar(a, 2.12 * s, 0.3)], [[0.42, 0.4], [0.55, 0.5], [0.4, 0.3]], { paint: 'patch', side });
    if (k.fine) r.stand(polar(a, 2.2 * s, -0.5), [0, -a, 0], () => block(k, [0.2, 0.5, 0.18], [0, -0.25, 0], { paint: 'lamp' }));
  }
  if (!k.fine) return;
  band(k, 0.75, 1.96 * s, 0.22, 0.12, { paint: 'metal' });
  band(k, keel + 0.95, 0.96 * s, 0.26, 0.1);
  band(k, -1.72, 1.24 * s, 0.24, 0.1, { paint: 'accent' });
  for (let i = 0; i < 4; i++) { // the jets it holds its place by, and pipes down its waist
    const a = quarter(i, 0), b = a + 0.22;
    r.stand(polar(a, 0.98 * s, keel + 0.5), [0, -a, 0], () => { block(k, [0.5, 0.42, 0.36], [0, -0.2, 0], { paint: 'dark' }); for (const e of [-1, 1]) pipe(k, [e * 0.2, 0, 0], [e * 0.44, 0, 0], 0.09, { r1: 0.15, n: 6, paint: 'metal', cap: 'soot' }); });
    run(k, [polar(b, 1.12 * s, -1.9), polar(b, 1.88 * s, -1.05), polar(b, 1.92 * s, 0.6)], 0.09, { paint: 'metal' });
  }
  pipe(k, [0, keel + 0.05, 0], [0, keel - 0.5, 0], 0.3 * s, { r1: 0.2 * s, n: 8, paint: 'dark', cap: 'lamp' });
}
/** The mast from the roof to the dish. */
function mast(r, y0, y1, q) {
  const { k } = r;
  drum(r, [[y0, q], [y0 + (y1 - y0) * 0.45, q * 0.82], [y0 + (y1 - y0) * 0.55, q], [y1, q * 0.8]], { n: 6, nu: 1 });
  if (k.fine) for (const e of [-1, 1]) { const x = e * q * 0.94; run(k, [[x, y0 + 0.1, q * 0.5], [x, y1 - 0.12, q * 0.5]], 0.07, { paint: 'metal' }); }
}
/** Two whips and a lamp over the roof. */
const aerials = (r, y, q, tall) => { if (r.k.fine) for (const [a, h] of [[2.4, 1], [3.9, 0.7]]) { const at = (d) => polar(a, q, y + d); pipe(r.k, at(-0.2), at(tall * h), 0.07, { r1: 0.03, n: 5, paint: 'metal' }); block(r.k, [0.14, 0.14, 0.14], at(tall * h - 0.04), { paint: 'lamp' }); } };
/** Its two sails, `x` out and `y` up, raised by `up`; `leaves`: what a wreck has left of the right one and the left. */
const sails = (r, y, x, long, wide, up, leaves = [3, 3]) => [0, Math.PI].forEach((yaw, i) => r.stand([0, y, 0], [0, yaw, 0], () => sail(r, [x, 0, 0], [i ? 0.5 : -0.5, 0, up], long, wide, { leaves: leaves[i] })));

/** The four arms, each `q` out, a coloured collar round each; `guns`: a gun house at its end, for those of them that a wreck still has. */
function arms(r, q, y, s, { guns = [], whole = [0, 1, 2, 3] } = {}) {
  const { k } = r;
  for (let i = 0; i < 4; i++) {
    const a = quarter(i), side = [Math.cos(a), 0, Math.sin(a)], long = whole.includes(i) ? q : q * 0.62;
    const spar = beam(k, [polar(a, 1.5, y), polar(a, long, y)], [[1.25, 1.5], [0.95, 0.85]], { paint: 'body', side, ends: ['dark', 'soot'] });
    for (const j of k.fine ? [0, 1, 2, 3] : []) tiles(r, spar.face(0, j), 1, Math.round(q / 2.4), { salt: i * 7 + j, rise: 0.05 });
    if (whole.includes(i)) beam(k, [polar(a, 1.6, y - 1.5), polar(a, q * 0.85, y - 0.3)], [[0.4, 0.4], [0.36, 0.36]], { paint: 'dark', side });
    for (const t of [0.45, 0.7]) if (q * t < long - 0.4) r.stand(polar(a, q * t, y), [0, -a, 0], () => block(k, [1.5 - t * 0.4, 1.35 - t * 0.5, 0.5], [0, -(1.35 - t * 0.5) / 2, 0], { paint: 'accent' }));
    if (!guns.includes(i)) continue;
    r.stand(polar(a, q + 0.5, y), [0, -a, 0], () => {
      drum(r, [[-1.0 * s, 0.8 * s], [-0.5 * s, 1.35 * s], [0.45 * s, 1.35 * s], [0.75 * s, 1.1 * s]], { nu: 1, salt: i });
      if (k.fine) for (const e of [-1, 1]) r.stand([e * 1.32 * s, 0, 0], [0, 0, 0], () => block(k, [0.12, 0.2, 0.5], [0, -0.1, 0], { paint: 'lamp' }));
    });
    turret(r, i, polar(a, q + 0.5, y + 0.72 * s), [0, -a, 0], s);
  }
}

/** The ring, `q` round to its middle, or the stretch of it from `from` to `to` (of its 32 pieces): armour outside, lit rooms inside. */
function ring(r, q, y, { w = 1.7, h = 2.1, from = 0, to = 32 } = {}) {
  const { k } = r, N = 32, n = to - from;
  const profile = [[q - w / 2, -h * 0.3], [q - w * 0.2, -h / 2], [q + w * 0.25, -h / 2], [q + w / 2, -h * 0.2], [q + w / 2, h * 0.2], [q + w * 0.25, h / 2], [q - w * 0.2, h / 2], [q - w / 2, h * 0.3]];
  const s = solid(k, Array.from({ length: n + 1 }, (_, i) => profile.map(([d, up]) => polar(((from + i) / N) * TAU, d, y + up))), { paint: (b, j) => (j === 7 ? 'dark' : 'body'), ends: n < N ? ['soot', 'soot'] : [null, null] });
  for (let i = 0; i < n; i++) {
    const at = i + from;
    if (!r.broken || at % 5) plate(k, s.face(i, 3), [0.06, 0.94], [0.04, 0.96], { rise: 0.14, paint: at % 4 < 2 ? 'accent' : r.broken ? 'soot' : 'patch' });
    if (k.fine) for (const j of [2, 4, 5, 1]) tiles(r, s.face(i, j), 1, 1, { salt: at * 1.7 + j });
    if (k.fine && at % 4 === 1) plate(k, s.face(i, 3), [0.3, 0.7], [0.42, 0.58], { rise: 0.2, paint: 'lamp' });
    if (at % 2) for (const u of [0.15, 0.6]) pane(k, s.face(i, 7), [0.3, 0.6], [u, u + 0.24], 'lamp');
    else if (k.fine) plate(k, s.face(i, 7), [0.1, 0.9], [0.1, 0.9], { rise: 0.06, paint: 'metal' });
  }
}
const SHUTS = 0.3; // radians its jaws shut in, on the small ships they hold
/** The four berths a ring holds, let into its rim; `held`: those a wreck still has. */
const rimBerths = (r, level, q, y, held = [0, 1, 2, 3]) => { for (const i of held) { const a = quarter(i, 0); berth(r, i, polar(a, q + 0.4, y), [0, -a, 0], 1.6, BERTH_SIZE[level - 1], { shuts: SHUTS }); } };
/** Racks of missiles either side of each berth. */
const racks = (r, q, y, s, off, held = [0, 1, 2, 3]) => { for (const i of held) for (const d of [-off, off]) { const a = quarter(i, 0) + d; rack(r, polar(a, q, y), [0, -a, 0], s, 3); } };

/** A keep on the ring at angle `a`: stepped, its lit room under a gun, a smaller gun under its foot. */
function keep(r, i, q, y) {
  const { k } = r, a = quarter(i);
  r.stand(polar(a, q, y), [0, -a, 0], () => {
    drum(r, [[-2.6, 0.9], [-1.7, 1.75], [1.4, 1.85], [1.75, 1.45], [3.05, 1.35], [3.45, 1.15]], { lit: [3], nu: 1, tile: 1.05, salt: a * 7, accent: (b) => b === 1 });
    if (k.fine) { band(k, 1.42, 1.82, 0.26, 0.14, { paint: 'metal' }); band(k, -1.66, 1.72, 0.24, 0.1); for (const e of [-1, 1]) pipe(k, [e * 1.2, 1.6, 0.9], [e * 1.2, 4.4, 0.9], 0.07, { n: 5, paint: 'metal', cap: 'lamp' }); }
    turret(r, i, [0, 3.35, 0], [0, 0, 0], 1.25);
    turret(r, 4 + i, [0, -2.55, 0], [0, 0, Math.PI], 0.8, { up: 0.2, lifts: false });
  });
}

/** Pieces adrift about the wreck of each level, slabs of its plate: [at, turn, size]. */
export const ADRIFT = [
  [[[6.2, 1.1, -0.6], [0.6, 0.3, 0.8], 1], [[7.8, 0.4, 0.9], [1.4, 0.9, 0.2], 0.7], [[1.6, 6.4, -1.8], [0.3, 1.2, 0.5], 0.8]],
  [[[5.2, 0.3, 4.4], [0.6, 0.3, 0.8], 1.3], [[-5.4, -1.2, -4.6], [1.4, 0.9, 0.2], 1.1], [[-3.6, 5.6, -1.8], [0.3, 1.2, 0.5], 0.8], [[6.3, 1.4, 5.6], [2.1, 0.1, 0.5], 0.7]],
  [[[12.2, -0.6, 1.4], [0.6, 0.3, 0.8], 1.6], [[7.9, -1.2, 6.2], [1.4, 0.9, 0.2], 1.9], [[11.4, 1.5, 4.6], [0.3, 1.2, 0.5], 1.1], [[6.2, 5.8, -1.8], [2.1, 0.1, 0.5], 1], [[10.2, -2.2, 0.6], [0.9, 2.1, 0.1], 0.8]],
  [[[14, -0.4, 1.6], [0.6, 0.3, 0.8], 2], [[9.4, -1.6, 7.2], [1.4, 0.9, 0.2], 2.2], [[13.2, 1.5, 5.6], [0.3, 1.2, 0.5], 1.3], [[7.2, 7.8, -1.8], [2.1, 0.1, 0.5], 1.1], [[2.4, -14.5, -6.6], [0.9, 2.1, 0.1], 1.6], [[-1.6, -17.2, -8.4], [1.9, 0.6, 0.9], 1.1]],
];
const adrift = (r, list) => list.forEach(([at, turn, s], i) => r.stand(at, turn, () => { const b = solid(r.k, [[-0.2, 1], [0.2, 0.75]].map(([y, q]) => [[-0.8, -0.5], [0.7, -0.6], [0.85, 0.5], [-0.6, 0.6]].map(([x, z]) => [x * q * s, y * s, z * q * s])), { paint: i % 3 ? 'body' : 'accent', ends: ['patch', 'soot'] }); plate(r.k, b.face(0, 0), [0.2, 0.8], [0.2, 0.8], { rise: 0.05 * s, paint: 'soot' }); }));
const LOOKS_UP = -0.62;

function* one(r) {
  const { broken } = r;
  core(r, 1);
  yield;
  mast(r, 2.2, 3.5, 0.6);
  yield;
  dish(r, [0, 4.1, 0], broken ? [-1.05, 0.9, 0.35] : [LOOKS_UP, 0.35, 0], 2.6, { lost: broken ? [1, 2, 3, 7] : [] });
  yield;
  for (const e of [1, -1]) pipe(r.k, [e * 1.6, 0, 0], [e * 2.5, 0, 0], 0.42, { paint: 'dark', n: 8, ends: [true, true] });
  sails(r, 0, 2.7, 6.2, 3.5, 0, broken ? [1, 2] : undefined);
  yield;
  aerials(r, 2.0, 0.95, 2.2);
  berth(r, 0, [0, -2.1, -0.6], [0, 0, 0], 2.2, BERTH_SIZE[0], { jaws: broken ? [1] : undefined, shuts: SHUTS });
  yield;
  if (broken) adrift(r, ADRIFT[0]);
}
function* two(r) {
  const { broken } = r, left = broken ? [0, 2] : [0, 1, 2, 3];
  core(r, 1.25, { top: 2.6, keel: -4.2 });
  yield;
  mast(r, 2.4, 4.5, 0.8);
  yield;
  dish(r, [0, 5.1, 0], broken ? [-1.05, 0.9, 0.35] : [LOOKS_UP, 0.35, 0], 2.7, { lost: broken ? [1, 2, 3, 7] : [] });
  yield;
  arms(r, 4.9, -0.2, 1, { guns: left, whole: left });
  yield;
  sails(r, 3.4, 0.9, 6.6, 3.2, 0.42, broken ? [3, 1] : undefined);
  yield;
  aerials(r, 2.2, 1.2, 2.6);
  for (const [i, z, yaw] of [[0, -1, 0], [1, 1, Math.PI]]) berth(r, i, [0, -2.7, z * 0.8], [0, yaw, 0], 2.6, BERTH_SIZE[1], { jaws: broken && i ? [-1] : undefined, shuts: SHUTS });
  for (const a of [0, Math.PI]) { emitter(r, polar(a, 2.3, 0), [-Math.PI / 2, -a, 0], 0.8); yield; }
  if (broken) adrift(r, ADRIFT[1]);
}
function* three(r) {
  const { broken } = r;
  core(r, 1.45, { top: 3.0, keel: -4.8 });
  yield;
  mast(r, 2.8, 5.9, 0.95);
  yield;
  dish(r, [0, 6.6, 0], broken ? [-1.05, 0.9, 0.35] : [LOOKS_UP, 0.35, 0], 3.1, { lost: broken ? [1, 2, 3, 7] : [] });
  yield;
  arms(r, 8.2, -0.2, 1, { whole: broken ? [0, 2, 3] : undefined });
  yield;
  if (broken) ring(r, 9, -0.2, { from: 15, to: 41 }); else ring(r, 9, -0.2);
  yield;
  for (let i = 0; i < 4; i++) { if (!broken || i !== 1) turret(r, i, polar(quarter(i), 9, 0.85), [0, -quarter(i), 0], 1.15); yield; }
  racks(r, 9, 0.8, 0.95, 0.36, broken ? [0, 3] : undefined);
  yield;
  rimBerths(r, 3, 9, -0.2, broken ? [0, 2, 3] : undefined);
  yield;
  sails(r, 4.2, 1.0, 7.6, 3.4, 0.4, broken ? [1, 3] : undefined);
  yield;
  aerials(r, 2.5, 1.5, 3.0);
  for (const a of [0, Math.PI]) { emitter(r, polar(a, 2.68, 0), [-Math.PI / 2, -a, 0], 1); yield; }
  if (broken) adrift(r, ADRIFT[2]);
}
function* four(r) {
  const { broken } = r, left = broken ? [0, 2, 3] : [0, 1, 2, 3];
  core(r, 1.8, { top: 3.4, keel: -4.4 });
  yield;
  drum(r, [[3.2, 1.9], [3.8, 2.35], [5.2, 2.35], [5.7, 1.7], [7.4, 1.2]], { lit: [2], salt: 3 });
  yield;
  if (r.k.fine) { band(r.k, 3.8, 2.33, 0.24, 0.14, { paint: 'accent' }); band(r.k, 5.24, 2.31, 0.24, 0.14, { paint: 'metal' }); }
  dish(r, [0, 8.2, 0], broken ? [-1.05, 0.9, 0.35] : [LOOKS_UP, 0.35, 0], 3.4, { lost: broken ? [1, 2, 3, 7] : [] });
  yield;
  arms(r, 9.6, -0.2, 1.2, { whole: left });
  yield;
  ring(r, 10.6, -0.2, { w: 2.1, h: 2.7, ...(broken && { from: 15, to: 41 }) });
  yield;
  for (const i of left) { keep(r, i, 10.6, 0); yield; }
  racks(r, 10.6, 1.1, 1.05, 0.33, broken ? [0, 3] : undefined);
  yield;
  rimBerths(r, 4, 10.8, -0.2, broken ? [0, 2, 3] : undefined);
  yield;
  sails(r, 6.2, 1.2, 8.6, 3.8, 0.24, broken ? [1, 3] : undefined);
  yield;
  aerials(r, 5.4, 1.9, 3.4);
  for (const a of [0, Math.PI]) { emitter(r, polar(a, 3.32, 0), [-Math.PI / 2, -a, 0], 1.2); yield; }
  greatGun(r, [0, -4.8, 0], 15, 1.05, { snapped: broken });
  yield;
  if (broken) adrift(r, ADRIFT[3]);
}

const DRAW = [one, two, three, four];
/** A wreck's lights are out. */
const DARK = Object.freeze({ lamp: 'soot', fire: 'soot', heat: 'dark', glass: 'dark' });
/** Level `level` (1 to 4) drawn into kit `k`, whole or `broken`, a part of it a step. */
function* drawn(k, level, broken) {
  const parts = DRAW[level - 1](createRig(k, { broken }));
  let done = false;
  const next = () => { done = parts.next().done; };
  while (!done) {
    if (broken) k.repainted(DARK, next); else next();
    yield;
  }
}
/** …and all of it at once. */
export const drawSatellite = (k, level, broken = false) => inOneGo(drawn(k, level, broken));
/** How high the lit heart of each stands (its own units: gen/satplan.js SAT_UNIT). */
export const HEART = 1.2;
/** Cairn's stone, black and crimson, its sails' blue glass and its warm light. */
export const SAT_PAINTS = Object.freeze({ ...DEFENCE_PAINTS.base, body: 0xefe6da, glass: 0x27466e, lamp: 0xffe0b0, heat: 0x6a4a44 });

/**
 * What moves on it, at rest: `dish` how far that has turned; `fold` its sails, 0 out to 1 folded; `jaw0` to `jaw3` each berth's, 0 open to 1 shut; `guns` { yaw, pitch, kick } each (those on its arms, ring or keeps, then
 * those under the keeps, which only turn); the great gun's yoke `greatTurn`, `greatAim` 0 level to a quarter turn straight down, `greatKick`.
 */
export const satState = () => ({ ...restState(), dish: 0, fold: 0, jaw0: 0, jaw1: 0, jaw2: 0, jaw3: 0, greatTurn: 0.55, greatAim: 0.75, greatKick: 0, guns: Array.from({ length: 8 }, () => ({ yaw: 0, pitch: 0, kick: 0 })) });

const kept = new Map();
/** Its shape, `{ geometry, parts }`, made once and kept: level `level`, whole or `broken`, `fine` or the plain drawing for far off. In steps, a part of it each: the longest some 28 ms at IV, the plain drawing's 7. */
export function* satelliteShape(level, broken = false, fine = true) {
  const key = `${level}${broken}${fine}`;
  if (!kept.has(key)) {
    const k = createKit({ fine });
    yield* drawn(k, level, broken);
    const geometry = yield* k.finishSteps();
    kept.set(key, { geometry, parts: k.parts });
  }
  return kept.get(key);
}
