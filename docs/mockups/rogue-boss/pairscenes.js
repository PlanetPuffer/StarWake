// The pair on the line, flying: where the two are at each moment, the line between them, what it burns and cuts. World units.
import * as THREE from 'three';
import { add, burst, put, shots, sub, unit } from '../starwake-boss/fx.js';
import { heading, on, yours, lit } from '../starwake-boss/scenes.js';
import { BLADESHIP, REELSHIP, clevisOf, mouthOf } from './pair.js';
import { TAU, clamp, hash, mix, rockOf, skinOf, stone } from './parts.js';
import { drive, of, rock, rockModel, ship, smooth, spray } from './scenes.js';

const HOT = 0xff6a1c, RUST = 0xffa050, COLD = 0x7fc4ff, MINE = 0xb8ffb0, VOLT = 0x9fd4ff;
const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), dist = (a, b) => Math.hypot(...sub(a, b));

// ---------- a rock the line goes through ----------

const CUT = 150; // its size in the world
const half = (side) => () => new THREE.Mesh(rockOf(91, 110, (v, n) => { const s = 15 * skinOf(v, n), p = [v.x * s * 1.25, v.y * s, v.z * s]; if (side && p[1] * side < 0) { const e = Math.hypot(v.x, v.z), k = 1 - Math.min(1, -p[1] * side / 11) * 0.985; return { p: [p[0] * k, side * 0.25 * n(p[0] * 0.5, p[2] * 0.5, 2, 3), p[2] * k], raw: 1, glow: 0.62 + 0.5 * n(p[0] * 0.24 * k, p[2] * 0.24 * k, 5, 3) + 0.3 * e * k }; } return { p }; }), stone({ base: 0x9a8d7e, dark: 0x483f37, raw: 0x7a4630, scale: 0.16 }));
export const CUT_ROCKS = [rockModel('whole rock', half(0)), rockModel('rock above', half(1)), rockModel('rock below', half(-1))];

// ---------- the two of them ----------

const Q = new THREE.Quaternion(), E = new THREE.Euler();
const local = (o, p) => new THREE.Vector3(...sub(p, o.at)).applyQuaternion(Q.setFromEuler(E.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ')).invert());
const stoodUp = (up) => { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit(up))), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); return { yaw: e.y, pitch: e.x, roll: e.z }; };
/** Where the two stand and how the line hangs: `R` and `B` ({ at, way, roll }), `bow` how far its middle is carried, `via` the way it goes instead (a list between its ends). */
function rig({ R, B, bow = [0, 0, 0], via = null, wave = 0, loose = false }, t) {
  const r = { at: R.at, ...heading(R.way, R.roll ?? 0) }, b = { at: B.at, ...heading(B.way, B.roll ?? 0) }, to = via ? via[0] : lerp3(b.at, bow, 0), at = via ? via.at(-1) : r.at;
  const lr = local(r, to), aimR = Math.atan2(-lr.x, -lr.z), lb = local(b, at), aimB = Math.atan2(-lb.x, lb.y), p0 = of(REELSHIP, r, mouthOf(aimR)), p1 = of(BLADESHIP, b, clevisOf(aimB));
  const n = 24, side = unit(new THREE.Vector3(...sub(p1, p0)).cross(new THREE.Vector3(0.3, 1, 0.2)).toArray());
  const points = via ? [p0, ...via, p1] : Array.from({ length: n + 1 }, (_, i) => { const u = i / n, s = 4 * u * (1 - u), w = wave * Math.sin(u * 14 - t * 9) * s; return add(add(lerp3(p0, p1, u), bow, s), side, w); });
  return { r, b, aimR, aimB, points, loose };
}
/** Both, their fires, the line between and all it does. `spin`: how the winch turns; `current`: lightning on the line; `trail`: the light it leaves where it swept; `heat`. */
function pair(things, fx, where, t, { spin = 0, current = 0, trail = 0, heat = 1, thick = 3.4, wide = 60, burn = 1, step = 0.03 } = {}) {
  const now = rig(where(t), t), { r, b, points } = now;
  things.push({ model: 'the reel ship', ...r, state: { aim: now.aimR, spin } }, { model: 'the blade ship', ...b, state: { aim: now.aimB } });
  const end = points.at(-1), d = unit(sub(points.at(-2), end));
  things.push({ model: 'the claw', at: end, ...stoodUp(d) }, { model: 'the line', at: [0, 0, 0], state: { points, thick, heat, time: t, wide, turn: t * 3 } });
  for (const [x, y, z, w, c] of [[0, 0.8, 38.6, 2.4, HOT], [13.4, 1.4, 37.6, 2.8, HOT], [-13, 1.4, 37, 2.8, HOT]]) drive(fx, REELSHIP, r, [x, y, z], w, 230 * burn, c);
  for (const [x, y, z, w, c] of [[0, 3.3, 36, 2.5, HOT], [0, -3.1, 36, 2.5, HOT], [15.6, -4, 33.6, 2.1, COLD]]) drive(fx, BLADESHIP, b, [x, y, z], w, 230 * burn, c);
  for (const [y, z] of [[-4, -42], [-9.4, -44], [-14, -49]]) put(fx, 'glow', [of(BLADESHIP, b, [0, y, z]), 46, HOT, 0.42]);
  put(fx, 'glow', [points[0], 40, HOT, 0.8], [end, 36, HOT, 0.6]);
  if (trail) put(fx, 'curtain', { hex: HOT, k: 1, rows: Array.from({ length: 9 }, (_, j) => { const p = j ? rig(where(t - j * step), t - j * step).points : points; return p.map((q) => [...q, trail * (1 - j / 8) ** 2]); }) });
  for (let i = 0; i < 40; i++) { const u = hash(i, 3), at = pointOn(points, u), age = (t * 1.6 + hash(i, 4)) % 1, w = [hash(i, 5) - 0.5, hash(i, 6) - 0.7, hash(i, 7) - 0.5]; put(fx, 'ember', [add(at, w, 90 * age), 1.7 * (1 - age), 0xffa040, 2.2 * (1 - age)]); } // what drips off it
  if (current) arcs(fx, points, t, current);
  return now;
}
const pointOn = (points, u) => { const f = clamp(u) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(f)); return lerp3(points[i], points[i + 1], f - i); };
/** Lightning that runs along the line and leaps off it. */
function arcs(fx, points, t, k, { n = 10, out = 46 } = {}) {
  const beat = Math.floor(t * 20);
  for (let i = 0; i < n; i++) {
    const u0 = hash(i, beat), u1 = clamp(u0 + 0.05 + 0.1 * hash(i, beat + 1)), a = pointOn(points, u0), b = pointOn(points, u1), m = 9, w = [hash(i, beat + 2) - 0.5, hash(i, beat + 3) - 0.5, hash(i, beat + 4) - 0.5]; let p = a;
    for (let j = 1; j <= m; j++) { const v = j / m, s = Math.sin(v * Math.PI) * out * 1.7, q = add(add(lerp3(a, b, v), w, s), [hash(j, i + beat) - 0.5, hash(j, i + beat + 7) - 0.5, hash(j, i + beat + 9) - 0.5], j < m ? 17 : 0); put(fx, 'line', [p, q, 1.1, 0xdff0ff, 1.1 * k], [p, q, 2.6, VOLT, 0.35 * k]); p = q; }
    put(fx, 'glow', [a, 24, VOLT, 0.45 * k], [b, 16, VOLT, 0.4 * k]);
  }
  for (let i = 0; i < 4; i++) { const p = pointOn(points, (t * 0.7 + i / 4) % 1); put(fx, 'glow', [p, 60, VOLT, 0.5 * k], [p, 18, 0xffffff, 0.6 * k]); }
}
const beside = (things, fx, at, way, roll = 0) => ship(things, fx, at, way, roll, 1.4);
const seat = { eye: [-96, -58, 340], look: [10, 10, -300] };
const fires = (fx, o, t, to, t0, n = 5) => { for (const x of [-6.8, 6.8]) shots(fx, of(REELSHIP, o, [x, -1.2, -48]), to, t, { t0: t0 + (x > 0 ? 0.07 : 0), n, gap: 0.16, speed: 1100, wide: 3, long: 60, hex: RUST, flash: 50, k: 0.9, reach: 1500 }); };

export const SCENES = {
  /** From the seat: they turn in on you, the line between. */
  seat(t, things, fx) {
    const where = (s) => ({ R: { at: [-400, 70, -480 + 60 * (s - 0.8)], way: [-0.72, -0.1, 0.72], roll: 0.26 }, B: { at: [390, 112, -510 + 60 * (s - 0.8)], way: [0.78, -0.12, 0.66], roll: -0.12 }, bow: [0, -30, 150], wave: 6 });
    const { r } = pair(things, fx, where, t, { trail: 0.3, burn: 0.45, wide: 72 }); rock(things, 1, [-1300, -420, -2600], 260, 1);
    const me = ship(things, fx, [-116, -80, 232], [0.24, 0.12, -1], -0.3, 0.8); shots(fx, add(me.at, [6, 3, -12]), add(r.at, [40, -10, 60]), t, { t0: 0.1, n: 5, gap: 0.14, speed: 760, wide: 1.5, long: 26, hex: MINE, flash: 2, k: 0.45 });
        return seat;
  },
  /** They come over you with it stretched between them, and it goes through a rock on the way. */
  sweep(t, things, fx) {
    const z = (s) => -1500 + 345 * s, where = (s) => ({ R: { at: [-540 - 12 * s, 60 - 6 * s, z(s) + 40], way: [-0.05, -0.02, 1], roll: 0.32 + 0.1 * Math.sin(s) }, B: { at: [560 + 10 * s, 130 - 6 * s, z(s)], way: [0.04, -0.03, 1], roll: -0.3 }, bow: [0, 10, -190], wave: 6 });
    const R = [40, 84, -640], at = z(t) - 170, through = clamp((at - (R[2] - 170)) / 300), gone = Math.max(0, t - (R[2] + 20 + 1500 + 170) / 345), touch = through > 0 && through < 1;
    pair(things, fx, where, t, { trail: 0.5, wide: touch ? 80 : 56 });
    if (gone <= 0) things.push({ model: 'whole rock', at: R, scale: 1, yaw: 0.4, roll: 0.085 });
    else for (const s of [1, -1]) things.push({ model: s > 0 ? 'rock above' : 'rock below', at: add(R, [s * 26 * gone, s * (7 + 62 * gone), -10 * gone]), yaw: 0.4, pitch: s > 0 ? -0.24 * gone : 0.1 * gone, roll: 0.085 + s * 0.16 * gone });
    if (gone > 0 && gone < 2.5) { put(fx, 'glow', [add(R, [0, 6, 60]), 260, HOT, 0.6 * (1 - gone / 2.5)]); for (let i = 0; i < 12; i++) things.push({ model: `rock ${i % 3}`, at: add(R, [(hash(i, 1) - 0.5) * 300 * (1 + gone), (hash(i, 2) - 0.5) * 60 * (1 + 2 * gone), 40 + 180 * hash(i, 3) * gone]), scale: 0.03 + 0.08 * hash(i, 4) ** 2, yaw: i + t, pitch: i * 2 + t }); }
    if (touch) for (const x of [-150, -70, 10, 90, 170]) { const p = [R[0] + x, R[1] - 10 + 0.085 * x, Math.min(at + 60, R[2] + 160)]; spray(fx, p, [x * 0.004, 0.25, 1], 230, 90, 34, 2.8, x + Math.floor(t * 12)); put(fx, 'glow', [p, 90, HOT, 0.9], [p, 34, 0xffe0b0, 0.8]); }
    const dive = smooth(3.4, 5, t), me = ship(things, fx, [-60 + 20 * t, -40 - 100 * dive, 215], [0.12, 0.06 - 0.5 * dive, -1], -0.25 - 0.6 * dive, 0.8); beside(things, fx, [230 + 40 * t, -60 - 40 * t, 40 - 90 * t], [0.6, -0.35, -0.6], -1); beside(things, fx, [-250 - 20 * t, -90 - 26 * t, -40 - 60 * t], [-0.5, -0.4, -0.7], 0.8);
    if (t < 3.2) shots(fx, add(me.at, [6, 3, -12]), [-330, 60, z(t)], t, { t0: 0.6, n: 18, gap: 0.13, speed: 900, wide: 1.5, long: 26, hex: MINE, flash: 2, k: 0.45 });
    return { eye: [-60, -14 - 46 * dive, 350], look: [0, 40 + 60 * dive, -300] };
  },
  /** They swing round each other like a bolas, coming on. */
  swing(t, things, fx) { bolas(things, fx, t, 99); const m = ship(things, fx, [-90 + 60 * t, -90 + 14 * t, 200], [0.5, 0.1, -1], -0.7, 0.8); shots(fx, add(m.at, [6, 3, -12]), [60, 60, -640], t, { t0: 0.3, n: 24, gap: 0.13, speed: 900, wide: 1.5, long: 26, hex: MINE, flash: 2, k: 0.45 }); beside(things, fx, [250 - 30 * t, -120, -60 - 80 * t], [-0.5, 0.2, -0.9], 0.7); return { eye: [-70 + 26 * t, -64, 330], look: [30, 30, -300] }; },
  /** The blade ship is let go out of the swing and comes at you, the line running out behind it. */
  sling(t, things, fx) {
    const { b } = bolas(things, fx, t + 1.42, 2.5); const past = b.at[2] > 120, me = ship(things, fx, [-60 - 30 * smooth(1.6, 2.6, t), -70 - 90 * smooth(1.6, 2.6, t), 180], [0.1 - 0.5 * smooth(1.6, 2.6, t), -0.3 * smooth(1.6, 2.4, t), -1], 1.5 * smooth(1.6, 2.4, t), 0.8);
    if (!past) shots(fx, add(me.at, [6, 3, -12]), b.at, t, { t0: 0.1, n: 12, gap: 0.13, speed: 900, wide: 1.5, long: 26, hex: MINE, flash: 2, k: 0.45 }); beside(things, fx, [230 + 30 * t, 160, -100], [0.6, 0.4, -0.6], -0.9);
    return { eye: [-66, -50, 330], look: [mix(30, -20, clamp(t / 3)), 30, -300] };
  },
  /** They pass on both sides of you and draw the line shut, the current coming down it. */
  loop(t, things, fx) {
    const where = (s) => { const u = smooth(0, 4.2, s), rad = mix(520, 170, u), open = mix(1.95, 0.5, u), c = [0, 0, mix(-160, 0, u)], tilt = (x, z) => [c[0] + x, -x * 0.12 + 14 * Math.sin(x * 0.01 + s * 3), c[2] + z]; // `open`: how wide the mouth still is, ahead
      const via = Array.from({ length: 21 }, (_, i) => { const a = mix(open * 0.5, TAU - open * 0.5, i / 20); return tilt(-Math.sin(a) * rad, -Math.cos(a) * rad); }), run = mix(150, 330, u), w = Math.sin(open * 0.5) * rad;
      return { R: { at: add(via[0], [mix(-60, 60, u), mix(40, 170, u), -run * 0.8]), way: [mix(-0.1, 0.9, u), 0.3 * u, -1], roll: mix(0.2, -0.6, u) }, B: { at: add(via.at(-1), [mix(60, -150, u), mix(-20, -40, u), -run - 200 * u]), way: [mix(0.1, -0.8, u), -0.05, -1], roll: mix(-0.2, 0.6, u) }, via, w }; };
    const volt = smooth(1.9, 2.5, t); pair(things, fx, where, t, { current: volt, trail: 0.4, wide: 60 });
    const out = smooth(3, 4.4, t), me = ship(things, fx, [-20 + 30 * t, 10 + 260 * out, 90 - 60 * t], [0.3, 0.1 + 1.3 * out, -1], 0.5 * Math.sin(t * 2), 2.6); beside(things, fx, [70 - 20 * t, -14 - 200 * out, 150 - 40 * t], [-0.4, -0.2 - out, -1], 0.7);
    if (t > 2.6) burst(fx, [add(me.at, [30, -40, 10])][0], t - 3, 50, 3, VOLT);
    return { eye: [-120 + 40 * t, 210, 450 - 20 * t], look: [0, 10, -110] };
  },
  /** The reel ship and its winch, close by. */
  reel(t, things, fx) {
    const where = () => ({ R: { at: [0, 0, 0], way: [-0.78, 0.02, 0.62], roll: -0.12 }, B: { at: [900, 200, 420], way: [-0.6, 0, 0.8] }, bow: [30, -50, 60], wave: 3 });
    pair(things, fx, where, t, { spin: t * 3 }); beside(things, fx, [-90, 130, 200], [0.9, 0.1, -0.5], -0.6);
    return { eye: [96, 120, 560], look: [10, 4, 0] };
  },
  /** The blade ship close by, its edge and the claw that holds the line. */
  blade(t, things, fx) {
    const where = () => ({ B: { at: [0, 0, 0], way: [-0.74, -0.08, 0.67], roll: 0.24 }, R: { at: [800, 640, -500], way: [-0.8, 0, 0.6] }, bow: [40, -40, 60], wave: 3 });
    pair(things, fx, where, t); beside(things, fx, [-250, 110, 60], [0.9, -0.1, 0.2], 0.6);
    return { eye: [-30, 10, 640], look: [-10, 0, 0] };
  },
  sizes(t, things, fx) {
    const where = () => ({ R: { at: [-440, 90, 0], way: [-1, 0, 0.42], roll: -0.06 }, B: { at: [440, 90, 0], way: [-1, 0, 0.42], roll: 0.06 }, bow: [0, -90, 90], wave: 3 });
    pair(things, fx, where, t); things.push({ model: 'dreadnought 2', at: [110, -190, 0], yaw: Math.PI / 2 + 0.2 }); ship(things, fx, [-260, -190, 60], [-1, 0, -0.1], 0, 2);
    return { eye: [0, 0, 2050], look: [0, -30, 0], rings: [{ at: [-260, -190, 60], radius: 27, color: 0xffffff, light: 0.8, thick: 0.05 }] };
  },
};
/** The swing: `t` seconds in, the blade ship let go at `free`. */
function bolas(things, fx, t, free) {
  const spin = (s) => 1.0 + 1.35 * s + 0.09 * s * s, mid = (s) => [40, 60, -1060 + 90 * s], X = unit([1, 0.12, 0.25]), Y = unit([-0.1, 0.72, 0.62]), out = 450, dir = (a) => add(X.map((v) => v * Math.cos(a)), Y, Math.sin(a)), side = (a) => add(X.map((v) => -v * Math.sin(a)), Y, Math.cos(a));
  const a1 = spin(free), from = add(mid(free), dir(a1), out), aim = unit(sub([200, 96, 330], from));
  const where = (s) => { const a = spin(s), c = mid(s), R = { at: add(c, dir(a), -out), way: side(a).map((v) => -v), roll: 0.9 * Math.sin(a) };
    if (s < free) return { R, B: { at: add(c, dir(a), out), way: side(a), roll: 0.9 * Math.cos(a) }, bow: side(a).map((v) => -v * 14), wave: 5 };
    const f = s - free, k = smooth(0, 0.3, f); return { R, B: { at: add(from, aim, 120 * f + 330 * f * f), way: lerp3(side(a1), aim, k), roll: 1.2 * f }, bow: [40 * Math.sin(f * 3), 70 * k, -30 * k], wave: 14 * k }; };
  return pair(things, fx, where, t, { trail: 0.9, step: 0.045, spin: t > free ? -(t - free) * 14 : t, burn: 1.2, wide: 70 });
}
export { yours, lit, on, dist };
