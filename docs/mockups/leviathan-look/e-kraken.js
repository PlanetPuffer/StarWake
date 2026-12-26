// E, the Kraken made heavy: a broad armoured hull with a hood flared over its shoulders, and three pairs of arms that are not alike:
// two great crushers at its sides, two gun arms over its back, two long lines under it. It swims point first, its arms behind it,
// and turns its arms to what it fights. Forward -z, up +y, a unit is ten of the world's; its arms open over its stern (+z).
import { battery, claws, crusher, joint, limb, shoulder, solve, stump } from './arms.js';
import { shell } from '../../../src/gen/shipkit/growparts.js';
import { EMBER, beam, curve, from, grille, lay, web } from './shapes.js';

const deg = Math.PI / 180, SIDE = [[0, 1], [0.4, 0.94], [0.78, 0.62], [1, 0.1], [0.9, -0.45], [0.56, -0.92], [0, -1]];

function hull(k) {
  const h = k.hull([[-17.5, 1.5, 1.2, 1.1], [-14, 3.5, 2.8, 2.5], [-8, 5.6, 4.4, 3.9], [-1, 6.4, 5.0, 4.5], [4, 6.0, 4.8, 4.3], [7.4, 4.9, 4.1, 3.7]], { section: SIDE, smooth: true, steps: 3, paint: (z, s) => (Math.abs(s) > 3.4 && z < 2 ? 'flesh' : 'dark') });
  /** A plate that lifts toward its tail, so that each row laps the next. */
  const scale = (z0, z1, s0, s1, o = {}) => lay(k, (z, s, off) => h.at(z, s, off + 0.34 * Math.max(0, (z - z0) / (z1 - z0))), [[z0, s0], [z1, s0], [z1 - (o.slant ?? 0), s1], [z0 + (o.slant ?? 0) * 0.4, s1]], { nu: 4, nv: 3, rise: 0.22, sink: 0.25, ...o });
  const glow = (z, s0, s1) => lay(k, h.at, [[z, s0], [z + 0.3, s0], [z + 0.3, s1], [z, s1]], { nu: 1, nv: 4, rise: 0.12, sink: 0.05, paint: 'heat', edge: 'dark' });
  // Four rows of armour from its prow back, no two rows cut alike; light under the lap of two of them.
  const ROWS = [
    [-16.8, -11.6, [[0.06, 1.5, 'body'], [1.58, 3.0, 'body'], [3.1, 4.4, 'patch'], [4.5, 5.94, 'body']]],
    [-11.9, -6.2, [[0.06, 1.05, 'body'], [1.12, 2.3, 'body'], [2.38, 3.3, 'patch'], [3.4, 4.7, 'body'], [4.8, 5.94, 'patch']]],
    [-6.6, -1.4, [[0.06, 1.25, 'body'], [1.33, 2.15, 'patch'], [2.23, 3.25, 'body'], [3.4, 4.3, 'patch'], [4.4, 5.94, 'body']]],
    [-1.8, 3.2, [[0.06, 0.95, 'body'], [1.03, 2.05, 'body'], [2.13, 3.25, 'patch'], [3.4, 4.75, 'body'], [4.85, 5.94, 'patch']]],
  ];
  for (const [i, [z0, z1, row]] of ROWS.entries()) for (const m of [1, -1]) {
    for (const [j, [s0, s1, paint]] of row.entries()) if (!(i === 2 && j === 2 && m < 0)) scale(z0, z1, s0 * m, s1 * m, { paint, rise: j < 2 ? 0.3 : 0.2, slant: j % 2 ? 0.5 : 0 });
    if (i === 1 || i === 2) glow(z1 + 0.12, 1.3 * m, 3.1 * m);
  }
  for (const m of [1, -1]) {
    for (const [z, s, l] of [[-9.6, 1.7, 1.8], [-4.4, 0.72, 1.6], [-9.0, 4.1, 1.7], [-3.9, 5.1, 1.8], [1.0, 1.5, 1.7], [0.7, 4.1, 1.7]]) grille(k, (a, b, off) => h.at(a, b, off + 0.2), z, s * m, l, 0.3, 0.5);
    for (const [z, s] of [[-13.4, 0.8], [-13.4, 2.2], [-7.4, 0.55], [-7.6, 2.8], [-2.6, 2.7], [-2.4, 1.7], [2.0, 0.5], [2.1, 2.6], [-15.6, 1.2], [-11.0, 2.7]]) lay(k, h.at, [[z, (s - 0.14) * m], [z + 0.8, (s - 0.14) * m], [z + 0.8, (s + 0.14) * m], [z, (s + 0.14) * m]], { nu: 1, nv: 1, rise: 0.66, sink: 0.1, paint: 'patch', edge: 'dark' });
  }
  // Where a plate was torn off long ago: its frames, and what burns behind them.
  for (const z of [-5.9, -4.7, -3.5, -2.3]) beam(k, [2.2, 2.6, 3.0, 3.3].map((s) => h.at(z, -s, 0.16)), [[0.3, 0.4]], { n: 4, paint: 'metal' });
  lay(k, h.at, [[-5.0, -2.86], [-3.0, -2.7], [-2.8, -2.8], [-4.9, -2.98]], { nu: 3, nv: 1, rise: 0.05, sink: 0.05, paint: 'heat', edge: 'dark' });
  // Its prow: a ram of bone in a split sheath.
  k.hull([[-23.5, 0.05, 0.05, 0.05], [-20, 0.85, 0.8, 0.7], [-15.6, 1.9, 1.7, 1.5]], { section: 'facet', paint: 'accent' });
  for (const m of [1, -1]) beam(k, curve([[2.5 * m, 0.2, -13.4], [2.3 * m, 0.1, -16.6], [1.4 * m, 0, -19.4], [0.75 * m, 0, -21]], 3), [[1.4, 2.6], [1.3, 2.2], [0.8, 1.2], [0.1, 0.2]], { n: 6, paint: 'body', ends: ['dark', 'patch'] });
  for (const [s, y] of [[1, 1.3], [-1, -1.2]]) beam(k, curve([[0, y * 1.5, -13.2], [0, y * 1.35, -16.8], [0, y * 0.7, -19.8]], 3), [[1.7, 1.0], [1.3, 0.9], [0.1, 0.2]], { n: 6, side: [1, 0, 0], paint: s > 0 ? 'body' : 'patch', ends: ['dark', 'patch'] });
  // Its keel, the watch slit in it, a bank of launch cells behind that, and its spines.
  k.hull([[-12.6, 0.15, 0.1, 0.5, 0, 3.4], [-9.4, 0.95, 0.95, 0.9, 0, 4.5], [-3.4, 1.35, 1.35, 1.2, 0, 5.4], [1.8, 1.2, 1.2, 1.2, 0, 5.4], [4.6, 0.5, 0.5, 0.8, 0, 5.0]], { section: 'belt', smooth: true, steps: 2, paint: 'accent' });
  k.box([1.8, 0.34, 1.2], [0, 5.42, -8.7], { paint: 'glass', nose: [0.7, 1] });
  k.box([2.5, 0.34, 2.0], [0, 6.0, -7.3], { paint: 'body', nose: [0.8, 0.5] });
  for (const z of [-4.9, -3.6, -2.3, -1.0]) for (const m of [1, -1]) { k.box([0.92, 0.3, 0.96], [0.58 * m, 6.74, z], { paint: 'patch', both: false }); k.box([0.6, 0.12, 0.62], [0.58 * m, 6.92, z], { paint: 'soot', both: false }); }
  for (const [z, l] of [[0.8, 1.5], [2.5, 1.9]]) k.fin([[0, -0.8], [l, 0.9], [l * 1.05, 1.4], [0, 1.4]], 0.34, [0, 6.35 - 0.12 * z, z], 0, { paint: 'accent' });
  k.hull([[-10, 0.2, 0.4, 0.3, 0, -3.3], [-3, 0.8, 0.8, 0.8, 0, -4.4], [3, 0.7, 0.8, 0.7, 0, -4.5], [6, 0.3, 0.4, 0.3, 0, -3.9]], { section: 'belt', paint: 'accent' });
  // The hood over its shoulders: lobes no two neighbours alike, long between the arms and short over them, a second row under them.
  const lobe = (a0, a1, z0, z1, wide, o = {}) => {
    const face = (z, a, off) => { const t = (z - z0) / (z1 - z0), r = 1 + wide * t ** 1.5, w = 6.5 * r + off, y = 5.15 * r + off; return [Math.sin(a * deg) * w, Math.cos(a * deg) * y - 0.1, z]; }, mid = (a0 + a1) / 2;
    const tail = (a) => z1 - (z1 - z0) * 0.26 * Math.abs((a - mid) / (a1 - mid)) ** 2.2, at = (u, a, off) => face(z0 + (tail(a) - z0) * u, a, off);
    shell(k, Array.from({ length: 6 }, (_, i) => Array.from({ length: 7 }, (_, j) => at(i / 5, a0 + ((a1 - a0) * j) / 6, 0.36))), [0, 0, (z0 + z1) / 2 - 3], 0.55, { inner: 'dark', edge: 'patch', ...o });
    for (const s of [0.2, 0.5, 0.8]) beam(k, [0.1, 0.5, 0.93].map((u) => at(u, a0 + (a1 - a0) * s, -0.3)), [[0.4, 0.4], [0.3, 0.3], [0.1, 0.1]], { n: 6, paint: 'metal' });
    beam(k, [0.05, 0.4, 0.75, 1.04].map((u) => at(u, mid, 0.42)), [[0.7, 0.4], [0.6, 0.44], [0.36, 0.36], [0.06, 0.1]], { n: 6, paint: 'accent' });
    for (const s of [0.3, 0.7]) lay(k, at, [[0.24, a0 + (a1 - a0) * (s - 0.07)], [0.52, a0 + (a1 - a0) * (s - 0.07)], [0.52, a0 + (a1 - a0) * (s + 0.07)], [0.24, a0 + (a1 - a0) * (s + 0.07)]], { nu: 2, nv: 1, rise: 0.44, sink: -0.1, paint: 'dark', edge: 'metal' });
  };
  for (const [a0, a1, z1, w, paint] of [[-15, 15, 11.0, 0.6, 'body'], [43, 66, 10.4, 0.66, 'body'], [105, 132, 11.6, 0.72, 'body'], [163, 197, 10.2, 0.5, 'body'], [16, 42, 5.8, 0.14, 'patch'], [67, 104, 5.0, 0.1, 'patch'], [133, 162, 5.6, 0.12, 'patch']]) {
    lobe(a0, a1, 1.6, z1, w, { paint });
    if (a0 > 0 && a1 < 180) lobe(-a1, -a0, 1.6, z1, w, { paint });
  }
  // The collar its arms are hung in, and its small bells, one behind each long lobe.
  k.drum([0, 0], [[5.4, 5.3, 4.4, 'dark'], [6.2, 5.6, 4.7, 'patch'], [7.4, 5.3, 4.5, 'dark'], [7.9, 4.2, 3.6, 'soot'], [7.6, 0.01, 0.01, 'soot']], { seg: 28 });
  const rim = (r, a, off) => [Math.sin(a * deg) * (5.0 - 2.4 * r), Math.cos(a * deg) * (4.2 - 1.9 * r), 7.75 + 0.35 * r + off];
  for (let i = 0; i < 12; i++) if (i % 3 !== 1) lay(k, rim, [[0, i * 30 + 2], [1, i * 30 + 5], [1, i * 30 + 25], [0, i * 30 + 28]], { nu: 2, nv: 2, rise: 0.2, sink: 0.3, paint: i % 2 ? 'patch' : 'body' });
  for (const a of [54, 117, -54, -117]) k.bell([Math.sin(a * deg) * 4.75, Math.cos(a * deg) * 4.0, 8.9], 0.72, 0.72, { both: false, seg: 14, still: true });
  // Its throat: the great bell it drives itself with, and fires; the beak round it, three blades that part; six small arms between.
  k.bell([0, 0, 10.2], 2.1, 2.1, { both: false, seg: 26, still: true, petals: 'patch' });
  for (const a of [0, 120, 240]) {
    const c = Math.cos(a * deg), s = Math.sin(a * deg), put = ([x, y, z]) => [x * c + y * s, y * c - x * s, z], turn = (v) => [-v * c, v * s, 0];
    k.move(put([0, 2.5, 7.8]), (st) => ({ turn: turn(0.6 * st.act) }), () => {
      const way = curve([[0, 2.5, 7.6], [0, 3.0, 10.0], [0, 2.3, 12.6], [0, 0.5, 14.8]], 3);
      beam(k, way.map(put), [[2.3, 0.7], [3.0, 0.8], [1.9, 0.7], [0.1, 0.14]], { n: 8, side: put([1, 0, 0]), paint: 'accent' });
      beam(k, way.slice(1, 7).map(([x, y, z]) => put([x, y + 0.4, z])), [[1.2, 0.5], [1.4, 0.5], [0.3, 0.3]], { n: 6, side: put([1, 0, 0]), paint: 'patch' });
    });
  }
  for (const [i, a] of [38, 82, 158, 202, 278, 322].entries()) {
    const c = Math.cos(a * deg), s = Math.sin(a * deg), l = [1.15, 0.85, 1, 0.9, 1.1, 0.8][i], put = ([x, y, z]) => [x * c + y * s, y * c - x * s, z];
    k.move(put([0, 3.1, 7.8]), (st) => { const v = -0.12 + (0.5 + 0.12 * Math.sin((st.beat ?? 0) * 1.3 + i * 2)) * (1 - st.act) - 0.5 * st.act * (1 + 0.3 * Math.sin((st.beat ?? 0) + i * 1.7)); return { turn: [v * c, -v * s, 0] }; }, () => {
      const way = curve([[0, 3.1, 7.6], [0, 3.9, 8.0 + 1.6 * l], [0, 3.5, 8.0 + 3.6 * l], [0, 2.4, 8.0 + 5.4 * l]], 3).map(put);
      beam(k, way, [[0.8, 0.8], [0.66, 0.66], [0.44, 0.44], [0.1, 0.1]], { n: 6, side: put([1, 0, 0]), paint: 'metal' });
      for (const j of [1, 3, 5]) beam(k, [way[j], way[j + 1]].map((p) => p.map((v, q) => v + put([0, 0.12, 0])[q])), [[0.92 - 0.1 * j, 0.8 - 0.09 * j], [0.98 - 0.1 * j, 0.84 - 0.09 * j]], { n: 6, side: put([1, 0, 0]), paint: 'patch' });
    });
  }
  // What it has lived through: gouges across its back, and two harpoons that broke off in it, one with its cable still on.
  claws(k, (z, s, off) => h.at(z, s, off + 0.2), [-10.6, 1.35], [6.6, 0.9], [0.5, 0.16], 0.36);
  for (const [z, s, l, dz] of [[-7.4, 2.05, 3.2, 1.6], [0.2, -1.45, 2.6, 1.1]]) { const a = h.at(z, s, -0.3), b = h.at(z + dz, s, l); k.rod(a, b, 0.17, { seg: 8, paint: 'soot' }); k.rod(b, b.map((v, i) => v + (v - a[i]) * 0.12), 0.3, { r1: 0.1, seg: 8, paint: 'metal' }); }
}

function finDraw(k) {
  const w = k.wing([[4.9, 0, -11.6, -0.6, 1.5], [7.4, 0.1, -9.6, 0.2, 1.1], [10.6, 0.1, -5.8, 0.6, 0.66], [13.6, 0, -1.6, 1.0, 0.24]], { both: false, paint: (_, c) => (c > 0.72 ? 'flesh' : 'dark') });
  for (const u of [1, -1]) {
    const on = (x, c, off) => w(x, c, u, off);
    lay(k, on, [[5.4, 0.03], [9.2, 0.03], [9.0, 0.32], [5.5, 0.32]], { nu: 4, nv: 2, rise: 0.2, sink: 0.05 });
    lay(k, on, [[9.4, 0.03], [13.2, 0.08], [12.8, 0.34], [9.2, 0.32]], { nu: 3, nv: 2, rise: 0.15, sink: 0.03 });
    lay(k, on, [[5.6, 0.38], [9.6, 0.38], [9.0, 0.7], [5.8, 0.68]], { nu: 4, nv: 2, rise: 0.14, sink: 0.04, paint: 'patch' });
    for (const x of [6.2, 7.6]) grille(k, (z, s, off) => on(s, z, off), 0.53, x, 0.1, 0.22, 0.7);
  }
  let was = null;
  for (let i = 0; i <= 6; i++) {
    const x = 5.6 + i * 1.15, trail = w(x, 1)[2], end = [x + 0.5, 0, trail + 1.7 - 0.12 * i];
    beam(k, [w(x, 0.62, 1, 0.04), [x + 0.2, 0.04, trail], end], [[0.42, 0.4], [0.32, 0.32], [0.06, 0.08]], { n: 6, paint: 'accent' });
    const row = [w(x, 0.9, 1, -0.05), [x + 0.2, 0, trail], end];
    if (was) web(k, [was, was.map((p, j) => p.map((v, a) => (v + row[j][a]) / 2 - (a === 2 && j === 2 ? 0.7 : 0))), row], 0.1);
    was = row;
  }
}
/** The reel a long arm ends in, and the claw it throws, a piece of its own. */
function reel(k) {
  k.hull([[-0.2, 0.6, 0.55, 0.55], [0.8, 1.05, 0.95, 0.95], [2.6, 0.9, 0.85, 0.85]], { section: 'fold', paint: 'body', ends: ['dark', 'soot'] });
  k.rod([-1.15, -0.1, 1.2], [1.15, -0.1, 1.2], 1.0, { seg: 16, paint: 'metal' });
  for (const x of [-1, 1]) { k.rod([x * 1.1, -0.1, 1.2], [x * 1.4, -0.1, 1.2], 1.24, { seg: 16, paint: 'patch' }); k.rod([x * 1.4, -0.1, 1.2], [x * 1.55, -0.1, 1.2], 0.5, { seg: 10, paint: 'dark' }); }
}
function hook(k) {
  k.rod([0, 0, 1.8], [0, 0, 4.4], 0.46, { seg: 10, paint: 'metal' });
  k.hull([[3.4, 0.4, 0.4, 0.4], [4.4, 0.95, 0.85, 0.85], [6.0, 0.6, 0.55, 0.55], [7.6, 0.06, 0.06, 0.06]], { section: 'facet', paint: 'accent' });
  for (const a of [45, 135, 225, 315]) {
    const c = Math.cos(a * deg), s = Math.sin(a * deg), put = ([x, y, z]) => [x * c + y * s, y * c - x * s, z];
    k.move(put([0, 0.6, 4.6]), (st) => ({ turn: [-1.0 * (st.barb ?? 0) * c, (st.barb ?? 0) * s, 0] }), () => {
      const way = curve([[0, 0.6, 4.5], [0, 1.25, 5.8], [0, 1.0, 7.6], [0, 0.1, 8.8]], 3);
      beam(k, way.map(put), [[0.62, 0.6], [0.56, 0.54], [0.36, 0.36], [0.05, 0.06]], { n: 6, side: put([1, 0, 0]), paint: 'accent' });
      beam(k, way.slice(0, 5).map(([x, y, z]) => put([x, y + 0.2, z])), [[0.76, 0.4], [0.6, 0.36]], { n: 6, side: put([1, 0, 0]), paint: 'patch' });
    });
  }
}

// ---------- its arms: where each hangs, its lengths, and its stances in the right-hand one's places ----------
export const ARM = {
  crush: { at: [5.5, 0.3, 7.6], long: [8.0, 7.2] },
  gun: { at: [2.3, 3.5, 6.4], long: [5.6, 5.0] },
  line: { at: [2.9, -3.7, 7.4], long: [9.2, 9.6] },
};
export const STANCE = {
  crush: {
    shut: { at: [4.3, -0.1, 20.4], pole: [1, 0.15, 0], aim: [-0.1, 0.0, 1], back: [1, 0, 0], grip: -0.15 },
    guard: { at: [15.2, 0.8, 14.6], pole: [0.7, 0.8, -0.5], aim: [-0.4, -0.05, 0.9], back: [0.6, 0.8, 0], grip: 0.5 },
    wide: { at: [18.0, 1.4, 12.6], pole: [0.2, 1, -0.5], aim: [0.15, 0.1, 1], back: [0.7, 0.7, 0], grip: 0.95 },
    back: { at: [15.4, 8.6, 8.0], pole: [1, -0.4, -0.3], aim: [0.25, 0.85, 0.45], back: [0.6, 0.2, -1], grip: 0.7 },
    thrown: { at: [6.6, 1.0, 21.0], pole: [1, 0.6, 0], aim: [-0.12, -0.1, 1], back: [0.7, 0.7, 0], grip: 0.9 },
    across: { at: [1.0, -2.4, 19.6], pole: [1, 0.4, 0], aim: [-0.9, -0.15, 0.35], back: [0.3, 0.3, 1], grip: 0.5 },
    hug: { at: [9.0, -0.8, 18.6], pole: [1, 0.5, -0.2], aim: [-0.72, 0.05, 0.7], back: [0.7, 0.6, 0.4], grip: 0.75 },
  },
  gun: {
    shut: { at: [2.4, 5.2, 16.2], pole: [0.2, 1, 0], aim: [-0.02, -0.12, 1], back: [0, 1, 0] },
    guard: { at: [6.0, 9.4, 10.6], pole: [0.7, 0.9, -0.6], aim: [-0.05, -0.12, 1], back: [0.2, 1, 0] },
    wide: { at: [9.0, 9.8, 8.6], pole: [0.2, 1, -0.6], aim: [-0.16, -0.14, 1], back: [0.3, 1, 0] },
    hug: { at: [5.2, 9.0, 11.6], pole: [0.8, 0.9, -0.5], aim: [-0.18, -0.55, 0.85], back: [0.2, 1, 0.4] },
  },
  line: {
    shut: { at: [2.0, -4.0, 26.0], pole: [0.3, -1, 0], aim: [-0.02, 0.1, 1], back: [0, -1, 0] },
    guard: { at: [6.8, -14.6, 17.6], pole: [0.9, -0.4, -0.6], aim: [-0.1, 0.35, 1], back: [0.4, -1, 0] },
    wide: { at: [11.0, -15.6, 13.4], pole: [0.6, -0.3, -0.8], aim: [-0.05, 0.22, 1], back: [0.4, -1, 0] },
    hug: { at: [6.6, -9.6, 21.8], pole: [1, -0.9, -0.3], aim: [-0.55, 0.62, 0.55], back: [0.4, -0.8, 0.6] },
  },
};
export const KINDS = ['crush', 'gun', 'line'], ARMS = KINDS.flatMap((kind) => [`${kind}R`, `${kind}L`]);
const own = (st, key) => st[key] ?? STANCE[key.slice(0, -1)].shut, bendOf = (key) => (st) => { const { at, long } = ARM[key.slice(0, -1)]; return solve(at, long, own(st, key)).bend; };
const DRAW = {
  crush: (key) => {
    const [a, b] = ARM.crush.long, ram = { x: 1.25, high: 1.5, head: 2.6, bend: bendOf(key) };
    return [
      (k) => { shoulder(k, 2.0, { wide: 1.0, n: 3, back: -0.75 }); limb(k, a, [1.95, 2.05], [1.55, 1.6], { cuts: [0.38, 0.34, 0.28], spur: 1.0, ram: { ...ram, side: 'upper', long: b } }); },
      (k) => { joint(k, 0, 1.55, 1.45, 1); limb(k, b, [1.62, 1.72], [1.35, 1.4], { cuts: [0.42, 0.33, 0.25], spur: 0.9, ram: { ...ram, side: 'fore', long: a } }); },
      (k) => { joint(k, 0, 1.4, 1.1); crusher(k, 1.5, (st) => own(st, key).grip ?? 0.2); },
    ];
  },
  gun: (key) => {
    const [a, b] = ARM.gun.long, ram = { x: 0.8, high: 0.95, head: 1.8, bend: bendOf(key) };
    return [
      (k) => { shoulder(k, 1.3, { wide: 1.0, n: 3 }); limb(k, a, [1.2, 1.25], [0.95, 1.0], { cuts: [0.55, 0.45], spur: 0, ram: { ...ram, side: 'upper', long: b } }); },
      (k) => { joint(k, 0, 0.98, 0.9, 1); limb(k, b, [1.0, 1.05], [0.85, 0.9], { cuts: [0.55, 0.45], spur: 0, lid: 'body', ram: { ...ram, side: 'fore', long: a } }); },
      (k) => { joint(k, 0, 0.9, 0.7); battery(k, 1.15, [[-0.62, 0.3], [0.62, 0.3], [0, -0.52]], 9.4, { r: 0.4, shield: true }); },
    ];
  },
  line: (key) => {
    const [a, b] = ARM.line.long, ram = { x: 0.9, high: 1.1, head: 2.4, bend: bendOf(key) };
    return [
      (k) => { shoulder(k, 1.65, { wide: 1.0, n: 3 }); limb(k, a, [1.62, 1.68], [1.12, 1.16], { cuts: [0.32, 0.28, 0.22, 0.18], spur: 0.5, paint: 'patch', lid: 'body', ram: { ...ram, side: 'upper', long: b } }); },
      (k) => { joint(k, 0, 1.14, 1.05, 1); limb(k, b, [1.16, 1.2], [0.74, 0.76], { cuts: [0.32, 0.28, 0.22, 0.18], spur: 0.4, paint: 'patch', lid: 'body', ram: { ...ram, side: 'fore', long: a } }); },
      (k) => { joint(k, 0, 0.84, 0.66); k.place([0, 0, 0], 1.15, () => reel(k)); },
    ];
  },
};
const ROOT = { crush: 2.0, gun: 1.3, line: 1.65 };
/** The mouth of a gun arm and the middle of a claw's grip, in their hands' places. */
export const MUZZLE = [0, 0, 11], GRIP = [0, 0, 8];

const pieces = {
  hull: { draw: hull, wounds: [[2.4, 4.2, -7], [-4.2, 3.0, -1], [4.8, 1.5, 1]] },
  finR: { draw: from([4.9, 0, 0], finDraw), at: [4.9, -0.2, 0], on: 'hull', wounds: [[3, 0.5, -4]] },
  finL: { draw: from([4.9, 0, 0], finDraw), at: [-4.9, -0.2, 0], on: 'hull', flip: true },
};
for (const kind of KINDS) for (const [side, m] of [['R', 1], ['L', -1]]) {
  const key = `${kind}${side}`, { at: [x, y, z], long } = ARM[kind], draw = DRAW[kind](key), hung = { at: [x * m, y, z], on: 'hull', flip: m < 0 };
  Object.assign(pieces, {
    [`${key}1`]: { draw: draw[0], ...hung, wounds: [[0.3, 1.2, 4]] },
    [`${key}2`]: { draw: draw[1], at: [0, 0, long[0]], on: `${key}1`, wounds: [[0.2, 1, 4]] },
    [`${key}3`]: { draw: draw[2], at: [0, 0, long[1]], on: `${key}2`, wounds: [[0, 1.2, 2.5]] },
    [`${key}0`]: { draw: (k) => stump(k, ROOT[kind]), ...hung, wounds: [[0, 0.8, 1.6]] },
    ...(kind === 'line' && { [`hook${side}`]: { draw: (k) => k.place([0, 0, 0], 1.15, () => hook(k)), at: [0, 0, 0], on: `${key}3` } }),
  });
}

/** `crushR`... `lineL` where its arms are to be (STANCE); `ripple`, `beat` its fins; `act` its beak and the small arms round it; `outR`, `outL` how far each thrown claw is run out, `barb` its hooks spread; `lost` arms gone, by name. */
function pose({ ripple = 0, beat = 0, outR = 0, outL = 0, lost = [], ...st }, p) {
  for (const key of ARMS) {
    const { at, long } = ARM[key.slice(0, -1)], { upper, bend, hand } = solve(at, long, own(st, key)), gone = lost.includes(key);
    p[`${key}1`].quaternion.copy(upper); p[`${key}2`].rotation.set(bend, 0, 0); p[`${key}3`].quaternion.copy(hand);
    p[`${key}1`].visible = !gone; p[`${key}0`].visible = gone; p[`${key}0`].quaternion.copy(upper);
  }
  p.hookR.position.z = outR; p.hookL.position.z = outL;
  p.finR.rotation.set(0, 0, 0.24 * Math.sin(beat) * ripple - 0.08); p.finL.rotation.set(0, 0, 0.24 * Math.sin(beat) * ripple - 0.08);
}
/** All six arms in the stances named: one for each kind, or [right, left]. */
export const stances = (crush, gun, line) => Object.fromEntries(Object.entries({ crush, gun, line }).flatMap(([kind, s]) => (Array.isArray(s) ? s : [s, s]).map((n, i) => [`${kind}${'RL'[i]}`, typeof n === 'string' ? STANCE[kind][n] : n])));

export const KRAKEN2 = {
  name: 'E, the heavy Kraken', pieces, pose, unit: 10, origin: true, moving: true, radius: 60, flame: 9, wound: 2.8, base: { ripple: 0.6, beat: 0, burn: 1.6, heat: 0.12, act: 0, ...stances('shut', 'shut', 'shut') },
  palette: EMBER,
  paints: { body: 0x93a9a4, accent: 0xc6bca2, patch: 0x6c807d, dark: 0x25292c, metal: 0x747c7c, glass: 0x140d08, soot: 0x08080a, fire: 0xffb050, lamp: 0xffb050, flesh: 0x50233a, vein: 0xffa040, mark: 0xb9b098, heat: 0xffa040 },
};
