// The two guns (chapter 3's relic), three looks of the pair, drawn into the ship kit. Forward is -z. `s` is the side of
// your ship a gun keeps to, -1 the left (the Compact's), 1 the right (the Hegemony's): its inner face looks at your ship.
// Dials: `kick`, the barrel thrown back by a shot; `act`, 0 tucked in behind you to 1 out and ready.
import { heavy } from '../../../src/gen/shipkit/guns.js';

const NONE = { both: false };
/** Numbers `keys` ([z, ...values], z rising) at z, on a curve through them. */
function along(keys, z) {
  const i = Math.min(keys.length - 2, Math.max(0, keys.findLastIndex((k) => k[0] <= z))), a = keys[i], b = keys[i + 1], u = (z - a[0]) / (b[0] - a[0]), e = u * u * (3 - 2 * u) * 0.5 + u * 0.5;
  return a.map((v, c) => (c ? v + (b[c] - v) * e : z));
}

const thrown = (far) => (st) => ({ slide: [0, 0, far * st.kick] });
/** A muzzle `l` long whose mouth is at z, `r` out and bored, its charge showing at the bottom. */
function muzzle(k, [x, y, z], r, l, paint, ring = 'round') {
  const at = (zz, w, p, heat) => [zz, w, w, p, heat];
  k.drum([x, y], [at(z + r * 1.2, 0.001, 'fire', 1), at(z + r * 1.2, r * 0.62, 'soot', 0.6), at(z, r * 0.62, 'dark'), at(z, r, 'dark'), at(z + l * 0.22, r, paint), at(z + l, r, paint), at(z + l, 0.001, paint)], { ring, seg: 14, both: false });
}

// ---------- 1. One gun, split down the middle ----------
// Half a body round its outer side, [x, y] of its half width and height from the cut's top to its foot; then the cut
// itself, hollowed, where the barrel and the charge lie open to your ship.
const HOLLOW = [[0, -0.56], [0.5, -0.5], [0.5, 0.5], [0, 0.56]];
const ROUND = [[0, 1], [0.34, 0.95], [0.68, 0.74], [0.92, 0.4], [1, 0], [0.92, -0.4], [0.66, -0.76], [0.32, -0.96], [0, -1], ...HOLLOW];
const BLOCK = [[0, 1], [0.55, 1], [0.6, 0.98], [1, 0.5], [1, 0.44], [1, -0.44], [0.95, -0.52], [0.62, -1], [0, -1], ...HOLLOW];
// Both halves have one outline from the side: [z, half width, top, foot].
const HALF = [[-1.25, 0.24, 0.26, 0.24], [-0.75, 0.38, 0.38, 0.34], [-0.1, 0.5, 0.52, 0.46], [0.55, 0.56, 0.56, 0.46], [1.05, 0.48, 0.48, 0.36], [1.5, 0.3, 0.3, 0.24]];

function half(k, s, section, zs, paint) {
  const rows = zs.map((z, i) => { const [, w, t, b] = along(HALF, z), shut = i === 0 || i === zs.length - 1; return [...section, section[0]].map(([x, y], j) => [s * w * (shut && j > 8 && j < 13 ? 0 : x), y * (y > 0 ? t : b), z]); });
  k.drape(rows, { paint: (i, j) => (j >= 8 ? (j === 8 || j === 12 ? 'metal' : 'dark') : paint((zs[i] + zs[i + 1]) / 2, j)), ends: ['dark', 'dark'] });
}
/** The charge in the hollow: a lit bar, hooped to the wall behind it. */
function charge(k, s) {
  k.rod([s * 0.2, 0, 1.08], [s * 0.2, 0, 0.08], 0.17, { paint: 'lamp', seg: 14 });
  for (const z of [0.1, 0.42, 0.74, 1.06]) k.box([0.32, 0.46, 0.07], [s * 0.2, 0, z], { ...NONE, paint: 'metal', cut: 0.05 });
}
/** The crests that stand on the cut's edge, above and below: one shape on both, so that joined they are one. */
function crests(k, s, thick, paint) {
  for (const up of [1, -1]) {
    const y = up > 0 ? 0.4 : -0.32, row = (h, z0, z1, t) => [[s * 0.03, y + up * h, z0], [s * (0.03 + t), y + up * h, z0 + 0.14], [s * (0.03 + t), y + up * h, z1 - 0.1], [s * 0.03, y + up * h, z1], [s * 0.03, y + up * h, z0]];
    k.drape([row(0, 0.2, 1.3, thick), row(0.17, 0.5, 1.4, thick), row(0.32, 0.95, 1.52, thick * 0.7)], { paint: (i) => (i ? paint : 'body'), ends: ['dark', paint] });
  }
}

function splitCompact(k, s) {
  const zs = [-1.25, -1.1, -0.92, -0.75, -0.55, -0.32, -0.1, 0.12, 0.34, 0.55, 0.72, 0.9, 1.05, 1.2, 1.35, 1.5];
  half(k, s, ROUND, zs, (z, j) => (z > -0.66 && z < -0.44 ? 'accent' : z > 1.1 ? 'patch' : (j === 3 || j === 4) && z > -0.1 && z < 0.9 ? 'accent' : 'body'));
  charge(k, s);
  k.move([s * 0.16, 0, -0.9], thrown(0.3), () => {
    k.rod([s * 0.16, 0, -0.32], [s * 0.16, 0, -1.7], 0.12, { r1: 0.11, paint: 'metal', seg: 12 });
    k.rod([s * 0.16, 0, -1.42], [s * 0.16, 0, -2.62], 0.19, { r1: 0.16, paint: 'body', seg: 14 });
    for (const z of [-1.6, -1.78]) k.rod([s * 0.16, 0, z], [s * 0.16, 0, z - 0.07], 0.2, { paint: 'lamp', seg: 14 });
    muzzle(k, [s * 0.16, 0, -2.95], 0.2, 0.42, 'accent');
  });
  crests(k, s, 0.1, 'accent');
  // Two shells laid over its outer side, lifting off it as it comes out, a lit seam between them.
  k.rod([s * 0.5, 0, -0.2], [s * 0.53, 0, 0.95], 0.05, { paint: 'lamp', seg: 8 });
  for (const up of [1, -1]) k.move([s * 0.3, up * 0.2, 0.3], (st) => ({ slide: [s * 0.07 * st.act, up * 0.07 * st.act, 0] }), () => {
    const ring = [[0.4, 0.9], [0.72, 0.7], [0.93, 0.4], [0.99, 0.14]];
    k.drape([-0.5, -0.2, 0.2, 0.6, 1, 1.24].map((z) => {
      const [, w, t, f] = along(HALF, z), end = z < -0.4 || z > 1.2 ? 0.45 : 1, at = (o) => ([x, y]) => [s * (x * end * w + o * x), up * (y * end * (up > 0 ? t : f) + o * y + (1 - end) * 0.2), z];
      const out = ring.map(at(0.09)), inn = [...ring].reverse().map(at(-0.03));
      return [...out, ...inn, out[0]];
    }), { paint: (i, j) => (j > 2 ? 'dark' : i === 3 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  });
  k.bell([s * 0.15, 0.02, 1.7], 0.17, 0.2, { ...NONE, still: true, seg: 14 });
}

function splitHegemony(k, s) {
  const zs = [-1.25, -0.75, -0.1, 0.55, 1.05, 1.5];
  half(k, s, BLOCK, zs, (z, j) => (z < -0.75 ? 'patch' : j === 0 || j === 7 ? 'patch' : z > 1.05 ? 'patch' : 'body'));
  charge(k, s);
  k.move([s * 0.16, 0, -0.9], thrown(0.3), () => {
    k.box([0.18, 0.26, 1.05], [s * 0.14, 0, -0.87], { ...NONE, paint: 'metal' });
    k.box([0.34, 0.4, 0.42], [s * 0.19, 0, -1.56], { ...NONE, paint: 'patch' });
    k.rod([s * 0.18, 0, -1.7], [s * 0.18, 0, -2.6], 0.15, { paint: 'metal', seg: 10 });
    for (const z of [-1.5, -1.66]) k.box([0.36, 0.26, 0.07], [s * 0.19, 0, z], { ...NONE, paint: 'lamp', cut: 0 });
    muzzle(k, [s * 0.19, 0, -2.95], 0.25, 0.5, 'accent', 'square');
    k.box([0.4, 0.42, 0.12], [s * 0.19, 0, -2.22], { ...NONE, paint: 'patch' });
  });
  crests(k, s, 0.17, 'accent');
  // Slabs of armour hung on its outer side, drawn close as it tucks in.
  for (const [z, l, paint] of [[-0.42, 0.46, 'body'], [0.12, 0.54, 'accent'], [0.7, 0.54, 'body']]) k.move([s * 0.5, 0, z], (st) => ({ slide: [s * 0.08 * st.act, 0, 0] }), () => {
    k.box([0.14, 0.7, l], [s * 0.6, 0.02, z], { ...NONE, paint });
    k.box([0.3, 0.2, l * 0.4], [s * 0.46, 0.02, z], { ...NONE, paint: 'dark' });
  });
  k.bell([s * 0.15, 0.02, 1.7], 0.17, 0.2, { ...NONE, still: true, ring: 'square' });
}

// ---------- 2. The warships' own great guns, small ----------
// The heavy gun every Compact and Hegemony warship already carries (guns.js `heavy`), on a keel that carries it.
function deck(k, side) {
  const round = side === 'compact';
  k.place([0, 0, 0.1], 0.6, () => heavy(k, side, { axis: 0.4, long: 3.5, xs: [0.36, -0.36], back: 0.4, masts: false }));
  k.hull([[-0.95, 0.22, 0.1, 0.1, 0, -0.42], [-0.4, 0.62, 0.16, 0.24, 0, -0.42], [0.5, 0.7, 0.16, 0.3, 0, -0.42], [1.25, 0.42, 0.14, 0.2, 0, -0.38], [1.5, 0.3, 0.12, 0.14, 0, -0.36]], { section: round ? 'round' : 'block', smooth: round, steps: 3, cuts: [-0.2, 0.1], paint: (z) => (z > -0.2 && z < 0.1 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  for (const x of [-1, 1]) k.rod([x * 0.44, -0.62, -0.05], [x * 0.44, -0.62, 0.85], 0.09, { paint: 'lamp', seg: 10 });
  for (const x of [-1, 1]) k.bell([x * 0.17, -0.36, 1.64], 0.15, 0.13, { ...NONE, still: true, ring: round ? 'round' : 'square', seg: 12 });
}

// ---------- 3. A gun round a burning heart ----------
/** The heart: a ball of light [radius] about z, on a spindle from the gun's back. */
function heart(k, r, z) {
  const n = 9, rows = Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (Math.PI * i) / (n - 1); return [z + r * Math.sin(a), Math.max(0.001, r * Math.cos(a)), Math.max(0.001, r * Math.cos(a)), 'fire', 0.3 + 0.55 * Math.max(0, Math.sin(a)) ** 2]; });
  k.drum([0, 0], rows, { both: false, seg: 18 });
  k.rod([0, 0, z - r * 0.9], [0, 0, z - r - 0.3], 0.16, { paint: 'metal', seg: 10 });
  k.drum([0, 0], [[z - 0.05, r * 0.96, r * 0.96, 'dark'], [z - 0.05, r + 0.07, r + 0.07, 'metal'], [z + 0.05, r + 0.07, r + 0.07, 'dark'], [z + 0.05, r * 0.96, r * 0.96, 'dark']], { both: false, seg: 18 }); // the hoop it is held by
}
/** Point [r, z] of a claw at angle a round the gun, `w` to its side and `out` proud. */
const claw = (a, r, z, w) => [Math.sin(a) * r + Math.cos(a) * w, Math.cos(a) * r - Math.sin(a) * w, z];
function heartCompact(k) {
  heart(k, 0.4, 0.62);
  k.hull([[-1, 0.16, 0.16, 0.16], [-0.5, 0.3, 0.3, 0.3], [0, 0.36, 0.36, 0.36], [0.18, 0.3, 0.3, 0.3]], { section: 'round', smooth: true, steps: 3, cuts: [-0.62, -0.48], paint: (z) => (z > -0.62 && z < -0.48 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.move([0, 0, -0.9], thrown(0.32), () => {
    k.rod([0, 0, -0.7], [0, 0, -2.1], 0.13, { r1: 0.11, paint: 'metal', seg: 12 });
    k.rod([0, 0, -1.45], [0, 0, -2.2], 0.18, { r1: 0.15, paint: 'body', seg: 14 });
    for (const z of [-1.6, -1.78]) k.rod([0, 0, z], [0, 0, z - 0.07], 0.19, { paint: 'lamp', seg: 14 });
    muzzle(k, [0, 0, -2.5], 0.18, 0.36, 'accent');
  });
  for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) k.move([Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0], (st) => ({ turn: [-0.3 * st.act * Math.cos(a), 0.3 * st.act * Math.sin(a), 0] }), () => {
    const keys = [[-0.12, 0.27, 0.16], [0.2, 0.44, 0.27], [0.62, 0.54, 0.32], [1.02, 0.44, 0.2], [1.4, 0.2, 0.05]];
    k.drape(keys.map(([z, r, w]) => [claw(a, r - 0.06, z, -w), claw(a, r + 0.06, z, -w * 0.5), claw(a, r + 0.09, z, 0), claw(a, r + 0.06, z, w * 0.5), claw(a, r - 0.06, z, w), claw(a, r - 0.01, z, 0), claw(a, r - 0.06, z, -w)]), { paint: (i, j) => (j > 3 ? 'metal' : i === 3 ? 'accent' : 'body'), ends: ['dark', 'accent'] });
  });
}
function heartHegemony(k) {
  heart(k, 0.4, 0.62);
  k.hull([[-0.85, 0.3, 0.2, 0.2], [-0.5, 0.42, 0.34, 0.34], [0.05, 0.42, 0.38, 0.38], [0.18, 0.36, 0.32, 0.32]], { section: 'block', cuts: [-0.45, -0.25], paint: (z) => (z > -0.45 && z < -0.25 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.move([0, 0, -0.9], thrown(0.32), () => {
    for (const x of [-0.17, 0.17]) {
      k.box([0.24, 0.28, 0.7], [x, 0, -1.08], { ...NONE, paint: 'dark' });
      k.rod([x, 0, -1.35], [x, 0, -1.95], 0.1, { paint: 'metal', seg: 10 });
    }
    k.box([0.62, 0.3, 0.12], [0, 0, -1.56], { ...NONE, paint: 'patch' });
    for (const x of [-0.19, 0.19]) muzzle(k, [x, 0, -2.3], 0.17, 0.42, 'accent', 'square');
  });
  for (const a of [1, 3, 5, 7].map((n) => (n * Math.PI) / 4)) k.move([Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0], (st) => ({ turn: [-0.22 * st.act * Math.cos(a), 0.22 * st.act * Math.sin(a), 0] }), () => {
    const keys = [[-0.2, 0.36, 0.15], [0.24, 0.55, 0.2], [0.92, 0.55, 0.2], [1.22, 0.36, 0.13]];
    k.drape(keys.map(([z, r, w]) => [claw(a, r - 0.08, z, -w), claw(a, r + 0.09, z, -w), claw(a, r + 0.09, z, w), claw(a, r - 0.08, z, w), claw(a, r - 0.08, z, -w)]), { paint: (i, j) => (j === 2 ? 'metal' : i === 2 ? 'accent' : 'patch'), ends: ['dark', 'accent'] });
  });
}

// `glows`: where each is lit, [x, y, z, size], in the drawing, on what stands `s` to your side; `mouth`: how far ahead its shots leave.
export const LOOKS = [
  { id: 'split', draw: { compact: (k) => splitCompact(k, -1), hegemony: (k) => splitHegemony(k, 1) },
    glows: (s) => [[s * -0.05, 0, 0.6, 1.9], [s * 0.16, 0, -1.7, 1.1], [s * 0.15, 0.02, 1.75, 1.3]], mouth: 3.05 },
  { id: 'deck', draw: { compact: (k) => deck(k, 'compact'), hegemony: (k) => deck(k, 'hegemony') },
    glows: () => [[0, -0.75, 0.4, 2.2], [0, -0.36, 1.75, 1.3]] },
  { id: 'heart', draw: { compact: heartCompact, hegemony: heartHegemony },
    glows: () => [[0, 0, 0.75, 3], [0, 0, -1.7, 1.1]] },
];
