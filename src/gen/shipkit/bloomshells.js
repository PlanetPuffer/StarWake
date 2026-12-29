// The Bloom's rooted creatures, shelled: fitted plates of bone banded in plum, that lap shut over the light in them and
// part before they act. The spitter, the hatching sac, both hives, a nest's acid sac and its spire, and the spore they
// send. Each is drawn in the world's units, as big as it is planned at the most, and lies inside the shape the sim hits it by
// (tests/bloomshells.test.js), at rest and open. y is up from the ground, -z ahead.
//
// A creature's state is a defence's (motion.js): `charge` (0 to 1) what it is about to do, `time` the seconds it has
// breathed, `turrets[0]` its mount's yaw, pitch and kick, and `dead` (0 to 1) how far it has fallen once killed.
import { geode } from './geode.js';
import { BONE, DARK, FLANK, HEM, HORN, IVORY, LIGHT, PLUM, along, each, hash, mix, round, shellwork, turnAbout } from './shellparts.js';

const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const breathOf = (s, rate) => Math.sin((s.time ?? 0) * rate);
const FALL = [0.55, 1.2, 0.8, 1.45, 0.65, 1.05, 1.3]; // how far each leaf of a dead one drops open
const UP = [0, 1, 0], EVEN = (q) => [q, q, q];
/** How far it is open: as its act comes due, all at once near the end, its shell loosening a hair with each breath. */
const openOf = (s) => ease(s.charge ?? 0) * (1 - (s.dead ?? 0)), loose = (s, k = 0) => 0.5 * (1 - (s.dead ?? 0)) * (1 + breathOf({ time: (s.time ?? 0) + k * 0.4 }, 1.4));

/** `draw(s)`, a creature in the world's units, into a kit whose own unit is `unit` of them. */
const inWorld = (unit, size, draw) => (k) => k.sized([1 / unit, 1 / unit, 1 / unit], [0, 0], () => draw(shellwork(k, { size, unit })));

const SMALLER = 1.05, NECK = 5 * SMALLER; // its head's hinge, over the ground: where the sim's gun mount turns
/** The spitter: a hunched back of lames on six claws, its head a beak of four jaws that opens at you. Its neck turns with its aim, its head lifts. */
function spitter(s) {
  const spine = [[0, 0.8, 1.2], [0, 3.0, 2.3], [0, 4.7, 1.9], [0, NECK + 0.1, 0.5]];
  each(6, (a) => s.claw(a, 2.6, 1.7, 7.5, 0.85), 0.5);
  s.core([0, 0.8, 0.3], [3.6, 2.4, 3.6], { nu: 10, nv: 5, paint: PLUM, from: 0.4 });
  each(6, (a) => s.leaf(a, [[4.2, 0.2], [3.8, 1.6], [3.0, 3.0], [2.7, 3.9]], [0.34, 0.36, 0.2, 0.02], { t: 0.22, nu: 2, nv: 3, keel: 0.3, paint: PLUM, rim: HORN }), 0.5);
  each(6, (a) => s.leaf(a, [[4.7, 0.0], [4.4, 1.3], [3.7, 2.5], [3.5, 3.3]], [0.36, 0.4, 0.26, 0.02], { t: 0.3, nu: 2, nv: 4, keel: 0.45, paint: HEM }));
  const gun = (state) => state.turrets[0], open = (state) => ease(Math.max(state.charge ?? 0, gun(state).kick)) * (1 - (state.dead ?? 0));
  s.moving([0, 0, 0], UP, (state) => ({ turn: gun(state).yaw }), () => {
    // Its neck: a throat of light, armoured down its back, a spur on every lame. Dead, it slumps on its foot.
    s.moving([0, 1.2, 1.4], [1, 0, 0], (state) => ({ turn: -0.5 * ease(state.dead ?? 0) }), () => {
      s.horn(spine, [[1.9, 1.6], [1.5, 1.35], [1.25, 1.2], [1.0, 1.0]], { n: 10, rows: 8, paint: LIGHT, tip: null, flow: [0, 0.85] });
      const r = (t) => mix(2.5, 1.55, t), h = (t) => mix(2.1, 1.35, t), stops = [0.96, 0.74, 0.52, 0.3, 0.06];
      for (let i = 0; i < 4; i++) {
        const [a, b] = [stops[i], stops[i + 1]], mid = (a + b) / 2;
        s.moving(along(spine, mid), [1, 0, 0], (state) => ({ size: EVEN(1 + 0.025 * loose(state, i) + 0.09 * open(state)) }), () => {
          s.lame(spine, a, b + (b - a) * 0.2, { r, h, span: 1.75, back: [0, 0.6, 1], lift: 0.35, t: 0.24, nu: 6, nv: 3, keel: 0.34, paint: FLANK });
          const t = mid, p = along(spine, t), q = h(t) * 1.35;
          s.horn([p, [0, p[1] + q * 0.75 * t, p[2] + q * (0.8 - 0.3 * t)]], [[0.5, 0.5], [0.4, 0.4]], { rows: 1, n: 4, paint: PLUM, tip: null }); // the rib that carries it
          s.horn([[0, p[1] + q * t * 0.6, p[2] + q * (1 - 0.3 * t)], [0, p[1] + q * (0.2 + 0.8 * t), p[2] + q * 1.3], [0, p[1] + q * (0.5 + 0.65 * t), p[2] + q * 1.4]], [[0.3, 0.5], [0.22, 0.34], [0.02, 0.02]], { rows: 3, n: 4 });
        });
      }
      // Its head, drawn as if it looked straight up, then laid forward.
      s.moving([0, NECK, 0], [1, 0, 0], (state) => ({ turn: gun(state).pitch * (1 - (state.dead ?? 0)) - 0.25 * (state.dead ?? 0), slide: [0, 0, 0.5 * gun(state).kick] }), () => s.within(turnAbout([0, 0, 0], [1, 0, 0], -Math.PI / 2, [0, NECK, 0]), () => {
        s.horn([[0, -1.5, 0], [0, 0.35, 0]], [[1.0, 1.0], [1.8, 1.8]], { n: 8, rows: 1, paint: PLUM, tip: null });
        s.moving([0, 0.5, 0], UP, (state) => ({ size: EVEN(1 + 0.03 * breathOf(state, 1.9) + 0.24 * open(state) - 0.75 * (state.dead ?? 0)) }), () => s.core([0, 0.8, 0], [1.1, 1.7, 1.1], { nu: 10, nv: 5, flow: 1 }));
        each(4, (a, i) => s.petal(a, [[1.5, 0.0], [1.9, 1.05], [1.5, 2.5], [0.82, 3.5], [0.1, 4.25]], [0.62, 0.66, 0.6, 0.5, 0.2], (state) => 0.03 + 0.03 * loose(state, i) + 0.38 * open(state) + 0.45 * FALL[i] * (state.dead ?? 0), { t: 0.26, nu: 4, nv: 6, keel: 0.4, flow: [0.7, 1] }, () => {
          for (const x of [-1, 1]) for (const [y, r1, l] of [[1.3, 1.72, 0.85], [2.25, 1.45, 0.75], [3.1, 1.05, 0.5]]) s.horn([round(a + x * 0.56, r1, y), round(a + x * 0.34, r1 - l, y + 0.35)], [[0.2, 0.2], [0.02, 0.02]], { rows: 1, n: 4, paint: IVORY, tip: null });
        }), 0.5);
      }));
    });
  });
}

/** The hatching sac: a great bud of plates wound shut over its light, plum leaves behind bone, thorned plates round its foot. */
function eggsac(s) {
  const wind = 0.85, n = 5, bud = [[6.0, 1.4], [7.2, 4.6], [6.3, 8.4], [3.9, 11.8], [1.7, 13.4], [1.3, 14.7]], inner = [[5.4, 1.4], [6.4, 4.6], [5.5, 8.4], [3.3, 11.4], [1.4, 12.8]];
  each(7, (a) => s.claw(a, 7.0, 2.2, 13.5, 1.35), 0.2);
  s.core([0, 0.6, 0], [8.0, 2.6, 8.0], { nu: 14, nv: 5, paint: DARK, from: 0.45 });
  s.moving([0, 0.6, 0], UP, (state) => { const d = state.dead ?? 0, q = 1 + 0.02 * breathOf(state, 1.4) + 0.05 * openOf(state) - 0.1 * d; return { size: [q, q - 0.62 * d, q] }; }, () => s.core([0, 6.9, 0], [4.95, 6.6, 4.95], { nu: 14, nv: 9, flow: 0.8 }));
  each(n, (a, i) => s.petal(a, inner, [0.09, 0.09, 0.09, 0.08, 0.02], (state) => 0.08 * openOf(state) + 0.24 * FALL[i + 1] * (state.dead ?? 0), { t: 0.3, nu: 2, nv: 6, twist: wind, keel: 0.35, paint: PLUM, rim: HORN, flow: [0.3, 1] }), 0.75);
  each(n, (a, i) => s.petal(a, bud, [0.33, 0.35, 0.36, 0.35, 0.29, 0.05], (state) => 0.03 + 0.025 * loose(state, i) + 0.125 * openOf(state) + 0.42 * FALL[i] * (state.dead ?? 0), { t: 0.45, nu: 4, nv: 7, twist: wind, keel: 0.9, flow: [0.3, 1] }), 0.25);
  each(7, (a, i) => s.petal(a, [[9.1, 0.2], [9.3, 2.6], [8.4, 4.5], [8.8, 6.4 - 1.0 * (i % 2)]], [0.4, 0.43, 0.3, 0.02], (state) => 0.13 * openOf(state) + 0.28 * FALL[i] * (state.dead ?? 0), { t: 0.45, nu: 2, nv: 5, keel: 1.1, paint: HEM }), 0.7);
}

/** The broad hive: seven arches of shell, each standing over the next as you go out from its crown to either end, the brood's light under every lip and between the ribs of its front; three hollow horns on its back that its young leave by. */
function hive(s) {
  const N = 7, Z = [-12.4, 12.4], spine = [[0, 0.3, Z[0]], [0, 0.3, Z[1]]], stops = Array.from({ length: N + 1 }, (_, i) => (i / N) * 0.92);
  const r = (t) => along([5.0, 9.0, 11.1, 11.4, 10.2, 7.7, 4.5, 1.4], t), h = (t) => along([3.7, 7.2, 9.9, 10.7, 9.4, 7.0, 4.2, 1.2], t);
  const sunk = (state) => 1 - 0.28 * ease(state.dead ?? 0); // dead, it falls in on itself
  for (let i = 0; i < N; i++) s.core([0, 0.3, mix(...Z, stops[i] + 0.06)], [r(stops[i] + 0.05) * 0.93, h(stops[i] + 0.05) * (0.93 - (i ? 0 : 0.1)), i ? 1.9 : 1.0], { nu: 12, nv: 4, from: 0.48, flow: i / N });
  for (let i = 0; i < N; i++) {
    // Its lip, the edge that stands proud over the light, is ahead of the crown its front one, behind it its back one.
    const back = i > 3 ? 1 : -1, end = stops[i + 1] - 0.03, t = back > 0 ? end : stops[i], z = mix(...Z, t), w = r(t) * 1.13, y = h(t) * 1.13;
    s.moving([0, 0.3, z], UP, (state) => {
      const q = 1 + 0.008 * loose(state, i) + (0.075 - 0.045 * (r(t) > 8)) * openOf(state), d = state.dead ?? 0;
      return { size: [q, (q + 0.1 * openOf(state)) * sunk(state) * (1 - 0.12 * hash(i, 4) * d), 1 - 0.33 * openOf(state)], slide: [0, 0, 0.35 * back * openOf(state)] }; // (it draws in under its lip, so the light shows in bands and nothing goes out past what is hit)
    }, () => {
      s.lame(spine, t, back > 0 ? stops[i] - 0.004 : stops[i + 1] + 0.004, { r, h, span: 1.5, keel: 0.15, lift: 0.1, t: 0.55, nu: 8, nv: 3, paint: FLANK });
      for (const a of [-0.95, 0, 0.95]) s.horn([0.7, 1.08].map((q) => [Math.sin(a) * r(t - 0.05 * back) * q, 0.3 + Math.cos(a) * h(t - 0.05 * back) * q, z - 1.1 * back]), [[0.45, 0.45], [0.4, 0.4]], { side: [0, 0, 1], rows: 1, n: 4, paint: PLUM, tip: null }); // the ribs that carry it
      for (const x of [1, -1]) { // spines at each arch's foot and on its shoulder, swept back
        s.horn([[x * w * 0.93, h(t) * 0.3, z + (back > 0 ? -0.9 : 0.6)], [x * (w + 0.6), h(t) * 0.16 + 0.5, z + (back > 0 ? 0.2 : 1.7)], [x * (w + 0.4), -0.3, z + (back > 0 ? 1.7 : 3.2)]], [[0.95, 0.6], [0.7, 0.44], [0.02, 0.02]], { side: [0, 0, 1], rows: 4, n: 4 });
        s.horn([[x * w * 0.68, y * 0.7, z - 0.5 * back], [x * w * 0.78, y * 0.84, z + 1.0], [x * w * 0.8, y * 0.98, z + 2.6]], [[0.42, 0.6], [0.3, 0.42], [0.02, 0.02]], { rows: 3, n: 4 });
      }
      s.horn([[0, y * 1.08, z - 0.2 * back], [0, y * 1.14 + 0.8, z + 1.0], [0, y * 1.14 + 1.5, z + 2.8]], [[0.45, 0.9], [0.34, 0.6], [0.02, 0.02]], { rows: 3, n: 4 });
    });
  }
  // Ribs down its open front, horns out over it.
  for (let i = -2; i <= 2; i++) { const x = i * 1.7, y = Math.sqrt(Math.max(0.04, 1 - (x / 5.0) ** 2)) * 3.7; s.horn([[x * 0.95, y * 1.05, Z[0] + 0.2], [x * 1.06, y * 0.6, Z[0] - 0.9], [x * 1.1, -0.4, Z[0] - 0.7]], [[0.5, 0.36], [0.46, 0.34], [0.3, 0.24]], { rows: 4, n: 4, tip: null }); }
  for (const x of [1, -1]) {
    s.horn([[x * 3.6, 3.4, Z[0] + 1.0], [x * 5.6, 5.0, Z[0] + 0.2], [x * 5.4, 7.6, Z[0] + 0.1]], [[0.95, 0.8], [0.7, 0.58], [0.02, 0.02]], { rows: 5, n: 4 });
    s.horn([[x * 5.0, 1.0, Z[0] + 1.4], [x * 5.9, 0.9, Z[0] - 0.2], [x * 3.4, 0.4, Z[0] - 1.4]], [[0.85, 0.6], [0.7, 0.5], [0.02, 0.02]], { side: [0, 1, 0], rows: 5, n: 4 });
  }
  // The horns its young leave by: hollow, four claws of bone at the mouth, lit within.
  for (const [x, z, l, w] of [[0, 0.8, 5.0, 2.0], [-5.6, -2.4, 4.7, 1.55], [5.6, -2.4, 4.7, 1.55]]) {
    const t = (z - Z[0]) / (Z[1] - Z[0]), y0 = h(t) * Math.sqrt(Math.max(0.1, 1 - (x / r(t)) ** 2)), P = [[x, y0 - 1.7, z], [x * 1.1, y0 + l * 0.5, z + 0.5], [x * 1.25, y0 + l, z - 1.2]];
    s.moving([x, 0.3, z], UP, (state) => ({ size: [1, (1 + 0.1 * openOf(state)) * sunk(state), 1] }), () => {
      s.horn(P, [[w * 1.8, w * 1.8], [w * 0.95, w * 0.95], [w * 0.95, w * 0.95]], { n: 8, rows: 4, tip: null, paint: PLUM });
      s.horn([P[2], mix(P[2], P[1], 0.35)], [[w * 0.95, w * 0.95], [w * 0.6, w * 0.6]], { n: 8, rows: 1, paint: DARK, tip: null });
      s.moving(mix(P[2], P[1], 0.1), UP, (state) => ({ size: EVEN(1 + 0.25 * openOf(state)) }), () => s.core(mix(P[2], P[1], 0.1), [w * 0.8, w * 0.55, w * 0.8], { nu: 8, nv: 4, flow: 1 }));
      each(4, (a) => {
        const c = Math.cos(a), n = Math.sin(a);
        s.moving([P[1][0] + n * w, P[1][1], P[1][2] - c * w], [-c, 0, -n], (state) => ({ turn: 0.02 * loose(state) + 0.2 * openOf(state) + 0.25 * FALL[Math.round(a)] * (state.dead ?? 0) }), () => s.horn([[x + n * w * 1.6, y0 - 0.3, z - c * w * 1.6], [P[1][0] + n * w * 1.02, P[1][1], P[1][2] - c * w * 1.02], [P[2][0] + n * w * 1.1, P[2][1] + 0.2, P[2][2] - c * w * 1.1], [P[2][0] + n * w * 0.4, P[2][1] + w * 1.5, P[2][2] - 0.6 - c * w * 0.4]], [[w * 0.62, w * 0.34], [w * 0.5, w * 0.28], [w * 0.52, w * 0.24], [0.02, 0.02]], { side: [c, 0, n], rows: 6, n: 4 }));
      }, 0.5);
    });
  }
}

/** The tall hive: a spindle of four long blades wound round a stem of light, their points parted at its top. */
function tallhive(s) {
  const line = [[5.6, 0], [4.3, 3.2], [3.9, 7.4], [3.0, 12], [2.5, 15.2], [3.2, 18.0]];
  each(4, (a) => s.claw(a, 4.0, 1.6, 10.6, 1.45), 0.5);
  s.core([0, 0.4, 0], [4.6, 2.2, 4.6], { nu: 10, nv: 4, paint: PLUM, from: 0.45 });
  s.moving([0, 0, 0], UP, (state) => { const q = 1 + 0.02 * breathOf(state, 1.4) + 0.09 * openOf(state), d = ease(state.dead ?? 0); return { size: [q, 1 - 0.28 * d, q] }; }, () => {
    s.horn([[0, 0, 0], [0, 5, 0], [0, 11, 0], [0, 16.4, 0]], [[3.4, 3.4], [2.9, 2.9], [2.1, 2.1], [1.5, 1.5]], { n: 10, rows: 7, paint: LIGHT, tip: null, flow: [0, 1] });
    s.moving([0, 16.2, 0], UP, (state) => ({ size: EVEN(1 + 0.35 * openOf(state) - 0.5 * (state.dead ?? 0)) }), () => s.core([0, 16.4, 0], [1.5, 1.2, 1.5], { nu: 10, nv: 4, flow: 1 }));
  });
  each(4, (a, i) => s.petal(a, line, [0.62, 0.66, 0.64, 0.6, 0.46, 0.05], (state) => 0.008 * loose(state, i) + 0.085 * openOf(state) + (i ? 0.08 : 0.9) * FALL[i] * ease(state.dead ?? 0), { twist: 1.9, lap: 0.07, keel: 0.4, t: 0.4, nu: 3, nv: 10, paint: (u) => (u > 0.68 ? PLUM : BONE), bevel: 0.08, flow: [0, 1] }, () => {
    for (const [v, l] of [[0.24, 2.0], [0.5, 1.7], [0.74, 1.4]]) { const [r, y] = along(line, v), b = a + 1.9 * v; s.horn([round(b, r + 0.2, y), round(b, r + l * 0.7, y + 0.5), round(b, r + l, y + 1.9)], [[0.5, 0.42], [0.36, 0.3], [0.02, 0.02]], { side: [Math.cos(b), 0, Math.sin(b)], rows: 3, n: 4 }); }
  }));
}

/** The acid sac: a pointed globe of green light in four hooked plates that do not quite meet, a thorn on the back of each. */
function pod(s) {
  const line = [[1.75, 0.3], [2.85, 1.6], [3.1, 3.3], [2.8, 5.2], [1.2, 6.4], [0.55, 7.0]];
  each(4, (a) => s.claw(a, 2.0, 0.6, 3.4, 0.42, { rows: 5 }));
  s.core([0, 3.0, 0], [3.0, 2.6, 3.0], { nu: 12, nv: 5, to: 0.55, flow: 0.7 });
  s.horn([[0, 3.0, 0], [0, 4.6, 0], [0, 5.8, 0], [0, 6.8, 0]], [[3.0, 3.0], [2.7, 2.7], [1.5, 1.5], [0.15, 0.15]], { n: 12, rows: 5, paint: LIGHT, tip: null, flow: [0.7, 1] });
  each(4, (a) => s.leaf(a, [[2.2, 0.2], [2.85, 1.2], [2.85, 2.4]], [0.3, 0.3, 0.02], { t: 0.16, nu: 2, nv: 2, keel: 0.2, paint: PLUM, rim: HORN }));
  each(4, (a) => {
    s.leaf(a, line, [0.5, 0.5, 0.42, 0.36, 0.34, 0.05], { t: 0.2, nu: 2, nv: 6, twist: 0.35, keel: 0.45, paint: HEM });
    for (const [v, l] of [[0.46, 0.45], [0.62, 0.2]]) { const [r, y] = along(line, v), b = a + 0.35 * v; s.horn([round(b, r + 0.1, y - 0.2), round(b, r + l * 0.75, y + 0.35), round(b, r + l * 0.8, y + 0.9)], [[0.26, 0.22], [0.18, 0.15], [0.01, 0.01]], { side: [Math.cos(b), 0, Math.sin(b)], rows: 3, n: 4 }); }
  }, 0.5);
}

/** The spire: one great horn wound of three strands, light down the grooves between them. */
function spire(s) {
  const bend = (y) => 1.5 * (Math.max(0, y) / 40) ** 2, wide = (y) => 3.35 * (1 - y / 41) ** 0.8 * mix(0.78, 1, clamp(y / 4)), y0 = -1, y1 = 39.2;
  const rows = Array.from({ length: 9 }, (_, i) => mix(y0, y1, i / 8));
  each(3, (a) => s.horn(rows.map((y) => { const b = a + y * 0.17, q = wide(y) * 0.5; return [bend(y) + Math.sin(b) * q, y, -Math.cos(b) * q]; }), rows.map((y) => [wide(y) * 0.62, wide(y) * 0.62]), { rows: 30, n: 6, tip: null }));
  s.horn([[0, -1, 0], [bend(20), 20, 0], [bend(39), 38.5, 0]], [[2.95, 2.95], [1.9, 1.9], [0.05, 0.05]], { n: 8, rows: 6, paint: LIGHT, tip: null, flow: [0, 1] });
  each(5, (a) => s.claw(a, 2.2, 1.8, 4.3, 0.72), 0.5);
  each(6, (a) => s.leaf(a, [[3.3, 0], [3.55, 2.4], [3.05, 4.8]], [0.5, 0.46, 0.06], { t: 0.35, nu: 2, nv: 3, keel: 0.2 }));
  // The young shoot that climbs one side of it, in bone over the same light, and the thorns that stand off it in pairs.
  s.horn([[-4.3, 0, 0.4], [-3.75, 4.2, 0], [-3.1, 11.6, 0], [-2.5, 18.9, 0], [-1.5, 28, 0], [-0.7, 32, 0]], [[1.55, 1.5], [1.4, 1.35], [1.2, 1.15], [0.95, 0.9], [0.6, 0.55], [0.03, 0.03]], { side: [0, 0, 1], rows: 12, n: 6 });
  for (let i = 0; i < 6; i++) { // …and up the shoot's back, hooked, one to either side in turn
    const y = 7 + i * 4.4, b = -Math.PI / 2 + (i % 2 ? 0.3 : -0.3), r = wide(y), at = (q, up) => { const [x, h, z] = round(b, r * q, y + up); return [x + bend(y), h, z]; };
    s.horn([at(1.05, 0), at(1.6, 0.9), at(1.72, 3.2)], [[r * 0.3, r * 0.26], [r * 0.2, r * 0.18], [0.02, 0.02]], { side: [0, 0, 1], rows: 3, n: 4 });
  }
  for (const [y, out] of [[6, 3.3], [15, 2.7], [24, 2.1]]) for (const z of [-1, 1]) s.horn([[bend(y), y - 1.4, z * out * 0.5], [bend(y) + 0.1, y - 0.2, z * out], [bend(y) + 0.1, y + 1.5, z * (out + 0.75)]], [[1.1, 0.9], [0.8, 0.65], [0.02, 0.02]], { side: [1, 0, 0], rows: 3, n: 4, paint: HORN });
}

/** The spore: a seed shut in hooked plates, its light where they meet, three spurs behind it; drawn at radius 1, its plates loosening as it beats. */
function spore(s) {
  s.moving([0, 0, 0], UP, (state) => ({ size: EVEN(1.03 + 0.04 * breathOf(state, 9)) }), () => s.core([0, 0, 0], [0.6, 0.6, 0.64], { nu: 8, nv: 6, flow: 1 }));
  s.within(turnAbout([0, 0, 0], [1, 0, 0], -Math.PI / 2), () => {
    s.core([0, -0.5, 0], [0.46, 0.22, 0.46], { nu: 8, nv: 4, paint: PLUM });
    each(4, (a) => s.petal(a, [[0.36, -0.62], [0.74, -0.2], [0.68, 0.35], [0.12, 0.9]], [0.36, 0.42, 0.4, 0.24], (state) => 0.03 * (1 + breathOf(state, 9)), { t: 0.1, nu: 2, nv: 4, keel: 0.12, twist: 0.5 }));
    each(4, (a) => s.horn([round(a + 0.3, 0.55, -0.1), round(a + 0.3, 0.86, 0.05), round(a + 0.35, 0.84, 0.42)], [[0.13, 0.1], [0.09, 0.08], [0.01, 0.01]], { side: [Math.cos(a), 0, Math.sin(a)], rows: 3, n: 4 }), 0.5);
    each(3, (a) => s.horn([round(a, 0.3, -0.45), round(a, 0.42, -0.75), round(a, 0.26, -0.94)], [[0.11, 0.09], [0.07, 0.06], [0.01, 0.01]], { side: [Math.cos(a), 0, Math.sin(a)], rows: 3, n: 4, paint: HORN }));
  });
}

/** By creature: its `foot` under its plan's middle and its `reach`, in its drawing's units (ground.js GROUND), drawn for a sphere of `radius` and that much `less`; how it is marked (`size`), what light it holds (`inner`) and how bright that burns (`beat`), at rest and with its act due. */
const shelled = (foot, reach, radius, size, inner, beat, draw, { less = 1, ...more } = {}) => ({ foot, reach, rest: 0, guns: [], ...more, bloom: true, draw: inWorld((radius * less) / reach, size, draw), shell: Object.freeze({ inner, beat, size: (size * reach) / (radius * less) }) });
/** What flies: no ground under it, its light its own type's colour. */
const afloat = (size, beat, draw) => ({ ...shelled(0, 1, 1, size, 'type', beat, draw), afloat: true });
export const SHELLED = Object.freeze({
  spitter: shelled(1.45, 4.654, 7.75, 2.6, 'fire', (charge, time) => 1 + 0.12 * breathOf({ time }, 1.9) + 0.3 * charge, spitter, { less: SMALLER, rest: 0.66, hinge: [0, 3, 0], guns: [[0, 3, -1.95]] }),
  hive: shelled(1.0, 3.3, 15, 5.5, 'vein', (charge, time) => 1 + 0.12 * breathOf({ time }, 1.4) + 0.7 * ease(charge), hive, { less: 1.09 }),
  tallhive: shelled(1.8, 5.408, 15, 4.6, 'vein', (charge, time) => 1.2 + 0.12 * breathOf({ time }, 1.4) + 0.5 * ease(charge), tallhive, { less: 1.015 }),
  mimic: afloat(0.42, (charge, time) => 1.4 + 0.15 * breathOf({ time }, 3) - 0.3 * charge, geode),
  spore: afloat(0.55, (charge, time) => 2.6 + 0.7 * breathOf({ time }, 9), spore),
  eggsac: shelled(0.6, 3.956, 14, 5, 'vein', (charge, time) => 1.9 + 0.15 * breathOf({ time }, 1.4) + 1.1 * ease(charge), eggsac, { less: 1.02 }),
});
/** A nest's structures, drawn in the world's units (works.js). */
const onPad = (draw) => (k) => k.turned(([x, y, z]) => [x, Math.max(0, y), z], () => draw(k)); // (what would go into the ground lies on it: a site's structures are one drawing with nothing under them)
export const NESTLINGS = Object.freeze({ pod: onPad(inWorld(1, 1.9, pod)), spire: onPad(inWorld(1, 4, spire)) });
/** How a nest's structures are lit: as the creatures are (`shell`). */
export const NEST_SHELL = Object.freeze({ inner: 'fire', beat: (charge, time) => 1.05 + 0.18 * breathOf({ time }, 2), size: 3 });
