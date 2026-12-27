// The floating works of a gas giant (render/gasgiant/works.js draws them, gen/shipkit/gasworks.js is their shape): where
// they stand over the sea of cloud, how they sway, and what is flat and what is solid on one. All of it plain data, the sim's as
// much as the view's: a target stands at a seat carried by `worksAt`, and what is solid is `solidsOf` carried the same way.
import { Euler, Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';

/** The world's units to one of a works' own, in which everything below is measured, its middle on its deck. */
export const UNIT = 10;
export const DECK = Object.freeze({ half: [7.5, 6.5], cut: 2.2, thick: 0.7, keel: [2.4, 2.0], deep: 3.0 });
export const CELL = Object.freeze({ at: [9.9, 2.5, 4.35], r: 1.95, half: 4.05 }); // four: this, and it mirrored in x and in z
export const PIPE = Object.freeze({ r: 0.55, to: -40 });
export const PAD = Object.freeze({ at: [0, 0, -9.0], r: 2.1 });
/** The flat, empty rounds on every deck, `r` across the half, for what stands there: a target, a gun (see sim/gasgiant.js). */
export const SEATS = Object.freeze([
  Object.freeze({ at: Object.freeze([4.7, 0, -4.2]), r: 1.35 }),
  Object.freeze({ at: Object.freeze([-4.7, 0, -4.2]), r: 1.35 }),
  Object.freeze({ at: Object.freeze([-4.3, 0, 4.3]), r: 1.35 }),
]);
/**
 * The rack under a works' stern, where its guards hang from a gantry till they ride down (sim/worksguard.js): each `hooks`' guard and the middle
 * of it as it hangs, its nose out from the deck, and how far `down` its rail runs from there.
 */
export const RACK = Object.freeze({
  hooks: Object.freeze([['fork', -3], ['anvil', 0], ['fork', 3]].map(([role, x]) => Object.freeze({ role, at: Object.freeze([x, -1.42, 8.1]) }))),
  gantry: Object.freeze({ half: 4.4, z: [6.3, 9.0], y: [-0.62, -0.12] }), down: 4.6, rail: 7.35,
});
/** The tops there are, one to a works (see gen/shipkit/gasworks.js): a well's derrick, a still's columns, a quay's tower. */
export const TOPS = Object.freeze(['well', 'still', 'quay']);

const Z = new Vector3(0, 0, 1);
/** A box between two corners. */
const box = ([x0, y0, z0], [x1, y1, z1]) => ({ type: 'box', center: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2] });
/** One round (x, z), `hx` by `hz` either way, from `y0` to `y1`. */
export const block = (x, z, hx, hz, y0, y1) => box([x - hx, y0, z - hz], [x + hx, y1, z + hz]);
/** A cylinder from `a` to `b`. */
export const rod = (a, b, radius) => {
  const way = new Vector3(...b).sub(new Vector3(...a));
  return { type: 'cylinder', center: a.map((v, i) => (v + b[i]) / 2), radius, half: way.length() / 2, turn: new Quaternion().setFromUnitVectors(Z, way.normalize()) };
};
export const post = (x, z, r, y0, y1) => rod([x, y0, z], [x, y1, z], r);
const [HW, HL] = DECK.half, { cut: CUT, thick: THICK, deep: DEEP } = DECK;
const FRAME = [
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => rod([x * CELL.at[0], CELL.at[1], z * CELL.at[2] - CELL.half], [x * CELL.at[0], CELL.at[1], z * CELL.at[2] + CELL.half], CELL.r))),
  ...[0, 0.5, 1].map((k) => block(0, 0, HW - CUT * k, HL - CUT * (1 - k), -THICK, 0)), // the deck, its corners cut
  block(0, 0, 6.4, 5.4, -1.2, -THICK), block(0, 0, 5.2, 4.4, -1.8, -1.2), block(0, 0, 3.8, 3.3, -2.4, -1.8), block(0, 0, 2.5, 2.2, -DEEP, -2.4), // its keel
  post(0, 0, 1.4, -DEEP - 0.9, -DEEP), post(0, 0, PIPE.r + 0.2, PIPE.to, -DEEP - 0.9),
  post(PAD.at[0], PAD.at[2], PAD.r, -0.42, 0.06), block(0, -HL - 0.5, 1.1, 1.0, -0.31, 0),
  block(4.7, 3.6, 1.35, 1.5, 0, 1.55), block(4.6, 3.4, 1.2, 1.2, 1.55, 2.58), // the house
  rod([-5.9, -0.1, 1.9], [-6.6, 6.2, 7.6], 0.25), // the flare's stack
  box([-RACK.gantry.half, RACK.gantry.y[0], RACK.gantry.z[0]], [RACK.gantry.half, RACK.gantry.y[1], RACK.gantry.z[1]]),
];
const TOP = {
  well: [
    block(0, 0, 2, 2, 0, 0.45), block(0, 0, 1.6, 1.6, 0.45, 3.4), block(0, 0, 1.25, 1.25, 3.4, 6.6), block(0, 0, 0.85, 0.85, 6.6, 10.95), post(0, 0, 0.15, 10.95, 13.3),
    post(-4.7, -1.3, 1, 0, 2.7), post(-4.7, 1.1, 1, 0, 2.7), block(4.6, 0, 1, 0.95, 0, 1.1),
  ],
  still: [
    block(0, 0, 2.5, 1.8, 0, 0.45), post(-1.3, 0.4, 1.1, 0.45, 9.4), post(1.1, -0.5, 0.9, 0.45, 7.2), post(1.4, 1.2, 0.6, 0.45, 11.2),
    post(-4.8, -1.4, 1.1, 0, 2.6), post(-4.8, 1.3, 1.1, 0, 2.6), block(4.8, 0.2, 0.9, 1.3, 0, 1.25),
  ],
  quay: [
    block(0, 0, 1.75, 1.75, 0, 2.6), block(0, 0, 1.3, 1.3, 2.6, 6), block(0, 0, 2.15, 2.15, 6, 7.62), block(0, 0, 1.7, 1.7, 7.62, 8.1), post(0.6, 0.6, 0.15, 8.1, 12), post(-0.5, -0.3, 0.85, 8.1, 9.3),
    block(-4.7, 0.1, 1.2, 2.5, 0, 0.38), rod([-4.7, 0.9, -2.12], [-4.7, 0.9, 2.32], 0.62), post(2.9, -2.4, 0.24, 0, 3.6), rod([2.9, 3.5, -1.2], [1.4, 4.3, -7.6], 0.25),
  ],
};
/** `solids` in a works' units as sim/boss.js hullOf takes them (`hullOf({ solids })`), in the world's. */
export const hullSolids = (solids) => solids.map((s) => ({
  ...s, center: s.center.map((v) => v * UNIT), ...(s.type === 'box' ? { half: s.half.map((v) => v * UNIT) } : { radius: s.radius * UNIT, half: s.half * UNIT }),
}));
/** What a ship or a shot strikes on a works with top `top`, in world units about the works' middle. */
export const solidsOf = (top) => hullSolids([...FRAME, ...TOP[top]]);

export const APART = [560, 860], UP = [150, 205], NEAR = 330; // from each to the last; the deck over the cloud's level; none this near where you come in
const TURNS = 60; // tries for a place

/** The works of planet `seed`: `[{ x, y, z, yaw, top, phase }]`, `y` over the cloud's level, four of them (three where no fourth fits), 500 to 900 from the next. */
export function planWorks(seed) {
  const r = createRng(seed).fork('gas works'), out = [], start = r.range(0, Math.PI * 2), first = r.int(0, TOPS.length - 1);
  for (let n = 0; n < 4; n++) {
    let at = null;
    for (let k = 0; k < TURNS && !at; k++) {
      const last = out.at(-1), a = last ? r.range(0, Math.PI * 2) : start, d = last ? r.range(...APART) : r.range(420, 520);
      const x = (last?.x ?? 0) + Math.sin(a) * d, z = (last?.z ?? 0) + Math.cos(a) * d;
      if (Math.hypot(x, z) > NEAR && Math.hypot(x, z) < 1150 && out.every((o) => Math.hypot(o.x - x, o.z - z) >= APART[0])) at = { x, z };
    }
    if (!at) break; // no room: one fewer
    out.push({ ...at, y: r.range(...UP), yaw: r.range(0, Math.PI * 2), top: TOPS[(first + n) % TOPS.length], phase: r.range(0, 100) });
  }
  return out;
}

const DEG = Math.PI / 180;
/** How works `w` hangs at `time`: `{ x, y, z, yaw, pitch, roll }`, slow and never the same twice, written into `out`. */
export function worksAt(w, time, out = {}) {
  const t = time + w.phase * 10;
  out.x = w.x + 3.5 * Math.sin(t * 0.11);
  out.z = w.z + 3.5 * Math.sin(t * 0.083 + 2);
  out.y = w.y + 4.5 * Math.sin(t * 0.19 + 1) + 1.5 * Math.sin(t * 0.43);
  out.yaw = w.yaw + 1.2 * DEG * Math.sin(t * 0.07);
  out.pitch = 1.1 * DEG * Math.sin(t * 0.23 + 0.7);
  out.roll = 1.5 * DEG * Math.sin(t * 0.17);
  return out;
}
const _turn = new Euler();
/** The turn of a pose of `worksAt`'s, into `out`: yaw, then pitch, then roll. */
export const turnOf = ({ pitch, yaw, roll }, out) => out.setFromEuler(_turn.set(pitch, yaw, roll, 'YXZ'));
