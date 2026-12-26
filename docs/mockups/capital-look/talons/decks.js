// A. Wing decks: three pairs of broad armoured decks, a pair to each of the ship's sections, over the hull and under it, each
// wider than the one ahead of it and a step further out, swept back to the tips. The bays look out of the slot between upper
// and lower, where the webs that carry each pair hold the shield's emitters. A pair tears loose whole.
import { clutter } from '../parts.js';
import { at, both } from '../places.js';
import { rail, tinyGun } from '../final/works.js';
import { SIDES, mix } from '../shapes.js';
import { beam, body, ports, sub } from './armour.js';
import { BAYS, MOUTH, engine, hull, stand, stern, tower } from './ship.js';

/** A deck through `keys` ([x, lead z, trail z, y, thickness], x rising outward). */
function deck(keys) {
  const at = (x) => { let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]], t = (x - a[0]) / (b[0] - a[0]); return a.map((v, c) => mix(v, b[c], t)); };
  const nose = (t) => t * 1.5, ring = ([x, a, b, y, t]) => [[x, y - t * 0.12, a], [x, y + t / 2, a + nose(t)], [x, y + t / 2, b - t * 0.5], [x, y - t * 0.12, b], [x, y - t / 2, b - t * 0.5], [x, y - t / 2, a + nose(t)]];
  return {
    keys, top: (x, off = 0) => { const q = at(x); return q[3] + q[4] / 2 + off; }, under: (x, off = 0) => { const q = at(x); return q[3] - q[4] / 2 - off; }, lead: (x) => at(x)[1], trail: (x) => at(x)[2],
    /** `hid(p, up)`: where something lies over its upper face (`up`) or its lower one. */
    draw(k, { salt = 0, blue = false, hid = () => false } = {}) {
      const rows = keys.map(ring), last = rows.length - 2;
      body(k, rows, { both: true, salt, ends: [null, { size: [3.4, 1.6], dress: 0, paint: 'patch' }], on(i, j) {
        if (j === 1 || j === 4) return { skip: (p) => hid(p, j === 1), edge: 0.16 };
        return { along: sub(rows[i + 1][j], rows[i][j]), size: [3.6, 2.4], dress: 0, rise: 0.16, paint: j === 0 && blue && i === last ? 'accent' : 'patch', edge: 0.1 };
      } });
    },
  };
}
const OVER = [
  deck([[0, -45, -13, 4.9, 1.9], [3.2, -45, -13, 4.9, 1.9], [11.2, -21.5, -9.5, 5.3, 1.5]]),
  deck([[0, -19.5, 13, 6.5, 1.9], [4.6, -19.5, 13, 6.5, 1.9], [16.6, 1.5, 15.5, 7.4, 1.5]]),
  deck([[0, 5, 36, 8.1, 1.9], [5.6, 5, 36, 8.1, 1.9], [21.9, 23.5, 38, 9.6, 1.4]]),
];
const UNDER = [
  deck([[0, -36, -12, -7.5, 1.7], [3.4, -36, -12, -7.5, 1.7], [9.4, -20, -9, -7.8, 1.4]]),
  deck([[0, -17, 13, -8.9, 1.7], [4.6, -17, 13, -8.9, 1.7], [14.4, 1, 15.5, -9.7, 1.4]]),
  deck([[0, 7, 35, -10.3, 1.7], [5.4, 7, 35, -10.3, 1.7], [18.8, 23, 37, -11.7, 1.3]]),
];
/** Each pair's web: where along the ship, how far out. */
const WEBS = [[-23.6, 8.6], [0, 10.2], [26, 11.4]];

const GUNS = [['fore', [0, OVER[0].top(0, 0.35), -32], [0, 1, 0], 2.1, 0, 0.9], ['waist', [0, OVER[1].top(0, 0.35), -9.6], [0, 1, 0], 2.2, 0, 0.9], ...SIDES.map((s) => [`wing-${s > 0 ? 'r' : 'l'}`, [s * 13.8, OVER[2].top(13.8, 0.7), 24.6], [0, 1, 0], 2.0, 0, 1.2]),
  ['keel-1', [0, UNDER[1].under(0, 0.35), -4.5], [0, -1, 0], 2.1, 0, 0.8], ['keel-2', [0, UNDER[2].under(0, 0.35), 22], [0, -1, 0], 2.1, Math.PI, 0.8]];
export const batteries = GUNS.map(([name, pos, up, u, rest, foot]) => ({ name, at: pos, up, u, rest, foot }));
const on = (list, places, d) => places.map(([i, x, z]) => at('pdturret', [x, d > 0 ? list[i].top(x, 0.1) : list[i].under(x, 0.1), z], [0, d, 0]));
export const parts = [
  ...both([...on(OVER, [[0, 7.4, -20.6], [1, 11.6, 3.4], [1, 6.2, -12], [2, 18.4, 30], [2, 6.8, 31.4]], 1), ...on(UNDER, [[0, 3.6, -28], [0, 6.6, -16], [1, 9.8, 5], [2, 13.4, 27]], -1)]),
  ...BAYS.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH - 3.2), 0, z], [s, 0, 0]))),
  ...[-6.2, 0, 6.2].map((x) => at('engine', [x, 0, 45], [0, 0, 1])),
  ...both(WEBS.map(([z, x]) => at('emitter', [x + 0.2, 0.2, z], [1, 0, 0]))),
  at('firenode', [0, OVER[0].top(0), -23.8], [0, 1, 0]), at('firenode', [0, UNDER[0].under(0), -21.4], [0, -1, 0]), at('firenode', [0, OVER[2].top(0), 32.6], [0, 1, 0]),
];

/** The chin under the foremost deck: a slim raked wedge, its flanks in long plates. */
function chin(k) {
  const S = [[0, 1], [1, 1], [0.96, 0.1], [0.62, -1], [0, -1]], row = (z, w, top, low, rake) => S.map(([x, y]) => { const Y = y > 0 ? top * y : low * y; return [x * w, Y, z + rake * (top - Y)]; });
  const rows = [row(-43.4, 2.5, 4.1, 0.6, 0.9), row(-36, 4.0, 4.1, 4.4, 0.5), row(-29, 5.6, 4.1, 6.7, 0.2), row(-24, 6.2, 4.1, 6.7, 0)];
  body(k, rows, { both: true, salt: 90, ends: [{ size: [3, 2], dress: 0, paint: 'patch' }, false], on: (i, j) => (j === 0 || j === 4 ? null : i === 1 && j === 1 ? { paint: 'accent', dress: 0 } : {}) });
  ports(k, [3.4, 3.1, -38], [5.3, 3.1, -29], [1, 0, -0.2], { salt: 4 }); ports(k, [5.0, 1.0, -33], [6.1, 1.0, -25], [1, 0.2, -0.15], { salt: 7, off: 0.4 });
}
/** The web that carries pair `i`: a raked frame from deck to deck with its emitter's seat on its outer edge, stays to either side. */
function web(k, i) {
  const [z, out] = WEBS[i], inn = 5.0, y0 = UNDER[i].top(out) - 0.4, y1 = OVER[i].under(out) + 0.4, w = (y, x1, d) => [[inn, y, z - d], [x1, y, z - d], [x1, y, z + d], [inn, y, z + d]];
  body(k, [w(y0, out + 1.2, 2.6), w(-3.4, out, 1.8), w(3.0, out, 1.8), w(y1, out + 1.0, 2.6)], { both: true, salt: 60 + i, ends: [null, null], size: [3.2, 1.8], on: (a, j) => (j === 3 ? null : { along: [0, 1, 0], dress: 0.1, paint: j === 1 ? 'patch' : 'body' }) });
  for (const d of [-1, 1]) for (const [y, Y, x] of [[2.6, OVER[i].under(out + 1.4) + 0.2, 1.4], [-3, UNDER[i].top(out + 1.2) - 0.2, 1.2]]) beam(k, [out - 0.4, y, z + d * 1.7], [out + x - 1, Y, z + d * 4.4], [1, 0, 0], 0.55, 0.45, 'metal', { both: true });
}

export function* decks(k) {
  yield* hull(k, { top: false, under: false });
  chin(k);
  const covered = (list, i, d) => (p, up) => { const n = list[i + 1], x = Math.min(p[0], n?.keys.at(-1)[0] ?? 0); return up === d > 0 ? Boolean(n) && p[0] < n.keys.at(-1)[0] && p[2] > n.lead(x) + 2 : p[0] < 5.4 && p[2] > -24; };
  for (let i = 0; i < 3; i++) {
    const under = covered(OVER, i, 1), tower = (p, up) => up && p[0] < 2.6 && p[2] > 4 && p[2] < 28;
    OVER[i].draw(k, { salt: 3 + 20 * i, blue: true, hid: (p, up) => under(p, up) || tower(p, up) });
    yield;
    UNDER[i].draw(k, { salt: 13 + 20 * i, blue: true, hid: covered(UNDER, i, -1) });
    web(k, i);
    yield;
  }
  k.turned(([x, y, z]) => [x, y + 5, z + 1.5], () => tower(k));
  // What tells its size: walks along the decks' edges, tubs of tiny guns, lockers.
  for (const s of SIDES) {
    const walk = (d, a, b) => rail(k, [a, b].map(([x, z]) => [s * x, d.top(x, 0.15), z]), { every: 1.6 });
    walk(OVER[0], [3.0, -42], [8.8, -25]); walk(OVER[1], [4.8, -16], [13.6, -1]); walk(OVER[2], [6.4, 9.2], [12.0, 15.6]);
    for (const [i, x, z] of [[0, 9.4, -17.4], [0, 2.0, -40.6], [1, 14.4, 6.6], [2, 20.4, 33], [2, 9.4, 14]]) tinyGun(k, [s * x, OVER[i].top(x, 0.3), z], [0, 1, 0], -s * 0.9);
    for (const [i, x, z] of [[0, 8.2, -16], [1, 12.8, 8], [2, 16.8, 29.6]]) tinyGun(k, [s * x, UNDER[i].under(x, 0.3), z], [0, -1, 0], s * 0.9);
  }
  clutter(k, (a, b) => [mix(3.8, 7.4, a), OVER[2].top(5.6, 0.2), mix(9, 27, b)], 10, 71);
  clutter(k, (a, b) => [mix(1.0, 3.0, a), OVER[0].top(1, 0.2), mix(-43, -37, b)], 5, 77, { big: 0.5 });
  yield* stand(k, batteries, parts);
  for (const x of [-6.2, 0, 6.2]) engine(k, x, 2.35, 17);
  stern(k);
}
