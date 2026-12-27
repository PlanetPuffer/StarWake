// Pair C, the revolvers: a drum of six great shells turns round the engine, its back to you, and the shell at its top is fired down the
// long barrel over the nose. Armour closes round the drum like a bud, and opens round it in a fight: the Compact's in three
// petals, the Hegemony's in four slabs.
import { NONE, ROUND, blockMuzzle, breech, brick, hoop, line, mix, petals, roundMuzzle, shell, slabs, slid, tile, vent } from './parts.js';

const RING = 0.66, THROW = 0.42, SHELLS = 6, FROM = 0.38, TO = 1.2; // the shells' circle, and where the drum begins and ends

/** The drum: its shells between two plates, a sixth of a turn (`spin`) a shot. */
function drum(k, { sides, case_, band }) {
  k.move([0, 0, 0.8], (st) => ({ turn: [0, 0, st.spin] }), () => {
    hoop(k, 1, [0, 0], FROM - 0.06, 0.12, 0.4, 0.88, 'dark', { seg: 12, side: 'metal' });
    hoop(k, 1, [0, 0], TO - 0.2, 0.12, 0.4, 0.86, 'metal', { seg: 12, side: 'patch' });
    for (let i = 0; i < SHELLS; i++) {
      const a = (i / SHELLS) * 2 * Math.PI, x = Math.sin(a) * RING, y = Math.cos(a) * RING;
      k.drum([x, y], [[FROM + 0.04, 0.23, 0.23, case_], [TO - 0.3, 0.23, 0.23, band], [TO, 0.23, 0.23, case_], [TO + 0.04, 0.15, 0.15, 'dark'], [TO, 0.09, 0.09, 'lamp'], [TO, 0.001, 0.001, 'lamp']], { ...NONE, seg: sides });
    }
  });
}
/**
 * One leaf of the armour at angle `a` (0 up): `keys` [z, how far out, half width], bowed round the drum by `bow` (0 flat). It is
 * hinged at its front and leans out to open. Returns `at(u, v, off)` on its outer face (`face` -1: its inner).
 */
function leaf(k, a, keys, { bow, thick, open = 0.4, inside = 'body', draw }) {
  const [sin, cos] = [Math.sin(a), Math.cos(a)], n = keys.length - 1;
  const at = (face) => (u, v, off = 0) => {
    const f = Math.min(n - 1e-6, Math.max(0, v) * n), i = Math.floor(f), [z, r, w] = keys[i].map((x, c) => mix(x, keys[i + 1][c], f - i)), e = (u - 0.5) * 2, out = r - bow * e * e * w * w + face * (thick / 2 + off), side = e * w;
    return [sin * out + cos * side, cos * out - sin * side, z];
  };
  k.move([sin * keys[0][1], cos * keys[0][1], keys[0][0]], (st) => { const t = open * st.act + 0.12 * st.charge - 0.05 * (1 - st.act); return { turn: [-cos * t, sin * t, 0] }; }, () => {
    const out = at(1), inn = at(-1), us = bow ? [0, 0.3, 0.7, 1] : [0, 1];
    k.drape(keys.map((_, i) => { const v = i / n; return [...us.map((u) => out(u, v)), ...[...us].reverse().map((u) => inn(u, v)), out(0, v)]; }), { paint: (_, j) => (j < us.length - 1 ? 'body' : j === us.length - 1 || j > 2 * us.length - 2 ? 'metal' : inside), ends: ['dark', inside] });
    draw(out, inn);
  });
}

export function compactRevolver(k, s) {
  // Its nose under the barrel, blue over the back with a lit edge; the tube the drum turns on.
  const body = k.hull([[-1.95, 0.04, 0.04, 0.04, 0, -0.16], [-1.4, 0.2, 0.18, 0.18, 0, -0.12], [-0.5, 0.42, 0.42, 0.4, 0, -0.04], [0.05, 0.56, 0.6, 0.6, 0, 0], [0.32, 0.5, 0.52, 0.52, 0, 0]], { section: ROUND, smooth: true, steps: 2, cuts: [-1.52], paint: (z) => (z < -1.52 ? 'patch' : 'body'), ends: ['patch', 'dark'] });
  for (const side of [1, -1]) {
    const flank = (u, v, off) => body.at(mix(-1.2, 0.0, v), side * mix(1.7, 4.2, u), off);
    tile(k, flank, { nu: 3, nv: 3, rise: 0.03, paint: 'accent' });
    line(k, flank, [0, 0.02], [0, 0.98], 0.08, { n: 3, rise: 0.05 });
  }
  k.rod([0, 0, 0.25], [0, 0, 1.5], 0.4, { paint: 'dark', seg: 12 });
  drum(k, { sides: 6, case_: 'body', band: 'accent' });
  petals(k, s, [0, 0, 1.42], 0.42, { n: 8, long: 0.42 });
  // The frame over the drum, the barrel in its front and the striker in its back.
  brick(k, [0.24, 0.1, 1.5], [0, 1.0, 0.62], 'patch');
  brick(k, [0.09, 0.03, 1.2], [0, 1.06, 0.62], 'lamp');
  brick(k, [0.34, 0.62, 0.14], [0, 0.75, 1.36], 'dark');
  breech(k, s, [0, RING, 1.42], 0.24);
  k.hull([[-1.2, 0.2, 0.2, 0.24, 0, RING], [-0.9, 0.28, 0.28, 0.36, 0, RING], [0.0, 0.33, 0.35, 0.5, 0, RING], [0.26, 0.3, 0.32, 0.4, 0, RING]], { section: ROUND, smooth: true, steps: 1, cuts: [-0.55, -0.4], paint: (z) => (z > -0.55 && z < -0.4 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.rod([0, RING, -1.1], [0, RING, -2.0], 0.13, { paint: 'lamp', seg: 8 });
  for (let i = 0; i < 3; i++) hoop(k, s, [0, RING], -1.42 - 0.24 * i, 0.13, 0.1, 0.23 - 0.012 * i, i % 2 ? 'dark' : 'metal');
  for (const a of [Math.PI * 0.5, Math.PI * 1.5]) shell(k, 1, [0, RING], [a - 0.5, a + 0.5], [[-2.1, 0.22, 0.18], [-1.2, 0.3, 0.25], [-1.0, 0.28, 0.2]], { n: 2, paint: 'body' });
  k.move([0, RING, -1.8], slid(THROW), () => {
    k.rod([0, RING, -1.7], [0, RING, -3.2], 0.125, { paint: 'metal', seg: 10 });
    hoop(k, s, [0, RING], -2.85, 0.46, 0.1, 0.18, 'patch', { side: 'dark' });
    roundMuzzle(k, s, [0, RING], -3.75, 0.66, 0.25);
  });
  // Under the barrel, the rod that throws the spent shells out, from the drum to its catch.
  k.rod([0.0, 0.3, 0.2], [0, 0.34, -1.5], 0.05, { paint: 'metal', seg: 6 });
  brick(k, [0.12, 0.3, 0.12], [0, 0.42, -1.44], 'dark');
  hoop(k, s, [0, 0], -0.08, 0.2, 0.5, 0.78, 'patch', { seg: 14 }); // the collar its petals hinge on
  // Three petals, long and pointed behind.
const PETAL = [[0.0, 0.74, 0.36], [0.32, 0.96, 0.62], [0.85, 1.08, 0.72], [1.4, 1.06, 0.6], [1.95, 0.96, 0.29], [2.35, 0.86, 0.03]];
  for (const a of [1.12, Math.PI, 2 * Math.PI - 1.12]) leaf(k, a, PETAL, { bow: 0.5, thick: 0.08, open: 0.34, draw: (out, inn) => {
    const mark = (u, v, off) => out(mix(0.27, 0.73, u), mix(0.2, 0.9, v), off);
    tile(k, mark, { nu: 2, nv: 3, rise: 0.03, paint: 'accent' });
    for (const u of [0, 1]) line(k, mark, [u, 0.01], [u, 0.99], 0.07, { n: 3, rise: 0.045 });
    // Inside, what your seat sees: white, a blue spine and a line of light down it.
for (const [from, to] of [[0.2, 0.55], [0.58, 0.88]]) {
      const spine = (u, v, off) => inn(mix(0.3, 0.7, u), mix(from, to, v), off);
      tile(k, spine, { rise: 0.05, lift: 0.07, paint: 'accent' });
      line(k, spine, [0.5, 0.08], [0.5, 0.92], 0.26, { rise: 0.085 });
    }
  } });
}

export function hegemonyRevolver(k, s) {
  const body = k.hull([[-1.65, 0.18, 0.12, 0.16, 0, -0.18], [-1.25, 0.34, 0.26, 0.32, 0, -0.12], [-0.4, 0.48, 0.44, 0.48, 0, -0.04], [0.1, 0.56, 0.56, 0.56, 0, 0], [0.32, 0.5, 0.5, 0.5, 0, 0]], { section: 'block', cuts: [-1.42], paint: (z, n) => (z < -1.42 ? 'dark' : Math.abs(n) > 2 && Math.abs(n) < 3 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  for (const side of [1, -1]) {
    tile(k, (u, v, off) => body.at(mix(-1.15, -0.1, v), side * mix(1.15, 2.9, u), off), { nu: 2, nv: 2, rise: 0.06, paint: 'accent' });
    line(k, (u, v, off) => body.at(v, side * u, off), [3.15, -1.05], [3.15, -0.15], 0.14, { n: 2, rise: 0.05 });
  }
  k.rod([0, 0, 0.25], [0, 0, 1.5], 0.4, { paint: 'dark', seg: 8 });
  drum(k, { sides: 6, case_: 'accent', band: 'dark' });
  slabs(k, s, [0, 0, 1.42], 0.42, 0.4);
  brick(k, [0.4, 0.14, 1.5], [0, 1.02, 0.62], 'body');
  for (const x of [-0.13, 0.13]) brick(k, [0.05, 0.03, 1.2], [x, 1.1, 0.62], 'lamp');
  brick(k, [0.44, 0.66, 0.16], [0, 0.76, 1.36], 'dark');
  breech(k, s, [0, RING, 1.44], 0.25, { ring: 'square', lugs: 4 });
  k.hull([[-1.3, 0.24, 0.22, 0.3, 0, RING], [-1.0, 0.34, 0.32, 0.44, 0, RING], [0.05, 0.36, 0.36, 0.5, 0, RING], [0.26, 0.34, 0.34, 0.4, 0, RING]], { section: 'block', cuts: [-0.62, -0.3], paint: (z) => (z > -0.62 && z < -0.3 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.rod([0, RING, -1.2], [0, RING, -2.0], 0.14, { paint: 'lamp', seg: 8 });
  for (let i = 0; i < 3; i++) k.drum([0, RING], [[-1.5 - 0.25 * i, 0.1, 0.1, 'dark'], [-1.5 - 0.25 * i, 0.24, 0.24, i % 2 ? 'dark' : 'metal'], [-1.36 - 0.25 * i, 0.24, 0.24, 'dark'], [-1.36 - 0.25 * i, 0.1, 0.1, 'dark']], { ...NONE, ring: 'square' });
  for (const side of [1, -1]) k.hull([[-2.15, 0.05, 0.1, 0.14, side * 0.24, RING - 0.03], [-1.2, 0.07, 0.17, 0.2, side * 0.31, RING - 0.03]], { section: 'block', paint: 'patch', ends: ['dark', 'dark'] });
  k.move([0, RING, -1.8], slid(THROW), () => {
    k.rod([0, RING, -1.7], [0, RING, -3.2], 0.15, { paint: 'metal', seg: 8 });
    k.drum([0, RING], [[-2.95, 0.1, 0.1, 'dark'], [-2.95, 0.21, 0.21, 'patch'], [-2.45, 0.21, 0.21, 'dark'], [-2.45, 0.1, 0.1, 'dark']], { ...NONE, ring: 'square' });
    blockMuzzle(k, s, [0, RING], -3.8, 0.76, 0.27);
  });
  for (const x of [-0.12, 0.12]) k.rod([x, 0.32, 0.2], [x, 0.36, -1.35], 0.055, { paint: 'metal', seg: 6 });
  brick(k, [0.42, 0.34, 0.16], [0, 0.38, -1.3], 'dark');
  k.drum([0, 0], [[-0.06, 0.5, 0.5, 'dark'], [-0.06, 0.78, 0.78, 'patch'], [0.14, 0.78, 0.78, 'dark'], [0.14, 0.5, 0.5, 'dark']], { ...NONE, ring: 'square' });
  // Four slabs, square ended, that shut into a box.
  for (const a of [0.25, 0.75, 1.25, 1.75].map((q) => q * Math.PI)) leaf(k, a, [[0.0, 0.84, 0.34], [0.32, 1.04, 0.62], [1.3, 1.08, 0.68], [1.66, 1.02, 0.52]], { bow: 0, thick: 0.15, open: 0.3, inside: 'patch', draw: (out, inn) => {
    tile(k, (u, v, off) => out(mix(0.1, 0.9, u), mix(0.36, 0.655, v), off), { rise: 0.05, paint: 'accent' });
    tile(k, (u, v, off) => out(mix(0.1, 0.9, u), mix(0.69, 0.96, v), off), { rise: 0.05, paint: 'body', edge: 'metal' });
    for (const v of [0.42, 0.49, 0.56]) tile(k, (u, w, off) => out(mix(0.26, 0.74, u), v + 0.035 * w, off), { low: 0.03, rise: 0.065, paint: 'dark' });
    line(k, out, [0.06, 0.345], [0.94, 0.345], 0.03, { rise: 0.03 });
    tile(k, (u, v, off) => inn(mix(0.1, 0.9, u), mix(0.38, 0.655, v), off), { rise: 0.05, paint: 'accent' });
    tile(k, (u, v, off) => inn(mix(0.1, 0.9, u), mix(0.69, 0.96, v), off), { rise: 0.05, paint: 'accent' });
    line(k, inn, [0.2, 0.83], [0.8, 0.83], 0.07, { rise: 0.075 });
  } });
}
