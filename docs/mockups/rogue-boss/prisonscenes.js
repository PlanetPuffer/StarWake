// The three prison ships in their pictures (world units; ahead of the camera is -z): each from the pilot's seat, from the side and from
// above, her great weapon at work, and what comes out of them.
import * as THREE from 'three';
import { add, burst, put, shots, sub, unit } from '../starwake-boss/fx.js';
import { heading, on } from '../starwake-boss/scenes.js';
import { bearing } from './prison.js';
import { BARGE, BARRELS, LONG, TORCHES, WHEEL, muzzleAt, torchAt } from './prisonships.js';
import { TAU, hash } from './parts.js';
import { AMBER, drive, of, rock, ship } from './scenes.js';

const HOT = 0xff6a1c, RUST = 0xffa050, COLD = 0x7fc4ff, MINE = 0xb8ffb0;
const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), E = new THREE.Euler(), V = (a) => new THREE.Vector3(...a);
const turnOf = (o) => new THREE.Quaternion().setFromEuler(E.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ')), inHer = (o, d) => V(d).applyQuaternion(turnOf(o).invert()).toArray(), outOf = (o, d) => V(d).applyQuaternion(turnOf(o)).toArray();
/** Which way something at `at` on her looks to look at `to`. */
const toward = (model, o, at, to) => inHer(o, sub(to, of(model, o, at)));
const mineAt = (fx, me, to, n = 5) => shots(fx, on(me, [0, 0, -12]), to, 0.5, { t0: 0, n, gap: 0.09, speed: 900, wide: 1.5, long: 26, hex: MINE, flash: 2, k: 0.45 });
/** Her engines: [where, how wide, how long, colour]. */
const DRIVES = new Map([
  [LONG, [...[[-3.1, 5.8], [3.1, 5.8], [-3.1, -5.5], [3.1, -5.5]].map(([x, y]) => [[x, y, 79], 2.7, 280, HOT]), [[16.5, -5.8, 76], 2.4, 230, COLD], [[-16.5, -5.8, 76], 2.4, 230, HOT]]],
  [BARGE, [-21, -7, 7, 21].map((x, i) => [[x, 0, 76], 4, 260, i % 3 ? HOT : COLD])],
  [WHEEL, [...[[-5.4, 4], [5.4, 4], [-5.4, -4], [5.4, -4]].map(([x, y]) => [[x, y, 78], 3.2, 270, HOT]), [[23, -6, 73], 2.8, 220, HOT], [[-23, -6, 73], 2.8, 220, COLD]]],
]);
/** She stands at `o`; her drums and her catch-beam look at `to`. */
function stands(things, fx, model, o, state = {}, to = [-70, -60, 200], burn = 0.8) {
  things.push({ model: model.name, ...o, state: { aim: model.turrets.map((m) => toward(model, o, add(m.at, [0, m.up * 9, 0]), to)), hold: toward(model, o, add(model.beam.at, [0, 9, 0]), to), ...state } });
  for (const [p, r, long, hex] of DRIVES.get(model)) drive(fx, model, o, p, r, long * burn, hex);
}
const TRAIN = 0.3, SPIN = 0.16, state = (model) => (model === LONG ? { train: TRAIN } : model === WHEEL ? { spin: SPIN } : {});
/** From the pilot's seat, she before you: a little under her, or over her where her yard is what there is to see. */
const SEAT = new Map([[LONG, { at: [170, -40, -840], yaw: Math.PI - 0.95, pitch: 0.03, roll: 0.05 }], [BARGE, { at: [90, -60, -760], yaw: Math.PI - 0.7, pitch: -0.24, roll: 0.1 }], [WHEEL, { at: [120, 30, -840], yaw: Math.PI - 0.72, pitch: 0.06, roll: 0.05 }]]);
const seat = (model) => (t, things, fx) => { const me = ship(things, fx, [-120, model === BARGE ? -40 : -92, 215], [0.3, 0.2, -1], -0.4, 1); stands(things, fx, model, SEAT.get(model), state(model), me.at); return { eye: [-60, model === BARGE ? 90 : -40, 340], look: [20, 10, -300] }; };
const side = (model) => (t, things, fx) => { stands(things, fx, model, { at: [0, 0, 0], yaw: Math.PI / 2 }, { ...state(model), train: 0, aim: model.turrets.map((m) => [-0.8, 0.2 * m.up, -1]), hold: [-0.8, 0.1, -1] }); return { eye: [30, 0, 1500], look: [30, 0, 0] }; };
const above = (model) => (t, things, fx) => { stands(things, fx, model, { at: [0, 0, 0], yaw: Math.PI / 2 }, { ...state(model), aim: model.turrets.map(() => [-0.8, 0.1, -1]), hold: [-0.4, 0.1, -1] }); return { eye: [30, 1500, 0.1], look: [30, 0, 0], up: [0, 0, -1] }; };
const size = (model) => (t, things, fx) => { stands(things, fx, model, { at: [0, 130, 0], yaw: Math.PI / 2 + 0.24 }, state(model)); things.push({ model: 'dreadnought 2', at: [200, -470, 0], yaw: Math.PI / 2 + 0.2 }); ship(things, fx, [-330, -470, 60], [-1, 0, -0.1], 0, 2); return { eye: [0, 10, 2250], look: [0, -60, 0], rings: [{ at: [-330, -470, 60], radius: 34, color: 0xffffff, light: 0.9, thick: 0.08 }] }; };

const ace = (things, fx, at, way, roll = 0, scale = 3.4) => { const m = { model: 'rogue', at, ...heading(way, roll), scale }; things.push(m); const b = on(m, [0, 0, 13]); put(fx, 'glow', [b, 18, AMBER, 1]); put(fx, 'flame', [b, sub(on(m, [0, 0, 1]), at), 5, 120, AMBER, 0.9]); return m; };

export const SCENES = {
  seat1: seat(LONG), side1: side(LONG), above1: above(LONG), size1: size(LONG), seat2: seat(BARGE), side2: side(BARGE), above2: above(BARGE), size2: size(BARGE), seat3: seat(WHEEL), side3: side(WHEEL), above3: above(WHEEL), size3: size(WHEEL),
  /** The battleship's gun: both barrels, and the shot shoves her over and round. */
  gun(t, things, fx) {
    const o = { at: [290, -70, -860], yaw: Math.PI - 1.2, pitch: 0.02, roll: -0.16 }, me = ship(things, fx, [-20, -62, 190], [1, 0.3, -0.7], -1.1, 2.4), [train] = bearing(1, toward(LONG, o, LONG.gun.at, [-560, 60, -240])); stands(things, fx, LONG, o, { train }, me.at, 0.6);
    for (const s of [-1, 1]) {
      const g = of(LONG, o, muzzleAt(train, s)), w = unit(outOf(o, [-Math.sin(train), 0.02, -Math.cos(train)])); put(fx, 'glow', [add(g, w, 30), 190, RUST, 0.6], [add(g, w, 20), 74, 0xfff0d0, 0.9]); put(fx, 'flame', [g, w, 46, 330, RUST, 0.8], [g, w, 22, 220, 0xfff0d0, 0.8]); for (const e of [-1, 1]) put(fx, 'flame', [add(g, w, -16), unit(add(w, outOf(o, [0, e, 0]), 1.6)), 22, 120, RUST, 0.6]);
      for (let q = 0; q < 26; q++) { const a = q / 26; put(fx, 'smoke', [add(add(g, w, 60 + 330 * a), [(hash(q, s) - 0.5) * 150 * a, (hash(q, s + 4) - 0.5) * 130 * a, 0]), 30 + 50 * a, 0x6a5a4c, 0.3 * (1 - a), q]); }
      const at = add(g, w, 330 + 60 * s); put(fx, 'bolt', [at, w, 13, 170, 0xffd8a0, 1.2]); put(fx, 'glow', [at, 60, RUST, 0.8]); for (let q = 1; q < 24; q++) put(fx, 'smoke', [add(g, w, 120 + q * 8), 9, 0xa89a8c, 0.22, q]);
    }
    const base = of(LONG, o, [0, 26, -8]); for (let q = 0; q < 90; q++) { const a = hash(q, 1) * TAU, w = unit(outOf(o, [Math.cos(a), 0.2 + 0.9 * hash(q, 2), Math.sin(a)])); put(fx, 'ember', [add(add(base, outOf(o, [Math.cos(a), 0, Math.sin(a)]), 84), w, 130 * hash(q, 3)), 1.6 + 2 * hash(q, 4), 0xffb850, 2.4]); } for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU; put(fx, 'glow', [add(base, outOf(o, [Math.cos(a), 0, Math.sin(a)]), 88), 34, HOT, 0.6]); }
    for (let q = 0; q < 9; q++) { const p = of(LONG, o, [12, -14 + 26 * hash(q, 1), -60 + 14 * q]), w = outOf(o, [1, 0, 0]); for (let j = 0; j < 4; j++) put(fx, 'smoke', [add(p, w, -20 + 34 * j), 24 + 12 * j, 0x8a8f98, 0.16, q + j]); } mineAt(fx, me, of(LONG, o, [-9, 0, 24]));
    return { eye: [-50, -6, 350], look: [30, 30, -280] };
  },
  /** The scrap guns: a wide blast of torn plate, murderous near, thin far off. */
  scrap(t, things, fx) {
    const o = { at: [330, -70, -700], yaw: Math.PI - 1.12, pitch: 0.02, roll: 0.24 }, me = ship(things, fx, [-40, 96, 60], [0.9, 0.5, -0.8], -0.9, 2.4); stands(things, fx, BARGE, o, {}, me.at, 0.6); const mouth = of(BARGE, o, [0, -5, -54]), w = unit(outOf(o, [0.12, 0.04, -1]));
    for (const [i, b] of BARRELS.entries()) { const g = of(BARGE, o, b); put(fx, 'glow', [add(g, w, 14), 46, RUST, 0.7], [add(g, w, 6), 18, 0xfff0d0, 0.9]); put(fx, 'flame', [g, w, 17, 120 + 40 * hash(i, 2), RUST, 0.8]); }
    for (let i = 0; i < 260; i++) { const far = 60 + 760 * hash(i, 1) ** 1.15, a = hash(i, 2) * TAU, wide = 0.36 * hash(i, 3) ** 0.6, d = unit(add(w, [Math.cos(a) * wide * 1.4, Math.sin(a) * wide * 0.7, 0])), p = add(mouth, d, far); if (p[2] > 170 || Math.hypot(...sub(p, me.at)) < 60) continue; things.push({ model: `scrap ${i % 3}`, at: p, yaw: hash(i, 4) * 6, pitch: hash(i, 5) * 6, roll: hash(i, 6) * 6, scale: 0.4 + 0.75 * hash(i, 7) ** 2 }); put(fx, 'line', [add(p, d, -8), add(p, d, -36 - 40 * hash(i, 8)), 0.9, HOT, 0.5]); if (i % 3 === 0) put(fx, 'glow', [p, 10, HOT, 0.5]); }
    for (let i = 0; i < 34; i++) { const a = hash(i, 9); put(fx, 'smoke', [add(add(mouth, w, 40 + 230 * a), [(hash(i, 1) - 0.5) * (160 + 200 * a), (hash(i, 2) - 0.5) * (70 + 100 * a), 0]), 34 + 44 * a, 0x6a5a4c, 0.26 * (1 - a), i]); }
    const stone = add(mouth, w, 300); for (let q = 0; q < 9; q++) rock(things, q % 2, add(stone, [(hash(q, 1) - 0.5) * 120, -30 + (hash(q, 2) - 0.5) * 100, (hash(q, 3) - 0.5) * 80]), 9 + 17 * hash(q, 4), q); mineAt(fx, me, of(BARGE, o, [-25, 6, -50]));
    return { eye: [-30, 90, 350], look: [0, 10, -260] };
  },
  /** The burners: the ring turns, and five flames sweep round like the blades of a fan; between them is the way to the spine. */
  burners(t, things, fx) {
    const o = { at: [50, 30, -1120], yaw: Math.PI - 0.42, pitch: 0.04, roll: 0.03 }, spin = 0.4, me = ship(things, fx, [-128, 8, 120], [0.5, 0.05, -1], -0.5, 2); stands(things, fx, WHEEL, o, { spin }, me.at, 0.7);
    for (let i = 0; i < TORCHES; i++) {
      const [a, w0] = torchAt(i, spin), p = of(WHEEL, o, a), w = outOf(o, w0); put(fx, 'flame', [p, w, 26, 560, HOT, 0.6], [p, w, 13, 420, 0xffb040, 0.7], [p, w, 6, 200, 0xbfe4ff, 1]); put(fx, 'glow', [p, 26, 0xbfe4ff, 0.8]); for (let q = 0; q < 40; q++) { const u = hash(q, i + 11); put(fx, 'glow', [add(add(p, w, 30 + 470 * u), [(hash(q, 1) - 0.5) * 50 * u, (hash(q, 2) - 0.5) * 50 * u, (hash(q, 3) - 0.5) * 50 * u]), 8 + 26 * u, q % 3 ? HOT : 0xffb040, 0.3 * (1 - u * 0.6)]); }
      for (let q = 0; q < 46; q++) { const back = 0.32 * hash(q, i) ** 1.4, r = 1 + 0.8 * hash(q, i + 3), [b] = torchAt(i, spin - back), e = [b[0] * r, b[1] * r, b[2]]; put(fx, 'glow', [of(WHEEL, o, e), 14 + 20 * hash(q, i + 6), q % 3 ? HOT : 0xffb040, 0.3 * (1 - back * 2.6)]); if (q % 2) put(fx, 'ember', [of(WHEEL, o, [e[0] * 1.03, e[1] * 1.02, e[2]]), 2, 0xffc060, 2]); }
    }
    mineAt(fx, me, of(WHEEL, o, [0, 0, -70])); return { eye: [-40, -4, 360], look: [16, 14, -280] };
  },
  /** The riot line out of the barge's yard: gang ships side by side, a riot plate on each nose, firing through its slots. */
  riot(t, things, fx) {
    const o = { at: [150, 190, -980], yaw: Math.PI - 0.6, pitch: -0.34, roll: 0.08 }, me = ship(things, fx, [-50, -66, 190], [0.2, 0.25, -1], -0.3, 1); stands(things, fx, BARGE, o, {}, me.at, 0.7);
    for (let i = 0; i < 5; i++) { const m = { model: 'a riot ship', at: [(i - 2) * 101 - 6, -32 + 5 * hash(i, 3), -70 + 7 * Math.abs(i - 2) ** 1.5], yaw: Math.PI + (i - 2) * 0.07, scale: 1.24 }; things.push(m); put(fx, 'glow', [on(m, [0, -4, 40]), 46, AMBER, 0.7]); for (const s of [-1, 1]) { const g = on(m, [s * 16, -6.3, -72]), w = unit(sub(add(me.at, [(hash(i, s + 2) - 0.5) * 90, 20 * s, 0]), g)); put(fx, 'glow', [g, 17, RUST, 0.9]); put(fx, 'flame', [g, w, 4, 30, RUST, 0.9]); for (let q = 0; q < 3; q++) put(fx, 'bolt', [add(g, w, 24 + 66 * q + 40 * hash(q, i * 2 + s)), w, 2, 30, RUST, 0.9]); } }
    for (let i = 0; i < 2; i++) { const m = { model: 'a riot ship', at: of(BARGE, o, [i ? 7 : -7, 10 + 4 * i, -44 + 26 * i]), yaw: o.yaw, pitch: o.pitch, roll: 0.1 }; things.push(m); put(fx, 'glow', [on(m, [0, -4, 40]), 36, AMBER, 0.8]); }
    mineAt(fx, me, [-30, -20, -66]); for (let q = 0; q < 5; q++) for (let j = 0; j < 9; j++) put(fx, 'ember', [[-60 + 80 * hash(q, 1) + (hash(j, q) - 0.5) * 60, -26 + 40 * hash(q, 2) + (hash(j, q + 1) - 0.4) * 50, -58 + 34 * hash(j, q + 2)], 1.3, 0xffd070, 2]);
    return { eye: [0, 0, 372], look: [6, 30, -260] };
  },
  /** Later, a few elites. */
  elites(t, things, fx) {
    const o = { at: [130, -10, -820], yaw: Math.PI - 0.7, pitch: -0.3, roll: 0.1 }, me = ship(things, fx, [-90, -56, 170], [0.4, 0.3, -1], -0.6, 1.4); stands(things, fx, BARGE, o, {}, me.at, 0.7); const yard = of(BARGE, o, [0, 4, 0]);
    for (const [q, [to, way, roll]] of [[[-170, 70, 60], [0.35, -0.3, 1], 0.6], [[-20, 124, 40], [-0.35, -0.45, 1], -0.4], [[150, 70, 60], [-0.8, -0.35, 0.8], -0.8]].entries()) { const m = ace(things, fx, to, way, roll, 6); for (let i = 0; i < 90; i++) { const u = i / 90, p = add(lerp3(yard, to, u), [0, 90 * Math.sin(u * Math.PI), 0]); put(fx, 'glow', [p, 3 + 6 * u, AMBER, 0.2 * u]); } const w = unit(sub(me.at, to)); if (q < 2) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put(fx, 'bolt', [add(on(m, [s * 6, 0, -10]), w, 20 + 40 * i), w, 2.2, 32, RUST, 0.9]); }
    for (let i = 0; i < 3; i++) burst(fx, [-110 + 40 * i, -40 + 14 * i, 0], 0.2, 20, i); mineAt(fx, me, [20, 100, 0]); return { eye: [-20, 60, 372], look: [6, 24, -260] };
  },
};
