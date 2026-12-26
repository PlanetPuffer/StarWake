// C, the Breacher: an armoured whale of a warship, a blunt ram for a bow that splits, gill bays down its flanks, flukes that
// beat. Forward -z, up +y, a unit is ten of the world's.
import { EMBER, beam, curve, from, grille, knuckle, lay, web } from './shapes.js';

const WHALE = [[0, 1], [0.38, 0.95], [0.72, 0.73], [0.95, 0.34], [1, -0.12], [0.84, -0.6], [0.48, -0.93], [0, -1]];
const paintHull = (_, s) => (Math.abs(s) > 5 ? 'flesh' : 'dark');

function fore(k) {
  const h = k.hull([[-9.4, 4.05, 4.1, 3.6], [-6, 4.4, 4.45, 3.9], [-2, 4.2, 4.3, 3.6], [2, 3.55, 3.7, 2.9], [5.4, 2.75, 2.95, 2.2]], { section: WHALE, smooth: true, steps: 3, paint: paintHull, ends: [null, 'dark'] }), on = h.at;
  for (const m of [1, -1]) {
    lay(k, on, [[-9.6, 0.12 * m], [-3.4, 0.2 * m], [-4.4, 2.0 * m], [-9.8, 1.9 * m]], { rise: 0.42, nu: 4, nv: 3 });
    lay(k, on, [[-3.1, 0.2 * m], [5.2, 0.3 * m], [4.4, 2.0 * m], [-4.1, 2.0 * m]], { rise: 0.32, nu: 5, nv: 3 });
    lay(k, on, [[-9.3, 4.9 * m], [4.4, 4.4 * m], [4.6, 5.7 * m], [-9.0, 6.0 * m]], { rise: 0.3, nu: 6, paint: 'patch' });
    lay(k, on, [[-8.6, 6.15 * m], [3.4, 5.9 * m], [3.0, 6.95 * m], [-8.2, 6.95 * m]], { rise: 0.2, nu: 5, paint: 'accent' });
    for (const [z, s] of [[-7.4, 0.95], [-5.6, 0.95], [-0.6, 1.05], [1.6, 1.05]]) grille(k, on, z, s * m, 1.4, 0.44, 0.36);
    for (const z of [-8.4, -6.4, -1.4, 0.8, 3.0]) lay(k, on, [[z, 1.45 * m], [z + 0.8, 1.45 * m], [z + 0.8, 1.72 * m], [z, 1.72 * m]], { rise: 0.52, nu: 1, nv: 1, paint: 'patch', edge: 'dark' });
    // The gill bays: a dark well, the fire in it, and five lids that lap forward and swing out.
    lay(k, on, [[-6.8, 1.95 * m], [2.6, 2.6 * m], [1.4, 4.1 * m], [-8.2, 4.7 * m]], { rise: 0.06, nu: 6, nv: 4, paint: 'soot', edge: 'dark' });
    for (let i = 0; i < 5; i++) {
      const z = -7.4 + i * 1.8, s = i * 0.16, lid = [[z + 1.0, (2.05 + s) * m], [z + 2.5, (2.15 + s) * m], [z + 1.3, (4.6 - s) * m], [z - 0.5, (4.5 - s) * m]], a = on(z + 0.2, 3.3 * m, 0.1);
      lay(k, on, [[z + 1.3, (2.4 + s) * m], [z + 2.0, (2.4 + s) * m], [z + 0.9, (4.2 - s) * m], [z + 0.2, (4.2 - s) * m]], { rise: 0.12, nu: 1, nv: 4, paint: 'heat', edge: 'heat' });
      k.move(a, (st) => ({ turn: [0, 0.75 * m * Math.min(1, Math.max(0, st.act * 2 - i * 0.2)), 0] }), () => lay(k, on, lid, { rise: 0.42, sink: -0.14, nu: 2, nv: 5, paint: 'body' }));
    }
  }
  // The keel over its back with its watch slit, and three mortars sunk in it.
  k.hull([[-8.8, 0.3, 0.2, 0.5, 0, 4.2], [-6.4, 0.85, 0.6, 0.6, 0, 4.7], [0, 0.95, 0.65, 0.6, 0, 4.6], [5.2, 0.5, 0.4, 0.6, 0, 3.7]], { section: 'belt', smooth: true, steps: 2, paint: 'accent' });
  k.box([1.3, 0.22, 0.8], [0, 5.08, -7.0], { paint: 'glass', nose: [0.7, 1] });
  for (const z of [-4.6, -2.7, -0.8]) k.drum([0, z], [[4.9, 0.62, 0.62, 'dark'], [5.7, 0.6, 0.6, 'metal'], [5.7, 0.42, 0.42, 'soot'], [5.2, 0.4, 0.4, 'heat'], [5.2, 0.01, 0.01, 'heat']].map(([y, ...r]) => [y, ...r]), { seg: 14, stand: [0, z * 2], both: false });
  // What its hunters left in it: harpoons, one with its line still on it.
  for (const [a, b] of [[[1.9, 3.6, 1.6], [3.9, 7.0, 3.4]], [[-1.4, 3.8, 3.2], [-2.6, 7.4, 4.0]], [[2.9, 2.6, -8.4], [5.6, 4.6, -7.2]]]) {
    k.rod(a, b, 0.11, { seg: 6, paint: 'metal' });
    k.rod(b.map((v, i) => v + (a[i] - v) * 0.12), b, 0.2, { seg: 6, paint: 'patch' });
  }
  // Its throat: rings of frame down to the furnace.
  k.drum([0, 0], [[-9.5, 3.6, 3.4, 'metal'], [-9.0, 3.2, 3.0, 'flesh'], [-6.6, 2.5, 2.3, 'metal'], [-6.3, 2.2, 2.0, 'flesh'], [-4.4, 1.7, 1.6, 'heat'], [-4.4, 0.01, 0.01, 'heat']].map(([z, w, y, p]) => [-z, w, y, p]).map(([z, w, y, p]) => [-z, w, y, p]).reverse().reverse(), { seg: 18, both: false });
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * (Math.PI / 4); beam(k, [[Math.sin(a) * 3.5, Math.cos(a) * 3.3, -9.3], [Math.sin(a) * 2.9, Math.cos(a) * 2.7, -7.6], [Math.sin(a) * 2.1, Math.cos(a) * 1.9, -5.4]], [[0.4, 0.4], [0.3, 0.3]], { paint: 'metal' }); }
}

const BROW = [[0, 1], [0.36, 0.97], [0.7, 0.8], [0.94, 0.4], [1, -0.15], [0.9, -0.72], [0.62, -1], [0, -1]], JAW = BROW.map(([x, y]) => [x, -y]).reverse();
/** What a rock is split on: a cast cap over the front of a half of its bow, and `blades` [station, how far back on `h`, thick] of bone that run from its middle back over the armour. */
function cap(k, keys, section, h, blades) {
  const c = k.hull(keys, { section, smooth: true, steps: 3, paint: 'metal', ends: ['metal', 'dark'] }), z0 = keys[0][0], z1 = keys.at(-1)[0];
  for (const [s, back, thick] of blades) {
    const front = [0.0, 0.1, 0.32, 0.66, 0.96].map((t) => c.at(z0 + (z1 - z0) * t, s, 0.12)), rest = [0.35, 0.7, 1].map((t) => h.at(z1 + (back - z1) * t, s, 0.42));
    beam(k, [...front, ...rest], [[thick * 0.7, thick * 1.5], [thick, thick * 2.2], [thick, thick * 1.8], [thick * 0.8, thick], [0.05, 0.1]], { n: 4, paint: s === 0 || s === 7 ? 'accent' : 'body' });
  }
}
/** The upper half of the split bow: the great brow, its cap the ram. */
function brow(k) {
  const h = k.hull([[-17.4, 3.3, 2.5, 1.9, 0, 1.6], [-14, 4.25, 3.15, 2.2, 0, 1.65], [-10.6, 4.45, 3.1, 2.2, 0, 1.6], [-8.4, 4.15, 2.75, 2.0, 0, 1.5]], { section: BROW, smooth: true, steps: 3, paint: (_, s) => (Math.abs(s) > 5 ? 'dark' : 'flesh') });
  for (const m of [1, -1]) {
    lay(k, h.at, [[-16.9, 0.06 * m], [-8.6, 0.12 * m], [-9.4, 2.1 * m], [-16.6, 1.8 * m]], { rise: 0.4, nu: 6, nv: 4 });
    lay(k, h.at, [[-16.4, 2.05 * m], [-9.2, 2.35 * m], [-10.4, 5.2 * m], [-16.6, 5.2 * m]], { rise: 0.28, nu: 6, nv: 5, paint: 'body' });
    grille(k, h.at, -11.6, 1.1 * m, 2.0, 0.44, 0.4); grille(k, h.at, -14.2, 1.1 * m, 1.6, 0.44, 0.4);
    // A battery let into the cheek: a dark slot, three barrels that lie along it and look ahead.
    lay(k, h.at, [[-14.9, 3.1 * m], [-10.0, 3.0 * m], [-10.4, 4.5 * m], [-15.0, 4.3 * m]], { rise: 0.34, nu: 3, nv: 2, paint: 'soot', edge: 'dark' });
    for (const z of [-13.4, -12.0, -10.6]) {
      const p = h.at(z, 3.75 * m, 0.4), q = h.at(z - 2.0, 3.75 * m, 1.15);
      k.box([0.8, 0.95, 1.1], p, { paint: 'patch', both: false }); k.rod(p, q, 0.24, { seg: 10, paint: 'metal' }); k.rod(q.map((v, i) => v + (p[i] - v) * 0.16), q, 0.33, { seg: 10, paint: 'dark' });
    }
  }
  k.hull([[-16.8, 0.2, 0.2, 0.4, 0, 4.2], [-14, 0.7, 0.5, 0.6, 0, 4.9], [-8.5, 0.8, 0.5, 0.6, 0, 4.4]], { section: 'belt', smooth: true, steps: 2, paint: 'accent' });
  cap(k, [[-20.2, 1.3, 1.0, 1.0, 0, 1.45], [-19.7, 2.5, 1.9, 1.6, 0, 1.5], [-18.6, 3.6, 2.7, 2.0, 0, 1.55], [-16.4, 4.25, 3.1, 2.25, 0, 1.6]], BROW, h, [[0, -12.5, 0.62], [1.15, -12, 0.36], [-1.15, -12, 0.36], [2.3, -10.2, 0.36], [-2.3, -10.2, 0.36], [3.9, -13, 0.34], [-3.9, -13, 0.34], [5.4, -14.5, 0.3], [-5.4, -14.5, 0.3]]);
  for (const z of [-15.6, -13.4, -11.2]) k.box([6.6, 0.5, 0.5], [0, -0.62, z], { paint: 'metal', both: false });
}
/** The lower: a narrower jaw slung under it. */
function jaw(k) {
  const h = k.hull([[-15.6, 1.9, 0.7, 1.0, 0, -2.2], [-12, 2.9, 0.8, 1.5, 0, -2.25], [-8.4, 3.5, 0.9, 1.75, 0, -2.2]], { section: JAW, smooth: true, steps: 3, paint: 'dark' });
  for (const m of [1, -1]) {
    lay(k, h.at, [[-15.2, 6.95 * m], [-8.8, 6.9 * m], [-9.2, 4.9 * m], [-15.0, 5.1 * m]], { rise: 0.3, nu: 5, nv: 3, paint: 'patch' });
    lay(k, h.at, [[-15.0, 4.8 * m], [-9.0, 4.6 * m], [-8.8, 2.1 * m], [-14.6, 2.1 * m]], { rise: 0.24, nu: 5, nv: 3, paint: 'body' });
  }
  cap(k, [[-17.7, 0.8, 0.4, 0.5, 0, -2.1], [-17.0, 1.6, 0.65, 0.95, 0, -2.15], [-15.0, 2.45, 0.85, 1.45, 0, -2.2]], JAW, h, [[7, -10, 0.5], [3.2, -11.5, 0.3], [-3.2, -11.5, 0.3], [5.4, -11.5, 0.3], [-5.4, -11.5, 0.3]]);
  k.box([4.4, 0.22, 6.2], [0, -1.5, -11.8], { paint: 'flesh', both: false, nose: [0.6, 1] });
  for (const z of [-14, -12, -10]) k.box([4.6 + (z + 14) * 0.25, 0.36, 0.46], [0, -1.42, z], { paint: 'metal', both: false });
}
/** The pile it drives out between them. */
function pile(k) {
  k.rod([0, 0, 8], [0, 0, -5], 1.05, { seg: 14, paint: 'metal' });
  for (let z = -3.8; z < 6; z += 1.7) k.rod([0, 0, z], [0, 0, z + 0.5], 1.28, { seg: 14, paint: 'dark' });
  k.hull([[-9.6, 0.2, 0.2, 0.2], [-8.4, 0.85, 0.85, 0.85], [-6.2, 1.55, 1.55, 1.55], [-4.8, 1.5, 1.5, 1.5]], { section: 'facet', paint: 'patch' });
}
function aft(k) {
  const h = k.hull([[4.4, 3.0, 3.0, 2.3], [8.5, 2.4, 2.5, 1.9], [12.4, 1.5, 1.7, 1.3]], { section: WHALE, smooth: true, steps: 3, paint: paintHull }), on = h.at;
  for (const m of [1, -1]) {
    lay(k, on, [[5.0, 0.1 * m], [11.9, 0.1 * m], [11.4, 2.3 * m], [5.6, 2.2 * m]], { rise: 0.3, nu: 4 });
    lay(k, on, [[5.4, 4.4 * m], [11.6, 4.4 * m], [11.4, 6.6 * m], [5.4, 6.6 * m]], { rise: 0.2, nu: 4, paint: 'patch' });
    grille(k, on, 8.6, 1.1 * m, 1.8, 0.34, 0.5);
    // Two engines a side in one long pod, grown on.
    k.hull([[0.6, 0.15, 0.2, 0.2, 3.1 * m, 0.1], [3.2, 0.95, 1.15, 1.1, 3.15 * m, 0.05], [6.4, 1.3, 1.85, 1.75, 3.05 * m, 0.0], [9.6, 1.1, 1.7, 1.6, 2.85 * m, 0.05]], { section: WHALE, smooth: true, steps: 3, paint: 'body', ends: ['dark', 'dark'] });
    for (const y of [0.88, -0.8]) k.bell([2.85 * m, y, 10.8], 0.86, 0.8, { both: false, seg: 16, still: true });
    for (const z of [5.8, 6.6, 7.4]) k.box([0.24, 2.3, 0.36], [4.24 * m, 0, z], { paint: 'dark', both: false });
  }
  k.fin([[0, -3.6], [2.3, 0.6], [2.7, 2.6], [1.8, 2.9], [0, 2.4]], 0.4, [0, 2.4, 8.2], 0, { paint: 'accent' });
  knuckle(k, [-1.7, 0.1, 12.4], [1.7, 0.1, 12.4], 1.15, { cap: 'patch' });
}
function stock(k) {
  const h = k.hull([[-0.2, 1.3, 1.4, 1.1], [3, 1.0, 1.15, 0.9], [6.4, 0.95, 0.8, 0.7]], { section: WHALE, paint: paintHull });
  for (const m of [1, -1]) lay(k, h.at, [[0.6, 0.1 * m], [5.8, 0.1 * m], [5.4, 3.6 * m], [1.1, 3.4 * m]], { rise: 0.26, nu: 3, nv: 4 });
  for (const m of [1, -1]) k.rod([0.7 * m, -1.0, 0.4], [0.7 * m, -0.75, 6.2], 0.2, { seg: 8, paint: 'metal' });
  knuckle(k, [-1.25, 0, 6.5], [1.25, 0, 6.5], 0.8);
}
function flukes(k) {
  const w = k.wing([[0, 0, -1.0, 3.4, 1.4], [3.2, 0.15, 0.2, 4.4, 1.05], [7.2, 0.25, 2.8, 6.4, 0.6], [11.4, 0.1, 7.6, 9.6, 0.16]], { paint: (_, c) => (c > 0.7 ? 'flesh' : 'dark') });
  for (const u of [1, -1]) for (const m of [1, -1]) {
    const on = (x, c, off) => { const p = w(x, c, u, off); return [p[0] * m, p[1], p[2]]; };
    lay(k, on, [[0.2, 0.02], [11, 0.05], [10.6, 0.36], [0.2, 0.3]], { nu: 5, nv: 2, rise: 0.2 });
    lay(k, on, [[0.2, 0.36], [8.8, 0.42], [8.2, 0.7], [0.2, 0.68]], { nu: 4, nv: 2, rise: 0.14, paint: 'patch' });
  }
  for (const m of [1, -1]) {
    let was = null;
    for (let i = 0; i <= 5; i++) {
      const x = 0.7 + i * 2.0, a = w(x, 0.66, 1, 0.05), b = w(x, 1), end = [x + 0.35, 0.05, b[2] + 0.9], f = ([p, q, r]) => [p * m, q, r];
      beam(k, [a, b, end].map(f), [[0.34, 0.3], [0.24, 0.24], [0.06, 0.08]], { paint: 'accent' });
      const row = [w(x, 0.9), b, end].map(f);
      if (was) web(k, [was, was.map((p, j) => p.map((v, q) => (v + row[j][q]) / 2 - (q === 2 && j === 2 ? 0.5 : 0))), row]);
      was = row;
    }
  }
}
const flipper = from([3.9, -1.7, -3.4], (k) => {
  const w = k.wing([[3.4, -1.6, -5.6, -1.2, 1.2], [6.4, -2.3, -4.4, -0.6, 0.8], [9.6, -3.1, -1.6, 1.4, 0.3]], { both: false, paint: (_, c) => (c > 0.74 ? 'flesh' : 'dark') });
  for (const u of [1, -1]) {
    lay(k, (x, c, off) => w(x, c, u, off), [[4.2, 0.03], [9.3, 0.06], [9.0, 0.7], [4.2, 0.7]], { nu: 4, nv: 2, rise: 0.16 });
  }
  for (const x of [5.2, 6.8]) { const y = w(x, 0.04)[1], z = w(x, 0)[2]; k.rod([x, y, z + 0.4], [x, y, z - 1.9], 0.19, { seg: 8, paint: 'metal' }); k.rod([x, y, z - 1.5], [x, y, z - 2.1], 0.28, { seg: 8, paint: 'dark' }); }
  k.rod([3.2, -1.55, -3.4], [4.3, -1.8, -3.4], 0.9, { seg: 12, paint: 'metal' });
});

const pieces = {
  fore: { draw: fore, wounds: [[3.0, 3.2, -2], [-3.4, 2.4, -6.5], [2.6, 2.8, 3]] },
  brow: { draw: from([0, 2.6, -8.8], brow), at: [0, 2.6, -8.8], on: 'fore', wounds: [[2.4, 1.2, -3.4], [-2.8, 0.8, -5.5]] },
  jaw: { draw: from([0, -2.2, -8.8], jaw), at: [0, -2.2, -8.8], on: 'fore', wounds: [[3.4, 0.6, -4]] },
  pile: { draw: pile, at: [0, 0.1, -4.6], on: 'fore' },
  aft: { draw: from([0, 0, 4.8], aft), at: [0, 0, 4.8], on: 'fore', wounds: [[1.6, 1.8, 3]] },
  stock: { draw: stock, at: [0, 0.1, 7.6], on: 'aft', wounds: [[0.4, 1, 3]] },
  flukes: { draw: flukes, at: [0, 0, 6.5], on: 'stock', wounds: [[3, 0.4, 2]] },
  flipR: { draw: flipper, at: [3.9, -1.7, -3.4], on: 'fore', wounds: [[2, 0, 1]] },
  flipL: { draw: flipper, at: [-3.9, -1.7, -3.4], on: 'fore', flip: true, wounds: [[2, 0, 1]] },
};
/** `split` its bow from shut (0) to open (1), `drive` its pile run out (0 to 1), `act` its gills, `beat` and `flap` its flukes, `bend` its back arched (+) or hollow, `lost` pieces gone. */
function pose({ split = 0, drive = 0, beat = 0, flap = 0, bend = 0, turn = 0, row = 0, lost = [] }, p) {
  const wave = (late) => Math.sin(beat - late) * flap;
  p.brow.rotation.x = 0.5 * split; p.jaw.rotation.x = -0.5 * split;
  p.pile.position.z += -13 * drive;
  p.aft.rotation.set(0.12 * wave(0) + 0.24 * bend, 0.2 * turn, 0);
  p.stock.rotation.set(0.24 * wave(0.7) + 0.34 * bend, 0.26 * turn, 0);
  p.flukes.rotation.set(0.42 * wave(1.5) + 0.3 * bend, 0.1 * turn, 0);
  p.flipR.rotation.set(0.2 * row, 0, 0.16 * wave(1) - 0.3 * row); p.flipL.rotation.set(0.2 * row, 0, -0.16 * wave(1) + 0.3 * row);
  for (const name of lost) p[name].visible = false;
}
export const BREACHER = {
  name: 'C, the Breacher', pieces, pose, unit: 10, origin: true, radius: 60, flame: 9, wound: 2.8, base: { flap: 0.5, beat: 0.8, burn: 1.6, heat: 0.12 },
  palette: EMBER,
  paints: { body: 0x93a1ae, accent: 0xc4b89c, patch: 0x6b7884, dark: 0x25282e, metal: 0x757d86, glass: 0x140d08, soot: 0x08080a, fire: 0xffb050, lamp: 0xffb050, flesh: 0x5e2830, vein: 0xffa040, mark: 0xb8ac93, heat: 0xffa040 },
};
