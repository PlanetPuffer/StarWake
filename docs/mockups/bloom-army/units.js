// The Bloom's ground units as the owner chose them on 30 December: the soldier afloat, its bare heart in a broken ring; the bulwark, hung low; the digger, a ring of blades. (The sky guard is
// otherworld.js's, 'A sky guard'.) Thick plates of shell in two tones and magenta bands round an acid green light, no head, no tail. y up, -z ahead, the ground at 0, drawn at the bell's own measure (SCALE).
//
// Their state: `charge` (0 to 1) the light run up them. The soldier: `aim` ([right, up], radians), `kick` (0 to 1), `lean` (radians) how far it is tipped ahead as it goes, `up` how much higher than it hangs at rest.
// The bulwark: `lids` (0 to 1) how far the ridge on its back stands open, `full` (0 to 1) what is in its six cups. The digger: `spin` (radians).
import { BONE, DARK, FIRE, HORN, IVORY, LIGHT, PLUM, along, each, hash, mix, round, turnAbout } from './shellwork.js';
import { skirt as bell, leaf, rim, turned } from './bells.js';
import { ACID, HEART } from './beast.js';
import { MAGENTA, PALE } from './sky.js';
import { frame, hinged, rig } from './rig.js';
import { G, on } from './field.js';
import * as THREE from 'three';

const { PI, sin, cos, abs } = Math, AHEAD = turnAbout([0, 0, 0], [1, 0, 0], -PI / 2), both = (f) => [1, -1].forEach(f);
/** A loose piece of it, thick and uneven, some `r` out. */
const chip = (salt, r = 0.6) => (s) => s.plate((u, v) => { const x = 2 * u - 1, y = 2 * v - 1; return [x * r * (1 + 0.3 * hash(salt, 1) * y), 0.34 * r * (1 - x * x) + 0.2 * r * (1 - y * y), y * r * (0.8 + 0.3 * hash(salt, 2)) + 0.2 * r * x]; }, { t: r * 0.55, nu: 2, nv: 2, bevel: 0.16, out: [0, 1, 0], paint: salt % 3 === 1 ? PLUM : BONE });
const CHIPS = { 'chip 0': chip(0, 0.55), 'chip 1': chip(1, 0.42), 'chip 2': chip(2, 0.65) };
/** `n` loose pieces hung round it, `r` out (nearer in they read as its feet), `low` to `high` over the ground: they stay about where they are as it tips. */
const loose = (n, r, low, high, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI + turn + 0.5 * hash(i, n), far = r * (0.75 + 0.45 * hash(i, 5)), [x, , z] = round(a, far, 0); return [`chip ${i % 3}`, frame([x, mix(low, high, hash(i, 9)), z], [2.4 * hash(i, 3) - 1.2, 6 * hash(i, 4), 2.4 * hash(i, 6) - 1.2])]; });

// ---------- the soldier: the bell, its skirt gone, hung over the ground on its own light ----------
const HANG = 3.9; // how far it is lifted from where it is drawn
const top = { body: (s) => rim(s, 3.62, 4.2, { band: 0.8 }), ...['core', 'stave', 'cap', 'socket', 'slit', 'pupil', 'bore'].reduce((o, k) => ({ ...o, [k]: bell[k] }), {}), ...CHIPS,
  band: (s) => turned(s, [[2.3, 2.5], [2.2, 2.9], [2.66, 3.0], [2.5, 4.45]], { n: 12, paint: [DARK, DARK, LIGHT] }) };
/** The bell above, as bells.js poses it. */
function bellPose({ aim = [0, 0], kick = 0, lean = 0, up = 0 }) {
  const own = hinged(frame([0, HANG + up, 0.25 * kick]), [0, 3, 0], [-lean + 0.07 * kick, 0, 0]), slot = [2.35 * sin(aim[0] * 0.8), 3.6, -2.35 * cos(aim[0] * 0.8)], on = own.clone().multiply(frame(slot, [0, -aim[0], 0])), eyed = hinged(on, [0, 0, 2.35], [0, 0.62, 0]).multiply(frame([0, 0, -0.62]));
  return { own, parts: [['body', own], ['band', own], ['core', own], ...Array.from({ length: 5 }, (_, i) => ['stave', own.clone().multiply(frame([0, 0, 0], [0, -(i / 5) * 2 * PI, 0]))]), ['cap', own], ['socket', on], ['slit', eyed], ['pupil', eyed.clone().multiply(frame([0, 0, -0.08]))], ['bore', on.clone().multiply(frame([0, 0, 0.45 * kick], [aim[1], 0, 0]))]] };
}
// Open under the rim: its heart bare, and a wide broken ring of thick shell hung about that, touching nothing.
const hoop = { ...top,
  under(s) { turned(s, [[0.05, 1.9], [2.0, 2.1], [2.5, 2.5], [2.3, 2.75]], { n: 12, paint: [LIGHT, HORN, BONE] }); s.core([0, 0.25, 0], [1.7, 1.55, 1.7], { nu: 14, nv: 9, paint: FIRE, flow: 1 }); each(3, (a) => leaf(s, a, [[1.1, -1.35], [1.95, -0.5], [2.05, 0.6], [1.5, 1.5]], 0.72, { t: 0.35, nu: 2, nv: 4, keel: 0.2, foot: 0 })); },
  ...Object.fromEntries([[0, 1.02, 1.0], [1, 0.74, 0.8], [2, 0.9, 1.15]].map(([i, half, h]) => [`arc ${i}`, (s) => { leaf(s, 0, [[3.7, -0.5 * h], [4.75, 0.05 * h], [4.75, 0.9 * h], [4.0, 1.35 * h]], half, { t: 1.0, nu: 6, nv: 3, keel: 0.3, foot: 0, paint: (u, v) => (v > 0.62 ? MAGENTA : i === 1 ? PALE : BONE) }); leaf(s, 0, [[3.15, 0.0], [3.0, 0.7]], half * 0.8, { t: 0.2, nu: 5, nv: 1, out: [0, 0, 1], paint: LIGHT, rim: LIGHT }); }])) };
const hoopPose = (st) => { const { own, parts } = bellPose({ ...st, up: (st.up ?? 0) - 1.1 }), ring = own.clone().multiply(frame([0, 0.1, 0], [0.1, 0, 0.08])); return [...parts, ['under', own], ...[[0, 0], [1, 1.98], [2, 3.95]].map(([i, a]) => [`arc ${i}`, ring.clone().multiply(frame([0, 0, 0], [0, -a - 0.35, 0]))]), ...loose(5, 4.6, 0.6, 1.9, 1)]; };

// ---------- the bulwark: a gate of great slabs carried ahead, and behind it ranks of shields that stand apart, light between them, along an open trench where its flares lie ----------
const HIGH = (v) => mix(5.0, 4.3, Math.max(0, v)); // its trench: how high at `v` (0: behind the gate, 1: its stern), and how far back it is there
const DEEP = (v) => mix(-0.8, 8.6, v);
const cup = (s) => { turned(s, [[0.42, 0.1], [0.55, 0.5], [0.95, 0.66], [1.02, 0.3], [0.8, -0.5]], { n: 9, paint: [DARK, IVORY, HORN, HORN] }); turned(s, [[0.02, 0.05], [0.5, 0.12]], { n: 9, paint: DARK }); };
const flare = (s) => { s.core([0, 0.55, 0], [0.55, 0.8, 0.55], { nu: 8, nv: 5, paint: FIRE, flow: 1 }); };
const CUPS = [0.16, 0.48, 0.8].flatMap((v) => [1, -1].map((k) => [[k * 0.98, HIGH(v) - 0.55, DEEP(v)], [0.28, 0, -0.16 * k]]));
/** One slab of its gate, about angle `a`: `w` half its width (radians), `r` out, a ridge `ridge` high down it; its top falls from `h` by `fall` on the side `skew` (-1 or 1), and leans back; its foot rises to a point the same way. */
const slab = (s, a, w, r, h, { fall = 3, ridge = 1.5, skew = 1, t = 1.5, foot = 2.0, back = 2.4, ...o } = {}) => s.plate((u, v) => { const x = 2 * u - 1, off = (x * skew + 1) / 2; return round(a + x * w * (1 - 0.12 * v), r + ridge * (1 - abs(x)) - back * v * v - 0.9 * (1 - v) ** 3, mix(foot + 1.6 * off, h - fall * off ** 1.4, v)); }, { t, nu: 2, nv: 4, bevel: 0.06, out: round(a, 1, 0.1), ...o });
/** Two great slabs that stand either side of a lit cleft like the leaves of a gate, one taller, each with another lapped behind it. */
const front = (s) => s.within(frame([0, 0, 5.6]), () => {
  leaf(s, 0, [[8.3, 2.4], [8.4, 3.4], [7.7, 4.6], [6.6, 5.6]], 0.8, { nu: 10, nv: 3, t: 0.5, paint: LIGHT, rim: DARK });
  s.core([0, 4.6, -9.6], [0.9, 3.0, 0.9], { nu: 9, nv: 7, flow: 1 }); // what burns in the cleft
  for (const [k, h] of [[1, 8.8], [-1, 10.6]]) {
    slab(s, k * 0.35, 0.27, 11.9, h, { skew: k, fall: 1.7, ridge: 1.1, back: 2.3, t: 1.7, paint: (u, v) => (v < 0.22 ? MAGENTA : PALE) }); slab(s, k * 0.74, 0.23, 10.6, h - 2.6, { skew: k, fall: 2.2, ridge: 0.9 });
  }
});
/** Its shields behind, [which side, from, to (along it), how high, how far out, its tone]: no two of one height, each side's gaps against the other's plates. */
const SHIELDS = [[1, 0.6, 5.0, 7.4, 7.2, PALE], [1, 6.8, 11.6, 8.9, 6.6, BONE], [-1, 0.6, 6.0, 9.3, 7.2, BONE], [-1, 7.8, 11.8, 6.9, 6.4, PALE]];
const shield = ([k, z0, z1, h, x, tone]) => (s) => s.plate((u, v) => { const [r, y] = along([[x - 0.7, 1.6], [x, 3.2], [x - 0.7, 0.72 * h], [x - 3.6, h]], v); return [k * (r + 1.0 * (1 - abs(2 * u - 1)) + 0.9 * (0.5 - u)), y - (v > 0.5 ? 1.3 * (1 - u) * (2 * v - 1) : -0.9 * u * (1 - 2 * v)), mix(z0, z1, u) + 1.7 * v * v]; }, { t: 1.2, nu: 2, nv: 4, bevel: 0.07, out: [k, 0.4, 0], paint: (u, v) => (v < 0.24 ? MAGENTA : tone) });
/** What they stand on: a dark keel, narrow and low, and light down either side of it, seen in every gap. */
const trunk = (s) => {
  s.plate((u, v) => [mix(-3.4, 3.4, u) * mix(1, 0.8, v), HIGH(v) - 1.5 + 0.3 * cos((u - 0.5) * PI), mix(-3.2, 9.4, v)], { t: 1.2, nu: 5, nv: 6, out: [0, 1, 0], paint: DARK, rim: DARK });
  both((k) => s.plate((u, v) => { const [x, y] = along([[2.3, 4.7], [4.9, 4.6], [5.7, 2.8], [4.2, 1.5]], u); return [k * x * mix(1, 0.85, v), y, mix(-2.4, 11.0, v)]; }, { t: 0.4, nu: 4, nv: 6, out: [k, 0.4, 0], paint: (u) => (u < 0.3 ? DARK : LIGHT), rim: DARK }));
  s.core([0, 2.7, 9.2], [2.2, 1.1, 1.4], { nu: 12, nv: 7, flow: 1 }); // its fire, bare behind
};
const ridge = (k) => (s) => s.plate((u, v) => [k * mix(2.1, -0.08, u), HIGH(v) + 0.3 + 0.5 * sin(u * PI * 0.5), DEEP(mix(0.02, 0.96, v))], { t: 0.45, nu: 3, nv: 6, out: [0, 1, 0], paint: (u) => (u > 0.6 ? MAGENTA : BONE) });
const vent = (s) => { turned(s, [[1.2, -0.3], [1.7, -0.15], [1.9, 0.5], [1.5, 1.6]], { n: 11, paint: [HORN, IVORY, BONE] }); s.core([0, 0.1, 0], [1.2, 0.5, 1.2], { nu: 10, nv: 5, paint: FIRE, flow: 1 }); };
const hanger = { front, trunk, ...Object.fromEntries(SHIELDS.map((a, i) => [`shield ${i}`, shield(a)])), 'ridge 1': ridge(1), 'ridge -1': ridge(-1), cup, flare, vent, ...CHIPS,
  belly: (s) => s.plate((u, v) => { const x = 2 * u - 1; return [x * 4.6 * mix(1, 0.8, v), 1.3 + 0.8 * x * x + 0.5 * v, mix(-2.6, 9.6, v)]; }, { t: 0.8, nu: 5, nv: 6, out: [0, -1, 0], paint: (u) => (abs(u - 0.5) > 0.36 ? BONE : PLUM) }) };
/** All of it hung low over the ground on three fires. */
const hangPose = ({ lids = 0, full = 1 }) => {
  const own = hinged(frame([0, 1.9, 0]), [0, 4, 0], [-0.03, 0, 0]);
  return [...['front', 'trunk', 'belly', ...SHIELDS.map((_, i) => `shield ${i}`)].map((id) => [id, own]), ...[1, -1].map((k) => [`ridge ${k}`, hinged(own.clone().multiply(frame([0, -0.15, 0.2])), [k * 2.1, 4.6, 3], [0, 0, -k * 1.35 * lids])]),
    ...CUPS.flatMap(([p, turn]) => { const m = own.clone().multiply(frame(p, turn)); return [['cup', m], ...(full > 0.05 ? [['flare', m.clone().scale({ x: full, y: full, z: full })]] : [])]; }), ...[[2.7, 1.1, -0.6], [-2.7, 1.1, -0.6], [0, 1.6, 6.4]].map((p) => ['vent', own.clone().multiply(frame(p))]), ...loose(7, 8.6, 0.6, 1.8)];
};

// ---------- the digger: one thick ring of lapped shell that turns round a hot heart ----------
const R0 = 4.5, RH = 6.1; // its middle, over the ground
const N = 5, ring = {
  /** One of its blades: a thick lapped length of the ring, standing further out toward its leading end, and the tooth it carries ahead. */
  blade(s) {
    const w = (2 * PI) / N, S = (u, v) => { const a = (u - 0.08) * w * 1.18, f = mix(-2.6, 2.6, v), b = 1.3 + 1.15 * u ** 1.6, r = R0 + cos(f) * b * 1.05 - 0.2 * u; return [sin(a) * r, cos(a) * r, sin(f) * b * 1.15]; };
    s.plate(S, { t: 0.75, nu: 4, nv: 6, out: [sin(w / 2), cos(w / 2), 0], paint: (u) => (u < 0.22 ? MAGENTA : BONE) });
    s.plate((u, v) => S(mix(0.3, 0.94, u), mix(0.05, 0.42, v)).map((x, k) => x * (k < 2 ? 1.04 : 1) + (k === 2 ? -0.35 - 1.7 * u ** 2 * sin(v * PI) : 0)), { t: 0.9, nu: 3, nv: 3, out: [0, 0, -1], paint: PALE }); // the chisel at its leading end, thrust ahead
  },
  hub(s) {
    s.within(AHEAD, () => { turned(s, [[R0 - 0.7, -0.9], [R0 - 0.95, 0], [R0 - 0.7, 0.9]], { n: 24, paint: LIGHT, flow: 1 }); }); // the light inside of the ring
    s.core([0, 0, 0], [1.75, 1.75, 1.5], { nu: 14, nv: 9, paint: FIRE, flow: 1 }); each(3, (a) => s.within(frame([0, 0, 0], [0, 0, a]), () => { s.plate((u, v) => { const g = (2 * u - 1) * 0.85, e = (2 * v - 1) * 1.15, q = 2.25; return [sin(g) * q * cos(e), cos(g) * q * cos(e), sin(e) * q * 0.9]; }, { t: 0.4, nu: 3, nv: 4, out: [0, 1, 0] }); s.horn([[0, 2.0, 0], [0, 3.0, 0.1], [0, 4.0, 0]], [[0.42, 0.5], [0.3, 0.4], [0.42, 0.5]], { n: 6, rows: 3, paint: LIGHT, tip: null, flow: 1 }); }));
  },
};
const ringPose = ({ spin = 0 }) => { const own = frame([0, RH, 0]); return [['hub', own.clone().multiply(frame([0, 0, 0], [0, 0, 0.35 * spin]))], ...Array.from({ length: N }, (_, i) => ['blade', own.clone().multiply(frame([0, 0, 0], [0, 0, -spin - (i / N) * 2 * PI]))])]; };

// ---------- what a thing that hangs casts on the ground: its shadow, and its own light in the middle of that ----------
/** A round of light or dark, soft to its edge, laid on the ground: `stops` ([[how far out, colour, how strong], ...]). */
function laid(name, stops, blending) {
  const object = () => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, rgb, a] of stops) f.addColorStop(at, `rgba(${rgb},${a})`); g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -3000 }));
  };
  return { name, size: [2, 0.1, 2], unit: 1, ground: 0, pieces: { body: { object } }, pose() {} };
}
/** A flat thing laid at `[px, pz]`, `scale` wide and `up` off it, as the ground lies there. */
export const lie = (model, [px, pz], scale, up, more = {}) => { const rise = (dx, dz) => (G(px + dx, pz + dz) - G(px - dx, pz - dz)) / (2 * scale); return { model, at: on(px, pz, up), scale, pitch: -Math.atan(rise(0, scale)), roll: Math.atan(rise(scale, 0)), ...more }; };
/** The two of them under a thing at `[x, z]`, `r` wide, lying as the ground does. */
export const under = ([x, z], r, light = 0.8) => {
  const up = r < 5 ? 0.3 : 0.7;
  return [...(r < 5 ? [lie('shadow', [x, z], r, up)] : [[0, 0], [1, 0.6], [-1, 0.6], [0.7, -0.8], [-0.7, -0.8]].map(([dx, dz]) => lie('shadow', [x + dx * r * 0.45, z + dz * r * 0.45], r * 0.55, up))), lie('pool', [x, z], r * light, up)];
};
export const LAID = [laid('shadow', [[0, '10,8,14', 0.8], [0.45, '10,8,14', 0.62], [0.8, '10,8,14', 0.16], [1, '10,8,14', 0]], THREE.NormalBlending), laid('pool', [[0, '200,255,120', 0.75], [0.25, '134,224,16', 0.42], [0.55, '110,200,10', 0.14], [1, '90,180,0', 0]], THREE.AdditiveBlending)];

// ---------- all of them ----------
const LOOK = { inner: ACID, second: HEART, beat: 1.25, fill: 0.24, size: 2.4 };
export const SCALE = 0.78, SOLDIER = 0.66; // how large the heavier ones stand beside a navy's tank (9 high), and the soldier
/** What touches nothing, for modelcheck: loose pieces, plates held by the light between them. `parts`: the names it gives them. */
const afloat = (parts) => parts.map((part) => ({ kind: 'loose', part, why: 'it hangs on the light, touching nothing, as all the Bloom\'s do' }));
const make = (name, size, parts, pose, travel, look = {}, allow = []) => ({ ...rig(name, size, parts, pose, { ...LOOK, ...look }), travel, allow });
export const UNITS = [
  make('soldier', [10, 10.8, 10], hoop, hoopPose, { kick: [0, 1], lean: [0, 0.35] }, { size: 2.2 }, afloat(['under (13)', 'arc 0 (14)', 'arc 1 (15)', 'arc 2 (16)', 'chip 0 (17)', 'chip 1 (18)', 'chip 2 (19)', 'chip 0 (20)', 'chip 1 (21)'])),
  make('bulwark', [16, 12, 18], hanger, hangPose, { lids: [0, 1] }, { size: 6, crease: 0.25 }, afloat(['shield 0 (3)', 'shield 1 (4)', 'shield 2 (5)', 'cup (9)', 'chip 0 (24)', 'chip 1 (25)', 'chip 2 (26)', 'chip 0 (27)', 'chip 1 (28)', 'chip 2 (29)', 'chip 0 (30)'])),
  make('digger', [13, 13, 8], ring, ringPose, { spin: [0, 1.2] }, { size: 4.5, crease: 0.3 }, afloat(['hub'])),
];
export { CUPS, DEEP, HANG, HIGH, RH, SHIELDS, afloat, cup, flare, hoop, hoopPose, slab, vent };
