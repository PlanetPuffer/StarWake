// The Organ's two guards (docs/superpowers/specs/2026-12-25-organ-design.md, "The guards"), each its child: its armour, its
// trim along the edges, its diamond. THE FORK is light and quick, a tall dart with two tuning-fork prongs; THE ANVIL heavy
// and slow, low and flat under, a turret in its belly. Drawn about twelve units big, facing -z, and flown at GUARD of the
// world's to one of theirs. As they hang in the fort's racks they are far simpler (`racked`). RING are the edges that
// shimmer when its sound passes over one (render/organring.js).
import { part } from '../parts.js';
import { board, crystal, mid, skinned, slabOn, v3 } from './organparts.js';

const { sub } = v3;
const SIDES = [-1, 1];
/** How many of the world's units one drawn unit is. */
export const GUARD = Object.freeze({ fork: 0.64, anvil: 0.575 });

/**
 * A faceted solid through `loops` with a raised plate on every face, inset from its edges so a dark seam runs round it, on
 * some a hatch, vent slats or a lit port; far off, bare. `trim(edge, row)`: a bead of the trim along that edge.
 */
function shell(k, loops, { salt = 0, rise = 0.1, trim = () => false, bare = false } = {}) {
  const plain = bare || !k.fine;
  skinned(k, loops, (j, i) => (plain ? ((salt + i + j * 2) % 5 === 0 ? 'patch' : 'body') : 'dark'), ['patch', 'patch']);
  const inside = mid(loops.flat()), n = loops[0].length;
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < n; j++) {
    const q = [loops[i][j], loops[i][(j + 1) % n], loops[i + 1][(j + 1) % n], loops[i + 1][j]];
    if (trim(j, i)) k.rod(q[0], q[3], 0.13, { seg: 4, paint: 'accent', ends: false });
    const wide = Math.hypot(...sub(mid([q[1], q[2]]), mid([q[0], q[3]]))), high = Math.hypot(...sub(mid([q[2], q[3]]), mid([q[0], q[1]])));
    if (plain || wide < 0.45 || high < 0.45) continue;
    const gu = 0.07 / wide, gv = 0.07 / high, h = (salt + i * 5 + j * 3) % 7, out = sub(mid(q), inside);
    slabOn(k, q, [gu, 1 - gu], [gv, 1 - gv], (salt + i + j * 2) % 5 === 0 ? 'patch' : 'body', rise, out);
    if (wide < 1 || high < 1) continue;
    if (h === 1) { slabOn(k, q, [0.22, 0.6], [0.3, 0.68], 'dark', rise + 0.05, out); slabOn(k, q, [0.26, 0.56], [0.35, 0.63], 'patch', rise + 0.09, out); }
    if (h === 3) for (let s = 0; s < 3; s++) slabOn(k, q, [0.3 + s * 0.15, 0.38 + s * 0.15], [0.3, 0.7], 'soot', rise + 0.03, out);
    if (h === 5) slabOn(k, q, [0.4, 0.6], [0.72, 0.8], 'vein', rise + 0.03, out);
  }
}

/** An engine's nozzle from `at` aft along +z, lit inside. */
function nozzle(k, [x, y, z], r) {
  k.rod([x, y, z], [x, y, z + r * 1.6], r * 0.7, { r1: r, seg: 6, paint: 'dark' });
  k.rod([x, y, z + r * 1.45], [x, y, z + r * 2], r * 0.55, { seg: 6, paint: 'lamp' });
  k.engines.push([x, y, z + r * 2, r * 0.7, r * 0.7, -1]);
}

/** A six-cornered section of the Fork's spindle at height y: its half width, how far its ridge stands before and behind. */
const spindle = (y, w, f, b, z = 0) => [[0, y, z - f], [w, y, z - f * 0.3], [w * 0.8, y, z + b * 0.6], [0, y, z + b], [-w * 0.8, y, z + b * 0.6], [-w, y, z - f * 0.3]];
const SPINDLE = [spindle(-6.4, 0.06, 0.06, 0.06, -0.5), spindle(-3.6, 0.7, 1.0, 0.7, -0.15), spindle(-1.2, 1.35, 1.75, 1.15), spindle(0.5, 1.5, 1.45, 1.25), spindle(1.6, 0.85, 0.8, 0.8)];
/** A section of its prong on side `s`: a blade that leaves the shoulder, stands out, and runs up and a little forward to a point. */
const blade = (s, y, x, w, d, z) => [[s * (x - w), y, z], [s * (x - w * 0.2), y, z - d], [s * (x + w), y, z - d * 0.3], [s * (x + w * 0.4), y, z + d * 0.9], [s * (x - w * 0.6), y, z + d * 0.5]];
const prongOf = (s) => [blade(s, 0.1, 0.9, 0.55, 0.9, 0.2), blade(s, 1.9, 1.75, 0.5, 0.85, 0), blade(s, 4.4, 1.65, 0.36, 0.62, -0.35), blade(s, 6.8, 1.45, 0.26, 0.46, -0.8), blade(s, 8.4, 1.15, 0.03, 0.05, -1.3)];
/** Its swept fins, up and aft, and down and aft: `[root from, root to, tip height, tip out, tip aft]`. */
const FINS = [[0.2, -1.1, 2.5, 3.1, 4.2], [-1.3, -2.4, -4.4, 2.3, 3.4]];
const finOf = (s, [y0, y1, y2, x, z]) => [-0.09, 0.09].map((t) => [[s * 1.05, y0, 0.2 + t], [s * x, y2, z + t], [s * x * 0.93, y2 - (y2 > y1 ? 0.6 : -0.6), z + 0.2 + t], [s * 0.95, y1, 1.0 + t]]);
/** Its two guns' mouths, side by side under its chin. */
export const FORK_GUNS = SIDES.map((s) => [0.17 * s, -2.8, -4.35]);

/** THE FORK: a slim upright spindle drawn to a point below, two long prongs raked forward above it, swept fins aft. */
export function fork(k) {
  shell(k, SPINDLE, { salt: 2, trim: (j) => j === 0 });
  for (const s of SIDES) {
    shell(k, prongOf(s), { salt: 4 + s, rise: 0.07, trim: (j) => j === 0 || j === 2 });
    k.detail(() => { for (const y of [2.8, 3.7, 4.6, 5.5]) k.rod([s * 1.25, y, -0.9 - y * 0.06], [s * 1.25, y, 0.3], 0.09, { seg: 4, paint: 'flesh' }); }); // the reeds on its inner face
    for (const fin of FINS) {
      const [y0, , y2, x, z] = fin;
      skinned(k, finOf(s, fin), (j) => (j === 0 ? 'accent' : 'patch'), ['body', 'body']);
      k.rod([s * 1.0, y0, 0.2], [s * x, y2, z], 0.11, { seg: 4, paint: 'accent', ends: false });
    }
    k.box([0.55, 1.5, 0.8], [s * 1.2, -0.6, 0.9], { paint: 'dark', both: false, cut: 0 });
    for (const y of [-0.1, -1.05]) nozzle(k, [s * 1.2, y, 1.2], 0.36);
  }
  // The emitter between the prongs: a long diamond on a stalk in a light frame.
  k.rod([0, 1.4, 0], [0, 3.1, -0.3], 0.22, { seg: 5, paint: 'metal', ends: false });
  crystal(k, [0, 3.7, -0.5], 0.8, 0.95, 'lamp');
  for (const s of SIDES) {
    for (const [a, b] of [[[0, 2.5, -0.2], [s * 1.05, 3.7, -0.45]], [[s * 1.05, 3.7, -0.45], [0, 5.0, -0.65]]]) k.rod(a, b, 0.1, { seg: 4, paint: 'accent', ends: false });
    k.rod([s * 1.05, 3.7, -0.45], [s * 1.4, 3.7, -0.4], 0.12, { seg: 4, paint: 'metal', ends: false });
  }
  // The eye, and the guns low down under the chin.
  skinned(k, [[[-0.5, 0.55, -1.62], [0.5, 0.55, -1.62], [0.3, 0.1, -1.95], [-0.3, 0.1, -1.95]], [[-0.45, 0.5, -1.2], [0.45, 0.5, -1.2], [0.3, 0.1, -1.3], [-0.3, 0.1, -1.3]]], () => 'dark', ['glass', 'dark']);
  k.rod([-0.3, 0.3, -1.88], [0.3, 0.3, -1.88], 0.09, { seg: 4, paint: 'vein' });
  shell(k, [[[-0.45, -2.4, -1.0], [0.45, -2.4, -1.0], [0.45, -3.2, -1.0], [-0.45, -3.2, -1.0]], [[-0.3, -2.55, -2.3], [0.3, -2.55, -2.3], [0.3, -3.05, -2.3], [-0.3, -3.05, -2.3]]], { salt: 1, rise: 0.05 });
  k.rod([0, -2.8, -0.2], [0, -2.8, -1.1], 0.4, { seg: 5, paint: 'metal', ends: false });
  for (const [x, y, z] of FORK_GUNS) { k.rod([x, y, -2.2], [x, y, -4.2], 0.1, { seg: 5, paint: 'metal', ends: false }); k.rod([x, y, -4.0], [x, y, z], 0.15, { seg: 6, paint: 'dark' }); }
}

/** A section of the Anvil at z: flat under (`w` its half width there), chamfered up to a narrower deck `top` high. */
const wedge = (z, w, top, deck = 0.45) => [[-w * 0.82, -1.1, z], [w * 0.82, -1.1, z], [w, -0.35, z], [w * deck, top, z], [-w * deck, top, z], [-w, -0.35, z]];
/** Its hull, nose to stern: a blunt chisel forward, rising and broadening aft to the engines. */
const HULL = [wedge(-8.4, 0.75, -0.25), wedge(-5.2, 1.75, 0.55), wedge(-1, 2.9, 1.35), wedge(3, 3.7, 2.0), wedge(5.4, 3.5, 1.85, 0.5)];
/** A tine forward off its nose, the Fork's prong laid flat; and a sponson along its after half, pointed forward, squared to the stern. */
const tine = (s) => [[[s * 0.75, -0.8, -6.4], [s * 1.7, -0.7, -5.4], [s * 1.55, 0.05, -5.4], [s * 0.75, 0.0, -6.4]], [[s * 1.05, -0.65, -9.3], [s * 1.3, -0.62, -9.2], [s * 1.28, -0.3, -9.2], [s * 1.05, -0.28, -9.3]]];
const slab = (s, z, x0, x1, y0, y1) => [[s * x0, y0, z], [s * x1, y0 * 0.6, z], [s * x1, y1 * 0.6, z], [s * x0, y1, z]];
const sponson = (s) => [slab(s, -1.6, 2.5, 2.9, -0.7, 0.3), slab(s, 0.8, 3.0, 4.7, -0.9, 0.8), slab(s, 5.8, 3.0, 4.9, -0.9, 0.8)];
/** Its sound fin, thick and raked aft. */
const finAt = (x) => [[x, 1.3, -0.4], [x * 0.5, 3.6, 2.9], [x * 0.5, 3.7, 4.4], [x, 1.6, 3.8]];
/** Its belly turret's axis, where its house hangs from, how far under that its barrels turn up and down, its two muzzles from its axis, and how far they jump back. */
const BELLY = Object.freeze({ at: [0, -1.45, -0.5], hung: 0.72, guns: SIDES.map((s) => [0.72 * s, -0.72, -6.1]), kick: 0.5 });

/** THE ANVIL: a long, thick, flat-bottomed wedge: chisel nose with the Fork's two tines, engines aft, a raked sound fin, and its belly turret. */
export function anvil(k) {
  shell(k, HULL, { salt: 1, rise: 0.13, trim: (j, i) => (j === 2 || j === 5) && i < 4 });
  for (const s of SIDES) {
    shell(k, tine(s), { salt: 5, rise: 0.05, bare: true });
    k.rod([s * 0.9, -0.05, -6.3], [s * 1.16, -0.3, -9.25], 0.11, { seg: 4, paint: 'accent', ends: false });
    shell(k, sponson(s), { salt: 3, rise: 0.11, trim: (j) => j === 2 });
    k.detail(() => { // its flank nozzles, in their housings
      k.box([0.7, 0.8, 0.9], [s * 2.55, -0.2, -2.4], { paint: 'dark', both: false, cut: 0 });
      k.rod([s * 2.5, -0.2, -2.4], [s * 2.85, -0.2, -2.65], 0.3, { r1: 0.4, seg: 6, paint: 'metal' });
      k.rod([s * 4.6, -0.2, 2.2], [s * 5.0, -0.2, 2.2], 0.3, { r1: 0.42, seg: 6, paint: 'metal' });
    });
    nozzle(k, [s * 1.85, 0.25, 5.2], 0.72);
    k.rod([s * 2.3, 1.55, 0.6], [s * 2.5, 1.9, 4.6], 0.3, { seg: 5, paint: 'flesh' });
  }
  nozzle(k, [0, 0.55, 5.3], 0.9);
  // The eye slit across the nose.
  k.box([1.3, 0.3, 0.3], [0, -0.15, -7.35], { paint: 'dark', both: false, cut: 0 });
  k.box([1.0, 0.14, 0.14], [0, -0.1, -7.52], { paint: 'vein', both: false, cut: 0 });
  shell(k, [finAt(-0.45), finAt(0.45)], { salt: 2, rise: 0.06 });
  k.rod([0, 1.3, -0.4], [0, 3.6, 2.9], 0.2, { seg: 4, paint: 'accent', ends: false });
  k.rod([0, 3.6, 2.9], [0, 3.7, 4.4], 0.2, { seg: 4, paint: 'accent' });
  if (k.fine) board(k, [0, 2.45, 0.7], 0.4, { reeds: false });
  else crystal(k, [0, 2.45, 0.2], 0.5, 0.6, 'lamp');
  k.rod([0, -1.0, -0.5], [0, -1.45, -0.5], 1.85, { seg: 8, paint: 'metal' }); // the ring its belly turret turns in
  k.move(BELLY.at, ({ turrets }) => ({ turn: [0, turrets[0].yaw, 0] }), () => {
    k.place(BELLY.at, 1, () => house(k));
    k.move([BELLY.at[0], BELLY.at[1] - BELLY.hung, BELLY.at[2]], ({ turrets }) => ({ turn: [turrets[0].pitch, 0, 0], slide: [0, 0, BELLY.kick * turrets[0].kick] }), () => k.place(BELLY.at, 1, () => barrels(k)));
  }, { far: true });
}

/** Its belly turret, about its own axis: a faceted house, */
function house(k) {
  const ring = (y, r) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, y, Math.sin((i * Math.PI) / 3) * r]);
  shell(k, [ring(0, 1.75), ring(-0.7, 1.7), ring(-1.5, 0.85)], { salt: 3, rise: 0.08, trim: (j, i) => i === 0 });
  crystal(k, [0, -0.7, -1.75], 0.28, 0.5, 'heat');
}
/** and two long heavy barrels toward -z, on an axle through it. */
function barrels(k) {
  k.rod([-1.15, -BELLY.hung, 0], [1.15, -BELLY.hung, 0], 0.3, { seg: 6, paint: 'dark' });
  for (const [x, y, z] of BELLY.guns) {
    k.box([0.75, 0.6, 2.2], [x, y, -0.95], { paint: 'dark', both: false, cut: 0 });
    k.rod([x, y, -1.9], [x, y, -3.3], 0.34, { seg: 6, paint: 'body' });
    k.rod([x, y, -3.2], [x, y, -5.9], 0.22, { seg: 6, paint: 'metal', ends: false });
    k.rod([x, y, -5.6], [x, y, z], 0.34, { seg: 6, paint: 'dark' });
  }
}

const flat = (k, loops, salt) => skinned(k, loops, (j, i) => ((salt + i + j * 2) % 5 === 0 ? 'patch' : 'body'), ['patch', 'patch']);
/** A guard as it hangs in the fort's racks: its outline, its trim and its diamond, unlit but for that, in some 300 triangles. */
export const racked = {
  fork(k) {
    flat(k, SPINDLE, 2);
    for (const s of SIDES) {
      const p = prongOf(s);
      flat(k, [p[0], p[1], p[3], p[4]], 4 + s);
      k.rod(p[0][2], p[1][2], 0.16, { seg: 3, paint: 'accent', ends: false });
      k.rod(p[1][2], p[4][2], 0.16, { seg: 3, paint: 'accent', ends: false });
      for (const fin of FINS) { const [y0, , y2, x, z] = fin; skinned(k, finOf(s, fin), () => 'patch', ['body', 'body']); k.rod([s, y0, 0.2], [s * x, y2, z], 0.13, { seg: 3, paint: 'accent', ends: false }); }
    }
    crystal(k, [0, 3.7, -0.5], 0.8, 0.95, 'lamp');
    for (const [x, y, z] of FORK_GUNS) k.rod([x, y, -1], [x, y, z], 0.13, { seg: 3, paint: 'metal' });
  },
  anvil(k) {
    flat(k, [HULL[0], HULL[2], HULL[3], HULL[4]], 1);
    for (const s of SIDES) {
      flat(k, tine(s), 5);
      flat(k, sponson(s), 3);
      k.rod(HULL[0][s < 0 ? 5 : 2], HULL[2][s < 0 ? 5 : 2], 0.16, { seg: 3, paint: 'accent', ends: false });
    }
    flat(k, [finAt(-0.45), finAt(0.45)], 2);
    crystal(k, [0, 2.45, 0.2], 0.6, 0.7, 'lamp');
    k.rod([0, -1, -0.5], [0, -2.6, -0.5], 1.7, { r1: 0.9, seg: 6, paint: 'patch' });
    for (const [x, y] of BELLY.guns) k.rod([x, y - 1.45, -1.5], [x, y - 1.45, -6.4], 0.3, { seg: 4, paint: 'metal' });
  },
};

const prongs = SIDES.map((s) => [[[s * 1.45, 1.9, -0.85], [s * 2.25, 1.9, -0.25]], [[s * 2.25, 1.9, -0.25], [s * 2.0, 4.4, -0.55]], [[s * 2.0, 4.4, -0.55], [s * 1.18, 8.4, -1.3]], [[s * 1.3, 4.4, -0.95], [s * 1.18, 8.4, -1.3]]]);
/** The edges of each that shimmer as it rings, each from one point to another. */
export const RING = Object.freeze({
  fork: prongs.flat(),
  anvil: [[[0, 1.3, -0.4], [0, 3.6, 2.9]], [[0, 3.6, 2.9], [0, 3.7, 4.4]], ...SIDES.flatMap((s) => [[HULL[0][s < 0 ? 5 : 2], HULL[2][s < 0 ? 5 : 2]], [[s * 4.7, 0.5, 0.8], [s * 4.9, 0.5, 5.8]]])],
});
/** Each as the sim has it, for shipplan.js to finish at `radius` of the world's: `boxes`, about where its hull is. */
const plan = (kind, radius, boxes, engines, more) => () => ({
  design: kind, reach: radius / GUARD[kind], engines, parts: boxes.map(([size, at]) => part('hull', 'box', size, at)), ...more,
});
export const GUARD_RADIUS = Object.freeze({ fork: 5, anvil: 6.5 });
export const forkPlan = plan('fork', GUARD_RADIUS.fork, [[[3, 8, 3], [0, -2.4, 0]], ...SIDES.map((s) => [[1, 8, 1.8], [1.6 * s, 4.2, -0.4]])],
  SIDES.flatMap((s) => [-0.1, -1.05].map((y) => [1.2 * s, y, 1.9, 0.36])), { guns: FORK_GUNS });
export const anvilPlan = plan('anvil', GUARD_RADIUS.anvil, [[[7, 3, 13.8], [0, 0.4, -1.5]], ...SIDES.map((s) => [[2, 1.7, 7.4], [3.9 * s, 0, 2.1]])],
  [[0, 0.55, 7.1, 0.9], ...SIDES.map((s) => [1.85 * s, 0.25, 6.6, 0.72])], {
    guns: BELLY.guns.map((g) => g.map((v, i) => v + BELLY.at[i])),
    pivots: [{ at: [BELLY.at[0], BELLY.at[1] - BELLY.hung, BELLY.at[2]], guns: [0, 1], yaw: null, pitch: [-1.4, 0.12], rate: [1.8, 1.4], kick: BELLY.kick }],
  });
