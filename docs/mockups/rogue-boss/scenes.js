// What stands and burns in the sheets' pictures, in the world's units: each scene puts models in `things` and light in `fx`
// (the starwake-boss mockup's), and gives where it is seen from. Ahead of the camera is -z.
import * as THREE from 'three';
import { add, burst, lerp, put, shots, sub, unit } from '../starwake-boss/fx.js';
import { heading, on, yours, lit } from '../starwake-boss/scenes.js';
import { DEN, HEART, gapAt, seamAt } from './den.js';
import { DIGGER, HUB, SLAG, SLAG_LONG } from './digger.js';
import { STARSHIP } from './star.js';
import { TAU, clamp, hash, mix, plainRock, rockOf, skinOf, stone } from './parts.js';

const AMBER = 0xff8a2a, HOT = 0xff6a1c, RUST = 0xffa050, COLD = 0x7fc4ff, MINE = 0xb8ffb0, WHITE = 0xffffff;
const rockModel = (name, object) => ({ name, origin: true, unit: 10, radius: 60, pieces: { all: { object } }, pose() {} });
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A great rock that has been bored through: the hole's wall raw, its lip still molten. */
const bored = () => new THREE.Mesh(rockOf(12, 90, (v, n) => {
  const s = skinOf(v, n), p = [v.x * s * 58, v.y * s * 47, v.z * s * 46], a = Math.atan2(p[1], p[0]), out = Math.hypot(p[0], p[1]), R = 25 + 2.6 * n(Math.cos(a) * 2, Math.sin(a) * 2, 1, 4);
  if (p[2] > 0 || out > R * 1.5) return { p };
  if (out > R) { const u = smooth(R * 1.5, R, out); return { p: [p[0], p[1], p[2] + 2.5 * u], raw: u, glow: smooth(R * 1.13, R, out) * 0.75 }; }
  const deep = smooth(R, R * 0.6, out), k = (R * mix(1, 0.92, deep)) / Math.max(out, 0.01) * mix(1, clamp(out / (R * 0.6)), deep);
  return { p: [p[0] * k, p[1] * k, p[2] + 60 * deep], raw: 1, glow: 0.8 * (1 - deep) ** 3 };
}), stone({ base: 0x9a8d7e, dark: 0x483f37, raw: 0x7a5c48, scale: 0.09 }));
export const ROCKS = [rockModel('bored rock', bored), ...[21, 34, 55].map((seed, i) => rockModel(`rock ${i}`, plainRock(seed, 10, { base: 0x9a8d7e, dark: 0x483f37 }))), rockModel('ore', plainRock(77, 10, { base: 0xff9a40, dark: 0x7a2a08 }))];

/** A point of a boss's drawing in the world. */
const of = (model, o, p) => on(o, p.map((v) => v * model.unit));
const ship = (things, fx, at, way, roll = 0, k = 1.3) => { const m = yours(at, way, roll); things.push(m); lit(fx, m, COLD, k); return m; };
const rock = (things, i, at, size, turn = 0) => things.push({ model: `rock ${i}`, at, scale: size / 100, yaw: turn, pitch: turn * 0.7 });
/** An engine's flame at `p` of the drawing, burning aft. */
const drive = (fx, model, o, p, r, long, hex = HOT) => { const a = of(model, o, p), w = sub(of(model, o, add(p, [0, 0, 1])), a); put(fx, 'flame', [a, w, r * model.unit, long, hex, 0.8]); put(fx, 'glow', [a, r * model.unit * 2.2, hex, 0.5]); };
const diggerFires = (fx, o) => { drive(fx, DIGGER, o, [-15.6, 3, 26], 3, 330); drive(fx, DIGGER, o, [15.6, 3, 26], 3, 330, COLD); for (const x of [-7, 7]) drive(fx, DIGGER, o, [x, -4.6, 22], 2.2, 220); for (const [x, y, z] of [[-3.6, 21, 8], [-1.1, 18.6, 9.4], [-5, 17, 11]]) for (let i = 0; i < 5; i++) put(fx, 'smoke', [of(DIGGER, o, [x + i * 0.6, y + 1 + i * 1.5, z + i * 2.6]), 20 + i * 15, i ? 0x3a3432 : 0x8a4a24, 0.4 - i * 0.07, i + x]); };
const starFires = (fx, o) => { for (const [x, y, r] of [[0, 3.4, 2.9], [-3.2, -2.2, 2.7], [3.2, -2.2, 2.7], [-11.6, -15.6, 2.4], [11.6, -15.6, 2.4]]) drive(fx, STARSHIP, o, [x, y, y < -9 ? 32.6 : 50], r * 0.9, 240, Math.abs(x) > 9 && x > 0 ? COLD : HOT); };
const denFires = (fx, o) => { drive(fx, DEN, o, [-17, 9, 52], 6.4, 520); drive(fx, DEN, o, [-13, -13, 51], 5, 440, COLD); drive(fx, DEN, o, [-31, -3, 50], 4.2, 380); };
/** A tongue of fire from `a` along `way`, `long`, opening to `wide`, falling off toward `sag`: several sheets through each other. */
function tongue(fx, a, way, long, w0, w1, { side = [1, 0, 0], up = [0, 1, 0], sag = [0, 0, 0], hex = HOT, k = 1.2, sheets = 4, grain = 1.6 } = {}) {
  const d = unit(way);
  for (let s = 0; s < sheets; s++) {
    const t = (s / sheets) * Math.PI, ax = side.map((v, c) => v * Math.cos(t) + up[c] * Math.sin(t) * 0.45);
    put(fx, 'fire', { hex, k: k * (s ? 0.75 : 1), grain, salt: s * 3 + 1, rows: Array.from({ length: 26 }, (_, i) => { const u = i / 25, mid = add(add(a, d, long * u), sag, u * u), w = mix(w0, w1, u ** 0.8) * (1 + 0.12 * Math.sin(u * 17 + s * 2)); return Array.from({ length: 13 }, (_, j) => { const e = j / 6 - 1; return [...add(mid, ax, e * w), (1 - e * e) * (1 - u ** 3) * smooth(0, 0.04, u) * 1.15]; }); }) });
  }
}
const spray = (fx, a, way, long, wide, n, size, salt = 0, hex = 0xffa040) => { const d = unit(way); for (let i = 0; i < n; i++) { const u = hash(i, salt), q = [0, 1, 2].map((c) => (hash(i, salt + 2 + c) - 0.5) * 2 * wide * u); put(fx, 'ember', [add(add(a, d, long * u), q), size * (0.4 + 1.2 * hash(i, salt + 7)), i % 4 ? hex : 0xffe6b0, 2.4 * (1 - u * 0.7)]); } };

export const SCENES = {
  // ---- the mine digger ----
  digSeat(t, things, fx) {
    const o = { at: [90, 50, -760], yaw: Math.PI - 0.72, pitch: 0.1, roll: -0.05 };
    things.push({ model: 'the mine digger', ...o, state: { spin: 0.4, slew: 1.3 } }); diggerFires(fx, o);
    rock(things, 0, [-620, -260, -1250], 230, 0.5); rock(things, 1, [980, 330, -1700], 300, 2); rock(things, 2, [-900, 420, -2300], 260, 1);
    const me = ship(things, fx, [-120, -92, 250], [0.24, 0.12, -1], -0.3, 0.8);
    shots(fx, add(me.at, [6, 3, -12]), of(DIGGER, o, [6, 4, -20]), t, { t0: 0, n: 7, gap: 0.13, speed: 900, wide: 1.8, long: 30, hex: MINE, flash: 5 });
    return { eye: [-96, -58, 340], look: [10, 10, -300] };
  },
  digClose(t, things, fx) {
    const o = { at: [0, 0, 0], yaw: Math.PI }; things.push({ model: 'the mine digger', ...o, state: { spin: 0.25, slew: 1.2 } });
    for (let i = 0; i < 9; i++) things.push({ model: 'ore', at: of(DIGGER, o, [(hash(i, 1) - 0.5) * 5, 7 - i * 1.6 + hash(i, 4), -16.5 + hash(i, 2) * 2]), scale: 0.09 + 0.09 * hash(i, 3), yaw: i });
    spray(fx, of(DIGGER, o, [0, -14, -20]), [0, 0.2, -1], 160, 70, 60, 2.2);
    const me = ship(things, fx, [-215, 128, 395], [0.8, -0.1, -0.45], -0.5, 0.35);
    return { eye: [-300, 150, 560], look: [10, -5, 225] };
  },
  digSlag(t, things, fx) { // it comes out of a rock, and throws a sheet of slag across the squadron
    const o = { at: [130, 20, -560], yaw: Math.PI - 0.62 }, at = (p) => of(DIGGER, o, p), slew = 1.02;
    things.push({ model: 'the mine digger', ...o, state: { spin: 0.55, slew, lift: 0.02 } });
    things.push({ model: 'bored rock', at: at([0, 0, 29]), yaw: o.yaw, scale: 1.05 });
    for (let i = 0; i < 34; i++) { const a = hash(i, 1) * TAU, q = 24 + 13 * hash(i, 2), p = at([Math.cos(a) * q, Math.sin(a) * q, -8 - 34 * hash(i, 3)]); things.push({ model: `rock ${i % 3}`, at: p, scale: 0.06 + 0.2 * hash(i, 4) ** 3, yaw: i, pitch: i * 2 }); if (i % 3 === 0) put(fx, 'smoke', [p, 60 + 50 * hash(i, 5), 0x57483c, 0.34, i]); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; put(fx, 'glow', [at([Math.cos(a) * 25, Math.sin(a) * 25, -9]), 60, HOT, 0.32]); }
    const c = Math.cos(slew), n = Math.sin(slew), tip = [SLAG[0] - n * (SLAG_LONG + 2), SLAG[1] + 2, SLAG[2] - c * (SLAG_LONG + 2)], a = at(tip), way = [-0.5, -0.36, 1];
    tongue(fx, a, way, 900, 24, 250, { side: unit([1, 0.25, 0.4]), up: [0, 1, 0], sag: [60, -150, 0], sheets: 3, k: 1.25, grain: 1.1 }); spray(fx, a, add(way, [0.05, -0.1, 0]), 820, 250, 260, 3.4, 5); put(fx, 'glow', [a, 90, AMBER, 1.3]);
    const m = ship(things, fx, [-330, 40, 60], [-0.7, 0.6, 0.3], 1.1, 1.4); ship(things, fx, [-60, 130, 40], [0.5, 0.8, -0.2], -0.9, 1.4); burst(fx, add(m.at, [70, -60, -40]), 0.25, 60, 3);
    return { eye: [30, 100, 590], look: [-40, 10, -260] };
  },
  // ---- the caged star ----
  starSeat(t, things, fx) {
    const o = { at: [40, 30, -640], yaw: Math.PI - 0.95, pitch: 0.06, roll: 0.08 };
    things.push({ model: 'the caged star', ...o, state: { open: [0.05, 0, 0, 0, 0], time: 3 } }); starFires(fx, o);
    put(fx, 'glow', [o.at, 430, HOT, 0.4]);
    const me = ship(things, fx, [-130, -92, 250], [0.24, 0.12, -1], -0.3, 0.8);
    shots(fx, add(me.at, [6, 3, -12]), of(STARSHIP, o, [0, 14, 0]), t, { t0: 0, n: 7, gap: 0.13, speed: 900, wide: 1.8, long: 30, hex: MINE, flash: 5 });
    pull(fx, o, 40, 3); rock(things, 1, [-1000, 420, -2100], 260, 2);
    return { eye: [-100, -58, 340], look: [0, 10, -300] };
  },
  starClose(t, things, fx) {
    const o = { at: [0, 0, 0], yaw: Math.PI / 2 }; things.push({ model: 'the caged star', ...o, state: { open: [0, 0.42, 0, 0, 0.1], time: 7 } });
    put(fx, 'glow', [o.at, 260, HOT, 0.4]);
    ship(things, fx, [-84, 62, 250], [0.9, 0.05, -0.3], -0.6, 0.35);
    return { eye: [-190, 110, 330], look: [-10, 12, 0] };
  },
  starFlare(t, things, fx) { // two ribs swing off it, and the star reaches out through the gap
    const o = { at: [170, 60, -560], yaw: Math.PI - 1.2, pitch: 0.05, roll: 0.1 }; things.push({ model: 'the caged star', ...o, state: { open: [0.15, 1, 0.75, 0, 0], swell: 1.18, wild: 1, time: 9 } }); starFires(fx, o);
    const way = [-0.62, -0.22, 1], a = add(o.at, unit(way), 85);
    tongue(fx, a, way, 880, 66, 180, { side: unit([1, 0, 0.6]), up: [0, 1, 0], sag: [-160, 120, 0], sheets: 5, k: 1.25, grain: 2 });
    put(fx, 'beam', [a, add(add(a, unit(way), 820), [-120, 85, 0]), 15, 0xffb060, 0.9]); spray(fx, a, way, 820, 210, 240, 3, 9);
    for (let i = 0; i < 3; i++) loop(fx, o.at, i); put(fx, 'glow', [o.at, 560, HOT, 0.75], [a, 200, AMBER, 0.7]);
    pull(fx, o, 70, 5); ship(things, fx, [-420, 210, 60], [-0.5, 0.9, 0.2], 1.2, 1.4); ship(things, fx, [-60, -170, 120], [0.8, -0.6, 0.1], -1, 1.4); rock(things, 0, [-170, 250, -330], 26, 1); rock(things, 2, [360, 260, -330], 20, 2);
    return { eye: [20, 70, 640], look: [-60, 20, -260] };
  },
  // ---- the hideout ----
  denSeat(t, things, fx) {
    const o = { at: [90, 70, -1050], yaw: Math.PI + 0.25, pitch: 0.12 }; things.push({ model: 'the hideout', ...o }); denFires(fx, o); denGlow(fx, o);
    const me = ship(things, fx, [-120, -92, 250], [0.24, 0.12, -1], -0.3, 0.8);
    gunsOf(o).slice(0, 5).forEach((g, i) => shots(fx, g, add(me.at, [i * 70 - 160, 70 - i * 30, -60]), t, { t0: 0.05 * i, n: 4, gap: 0.16, speed: 1200, wide: 4.5, long: 60, hex: RUST, flash: 60, reach: 1100 }));
    rogues(things, fx, o, [[-6, 4, -52], [16, -8, -58], [2, 15, -48]]); rock(things, 0, [-900, -330, -1700], 240, 0.5); rock(things, 1, [1300, 480, -2300], 260, 2);
    return { eye: [-96, -58, 340], look: [10, 10, -300] };
  },
  denClose(t, things, fx) { // in the wound, looking for the heart
    const o = { at: [0, 0, 0], yaw: Math.PI }; things.push({ model: 'the hideout', ...o, state: { lost: [1] } }); denGlow(fx, o);
    const p = (x, y, z) => of(DEN, o, [seamAt(y, z) + x, y, z]);
    const me = ship(things, fx, p(1, -2.5, -28), sub(p(0, -2, 0), p(1, -2.5, -28)), 0.35, 0.6); rogues(things, fx, o, [[seamAt(5, -16) - 5, 5, -16]], [0.4, -0.1, 1]);
    shots(fx, p(9, 6, -14), add(me.at, [-10, 10, 0]), t, { t0: 0.12, n: 3, gap: 0.1, speed: 420, wide: 1.8, long: 26, hex: RUST, flash: 20 }); shots(fx, p(-11, -5, -14), add(me.at, [6, -6, 0]), t, { t0: 0.2, n: 3, gap: 0.12, speed: 420, wide: 1.8, long: 26, hex: RUST, flash: 20 });
    return { eye: p(2.6, 1.2, -39), look: p(0, -1, -6) };
  },
  denSplit(t, things, fx) { // the staples go: it tears open along the wound, the heart burning out through it and every ship it has coming out
    const o = { at: [40, 30, -900], yaw: Math.PI + 0.06, pitch: 0.1 }; things.push({ model: 'the hideout', ...o, state: { split: 0.8, lost: [0, 1, 2, 3] } }); denGlow(fx, o, 0.7);
    const h = of(DEN, o, HEART), blue = 0x58c8ff;
    for (const s of [-1, 1]) { const d = [s * 0.16, 1, 0.12]; tongue(fx, h, d.map((v) => v * s), 640, 30, 70, { side: [1, 0, 0], up: [0, 0, 1], hex: blue, k: 1, sheets: 3 }); }
    tongue(fx, h, [-0.26, -0.12, 1], 1000, 36, 170, { side: [1, 0, 0], up: [0, 1, 0], hex: blue, k: 1.15, sheets: 5, grain: 2 }); put(fx, 'beam', [h, add(h, [-250, -115, 950]), 17, blue, 1]); put(fx, 'glow', [h, 420, blue, 0.9], [h, 130, WHITE, 1]); spray(fx, h, [-0.26, -0.12, 1], 900, 240, 160, 3, 4, 0x9fe0ff);
    for (let i = 0; i < 30; i++) { const y = -28 + 56 * hash(i, 1), z = -34 + 40 * hash(i, 2), p = of(DEN, o, [seamAt(y, z) + (hash(i, 3) - 0.5) * 30, y, z - 10]); things.push({ model: `rock ${i % 3}`, at: p, scale: 0.05 + 0.24 * hash(i, 4) ** 3, yaw: i, pitch: i * 2 }); }
    for (let i = 0; i < 7; i++) burst(fx, of(DEN, o, [seamAt(-24 + i * 8, -30) + (i % 2 ? 17 : -17), -24 + i * 8, -34]), 0.16 + 0.1 * (i % 3), 110, i, RUST, 0.9);
    rogues(things, fx, o, [[-30, 14, -62], [-14, 22, -70], [30, -4, -66], [38, 12, -58], [-36, -14, -66]]);
    ship(things, fx, [-300, -70, 130], [-0.8, -0.2, 0.5], 1, 1.4); ship(things, fx, [240, 170, 60], [0.7, 0.5, 0.2], -0.8, 1.4);
    return { eye: [60, 40, 560], look: [0, 10, -400] };
  },
  // ---- their sizes ----
  sizes(which, things, fx) {
    const own = { dig: 'the mine digger', star: 'the caged star', den: 'the hideout' }[which], fires = { dig: diggerFires, star: starFires, den: denFires }[which], o = { at: [0, which === 'den' ? 170 : 60, which === 'den' ? -160 : 0], yaw: Math.PI / 2 + (which === 'den' ? 0.95 : 0.2) }; things.push({ model: own, ...o, state: { slew: 1.2 } }); fires(fx, o); if (which === 'den') denGlow(fx, o);
    const low = which === 'den' ? -420 : -330; things.push({ model: 'dreadnought 2', at: [80, low, 0], yaw: Math.PI / 2 + 0.2 }); ship(things, fx, [-290, low, 60], [-1, 0, -0.1], 0, 0.7);
    return which === 'den' ? { eye: [0, -40, 1900], look: [0, -80, 0] } : { eye: [0, 0, 1500], look: [10, -120, 0] };
  },
  all(t, things, fx) {
    const y = 60, d = { at: [-960, y, 0], yaw: Math.PI / 2 + 0.75 }, s = { at: [40, y, 0], yaw: Math.PI / 2 + 0.6 }, h = { at: [1020, y + 10, -60], yaw: Math.PI - 0.3 };
    things.push({ model: 'the mine digger', ...d, state: { slew: 1.2 } }, { model: 'the caged star', ...s, state: { time: 3, open: [0, 0.2, 0, 0, 0] } }, { model: 'the hideout', ...h }); diggerFires(fx, d); starFires(fx, s); denFires(fx, h); denGlow(fx, h); put(fx, 'glow', [s.at, 380, HOT, 0.35]);
    things.push({ model: 'dreadnought 2', at: [-110, -500, 0], yaw: Math.PI / 2 + 0.2 }); ship(things, fx, [330, -500, 40], [-1, 0, -0.1], 0, 0.9);
    return { eye: [30, 40, 2300], look: [30, -90, 0] };
  },
};
/** Loose stuff drawn in at the star: bent streaks of dust. */
function pull(fx, o, n, salt) { for (let i = 0; i < n; i++) { const a = hash(i, salt) * TAU, r = 230 + 420 * hash(i, salt + 1), y = (hash(i, salt + 2) - 0.5) * 260, p = (u) => { const q = r * (1 - u * 0.4), b = a + u * 0.7; return add(o.at, [Math.cos(b) * q, y * (1 - u * 0.5), Math.sin(b) * q]); }; for (let j = 0; j < 4; j++) put(fx, 'line', [p(j / 4), p((j + 1) / 4), 0.7 + j * 0.25, HOT, 0.1 + 0.14 * j]); } }
/** A great loop of fire standing out of the star. */
function loop(fx, at, i) { const a0 = 0.4 + i * 1.7, r = 95, out = 210 + i * 40, tilt = i * 0.9, n = 20; for (let s = 0; s < 4; s++) { const p = (u) => { const b = a0 + (u - 0.5) * 0.9, q = mix(r, out + s * 9, Math.sin(u * Math.PI) ** 0.7), x = Math.cos(b) * q, y = Math.sin(b) * q; return add(at, [x, y * Math.cos(tilt), y * Math.sin(tilt)]); }; for (let j = 0; j < n; j++) put(fx, 'line', [p(j / n), p((j + 1) / n), 3 - s * 0.5, HOT, 0.55]); } }
const denGlow = (fx, o, k = 1) => { for (const [y, z] of [[10, -18], [-9, -20], [0, -8], [20, -14]]) put(fx, 'glow', [of(DEN, o, [seamAt(y, z), y, z]), 150, AMBER, 0.24 * k]); put(fx, 'glow', [of(DEN, o, HEART), 110, 0x70d0ff, 0.6]); };
const gunsOf = (o) => [[-30, 2, -33], [-27, 16, -26], [33, 6, -31], [24, 24, -24], [-26, -16, -28]].map((p) => of(DEN, o, p));
/** The gang's own fighters. */
function rogues(things, fx, o, at, way = null) { at.forEach((p, i) => { const q = of(DEN, o, p), d = way ? sub(of(DEN, { ...o, at: [0, 0, 0] }, way), [0, 0, 0]) : sub(q, of(DEN, o, HEART)), m = { model: 'rogue', at: q, ...heading(d, i % 2 ? 0.7 : -0.5) }; things.push(m); const b = on(m, [0, 0, 6]); put(fx, 'glow', [b, 9, AMBER, 1]); put(fx, 'flame', [b, sub(on(m, [0, 0, 1]), q), 2.2, 46, AMBER, 0.7]); }); }
