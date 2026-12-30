// The Bloom's ground units, drawn after the owner's notes of 30 December: the soldier afloat, the bulwark low and heavy, the digger new. (The sky guard is otherworld.js's, 'A sky guard'.) Thick plates of shell
// round a hot light, no head, no tail. y up, -z ahead, the ground at 0, drawn at the bell's own measure (SCALE).
//
// Their state: `charge` (0 to 1) the light run up them. A soldier: `aim` ([right, up], radians), `kick` (0 to 1), `lean` (radians) how far it is tipped ahead as it goes, `up` how much higher than it hangs at rest.
// A bulwark: `lids` (0 to 1) how far the ridge on its back stands open, `full` (0 to 1) what is in its six cups. The ring: `spin` (radians). The clamp: `open` (0 to 1) shut, to laid out flat.
import { BONE, DARK, FIRE, HORN, IVORY, LIGHT, PLUM, along, each, hash, mix, round, turnAbout } from './shellwork.js';
import { skirt as bell, leaf, rim, turned } from './bells.js';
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
// 1: on one deep keel of shell, swept back, its light driven down either side of it.
const keel = { ...top,
  under(s) {
    turned(s, [[0.05, 1.0], [1.5, 1.3], [2.2, 2.1], [2.3, 2.6]], { n: 12, paint: LIGHT, flow: 1 }); for (const k of [1, -1]) s.core([k * 1.15, 0.7, 0.2], [0.75, 0.9, 1.5], { nu: 9, nv: 6, paint: FIRE, flow: 1 });
    s.horn([[0, 3.0, -0.5], [0, 1.4, -0.3], [0, -0.5, 0.2], [0, -2.1, 0.9]], [[1.0, 3.0], [1.0, 2.9], [0.8, 2.3], [0.4, 1.4]], { n: 6, rows: 6, tip: IVORY });
    for (const k of [1, -1]) leaf(s, k * PI * 0.55, [[2.3, -0.1], [3.3, 0.9], [3.35, 1.9], [2.75, 2.75]], [0.42, 0.72, 0.86, 0.8], { t: 0.7, nu: 4, nv: 4, keel: 0.6, foot: 0.5, twist: -0.3 * k });
  } };
const keelPose = (st) => { const { own, parts } = bellPose(st); return [...parts, ['under', own], ...loose(5, 4.3, 0.7, 2.6)]; };
// 2: open under the rim: its heart bare, and a wide broken ring of thick shell hung about that, touching nothing.
const hoop = { ...top,
  under(s) { turned(s, [[0.05, 1.9], [2.0, 2.1], [2.5, 2.5], [2.3, 2.75]], { n: 12, paint: [LIGHT, HORN, BONE] }); s.core([0, 0.25, 0], [1.7, 1.55, 1.7], { nu: 14, nv: 9, paint: FIRE, flow: 1 }); each(3, (a) => leaf(s, a, [[1.1, -1.35], [1.95, -0.5], [2.05, 0.6], [1.5, 1.5]], 0.72, { t: 0.35, nu: 2, nv: 4, keel: 0.2, foot: 0 })); },
  ...Object.fromEntries([[0, 1.02, 1.0], [1, 0.74, 0.8], [2, 0.9, 1.15]].map(([i, half, h]) => [`arc ${i}`, (s) => { leaf(s, 0, [[3.7, -0.5 * h], [4.75, 0.05 * h], [4.75, 0.9 * h], [4.0, 1.35 * h]], half, { t: 1.0, nu: 6, nv: 3, keel: 0.3, foot: 0, paint: (u, v) => (v < 0.3 ? PLUM : BONE) }); leaf(s, 0, [[3.15, 0.0], [3.0, 0.7]], half * 0.8, { t: 0.2, nu: 5, nv: 1, out: [0, 0, 1], paint: LIGHT, rim: LIGHT }); }])) };
const hoopPose = (st) => { const { own, parts } = bellPose({ ...st, up: (st.up ?? 0) - 1.1 }), ring = own.clone().multiply(frame([0, 0.1, 0], [0.1, 0, 0.08])); return [...parts, ['under', own], ...[[0, 0], [1, 1.98], [2, 3.95]].map(([i, a]) => [`arc ${i}`, ring.clone().multiply(frame([0, 0, 0], [0, -a - 0.35, 0]))]), ...loose(5, 4.6, 0.6, 1.9, 1)]; };

// ---------- the bulwark: great plates carried ahead and swept back over its shoulders; open behind, its flares in its spine ----------
/** Half its section at `v` (0: under the front plates, 1: its stern): from the lip of its spine over the shoulder and down, `u` 0 to 1. */
const HIGH = (v) => mix(6.0, 3.7, Math.max(0, v) ** 0.9);
const DEEP = (v) => mix(-0.8, 8.6, v); // how far back it is there
const flank = (k) => (u, v, up = 0) => { const H = HIGH(v), W = mix(0.88, 0.82, v), [x, y] = along([[1.95, H], [4.6, H * 0.94], [6.4, H * 0.58], [5.9, 1.5]], u), a = mix(0.2, 1.6, u); return [k * (x * W + up * sin(a)), y + up * cos(a), DEEP(v) + 0.9 * sin(u * PI)]; };
const cup = (s) => { turned(s, [[0.42, 0.1], [0.55, 0.5], [0.95, 0.66], [1.02, 0.3], [0.8, -0.5]], { n: 9, paint: [DARK, IVORY, HORN, HORN] }); turned(s, [[0.02, 0.05], [0.5, 0.12]], { n: 9, paint: DARK }); };
const flare = (s) => { s.core([0, 0.55, 0], [0.55, 0.8, 0.55], { nu: 8, nv: 5, paint: FIRE, flow: 1 }); };
const CUPS = [0.2, 0.5, 0.8].flatMap((v) => [1, -1].map((k) => [[k * 0.98, HIGH(v) - 0.55, DEEP(v)], [0.28, 0, -0.16 * k]]));
/** One slab of its wall, about angle `a`: `w` half its width (radians), `r` out, a ridge `ridge` high down it; its top falls from `h` by `fall` away from the middle and leans back, `skew` (-1 or 1) if to one side only. */
const slab = (s, a, w, r, h, { fall = 3, ridge = 1.5, skew = 0, t = 1.5, foot = 0.6, back = 2.4, ...o } = {}) => s.plate((u, v) => { const x = 2 * u - 1, off = skew ? (x * skew + 1) / 2 : abs(x); return round(a + x * w * (1 - 0.12 * v), r + ridge * (1 - abs(x)) - back * v * v - 0.9 * (1 - v) ** 3, mix(foot + 0.8 * off, h - fall * off ** 1.4, v)); }, { t, nu: 2, nv: 4, bevel: 0.06, out: round(a, 1, 0.1), ...o });
/** Two great slabs that stand either side of a lit cleft like the leaves of a gate, one taller, each with another lapped behind it and a lip along its foot. */
const front = (s) => s.within(frame([0, 0, 5.6]), () => {
  leaf(s, 0, [[8.5, 1.6], [8.4, 3.0], [7.7, 4.4], [6.6, 5.6]], 0.8, { nu: 10, nv: 3, t: 0.5, paint: LIGHT, rim: DARK });
  s.core([0, 4.2, -9.6], [0.9, 3.4, 0.9], { nu: 9, nv: 7, flow: 1 }); // what burns in the cleft
  for (const [k, h] of [[1, 8.8], [-1, 10.6]]) {
    slab(s, k * 0.33, 0.27, 11.9, h, { skew: k, fall: 1.7, ridge: 1.1, back: 2.3, t: 1.7 }); slab(s, k * 0.76, 0.32, 10.9, h - 2.6, { skew: k, fall: 2.6, ridge: 0.9 });
    slab(s, k * 0.62, 0.34, 12.6, 3.9, { skew: k, fall: 1.4, ridge: 0.9, t: 0.9, foot: 0.4, back: 0.6, paint: (u, v) => (v < 0.3 ? PLUM : BONE) });
  }
});
const trunk = (s) => {
  s.plate((u, v) => { const [x, y] = [mix(-3.6, 3.6, u), HIGH(v) - 1.7]; return [x * mix(1, 0.8, v), y + 0.4 * cos((u - 0.5) * PI), mix(-3.4, 8.0, v)]; }, { t: 1.4, nu: 6, nv: 7, out: [0, 1, 0], paint: DARK, rim: DARK });
  both((k) => { // its two flanks: a great plate over a longer one, lit between
    const F = flank(k), out = [k, 0.6, 0];
    s.plate((u, v) => F(mix(0.02, 0.96, u), mix(0.0, 0.97, v), -0.45), { t: 0.25, nu: 5, nv: 5, out, paint: LIGHT, rim: DARK });
    s.plate((u, v) => F(mix(0, 1, u), mix(0.4, 1, v), 0.0), { t: 0.9, nu: 5, nv: 4, out, paint: (u) => (u > 0.82 ? PLUM : BONE) });
    s.plate((u, v) => F(mix(0.04, 0.94, u), mix(-0.06, 0.52 + 0.1 * sin(u * PI), v), 0.75), { t: 0.95, nu: 5, nv: 4, out });
  });
  s.core([0, 2.9, 7.4], [2.6, 1.5, 1.6], { nu: 14, nv: 8, flow: 1 }); // its fire, bare behind
};
const ridge = (k) => (s) => s.plate((u, v) => [k * mix(2.1, -0.08, u), HIGH(v) + 0.3 + 0.75 * sin(u * PI * 0.5), DEEP(mix(0.02, 0.96, v))], { t: 0.45, nu: 3, nv: 6, out: [0, 1, 0], paint: (u) => (u > 0.6 ? PLUM : BONE) });
const wall = { front, trunk, 'ridge 1': ridge(1), 'ridge -1': ridge(-1), cup, flare, ...CHIPS };
/** What both bulwarks share above, on `own`. */
const wallTop = (own, { lids = 0, full = 1 }) => [['front', own], ['trunk', own], ...[1, -1].map((k) => [`ridge ${k}`, hinged(own.clone().multiply(frame([0, -0.15, 0.2])), [k * 2.1, 5.2, 3], [0, 0, -k * 2.0 * lids])]),
  ...CUPS.flatMap(([p, turn]) => { const m = own.clone().multiply(frame(p, turn)); return [['cup', m], ...(full > 0.05 ? [['flare', m.clone().scale({ x: full, y: full, z: full })]] : [])]; })];
// 1: on four thick slow limbs, planted wide.
const limb = (s) => { // one hard slab, out along -z over a high shoulder and down into the ground; dark and lit within
  s.horn([[0, -0.6, 0.6], [0, -0.5, -1.2], [0, -1.8, -2.7], [0, -4.4, -3.0]], [[0.8, 0.6], [1.2, 0.8], [1.3, 0.8], [1.1, 0.8]], { n: 6, rows: 6, paint: (u, v) => (v > 0.55 && v < 0.75 ? LIGHT : DARK), tip: null });
  s.plate((u, v) => { const [z, y, w] = along([[2.0, 0.0, 1.5], [-1.2, 1.9, 2.1], [-3.9, 0.2, 2.2], [-4.6, -4.3, 1.5]], v), x = 2 * u - 1; return [x * w, y - 0.5 * abs(x), z + 0.8 * abs(x)]; }, { t: 1.3, nu: 2, nv: 6, bevel: 0.07, out: [0, 1, -0.6], paint: (u, v) => (v > 0.86 ? PLUM : BONE) });
};
const stander = { ...wall, limb };
const standPose = (st) => { const own = frame([0, st.sink ?? 0, 0]); return [...wallTop(own, st), ...[[-1.3, [4.0, 4.4, 1.6]], [1.3, [-4.0, 4.4, 1.6]], [-2.25, [3.2, 4.3, 6.2]], [2.25, [-3.2, 4.3, 6.2]]].map(([a, at]) => ['limb', frame(at, [0, a, 0])])]; };
// 2: hung low over the ground on three fires, its belly shut.
const vent = (s) => { turned(s, [[1.2, -0.3], [1.7, -0.15], [1.9, 0.5], [1.5, 1.6]], { n: 11, paint: [HORN, IVORY, BONE] }); s.core([0, 0.1, 0], [1.2, 0.5, 1.2], { nu: 10, nv: 5, paint: FIRE, flow: 1 }); };
const hanger = { ...wall, vent, belly: (s) => s.plate((u, v) => { const x = 2 * u - 1; return [x * 5.2 * mix(1, 0.75, v), 1.0 + 1.2 * x * x + 0.8 * v, mix(-3.8, 7.6, v)]; }, { t: 0.8, nu: 5, nv: 6, out: [0, -1, 0], paint: (u) => (abs(u - 0.5) > 0.36 ? BONE : PLUM) }) };
const hangPose = (st) => { const own = hinged(frame([0, 1.9, 0]), [0, 4, 0], [-0.03, 0, 0]); return [...wallTop(own, st), ['belly', own], ...[[3.1, 0.9, -1.4], [-3.1, 0.9, -1.4], [0, 1.5, 5.0]].map((p) => ['vent', own.clone().multiply(frame(p))]), ...loose(7, 8.6, 0.6, 1.8)]; };

// ---------- the digger 1: one thick ring of lapped shell that turns round a hot heart ----------
const R0 = 4.5, RH = 6.1; // its middle, over the ground
const N = 5, ring = {
  /** One of its blades: a thick lapped length of the ring, standing further out toward its leading end, and the tooth it carries ahead. */
  blade(s) {
    const w = (2 * PI) / N, S = (u, v) => { const a = (u - 0.08) * w * 1.18, f = mix(-2.6, 2.6, v), b = 1.3 + 1.15 * u ** 1.6, r = R0 + cos(f) * b * 1.05 - 0.2 * u; return [sin(a) * r, cos(a) * r, sin(f) * b * 1.15]; };
    s.plate(S, { t: 0.75, nu: 4, nv: 6, out: [sin(w / 2), cos(w / 2), 0], paint: (u) => (u < 0.22 ? PLUM : BONE) });
    s.plate((u, v) => S(mix(0.3, 0.94, u), mix(0.05, 0.42, v)).map((x, k) => x * (k < 2 ? 1.04 : 1) + (k === 2 ? -0.35 - 1.7 * u ** 2 * sin(v * PI) : 0)), { t: 0.9, nu: 3, nv: 3, out: [0, 0, -1] }); // the chisel at its leading end, thrust ahead
  },
  hub(s) {
    s.within(AHEAD, () => { turned(s, [[R0 - 0.7, -0.9], [R0 - 0.95, 0], [R0 - 0.7, 0.9]], { n: 24, paint: LIGHT, flow: 1 }); }); // the light inside of the ring
    s.core([0, 0, 0], [1.75, 1.75, 1.5], { nu: 14, nv: 9, paint: FIRE, flow: 1 }); each(3, (a) => s.within(frame([0, 0, 0], [0, 0, a]), () => { s.plate((u, v) => { const g = (2 * u - 1) * 0.85, e = (2 * v - 1) * 1.15, q = 2.25; return [sin(g) * q * cos(e), cos(g) * q * cos(e), sin(e) * q * 0.9]; }, { t: 0.4, nu: 3, nv: 4, out: [0, 1, 0] }); s.horn([[0, 2.0, 0], [0, 3.0, 0.1], [0, 4.0, 0]], [[0.42, 0.5], [0.3, 0.4], [0.42, 0.5]], { n: 6, rows: 3, paint: LIGHT, tip: null, flow: 1 }); }));
  },
};
const ringPose = ({ spin = 0 }) => { const own = frame([0, RH, 0]); return [['hub', own.clone().multiply(frame([0, 0, 0], [0, 0, 0.35 * spin]))], ...Array.from({ length: N }, (_, i) => ['blade', own.clone().multiply(frame([0, 0, 0], [0, 0, -spin - (i / N) * 2 * PI]))])]; };

// ---------- the digger 2: three great slabs on one hinge ring: shut, a boulder; open, a hand laid flat on a wall, its heart burning in the middle ----------
const HINGE = [1.5, -3.0], HUB = 4.9; // where a slab turns ([out, along]); its middle, over the ground
const clamp = {
  slab: (s) => s.within(AHEAD, () => {
    const L = [[1.6, -3.2], [4.1, -2.5], [5.1, 0.3], [4.2, 3.5], [0.25, 4.7]], S = (q, out) => (u, v) => { const [r, y] = along(L, v), x = 2 * u - 1, a = x * q * mix(1.04, 1.0, v) + 0.16 * (v - 0.4); return round(a, Math.max(0.2, r * out + 0.75 * (1 - abs(x)) + 0.35 * sin(v * 9 + x * 2) * sin(v * PI)), y * mix(1, out, 0.5) + 0.1 * x); };
    s.plate(S(0.97, 1), { t: 1.3, nu: 3, nv: 4, bevel: 0.07, out: [0, 0.2, -1], paint: BONE });
    s.plate((u, v) => { const p = S(0.97, 1)(mix(0.1, 0.72, u), mix(0.2, 0.7, v)); return p.map((c, k) => (k === 1 ? c : c * 1.13)); }, { t: 0.75, nu: 2, nv: 2, out: [0, 0.2, -1], paint: BONE });
    s.plate((u, v) => { const p = S(0.97, 1)(mix(0.2, 0.96, u), mix(0.02, 0.2, v)); return p.map((c, k) => (k === 1 ? c : c * 1.1)); }, { t: 0.4, nu: 2, nv: 1, out: [0, 0.2, -1], paint: PLUM });
    s.plate(S(0.72, 0.7), { t: 0.2, nu: 4, nv: 5, out: [0, 0, 1], paint: LIGHT, rim: DARK });
    for (const v of [0.25, 0.5, 0.74]) s.horn([0.06, 0.35, 0.65, 0.94].map((u) => S(0.72, 0.66)(u, v)), [[0.25, 0.25], [0.4, 0.3], [0.4, 0.3], [0.25, 0.25]], { n: 5, rows: 5, side: [0, 1, 0], paint: HORN, tip: null });
  }),
  heart: (s) => s.within(AHEAD, () => { s.core([0, -1.2, 0], [1.5, 1.9, 1.5], { nu: 12, nv: 8, paint: FIRE, flow: 1 }); turned(s, [[0.05, -3.9], [1.7, -3.7], [2.1, -3.0], [1.7, -2.2], [1.45, -1.9]], { n: 12, paint: [HORN, BONE, IVORY, DARK] }); }),
};
const clampPose = ({ open = 0, spin = 0, up = 0 }) => { const own = frame([0, HUB + up, 0], [0, 0, spin]); return [['heart', own], ...Array.from({ length: 3 }, (_, i) => { const m = own.clone().multiply(frame([0, 0, 0], [0, 0, (i / 3) * 2 * PI])); return ['slab', hinged(m, [0, -HINGE[0], -HINGE[1]], [-1.62 * open, 0, 0])]; })]; };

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
/** The two of them under a thing at `[x, z]`, `r` wide, lying as the ground does. */
export const under = ([x, z], r, light = 0.8) => {
  const lie = (model, [px, pz], scale) => { const rise = (dx, dz) => (G(px + dx, pz + dz) - G(px - dx, pz - dz)) / (2 * scale); return { model, at: on(px, pz, r < 5 ? 0.3 : 0.7), scale, pitch: -Math.atan(rise(0, scale)), roll: Math.atan(rise(scale, 0)) }; };
  return [...(r < 5 ? [lie('shadow', [x, z], r)] : [[0, 0], [1, 0.6], [-1, 0.6], [0.7, -0.8], [-0.7, -0.8]].map(([dx, dz]) => lie('shadow', [x + dx * r * 0.45, z + dz * r * 0.45], r * 0.55))), lie('pool', [x, z], r * light)];
};
export const LAID = [laid('shadow', [[0, '10,8,14', 0.8], [0.45, '10,8,14', 0.62], [0.8, '10,8,14', 0.16], [1, '10,8,14', 0]], THREE.NormalBlending), laid('pool', [[0, '255,170,90', 0.75], [0.25, '255,130,50', 0.42], [0.55, '255,100,30', 0.14], [1, '255,90,20', 0]], THREE.AdditiveBlending)];

// ---------- all of them ----------
const LOOK = { inner: 0xff7428, second: 0xffd890, beat: 1.25, fill: 0.24, size: 2.4 };
export const SCALE = 0.78, SOLDIER = 0.66; // how large the heavier ones stand beside a navy's tank (9 high), and the soldier
const make = (name, size, parts, pose, travel, look = {}, allow = []) => ({ ...rig(name, size, parts, pose, { ...LOOK, ...look }), travel, allow });
export const UNITS = [
  make('soldier 1', [8, 10.8, 8.5], keel, keelPose, { kick: [0, 1], lean: [0, 0.35] }, { size: 2.2 }), make('soldier 2', [10, 10.8, 10], hoop, hoopPose, { kick: [0, 1], lean: [0, 0.35] }, { size: 2.2 }),
  make('bulwark 1', [18, 9, 18], stander, standPose, { lids: [0, 1] }, { size: 6, crease: 0.25 }), make('bulwark 2', [14, 10.5, 17], hanger, hangPose, { lids: [0, 1] }, { size: 6, crease: 0.25 }),
  make('digger 1', [13, 13, 8], ring, ringPose, { spin: [0, 1.2] }, { size: 4.5, crease: 0.3 }), make('digger 2', [10, 10, 9], clamp, clampPose, { open: [0, 1] }, { size: 5, crease: 0.22 }),
];
export { HANG, HUB, RH };
