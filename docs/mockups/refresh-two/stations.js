// The station you hold, two directions for each navy, as drawn for the owner to pick from. 10 of the drawing's units are its
// radius (gen/shipplan.js compactStationDesign and hegemonyStationDesign say where its boxes and turrets are). In a stood part -z is outward.
import { TAU, beam, block, loft, ngon, pipe, plate, rect, run, stack } from '../../../src/gen/shipkit/groundparts.js';
import { band, createRig, pane, polar, tiles, turret } from '../../../src/gen/shipkit/satparts.js';

const around = (r, n, off, draw) => { for (let i = 0; i < n; i++) { const a = ((i + off) / n) * TAU; r.stand([0, 0, 0], [0, -a, 0], () => draw(i, a)); } };
/** `n` lit windows in a dark strip along face `q`; every `dim`th is unlit. */
function windows(k, q, n, [v0, v1] = [0.3, 0.7], dim = 5, salt = 0) {
  plate(k, q, [0.03, 0.97], [Math.max(0.02, v0 - 0.12), Math.min(0.98, v1 + 0.12)], { rise: 0.04, paint: 'dark' });
  for (let i = 0; i < n; i++) if ((i * 7 + salt) % dim) pane(k, q, [(i + 0.24) / n, (i + 0.76) / n], [v0, v1], 'lamp', 0.06);
}
/** Light turret `i` on a flat pad `out` along -z, `y` up, over (`s` 1) or under (-1). */
const gun = (r, i, out, y, s, size = 0.46) => turret(r, i, [0, y, -out], s > 0 ? [0, 0, 0] : [0, 0, Math.PI], size, { up: 0.25, lifts: false });
/** A hangar whose mouth is at z = -`z1`, `w` by `h` about height `y`, back to -`z0`: thick walls, a lit back, strips of light in its roof and its floor, a small craft parked in it. */
function hangar(k, z0, z1, w, h, y = 0, { wall = 0.34, lip = 'accent' } = {}) {
  const long = z1 - z0, mid = -(z0 + z1) / 2;
  for (const s of [-1, 1]) {
    block(k, [wall, h + 2 * wall, long], [s * (w + wall) / 2, y - h / 2 - wall, mid], { paint: 'body', cut: 0.1 });
    block(k, [w, wall, long], [0, y + (s > 0 ? h / 2 : -h / 2 - wall), mid], { paint: 'body' });
    block(k, [wall * 0.7, h, 0.12], [s * (w + wall * 0.3) / 2 - s * 0.05, y - h / 2, -z1 - 0.06], { paint: lip });
    block(k, [0.07, 0.05, long * 0.84], [s * w * 0.3, y + h / 2 - 0.06, mid], { paint: 'lamp' });
    block(k, [0.06, 0.03, long * 0.9], [s * w * 0.4, y - h / 2, mid], { paint: 'lamp' });
  }
  block(k, [w + 0.1, h + 0.1, 0.2], [0, y - h / 2 - 0.05, -z0 - 0.1], { paint: 'patch' });
  block(k, [w * 0.72, h * 0.42, 0.06], [0, y - h * 0.16, -z0 - 0.22], { paint: 'lamp' });
  block(k, [w * 0.3, h * 0.2, long * 0.45], [0, y - h / 2, mid + long * 0.05], { paint: 'dark', top: [0.5, 0.7] });
  block(k, [w * 0.66, h * 0.07, long * 0.2], [0, y - h * 0.42, mid + long * 0.14], { paint: 'dark' });
  block(k, [w + 2 * wall, wall * 0.5, 0.14], [0, y + h / 2 + wall * 0.4, -z1 - 0.07], { paint: lip });
}
/** The same with a round shell, for the Compact: `w` by `h` from its middle to its wall. */
function roundHangar(k, z0, z1, w, h) {
  const ring = (a, b, z) => { const l = Array.from({ length: 20 }, (_, i) => { const t = (i / 20) * TAU, e = (v) => Math.sign(v) * Math.abs(v) ** 0.62; return [a * e(Math.cos(t)), b * e(Math.sin(t)), -z]; }); return [...l, l[0]]; };
  k.drape([ring(w + 0.1, h + 0.1, z0 - 0.3), ring(w + 0.42, h + 0.42, z0 + 0.3), ring(w + 0.42, h + 0.42, z1 - 0.7), ring(w + 0.46, h + 0.46, z1 - 0.7), ring(w + 0.46, h + 0.46, z1 - 0.3), ring(w + 0.3, h + 0.3, z1), ring(w, h, z1), ring(w, h, z0)], { paint: (b) => (b === 4 ? 'accent' : b === 5 || b === 3 ? 'patch' : b === 6 ? 'dark' : 'body') });
  loft(k, [[-z0 - 0.02, ring(w + 0.06, h + 0.06, z0)], [0.3 - z0, ring(w + 0.06, h + 0.06, z0)]].map(([z, l]) => [z, l.slice(0, 20).map(([x, y]) => [x, y])]), { paint: 'patch', ends: ['patch', 'dark'] });
  const mid = -(z0 + z1) / 2, long = z1 - z0;
  block(k, [w * 1.1, h * 0.8, 0.08], [0, -h * 0.3, -z0 - 0.06], { paint: 'lamp' });
  for (const s of [-1, 1]) { block(k, [0.16, 0.08, long * 0.86], [s * w * 0.5, h - 0.14, mid], { paint: 'lamp' }); block(k, [0.12, 0.06, long * 0.9], [s * w * 0.62, 0.02 - h, mid], { paint: 'lamp' }); }
  block(k, [0.7, 0.4, 1.1], [0, 0.02 - h, mid], { paint: 'body', top: [0.5, 0.7] }); block(k, [1.7, 0.1, 0.5], [0, 0.16 - h, mid + 0.25], { paint: 'accent' });
}
/** A docking arm from `z0` to `z1` out: a tube in a tube, its collar, and a lit ring where a ship is taken. */
function dock(k, z0, z1, r, y = 0) {
  const p = (z) => [0, y, -z], mid = z0 + (z1 - z0) * 0.55;
  pipe(k, p(z0), p(mid), r, { n: 12, paint: 'patch', ends: [true, true] });
  pipe(k, p(mid - 0.1), p(mid + 0.16), r * 1.18, { n: 12, paint: 'dark', ends: [true, true] });
  pipe(k, p(mid), p(z1 - 0.2), r * 0.74, { n: 12, paint: 'metal', ends: [true, true] });
  pipe(k, p(z1 - 0.42), p(z1 - 0.14), r * 1.24, { n: 12, paint: 'accent', ends: [true, true], cap: 'dark' });
  pipe(k, p(z1 - 0.15), p(z1 - 0.06), r * 0.86, { n: 12, paint: 'lamp', ends: [true, true] });
  pipe(k, p(z1 - 0.1), p(z1), r * 0.7, { n: 12, paint: 'dark', ends: [true, true] });
}
/** A tank lying from `a` to `b`, round ended, a strap at each third. */
function tank(k, a, b, r, paint = 'patch') {
  const at = (t) => a.map((v, i) => v + (b[i] - v) * t);
  for (const [t0, t1, r0, r1] of [[0, 0.1, r * 0.55, r], [0.1, 0.9, r, r], [0.9, 1, r, r * 0.55]]) pipe(k, at(t0), at(t1), r0 === r ? r : r0, { r1, n: 12, paint, ends: [t0 === 0, t1 === 1] });
  for (const t of [0.3, 0.7]) pipe(k, at(t - 0.03), at(t + 0.03), r * 1.06, { n: 12, paint: 'dark', ends: [true, true] });
}
/** An aerial: a stepped post and a small dish beside its head. */
function aerial(k, [x, y, z], h, r, n = 8) {
  const ring = (q) => ngon(n, q).map(([a, c]) => [a + x, c + z]);
  stack(k, [[y - 0.1, ring(r)], [y + h * 0.5, ring(r * 0.8)], [y + h * 0.5, ring(r * 0.55)], [y + h, ring(r * 0.45)]], { paint: (b) => (b ? 'metal' : 'dark'), ends: [null, 'dark'] });
  stack(k, [[y + h, ring(r * 0.55)], [y + h + 0.14, ring(r * 0.4)]], { paint: 'lamp', ends: [null, 'lamp'] });
}

// ---------- the Compact ----------
/** Its hub: a round tower through `rows`, its window bands `lit`. */
function tower(r, rows, lit, n = 16, blue = []) {
  const { k } = r, s = stack(k, rows.map(([y, q]) => [y, ngon(n, q)]), { paint: (b) => (blue.includes(b) ? 'accent' : 'body'), ends: ['dark', 'patch'] });
  for (const b of lit) for (let i = 0; i < n; i++) windows(k, s.face(b, i), 2, [0.3, 0.7], 6, i);
}
/** A wheel's tube from angle `a0` to `a1`, `R` out, by its section [[out, up], ...]; `paint(column)`. */
function tube(k, R, sect, a0, a1, n, paint) {
  const rows = Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [...sect, sect[0]].map(([x, y]) => polar(a, R + x, y)); });
  k.drape(rows, { paint: (i, j) => paint(Math.floor(j)) });
  return (i, j) => [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]];
}
const SECT = [[-0.72, -0.34], [-0.42, -0.72], [0.42, -0.72], [0.8, -0.34], [0.8, 0.34], [0.42, 0.72], [-0.42, 0.72], [-0.72, 0.34]];
/** A: a wheel with a town in its rim, two great hangars on it and four docking arms. */
function wheelPort(k) {
  const r = createRig(k);
  tower(r, [[-6.1, 0.7], [-5.5, 1.35], [-4.1, 1.75], [-3.3, 1.75], [-2.9, 1.75], [-1.3, 1.9], [-0.9, 2.3], [0.9, 2.3], [1.3, 1.9], [2.6, 1.55], [3.15, 1.55], [3.5, 2.05], [4.1, 2.15], [4.25, 1.9], [4.7, 1.15], [5.1, 1.1], [5.6, 0.7]], [3, 9, 11], 16, [2, 7, 14]);
  band(k, 1.35, 1.9, 0.3, 0.12, { n: 16 }); band(k, -1.35, 1.9, 0.3, 0.12, { n: 16 });
  around(r, 16, 0.5, (i) => { if (i % 2) pane(k, [[-0.3, -0.3, -2.33], [0.3, -0.3, -2.33], [0.3, 0.3, -2.33], [-0.3, 0.3, -2.33]], [0, 1], [0, 1], 'lamp', 0); });
  const N = 20, GAP = 0.2; // the rim, in two arcs between the hangars
  for (const half of [0, 1]) {
    const a0 = TAU / 4 + half * Math.PI + GAP, a1 = a0 + Math.PI - 2 * GAP, face = tube(k, 8.5, SECT, a0, a1, N, (j) => (j === 4 || j === 2 ? 'accent' : j === 7 ? 'patch' : 'body'));
    for (let i = 0; i < N; i++) {
      const q = face(i, 3), a = (a0 + ((a1 - a0) * (i + 0.5)) / N) / TAU;
      if (i % 4 !== 1) { windows(k, [q[1], q[0], q[3], q[2]], 2, [0.3, 0.7], 5, i); continue; }
      around(r, 1, a, () => { block(k, [0.34, 1.62, 0.22], [0, -0.81, -9.32], { paint: 'patch' }); for (const y of [0.68, -0.84]) block(k, [0.34, 0.16, 1.1], [0, y, -8.5], { paint: 'patch' }); }); // a frame round it
    }
  }
  around(r, 4, 0, (i) => { // its spokes: a lit passage, a tank slung under each
    loft(k, [[-7.9, rect(0.9, 0.62, 0.16)], [-1.7, rect(1.1, 0.8, 0.2)]], { paint: 'body' });
    for (const z of [3.1, 4.6, 6.1]) { block(k, [1.22, 0.94, 0.22], [0, -0.47, -z], { paint: 'patch' }); for (const s of [-1, 1]) block(k, [0.06, 0.16, 0.7], [s * 0.52, -0.08, -z - 0.72], { paint: 'lamp' }); }
    if (i % 2) for (const s of [-1, 1]) tank(k, [s * 0.5, -0.95, -2.7], [s * 0.5, -0.95, -6.4], 0.42);
  });
  around(r, 2, 0.5, () => {
    roundHangar(k, 7.1, 10, 1.75, 1.0);
    loft(k, [[-9.5, rect(1.5, 0.5, 0.14)], [-7.6, rect(1.9, 0.9, 0.2)]].map(([z, l]) => [z, l.map(([x, y]) => [x, y + 1.3])]), { paint: 'body' });
    for (const x of [-0.45, 0, 0.45]) block(k, [0.3, 0.2, 0.1], [x, 1.28, -9.5], { paint: 'lamp' });
    for (const s of [-1, 1]) block(k, [0.16, 0.16, 0.16], [s * 1.5, 1.02, -9.86], { paint: s > 0 ? 'vein' : 'lamp' });
  });
  for (const a of [1, 5, 7, 11]) around(r, 1, a / 12, () => dock(k, 9.1, 10.2, 0.46));
  around(r, 6, 0, (i) => { const s = i % 2 ? -1 : 1; stack(k, [[s * 0.66, ngon(12, 0.72)], [s * 0.86, ngon(12, 0.62)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z - 8.5])]).sort((p, q) => p[0] - q[0]), { paint: 'patch', ends: ['dark', 'dark'] }); gun(r, i, 8.5, s * 0.86, s, 0.5); });
  aerial(k, [0, 5.6, 0], 1.5, 0.36, 12); for (const a of [0.9, 4]) aerial(k, [1.45 * Math.sin(a), 4.35, 1.45 * Math.cos(a)], 0.9, 0.17);
  around(r, 3, 0.5, () => { block(k, [0.34, 0.3, 1.3], [0, -4.75, -1.7], { paint: 'dark' }); block(k, [1.5, 2.0, 0.12], [0, -5.6, -2.25], { paint: 'dark' }); for (const x of [-0.5, 0, 0.5]) block(k, [0.34, 1.8, 0.2], [x, -5.5, -2.25], { paint: 'patch' }); });
}
/** B: six round houses joined in a ring, and the harbour in the tower's waist. */
function sixHouses(k) {
  const r = createRig(k);
  tower(r, [[-6.1, 0.8], [-5.2, 1.5], [-4.7, 1.5], [-3.4, 1.5], [-2.6, 2.7], [-1.3, 3.0], [-1.1, 3.0]], [2], 18, [4]);
  tower(r, [[1.1, 3.0], [1.3, 3.0], [2.2, 2.6], [2.9, 1.5], [3.4, 1.45], [4.1, 1.45], [4.5, 1.85], [5.1, 1.85], [5.7, 1.2], [6, 0.6]], [4, 6], 18, [1]);
  stack(k, [[-1.15, ngon(18, 1.5)], [1.15, ngon(18, 1.5)]], { paint: 'patch', ends: [null, null] });
  around(r, 6, 0.5, () => { block(k, [0.5, 2.3, 1.3], [0, -1.15, -2.3], { paint: 'patch' }); block(k, [0.2, 1.3, 0.1], [0, -0.65, -2.98], { paint: 'accent' }); });
  around(r, 6, 0, (i) => { // a mouth of the harbour, lit from inside, and the passage out of it under its floor
    block(k, [1.5, 0.5, 0.1], [0, -0.1, -1.56], { paint: 'lamp' }); block(k, [1.7, 0.06, 0.1], [0, 1.02, -2.75], { paint: 'lamp' });
    if (i % 2) { block(k, [0.5, 0.3, 0.9], [0, -1.12, -2.2], { paint: 'dark', top: [0.5, 0.7] }); block(k, [1.1, 0.08, 0.4], [0, -1, -1.95], { paint: 'dark' }); }
  });
  around(r, 6, 0, (i) => { // a house: round, lying along the ring, its rooms in two rows, a blue band at each end
    const L = 2.5, q = 1.3, ring = (x, rr) => ngon(16, rr).map(([a, b]) => [x, a, b - 8.5]), xs = [[-L, 0.72], [-L + 0.5, 1.15], [-L + 0.9, q], [-L + 1.3, q], [L - 1.3, q], [L - 0.9, q], [L - 0.5, 1.15], [L, 0.72]];
    k.drape(xs.map(([x, rr]) => { const c = ring(x, rr); return [...c, c[0]]; }), { paint: (b) => (b === 2 || b === 4 ? 'accent' : b === 0 || b === 6 ? 'patch' : 'body'), ends: ['patch', 'patch'] });
    for (const [y0, y1] of [[0.18, 0.5], [-0.5, -0.18]]) { const z = (y) => -8.5 - Math.sqrt(q * q - y * y) * 0.995 - 0.03; block(k, [2.4, 0.5, 0.1], [0, (y0 + y1) / 2 - 0.25, z((y0 + y1) / 2) + 0.04], { paint: 'dark' }); for (let j = 0; j < 7; j++) if ((j + i) % 5) block(k, [0.19, 0.24, 0.1], [-0.96 + j * 0.32, (y0 + y1) / 2 - 0.12, z((y0 + y1) / 2)], { paint: 'lamp' }); }
    loft(k, [[-7.5, rect(0.8, 0.5, 0.14)], [-2.5, rect(1, 0.6, 0.16)]].map(([z, l]) => [z, l.map(([x, y]) => [x, y + (z < -5 ? 0 : -1.5)])]), { paint: 'body' });
    const s = i % 2 ? -1 : 1;
    stack(k, [[s * 1.1, ngon(12, 0.85)], [s * 1.46, ngon(12, 0.68)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z - 8.5])]).sort((p, t) => p[0] - t[0]), { paint: 'patch', ends: ['dark', 'dark'] });
    gun(r, i, 8.5, s * 1.46, s, 0.5);
  });
  around(r, 6, 0.5, (i) => { // what joins one to the next, and on four of them a docking arm
    pipe(k, [-2.2, 0, -7.4], [2.2, 0, -7.4], 0.5, { n: 12, paint: 'patch', ends: [true, true] });
    for (const x of [-0.9, -0.3, 0.3, 0.9]) pipe(k, [x - 0.1, 0, -7.4], [x + 0.1, 0, -7.4], 0.62, { n: 12, paint: 'dark', ends: [true, true] });
    if (i % 3) dock(k, 7.6, 9.9, 0.46);
  });
  around(r, 4, 0.5, () => tank(k, [0, -3.3, -1.85], [0, -5.9, -1.5], 0.62)); // tanks round its foot
  aerial(k, [0, 5.9, 0], 1.4, 0.4, 12);
}

// ---------- the Hegemony ----------
/** A block of iron: `rows` of [y, wide, deep], its corners cut by `cut`, plated, its rows `lit` windows. */
function iron(r, rows, cut, lit = [], { salt = 0, orange = [], at = [0, 0], nu = 3 } = {}) {
  const { k } = r, s = stack(k, rows.map(([y, w, d]) => [y, rect(w, d, cut, ...at)]), { paint: (b) => (orange.includes(b) ? 'accent' : 'body'), ends: ['dark', 'patch'] });
  for (let b = 0; b < rows.length - 1; b++) for (let i = 0; i < 8; i += 1) {
    if (orange.includes(b) || rows[b + 1][0] - rows[b][0] < 0.3) continue;
    if (lit.includes(b)) { const q = s.face(b, i), wide = Math.hypot(q[1][0] - q[0][0], q[1][2] - q[0][2]); if (i % 2 === 0) windows(k, q, Math.max(2, Math.round(wide / 0.46)), [0.36, 0.64], 5, i + b); } else tiles(r, s.face(b, i), i % 2 ? 1 : nu, 1, { salt: salt + b * 9 + i, rise: 0.07 });
  }
}
/** Its tower over the keep, on the roof at `y`. */
function bridge(r, y, [x, z], s = 1) {
  const { k } = r, row = (h, w, d) => [y + h * s, w * s, d * s];
  iron(r, [row(-0.1, 2.3, 2.3), row(0.9, 1.9, 1.9), row(1.0, 2.5, 2.3), row(1.5, 2.5, 2.3), row(1.7, 1.9, 1.7)], 0.35 * s, [2], { at: [x, z], nu: 2 });
  block(k, [1.5 * s, 0.14, 1.3 * s], [x, y + 1.68 * s, z], { paint: 'accent' });
  aerial(k, [x - 0.4 * s, y + 1.7 * s, z + 0.3 * s], 1.3 * s, 0.26 * s); aerial(k, [x + 0.45 * s, y + 1.7 * s, z], 0.8 * s, 0.24 * s);
}
/** A: a stepped keep, and a hangar tower at the end of each arm. */
function fourTowers(k) {
  const r = createRig(k);
  iron(r, [[-4.6, 2.6, 2.6], [-4.0, 4.0, 4.0], [-2.9, 5.0, 5.0], [-2.6, 7.4, 7.4], [-1.9, 7.6, 7.6], [-1.6, 5.6, 5.6], [1.5, 5.6, 5.6], [1.7, 8.8, 8.8], [2.5, 8.6, 8.6], [2.8, 7, 7], [3.6, 6.6, 6.6], [3.8, 5, 5], [4.5, 4.6, 4.6]], 1.1, [3, 7, 9], { nu: 4 });
  for (const [y, w] of [[2.5, 8.66], [3.6, 6.66], [-1.95, 7.66]]) stack(k, [[y - 0.02, rect(w, w, 1.1)], [y + 0.16, rect(w, w, 1.1)]], { paint: 'accent', ends: ['dark', 'patch'] });
  bridge(r, 4.5, [0, 0]);
  around(r, 4, 0, (i) => {
    loft(k, [[-7.6, [[-0.9, -0.9], [0.9, -0.9], [1.2, 0.1], [0.8, 0.75], [-0.8, 0.75], [-1.2, 0.1]]], [-2.6, [[-1.1, -1.1], [1.1, -1.1], [1.4, 0.1], [1, 0.9], [-1, 0.9], [-1.4, 0.1]]]], { paint: 'body' });
    for (const z of [3.6, 4.9, 6.2]) { block(k, [1.5, 0.18, 1.0], [0, 0.76, -z], { paint: 'patch', top: [0.9, 0.9] }); for (const s of [-1, 1]) block(k, [0.1, 0.18, 0.62], [s * 1.28, 0, -z], { paint: 'lamp' }); }
    for (const s of [-1, 1]) tank(k, [s * 0.55, -1.35, -3.5], [s * 0.55, -1.35, -6.7], 0.46);
    for (const s of [-1, 1]) iron(r, s > 0 ? [[1, 3.5, 2.9], [1.5, 3.5, 2.9], [1.75, 2.6, 2.2]] : [[-1.75, 2.6, 2.2], [-1.5, 3.5, 2.9], [-1, 3.5, 2.9]], 0.5, [], { at: [0, -8.55], salt: i, nu: 2 });
    hangar(k, 7.2, 9.95, 2.6, 1.6, 0, { wall: 0.42 });
    block(k, [3.56, 0.16, 2.96], [0, 1.36, -8.55], { paint: 'accent' });
    for (const s of [-1, 1]) r.stand([0, 0, -8.55], [0, -s * Math.PI / 2, 0], () => { // its side walls: two armour plates, and a slit of rooms between
      for (const y of [-0.95, 0.35]) for (const x of [-0.62, 0.62]) block(k, [1.1, 0.6, 0.14], [x, y, -1.74], { paint: 'body', top: [0.94, 1] });
      block(k, [2.3, 0.42, 0.06], [0, -0.28, -1.73], { paint: 'dark' }); for (let j = 0; j < 5; j++) if ((i + j + s) % 4) block(k, [0.24, 0.2, 0.06], [-0.84 + j * 0.42, -0.17, -1.76], { paint: 'lamp' });
    });
    gun(r, i * 2, 8.6, 1.74, 1, 0.56); gun(r, i * 2 + 1, 8.6, -1.74, -1, 0.56);
  });
}
/** B: one great gate through the keep, a lit strip in to it from each side, and a round bastion at each end. */
function greatGate(k) {
  const r = createRig(k);
  for (const s of [-1, 1]) iron(r, [[-1.3, 1.7, 7.4], [0.2, 1.9, 7.8], [0.5, 1.9, 7.8], [2.6, 1.7, 7.2]], 0.4, [2], { at: [s * 2.55, 0], salt: s, nu: 5 });
  iron(r, [[2.5, 7.2, 7.6], [3.2, 7.2, 7.6], [3.4, 5.9, 6.2], [4.1, 5.6, 5.9]], 0.9, [2], { nu: 5 });
  stack(k, [[3.1, rect(7.3, 7.7, 0.9)], [3.3, rect(7.3, 7.7, 0.9)]], { paint: 'accent', ends: ['dark', 'patch'] });
  iron(r, [[-4.6, 2.4, 2.4], [-3.9, 3.6, 3.6], [-3.1, 4.4, 4.4], [-2.9, 6.4, 6.4], [-2.2, 6.6, 6.6], [-1.2, 6.2, 6.8]], 1, [3], { nu: 4 });
  bridge(r, 4.1, [-1.2, 0.8], 1.05);
  for (const x of [0.9, 2]) tank(k, [x, 4.5, -2], [x, 4.5, 2], 0.46);
  for (const s of [-1, 1]) { // the gate's frame, and lights down its roof and its walls
    for (const e of [-1, 1]) { block(k, [0.34, 3.5, 0.24], [s * 1.75, -0.9, e * 3.95], { paint: 'accent' }); }
    block(k, [0.12, 0.08, 6.8], [s * 0.8, 2.4, 0], { paint: 'lamp' }); block(k, [0.06, 0.26, 6.4], [s * 1.6, 0.9, 0], { paint: 'lamp' });
    block(k, [3.8, 0.34, 0.24], [0, 2.3, s * 3.95], { paint: 'accent' });
  }
  around(r, 4, 0, (i) => {
    const strip = i % 2 === 0;
    if (strip) { // the strip: a deck on girders, its edge lights
      block(k, [3.0, 0.4, 6.0], [0, -0.95, -5.2], { paint: 'patch' }); block(k, [2.5, 0.06, 5.9], [0, -0.55, -5.2], { paint: 'dark' });
      for (const s of [-1, 1]) for (let j = 0; j < 7; j++) block(k, [0.14, 0.08, 0.34], [s * 1.12, -0.5, -3.2 - j * 0.72], { paint: 'lamp' });
      for (let j = 0; j < 4; j++) block(k, [0.14, 0.02, 0.7], [0, -0.49, -3.4 - j * 1.2], { paint: 'accent' });
      for (const s of [-1, 1]) beam(k, [[s, -2.4, -2.8], [s, -1.0, -6.6]], [[0.34, 0.4]], { paint: 'metal', side: [1, 0, 0] });
    } else { // a pier: an armoured passage, with a docking arm off each side of it
      loft(k, [[-7.4, rect(1.7, 1.5, 0.4)], [-2.9, rect(2.1, 1.9, 0.5)]], { paint: 'body' });
      for (const z of [4.1, 5.6]) for (const s of [-1, 1]) r.stand([0, 0, -z - 0.3], [0, -s * Math.PI / 2, 0], () => dock(k, 0.8, 2.7, 0.44));
      for (const z of [3.7, 5.0, 6.4]) block(k, [2.1, 1.84, 0.3], [0, -0.92, -z], { paint: 'patch' });
    }
    const at = (rows) => rows.map(([y, q]) => [y, ngon(8, q).map(([x, z]) => [x, z - 8.45])]), low = strip ? -0.55 : 0;
    const s = stack(k, at([[low - 1.5, 1.0], [low - 1.1, 1.55], [low - 0.3, 1.68], [low + 0.1, 1.68], [low + 0.8, 1.5], [low + 1.1, 1.1]]), { paint: (b) => (b === 2 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
    for (let j = 0; j < 8; j++) { tiles(r, s.face(3, j), 1, 1, { salt: i + j }); if (j % 2) windows(k, s.face(1, j), 2, [0.4, 0.7]); else tiles(r, s.face(1, j), 1, 1, { salt: i * j }); }
    gun(r, i * 2, 8.45, low + 1.05, 1, 0.56); gun(r, i * 2 + 1, 8.45, low - 1.45, -1, 0.56);
  });
  run(k, [[2.9, 3.4, 2.6], [2.9, 4.5, 2.6], [2, 4.5, 2.4]], 0.16, { paint: 'metal' });
}

const FINISH = { rim: null, finish: 'clean', glare: 0.55 };
const COMPACT = { ...FINISH, body: 0xf0f2f4, accent: 0x1f62c4, patch: 0xa6adb8, dark: 0x3c4450, glow: 0xcfeaff };
const HEGEMONY = { ...FINISH, body: 0xa9b0b9, accent: 0xf07818, patch: 0x7a828d, dark: 0x343a42, glow: 0xffc878 };
/** Drawn to fit today's hit boxes: the Compact's ring is 29 out from the middle, the ends of the Hegemony's arms 35. */
const station = (name, draw, palette) => ({ name, draw, palette, unit: name.startsWith('compact') ? 3.4 : 4.15, origin: true, radius: 46 });
export const STATIONS = [station('compact A', wheelPort, COMPACT), station('compact B', sixHouses, COMPACT), station('hegemony A', fourTowers, HEGEMONY), station('hegemony B', greatGate, HEGEMONY)];
