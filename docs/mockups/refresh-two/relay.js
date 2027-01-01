// The relay, two directions, each in both navies' make. 10 of the drawing's units are its radius, as today's (gen/shipplan.js).
import { TAU, beam, block, loft, ngon, pipe, plate, rect, stack } from '../../../src/gen/shipkit/groundparts.js';
import { createRig, pane, tiles } from '../../../src/gen/shipkit/satparts.js';

const around = (r, n, off, draw) => { for (let i = 0; i < n; i++) r.stand([0, 0, 0], [0, (-(i + off) / n) * TAU, 0], () => draw(i)); };
/** A dish about its own middle, open toward -z: `R` across its rim's half, `deep`, of `n` panels round; its feed on four struts, ribs behind. */
function dish(k, R, deep, n, struts = 4) {
  const t = R * 0.045, seg = n * 2, ring = (q, z) => { const l = Array.from({ length: seg }, (_, i) => { const a = ((i + 0.5) / seg) * TAU; return [q * Math.sin(a), q * Math.cos(a), z]; }); return [...l, l[0]]; };
  const curve = (q) => -deep * (q / R) ** 2, qs = [0.12, 0.4, 0.7, 0.94, 1].map((f) => f * R);
  const rows = [...qs.map((q) => ring(q, curve(q))), ring(R + t, curve(R) - t), ring(R + t, curve(R) + 2 * t), ...qs.toReversed().slice(1).map((q) => ring(q, curve(q) + 2.4 * t))];
  k.drape(rows, { paint: (b, j) => (b === 3 ? 'accent' : b < 3 ? (b ? 'body' : 'patch') : b === 4 || b === 5 ? 'dark' : 'patch') });
  const at = (a, q, z) => [q * Math.sin(a), q * Math.cos(a), z];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; beam(k, [at(a, R * 0.2, 4 * t), at(a, R * 0.55, curve(R * 0.55) + 3.6 * t), at(a, R * 0.96, curve(R * 0.96) + 2.6 * t)], [[R * 0.035, R * 0.07], [R * 0.035, R * 0.06], [R * 0.03, R * 0.03]], { paint: 'dark', side: [Math.cos(a), -Math.sin(a), 0] }); } // ribs
  const F = -R * 0.86; // where the feed is
  for (let i = 0; i < struts; i++) { const a = ((i + 0.5) / struts) * TAU; pipe(k, at(a, R * 0.72, curve(R * 0.72) + t), at(a, R * 0.1, F), R * 0.03, { r1: R * 0.024, n: 6, paint: 'metal' }); }
  k.drum([0, 0], [[F - R * 0.16, 0.001, 0.001, 'dark'], [F - R * 0.16, R * 0.1, R * 0.1, 'dark'], [F - R * 0.03, R * 0.13, R * 0.13, 'accent'], [F + R * 0.05, R * 0.13, R * 0.13, 'patch'], [F + R * 0.16, R * 0.075, R * 0.075, 'dark'], [F + R * 0.16, 0.001, 0.001, 'lamp']], { seg: 12 });
  k.drum([0, 0], [[-R * 0.13, 0.001, 0.001, 'lamp'], [-R * 0.13, R * 0.05, R * 0.05, 'dark'], [-R * 0.02, R * 0.13, R * 0.13, 'dark'], [6 * t, R * 0.24, R * 0.24, 'dark'], [9 * t, R * 0.2, R * 0.2, 'dark'], [9 * t, 0.001, 0.001, 'dark']], { seg: 12 });
}
/** An emitter's horn, blowing along -z from `z0`: square for the Hegemony, round for the Compact; its throat lit, small. */
function horn(k, z0, long, w, iron, n = iron ? 4 : 12) {
  const line = (q) => (iron ? rect(q * 2, q * 1.7, q * 0.3) : ngon(n, q)), at = (rows) => rows.map(([d, q]) => [-z0 - d, line(q)]).toReversed();
  loft(k, at([[-0.3, w * 0.55], [long * 0.35, w * 0.55]]), { paint: 'dark', ends: ['dark', 'dark'] });
  const close = (l) => [...l, l[0]], ring = (d, q) => close(line(q).map(([x, y]) => [x, y, -z0 - d]));
  k.drape([ring(long * 0.3, w * 0.5), ring(long * 0.86, w * 0.98), ring(long, w), ring(long, w * 0.84), ring(long * 0.5, w * 0.42)], { paint: (b) => (b === 1 ? 'accent' : b < 1 ? 'body' : b === 2 ? 'patch' : 'dark') });
  loft(k, [[-z0 - long * 0.52, line(w * 0.44)], [-z0 - long * 0.3, line(w * 0.44)]], { paint: 'dark', ends: ['lamp', 'dark'] });
}
/** The mast's foot: the power pack, its cells and its radiators, from -9.4 to -3.6. */
function pack(r, iron) {
  const { k } = r, n = iron ? 8 : 20, line = (q) => (iron ? rect(q * 2, q * 2, q * 0.55) : ngon(n, q));
  const s = stack(k, [[-9.3, line(0.8)], [-8.8, line(1.35)], [-8.1, line(1.5)], [-7.8, line(1.5)], [-5.0, line(1.5)], [-4.7, line(1.5)], [-4.2, line(1.35)], [-3.6, line(0.85)]], { paint: (b) => (b === 2 || b === 4 ? 'accent' : 'body'), ends: ['dark', 'patch'] });
  if (iron) for (let i = 1; i < 8; i += 2) tiles(r, s.face(3, i), 1, 3, { salt: i });
  around(r, 4, 0.5, () => { // its cells: four standing tanks
    const at = [0, 0, -1.75], p = (y) => [at[0], y, at[2]];
    for (const [a, b, r0, r1] of [[-8.0, -7.7, 0.35, 0.58], [-7.7, -5.1, 0.58, 0.58], [-5.1, -4.8, 0.58, 0.35]]) pipe(k, p(a), p(b), r0, { r1, n: 12, paint: 'patch', ends: [a < -7.9, b > -5] });
    for (const y of [-7.1, -5.9]) pipe(k, p(y), p(y + 0.2), 0.64, { n: 12, paint: 'dark', ends: [true, true] });
  });
  around(r, 4, 0, (i) => { // a radiator each way: thick, its veins lit at the root
    if (i % 2) { block(k, [0.9, 1.5, 0.3], [0, -7.2, -1.55], { paint: 'dark' }); for (const y of [-6.9, -6.5, -6.1]) block(k, [0.56, 0.14, 0.1], [0, y, -1.72], { paint: 'lamp' }); return; }
    block(k, [0.5, 1.0, 1.0], [0, -6.9, -1.9], { paint: 'dark' });
    loft(k, [[-5.1, rect(0.22, 2.5, 0.06)], [-2.2, rect(0.3, 3.1, 0.08)]].map(([z, l]) => [z, l.map(([x, y]) => [x, y - 6.4])]), { paint: 'dark', ends: ['accent', 'dark'] });
    for (const s of [-1, 1]) for (const y of [-7.5, -6.8, -6.1, -5.4]) block(k, [0.1, 0.42, 2.5], [s * 0.16, y, -3.6], { paint: 'patch' });
  });
}
/** A: one great dish in a fork on the mast, a collar of six horns under it. */
function greatDish(iron) {
  return (k) => {
    const r = createRig(k), n = iron ? 8 : 20, line = (q) => (iron ? rect(q * 2, q * 2, q * 0.55) : ngon(n, q));
    pack(r, iron);
    stack(k, [[-3.8, line(0.95)], [-2.9, line(0.8)], [-2.6, line(1.5)], [-2.2, line(1.9)], [-0.9, line(1.9)], [-0.5, line(1.5)], [-0.2, line(0.95)], [1.2, line(0.85)], [1.3, line(1.25)], [1.8, line(1.25)]], { paint: (b) => (b === 3 ? 'patch' : b === 8 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
    around(r, 6, 0.5, () => { r.stand([0, -1.55, 0], [0.12, 0, 0], () => horn(k, 1.7, 1.75, 0.78, iron)); });
    for (const s of [-1, 1]) { // the fork
      beam(k, [[s * 0.8, 1.55, 0.35], [s * 1.75, 2.3, 0.5], [s * 1.75, 4.3, 0.6]], [[0.6, 0.9], [0.55, 0.9], [0.42, 0.8]], { paint: iron ? 'body' : 'patch', side: [0, 0, 1] });
      pipe(k, [s * 0.9, 4.1, 0.6], [s * 2.1, 4.1, 0.6], 0.42, { n: 12, paint: 'dark', ends: [true, true] });
      pipe(k, [s * 2.08, 4.1, 0.6], [s * 2.2, 4.1, 0.6], 0.26, { n: 12, paint: 'accent', ends: [true, true] });
    }
    block(k, [2.1, 1.3, 1.1], [0, 3.45, 0.75], { paint: 'dark' });
    r.stand([0, 4.1, 0.1], [0.42, 0, 0], () => dish(k, 4.9, 1.55, iron ? 8 : 12));
  };
}
/** B: a signal tower: a lantern of sending panels at its head, two lesser dishes on its flanks. */
function signalTower(iron) {
  return (k) => {
    const r = createRig(k), n = iron ? 8 : 20, line = (q) => (iron ? rect(q * 2, q * 2, q * 0.55) : ngon(n, q));
    pack(r, iron);
    stack(k, [[-3.8, line(0.95)], [-2.6, line(0.8)], [-2.5, line(1.1)], [-2.1, line(1.1)], [-2.0, line(0.8)], [1.0, line(0.75)], [1.1, line(1.1)], [1.5, line(1.1)], [1.6, line(0.8)], [3.0, line(1.0)], [3.6, line(2.1)], [3.9, line(2.1)]], { paint: (b) => (b === 2 || b === 6 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
    const head = stack(k, [[3.85, ngon(8, 2.3)], [4.2, ngon(8, 2.6)], [7.0, ngon(8, 1.95)], [7.3, ngon(8, 2.0)], [7.6, ngon(8, 1.6)], [8.2, ngon(8, 0.9)]], { paint: (b) => (b === 2 ? 'accent' : b === 1 ? 'dark' : 'body'), ends: ['dark', 'patch'] });
    for (let i = 0; i < 8; i++) { // its panels: each a frame of sending cells, one row of them lit
      const q = head.face(1, i); plate(k, q, [0.08, 0.92], [0.05, 0.95], { rise: 0.1, paint: 'patch' });
      for (let u = 0; u < 3; u++) for (let v = 0; v < 5; v++) plate(k, q, [0.16 + u * 0.235, 0.35 + u * 0.235], [0.1 + v * 0.165, 0.23 + v * 0.165], { rise: 0.17, paint: 'dark' });
      for (let u = 0; u < 3; u++) pane(k, q, [0.2 + u * 0.235, 0.31 + u * 0.235], [0.47, 0.52], 'lamp', 0.2);
    }
    stack(k, [[8.1, ngon(8, 0.5)], [9.2, ngon(8, 0.34)]], { paint: 'dark' }); stack(k, [[9.2, ngon(8, 0.38)], [9.5, ngon(8, 0.28)]], { paint: 'lamp' });
    for (const [y, yaw, pitch] of [[0.0, 0.5, 0.15], [-0.9, 2.75, 0.1]]) r.stand([0, y, 0], [0, yaw, 0], () => {
      block(k, [0.7, 0.7, 1.9], [0, -0.35, -1.5], { paint: 'dark' });
      r.stand([0, 0, -2.5], [pitch, 0, 0], () => dish(k, 2.35, 0.75, iron ? 8 : 10));
    });
    for (const s of [-1, 1]) r.stand([0, -0.6, 0], [0, s * 1.5 + 1.62, 0], () => { block(k, [1.1, 1.5, 0.9], [0, -0.75, -1.05], { paint: 'body', top: [0.9, 0.9] }); for (const y of [-0.45, -0.1, 0.25]) block(k, [0.7, 0.14, 0.08], [0, y, -1.5], { paint: 'dark' }); });
  };
}
const FINISH = { rim: null, finish: 'clean', glare: 0.55 };
const COMPACT = { ...FINISH, body: 0xf0f2f4, accent: 0x1f62c4, patch: 0xa6adb8, dark: 0x3c4450, glow: 0xbfe6ff };
const HEGEMONY = { ...FINISH, body: 0xa9b0b9, accent: 0xf07818, patch: 0x7a828d, dark: 0x343a42, glow: 0xffc878 };
const relay = (name, draw, palette) => ({ name, draw, palette, unit: 1.55, origin: true, radius: 15.5 });
export const RELAYS = [relay('compact relay A', greatDish(false), COMPACT), relay('compact relay B', signalTower(false), COMPACT), relay('hegemony relay A', greatDish(true), HEGEMONY), relay('hegemony relay B', signalTower(true), HEGEMONY)];
