// The floating works of a gas giant (render/gasgiant/works.js draws them, gen/shipkit/gasworks.js is their shape): where
// they stand over the sea of cloud, how they sway, and what is flat and what is solid on one. All of it plain data, the sim's as
// much as the view's: a target stands at a seat carried by `worksAt`, and what is solid is SOLIDS carried the same way.
import { createRng } from '../core/rng.js';

/** The world's units to one of a works' own, in which everything below is measured, its middle on its deck. */
export const UNIT = 10;
export const DECK = Object.freeze({ half: [7.5, 6.5], cut: 2.2, thick: 0.7, keel: [2.4, 2.0], deep: 3.0 });
export const CELL = Object.freeze({ at: [9.9, 2.5, 4.35], r: 1.95, half: 4.05 }); // four: this, and it mirrored in x and in z
export const PIPE = Object.freeze({ r: 0.55, to: -40 });
export const PAD = Object.freeze({ at: [0, 0, -9.0], r: 2.1 });
/** The flat, empty rounds on every deck, `r` across the half, for what step 14 stands there: a target, a gun. */
export const SEATS = Object.freeze([
  Object.freeze({ at: Object.freeze([4.7, 0, -4.2]), r: 1.35 }),
  Object.freeze({ at: Object.freeze([-4.7, 0, -4.2]), r: 1.35 }),
  Object.freeze({ at: Object.freeze([-4.3, 0, 4.3]), r: 1.35 }),
]);
/** What a ship would strike, as rods with round ends: `{ a, b, r }`. Its deck is a few side by side. */
export const SOLIDS = Object.freeze([
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => ({ a: [x * CELL.at[0], CELL.at[1], z * (CELL.at[2] - CELL.half + CELL.r)], b: [x * CELL.at[0], CELL.at[1], z * (CELL.at[2] + CELL.half - CELL.r)], r: CELL.r }))),
  ...[-5, -2, 1, 4].map((z) => ({ a: [-6.4, -1.0, z + 0.5], b: [6.4, -1.0, z + 0.5], r: 1.5 })),
  { a: [0, -3, 0], b: [0, PIPE.to, 0], r: 0.8 },
  { a: [0, 1, 0], b: [0, 9, 0], r: 1.2 },
].map(Object.freeze));

/** The tops there are, one to a works (see gen/shipkit/gasworks.js): a well's derrick, a still's columns, a quay's tower. */
export const TOPS = Object.freeze(['well', 'still', 'quay']);
export const APART = [560, 860], UP = [150, 205], NEAR = 330; // from each to the last; the deck over the cloud's level; none this near where you come in
const TURNS = 60; // tries for a place

/** The works of planet `seed`: `[{ x, y, z, yaw, top, phase, scale }]`, `y` over the cloud's level, four of them, 500 to 900 from the next. */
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
