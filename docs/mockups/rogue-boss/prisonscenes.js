// The prison ship's attacks, scene by scene: her holding beam, her revolver drums, shackles, the riot line, tear gas, the ram, fire from
// the cells and blast doors. World units; ahead of the camera is -z. Each scene that has been filmed also gives what is
// heard in it and when (`HEARD`), for prison-sound.mjs.
import * as THREE from 'three';
import { add, burst, put, shots, sub, unit } from '../starwake-boss/fx.js';
import { heading, on } from '../starwake-boss/scenes.js';
import { ACROSS, CATCH, CHAMBERS, FLOORS, PRISON, RIBS, TURRETS, WALL, eyeOf, muzzleOf, windowAt } from './prison.js';
import { TAU, clamp, hash, mix } from './parts.js';
import { AMBER, drive, of, rock, ship, smooth } from './scenes.js';

const HOT = 0xff6a1c, RUST = 0xffa050, COLD = 0x7fc4ff, MINE = 0xb8ffb0, ICE = 0x9fe0ff;
/** Scene by scene: [second, sound, how loud (1)]. */
export const HEARD = {};
const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), E = new THREE.Euler(), V = (a) => new THREE.Vector3(...a), dist = (a, b) => Math.hypot(...sub(a, b));
const turnOf = (o) => new THREE.Quaternion().setFromEuler(E.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ')), inHer = (o, d) => V(d).applyQuaternion(turnOf(o).invert()).toArray(), outOf = (o, d) => V(d).applyQuaternion(turnOf(o)).toArray();
const mineAt = (fx, me, to, t, t0, n) => shots(fx, on(me, [0, 0, -12]), to, t, { t0, n, gap: 0.13, speed: 900, wide: 1.5, long: 26, hex: MINE, flash: 2, k: 0.45 });
/** Which way her turret `i` (or her catch-beam) looks to look at `to`. */
const toward = (o, mount, to) => { const { at, up } = mount; return inHer(o, sub(to, of(PRISON, o, add(at, [0, up * 9, 0])))); };

/** Her, her drives and the lamp light out of her. */
function prison(things, fx, o, state = {}, burn = 1) {
  things.push({ model: 'the prison ship', ...o, state });
  for (const x of [-3.7, 3.7]) for (const y of [4.6, -4.4]) drive(fx, PRISON, o, [x, y, 78], 2.9, 280 * burn, HOT); drive(fx, PRISON, o, [19.6, -4.6, 75], 2.6, 230 * burn, COLD); drive(fx, PRISON, o, [-19.6, -4.6, 75], 2.6, 230 * burn, HOT);
}

// ---------- the catch-beam ----------

/** The beam from `a` to `b`: `find` (0 to 1) its thin line, thickening; `power` (0 to 1) the beam itself. */
function hold(fx, a, b, t, find, power) {
  const d = unit(sub(b, a)), l = dist(a, b), X = V(d).cross(V([0.2, 1, 0.1])).normalize().toArray(), Y = V(d).cross(V(X)).toArray(), at = (u, w, r) => add(add(add(a, d, u * l), X, Math.cos(w) * r), Y, Math.sin(w) * r);
  if (find > 0 && power < 0.05) { const f = find ** 2, blink = find > 0.75 ? 0.65 + 0.35 * Math.sin(t * 70) : 1; put(fx, 'beam', [a, b, 0.7 + 4.2 * f, ICE, (0.45 + 0.7 * f) * blink]); put(fx, 'glow', [b, 10 + 14 * f, ICE, 0.5 + 0.5 * f], [a, 40 + 70 * f, ICE, 0.4 + 0.5 * f]); }
  if (power <= 0.02) return;
  put(fx, 'beam', [a, b, 3.2 * power, ICE, 0.8 * power]); put(fx, 'glow', [a, 90 * power, ICE, 0.8], [a, 34, 0xffffff, 0.9 * power]);
  for (let h = 0; h < 3; h++) { let p = null; const n = 70; for (let i = 0; i <= n; i++) { const u = i / n, q = at(u, u * l * 0.035 - t * 16 + (h / 3) * TAU, (11 + 3 * Math.sin(u * 30 + t * 20 + h)) * power * Math.min(1, (1 - u) * 5)); if (p) put(fx, 'line', [p, q, 0.6, 0xbfe8ff, 0.6 * power]); p = q; } }
  for (let i = 0; i < 90; i++) { const u = (hash(i, 1) + t * (0.7 + hash(i, 2))) % 1; put(fx, 'ember', [at(u, hash(i, 3) * TAU + t * 3, 8 + 24 * hash(i, 4)), 1 + 0.7 * hash(i, 5), 0xd0f0ff, 1.3 * power]); }
}
/** The cold on a ship it has hold of. */
function frozen(things, fx, m, t, k) {
  if (k <= 0) return; things.push({ model: 'frost', at: m.at, yaw: m.yaw, pitch: m.pitch, roll: m.roll, state: { time: t, power: 0.2 * k } }); put(fx, 'glow', [m.at, 36, ICE, 0.1 * k]);
  const beat = Math.floor(t * 16); for (let i = 0; i < 5; i++) { let p = on(m, [(hash(i, beat) - 0.5) * 22, (hash(i, beat + 1) - 0.5) * 6, (hash(i, beat + 2) - 0.5) * 24]); for (let j = 0; j < 5; j++) { const q = add(p, [(hash(j, beat + i) - 0.5) * 9, (hash(j, beat + i + 3) - 0.5) * 6, (hash(j, beat + i + 6) - 0.5) * 9]); put(fx, 'line', [p, q, 0.2, 0xe8faff, 0.7 * k]); p = q; } }
  for (let i = 0; i < 26; i++) { const a = (hash(i, 7) + t * 0.5) % 1; put(fx, 'ember', [on(m, [(hash(i, 8) - 0.5) * 26, (hash(i, 9) - 0.5) * 12 + 5 * a, (hash(i, 10) - 0.5) * 28]), 0.7, 0xe0f6ff, 1.8 * k * Math.sin(a * Math.PI)]); }
}

// ---------- the drums ----------

const NOTCH = 0.46;
/** Turret `i` at work from `t0`: a notch round, a rocket, a notch round. Its drum's turn, its spent chambers, and its rockets on their way to `mark(n)`; `hits` (n) where one that bursts elsewhere does. */
function salvo(things, fx, o, i, way, t, t0, n, mark, { speed = 560, notes = null, before = 0, size = 74 } = {}) {
  let turn = before; const spent = Array.from({ length: before }, (_, j) => `${i}.${j}`), a = muzzleOf(i, way), p0 = of(PRISON, o, a), w = unit(outOf(o, way));
  for (let q = 0; q < n; q++) {
    const when = t0 + q * NOTCH, age = t - when, chamber = (before + q) % CHAMBERS; if (notes) notes.push([when, 'rocket'], [when + 0.16, 'notch', 0.7]); if (age < 0) continue;
    spent.push(`${i}.${chamber}`); turn = before + q + smooth(0.14, 0.34, age);
    if (age < 0.3) { const f = 1 - age / 0.3; put(fx, 'flame', [p0, w, 24, 130 * (1.3 - f * 0.5), RUST, 1.2 * f], [add(p0, w, -200), w.map((v) => -v), 18, 90, RUST, 0.9 * f]); put(fx, 'glow', [p0, 90, RUST, f], [p0, 34, 0xffffff, f]); }
    if (age < 1.4) for (let s = 0; s < 3; s++) put(fx, 'smoke', [add(p0, w, 20 + 40 * age - s * 16), 20 + 40 * age + s * 6, 0x5a4a40, 0.42 * (1 - age / 1.4), q + s]);
    const to = mark(q), long = dist(p0, to) / speed, at = (v) => { const u = clamp(v), e = u * (0.55 + 0.45 * u), c = add(add(p0, w, 260), [(hash(q, i) - 0.5) * 220, 60 + 120 * hash(q, i + 1), 0]), l = lerp3(lerp3(p0, c, e), lerp3(c, to, e), e); return l; }, u = age / long; if (notes) notes.push([when + long, 'burst', 0.8]);
    if (u < 1) { const p = at(u), d = unit(sub(at(u + 0.02), at(u - 0.02))); things.push({ model: 'a rocket', at: p, ...heading(d, age * 5) }); const b = add(p, d, -34); put(fx, 'flame', [b, d.map((v) => -v), 9, 80, RUST, 1.1]); put(fx, 'glow', [b, 30, HOT, 1]); }
    else burst(fx, at(1), age - long, size, q + i * 9);
    for (let s = 1; s < 18; s++) { const v = u - s * 0.022, old = s * 0.022 * long + Math.max(0, age - long); if (v > 0 && v < 1 && old < 1.2) put(fx, 'smoke', [at(v), 7 + 16 * old, 0x8a8078, 0.34 * (1 - old / 1.2), s + q]); }
  }
  return { turn, spent };
}

// ---------- fire from the cells ----------

/** Every window of flank `s` firing at `to(p)`, a wave that runs from bow to stern once each `every` seconds from `t0`; `skip` stretches that are dark or shut, `loud` how many rounds a window gets off. */
function flank(fx, o, s, to, t, { t0 = 0, every = 1.5, waves = 4, run = 1.1, skip = [], rounds = 3, notes = null, reach = 1000, back = false } = {}) {
  const n0 = s > 0 ? 'r' : 'l';
  for (let i = 0; i < 3; i++) { if (skip.includes(`${n0}${i}`)) continue; for (let d = 0; d < 4; d++) for (let n = 0; n < ACROSS; n++) {
    const p0 = windowAt(s, i, d, n), p = of(PRISON, o, p0), share = (p0[2] + 48) / 96, aim = to(p), w = unit(add(sub(aim, p), [(hash(n, d + i * 5) - 0.5) * 130, (hash(n, d + i * 7 + 2) - 0.5) * 110, 0]));
    for (let q = 0; q < waves; q++) for (let r = 0; r < rounds; r++) { const age = t - (t0 + q * every + (back && q % 2 ? 1 - share : share) * run + r * 0.12 + 0.09 * hash(n + d * 7, q)); if (age < 0 || age * 900 > reach) continue; if (age < 0.09) { put(fx, 'glow', [add(p, w, 5), 15, RUST, 1.5]); put(fx, 'flame', [p, w, 4, 26, RUST, 1.3]); } put(fx, 'bolt', [add(p, w, age * 900), w, 1.8, 30, RUST, 0.9]); }
  } }
  if (notes) for (let q = 0; q < waves; q++) for (let k = 0; k < 14; k++) notes.push([t0 + q * every + (k / 14) * (run + 0.2), 'shot', 0.6 + 0.3 * hash(k, q)]);
}
const fires = (fx, o, s, i, t, k = 1) => { for (let q = 0; q < 9; q++) { const p = of(PRISON, o, [s * (WALL - 1), FLOORS[q % 4] - 3, RIBS[i] + 3 + hash(q, i) * 26]), w = outOf(o, [s, 0.4, 0.5]); put(fx, 'glow', [p, 40 + 14 * Math.sin(t * 13 + q), HOT, 0.4 * k]); put(fx, 'flame', [p, w, 11, 44 + 18 * Math.sin(t * 17 + q * 2), HOT, 0.55 * k]); for (let j = 0; j < 3; j++) { const a = (t * 0.7 + hash(q, j)) % 1; put(fx, 'smoke', [add(p, w, 40 + 150 * a), 16 + 50 * a, 0x2c2622, 0.4 * k * (1 - a), q + j]); } } };
/** Dust and sparks where a stretch's blast doors have come down. */
function slammed(fx, o, s, i, age) {
  if (age < 0 || age > 0.9) return; const f = 1 - age / 0.9;
  for (let q = 0; q < 18; q++) { const p = of(PRISON, o, [s * (WALL + 3), -12.6, RIBS[i] + 2 + q * 1.65]); put(fx, 'glow', [p, 24, 0xffd090, 1.2 * Math.max(0, 1 - age * 3)]); for (let j = 0; j < 4; j++) { const w = outOf(o, [s * (0.4 + hash(j, q)), hash(j, q + 4) - 0.6, hash(j, q + 8) - 0.5]); put(fx, 'ember', [add(p, w, 200 * age), 2.4 * f, 0xffb050, 2.6 * f]); } if (q % 3 === 0) put(fx, 'smoke', [p, 20 + 50 * age, 0x6a645c, 0.3 * f, q]); }
}
const ace = (things, fx, at, way, roll = 0) => { const m = { model: 'rogue', at, ...heading(way, roll), scale: 3.4 }; things.push(m); const b = on(m, [0, 0, 13]); put(fx, 'glow', [b, 18, AMBER, 1]); put(fx, 'flame', [b, sub(on(m, [0, 0, 1]), at), 5, 90, AMBER, 0.9]); return m; };
/** The chain from `a` to `b`, hanging `sag` low in its middle. */
function chain(things, a, b, sag, size) {
  const at = (u) => add(lerp3(a, b, u), [0, sag * Math.sin(u * Math.PI), 0]), n = Math.max(3, Math.round(dist(a, b) / (10.4 * size)));
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; things.push({ model: 'a link', at: at(u), ...heading(unit(sub(at(u + 0.01), at(u - 0.01))), i % 2 ? Math.PI / 2 : 0), scale: size }); }
}
/** The riot line across your way; `broken`: a rocket has gone in at a seam. */
function line(broken, t, things, fx) {
  const o = { at: [250, 230, -1100], yaw: Math.PI - 1.05, pitch: 0.08 }, me = ship(things, fx, broken ? [-40, -48, 160] : [-50, -48, 170], broken ? [0.05, 0.25, -1] : [0.2, 0.25, -1], broken ? 0.3 : -0.3, 1); prison(things, fx, o, {}, 0.7);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 101 + 14, z = -70 + 7 * Math.abs(i - 2) ** 1.5, off = broken ? [[-14, 2, 0], [-54, 26, 24], [58, -20, 30], [26, 4, 0], [8, 0, 0]][i] : [0, 0, 0], tilt = broken ? [0.05, 0.75, -0.9, -0.12, 0][i] : 0, m = { model: 'a riot ship', at: add([x, 40 + 5 * hash(i, 3), z], off), yaw: Math.PI + (i - 2) * 0.07 + (broken ? [0, -0.5, 0.7, 0, 0][i] : 0), pitch: 0, roll: tilt, scale: 1.24 }; things.push(m);
    const b = on(m, [0, -4, 40]); put(fx, 'glow', [b, 46, AMBER, 0.7]); if (broken && (i === 1 || i === 2)) continue;
    for (const s of [-1, 1]) { const g = on(m, [s * 16, -6.3, -72]), w = unit(sub(add(me.at, [(hash(i, s + 2) - 0.5) * 90, 20 * s, 0]), g)); put(fx, 'glow', [g, 17, RUST, 0.9]); put(fx, 'flame', [g, w, 4, 30, RUST, 0.9]); for (let q = 0; q < 3; q++) put(fx, 'bolt', [add(g, w, 24 + 66 * q + 40 * hash(q, i * 2 + s)), w, 2, 30, RUST, 0.9]); }
  }
  if (!broken) { mineAt(fx, me, [-30, 44, -66], t, t - 0.4, 5); for (let q = 0; q < 6; q++) { const p = [-60 + 90 * hash(q, 1), 6 + 60 * hash(q, 2), -58]; put(fx, 'glow', [p, 20, 0xffe0a0, 1]); for (let j = 0; j < 9; j++) put(fx, 'ember', [add(p, [(hash(j, q) - 0.5) * 60, (hash(j, q + 1) - 0.4) * 50, 34 * hash(j, q + 2)]), 1.3, 0xffd070, 2]); } }
  else { const c = [-34, 40, -60]; for (let q = 0; q < 7; q++) burst(fx, add(c, [(hash(q, 1) - 0.5) * 60, (hash(q, 2) - 0.5) * 70, -10]), 0.06 + 0.36 * hash(q, 3), 56 + 30 * hash(q, 4), q); for (let q = 0; q < 60; q++) { const w = unit([hash(q, 5) - 0.5, hash(q, 6) - 0.5, 0.6 * hash(q, 7)]); put(fx, 'ember', [add(c, w, 40 + 130 * hash(q, 8)), 1.8, 0xffb050, 2.4]); } for (let q = 0; q < 14; q++) put(fx, 'smoke', [lerp3(add(me.at, [10, 6, -20]), c, q / 14), 7 + 4 * (1 - q / 14), 0xa8a098, 0.4, q]); }
  return { eye: [0, 0, 372], look: [6, 26, -260] };
}
/** Where the canisters have burst; and one of the clouds: thick, dirty yellow, or alight (`fire`, 0 to 1). */
const CLOUDS = [[60, 20, -60], [-250, 40, -130], [270, -50, 0]];
function cloud(fx, c, salt, t, fire) {
  for (let i = 0; i < 110; i++) { const a = hash(i, salt) * TAU, b = Math.acos(2 * hash(i, salt + 3) - 1), r = 105 * hash(i, salt + 6) ** 0.5, p = add(c, [Math.cos(a) * Math.sin(b) * r * 1.3, Math.cos(b) * r * 0.75, Math.sin(a) * Math.sin(b) * r * 0.8]), v = hash(i, salt + 9), burnt = v < fire; put(fx, 'smoke', [p, 27 + 34 * hash(i, 4) ** 2, burnt ? 0x1a120e : [0x7a6c2a, 0x968537, 0x584d20][i % 3], 0.55, i + salt * 9]); if (burnt) { for (let j = 0; j < 3; j++) put(fx, 'glow', [add(p, [(hash(i, j) - 0.5) * 60, (hash(i, j + 5) - 0.3) * 60, 10 + 20 * hash(i, j + 2)]), 9 + 26 * hash(i, j + 8) ** 2, [HOT, 0xff8a28, 0xffb848][(i + j) % 3], 0.34]); if (i % 2) put(fx, 'ember', [add(p, [(hash(i, 6) - 0.5) * 90, 20 + 90 * hash(i, 7), 30]), 1.8, 0xffb050, 2.4]); if (i % 3 === 0) put(fx, 'smoke', [add(p, [0, 60 + 50 * hash(i, 8), 0]), 24 + 20 * hash(i, 9), 0x15100e, 0.42, i]); } }
}
export const SCENES = {
  /** She comes on: cells lit, drums and catch-beam coming round to you. */
  comes(t, things, fx) {
    HEARD.comes ??= [[0, 'come'], [1.1, 'notch'], [1.7, 'notch'], [2.3, 'notch'], [2.9, 'notch']];
    const o = { at: [90 - 26 * t, 46, -700 + 34 * t], yaw: Math.PI - 1.12 + 0.03 * t, pitch: 0.06, roll: 0.05 }, me = ship(things, fx, [-96 + 6 * t, -96, 232], [0.24, 0.16, -1], -0.3, 0.9), u = smooth(0.6, 2.2, t), aim = TURRETS.map((m, i) => lerp3([-1, 0.3, i - 1], unit(toward(o, m, me.at)), u)), step = [0, 1, 2, 3].reduce((s, q) => s + smooth(1.1 + q * 0.6, 1.3 + q * 0.6, t), 0);
    prison(things, fx, o, { aim, turn: [step, step, step], catch: lerp3([-0.8, 0.1, -1], unit(toward(o, CATCH, me.at)), u) }, 0.8); mineAt(fx, me, of(PRISON, o, [-10, 0, 0]), t, 1.4, 14);
    return { eye: [-60, -50, 340], look: [20, 24, -300] };
  },
  /** The thin line finds you, thickens, and fires where you were: it is a rock that freezes. */
  miss(t, things, fx) {
    HEARD.miss ??= [[0.3, 'line'], [1.55, 'boost'], [1.9, 'beam'], [2.0, 'freeze']];
    const o = { at: [330, 170, -980], yaw: Math.PI - 0.95, pitch: 0.1 }, off = smooth(1.45, 2.2, t), here = [-70 + 14 * t, -30 + 8 * Math.sin(t * 2), 110], me = ship(things, fx, add(here, [250 * off, 70 * off, -60 * off]), lerp3([0.3, 0.05, -1], [1, 0.25, -0.35], smooth(1.4, 1.7, t)), mix(-0.3, -1.4, smooth(1.4, 1.7, t)), 0.9 + 1.6 * off), stone = [-190, -84, 170];
    rock(things, 1, stone, 62, 1); rock(things, 0, [520, -240, -500], 90, 2); const seen = lerp3(me.at, lerp3([-60, -28, 110], stone, 1), smooth(1.5, 1.75, t)), way = toward(o, CATCH, seen), fire = smooth(1.86, 1.94, t) * (1 - smooth(3.1, 3.5, t)), a = of(PRISON, o, eyeOf(way)), hit = add(stone, unit(sub(a, stone)), 54);
    prison(things, fx, o, { catch: way, charge: Math.max(0.2, smooth(0.3, 1.8, t)), aim: TURRETS.map((m) => toward(o, m, me.at)) }, 0.6); hold(fx, a, t < 1.5 ? me.at : lerp3(me.at, hit, smooth(1.5, 1.75, t)), t, smooth(0.25, 1.8, t), fire);
    if (t > 1.9) { const k = Math.min(1, (t - 1.9) * 4), f = t - 1.9; things.push({ model: 'frost', at: stone, state: { time: t, power: 0.9 * k }, scale: 4.6 }); put(fx, 'glow', [hit, 90, ICE, 0.8 * fire], [stone, 120, ICE, 0.3 * k]); for (let i = 0; i < 60; i++) { const q = (f * 0.8 + hash(i, 1)) % 1; put(fx, 'ember', [add(hit, [(hash(i, 2) - 0.5) * 2, (hash(i, 3) - 0.5) * 2, (hash(i, 4) - 0.2)], 130 * q), 2 * (1 - q), 0xe0f6ff, 2 * (1 - q)]); } }
    return { eye: [10, 20, 390], look: [40, 30, -260] };
  },
  /** It lands. You hang there in the cold, turning and shooting, while her drums find you; the projector breaks, and you are off. */
  held(t, things, fx) {
    const o = { at: [150, 120, -760], yaw: Math.PI - 1.08, pitch: 0.08, roll: 0.04 }, broke = 4.1, notes = [[0.05, 'line'], [0.7, 'beam'], [0.75, 'freeze'], [1.6, 'mine'], [2.3, 'mine'], [3.0, 'mine'], [3.6, 'mine'], [broke, 'break'], [broke + 0.1, 'boost']], on_ = smooth(0.66, 0.74, t) * (1 - smooth(broke, broke + 0.12, t)), go = smooth(broke + 0.05, 5.6, t), eye0 = [-44, 34, 232];
    const spot = [-20, -4, 130], way = toward(o, CATCH, spot), a = of(PRISON, o, eyeOf(way)), mount = of(PRISON, o, [0, 30, 2]), d = unit(sub(mount, spot)), wob = 0.1 * Math.sin(t * 2.4) * on_, me = ship(things, fx, add(add(spot, [Math.sin(t * 31) * 0.4 * on_, Math.sin(t * 27) * 0.4 * on_, 0]), [-330 * go, 150 * go, -40 * go]), lerp3([d[0] + wob, d[1] - wob * 0.6, d[2]], [-1, 0.45, -0.2], smooth(broke, broke + 0.4, t)), mix(0.2 * Math.sin(t * 1.9), 1.3, smooth(broke, broke + 0.4, t)), t < 0.7 ? 0.9 : t < broke ? 0.3 : 2.4);
    hold(fx, a, add(me.at, unit(sub(a, me.at)), 13), t, smooth(-0.7, 0.7, t) * (t < 0.7 ? 1 : 0), on_); frozen(things, fx, me, t, on_ * (0.8 + 0.2 * Math.sin(t * 9)) + 0.5 * (1 - on_) * smooth(broke, broke + 0.05, t) * (1 - smooth(broke, broke + 0.8, t))); if (t > 0.9 && t < broke) mineAt(fx, me, mount, t, 1.1, 24);
    const aim = TURRETS.map((m) => toward(o, m, spot)), rows = [0, 1].map((i) => salvo(things, fx, o, i, aim[i], t, 1.5 + i * 0.23, 7, (q) => add(spot, q < 2 ? [(q ? 66 : -70), 44 - q * 70, -90] : [(hash(q, i) - 0.5) * 60, (hash(q, i + 2) - 0.5) * 40, -60]), { notes, speed: 420, size: 40 }));
    HEARD.held ??= notes; prison(things, fx, o, { aim, turn: [rows[0].turn, rows[1].turn, 0], spent: [...rows[0].spent, ...rows[1].spent], catch: way, charge: t < broke ? 0.6 + 0.4 * on_ : 0 }, 0.5);
    for (let i = 0; i < 6; i++) burst(fx, add(mount, [(hash(i, 1) - 0.5) * 60, (hash(i, 2) - 0.5) * 50, 20]), t - broke - i * 0.1, 90, i, i % 2 ? ICE : RUST); if (t > 1.4 && t < broke) put(fx, 'glow', [mount, 40, HOT, 0.4 + 0.3 * Math.sin(t * 40)]);
    return { eye: lerp3(eye0, [-30, 40, 330], smooth(broke, broke + 1.2, t)), look: [mix(20, -10, go), mix(14, 40, go), -200] };
  },
  /** A drum close by: a notch, a rocket, a notch; what is spent stays empty. */
  drum(t, things, fx) {
    const o = { at: [0, -170, 0], yaw: 2.0, pitch: 0.02 }, notes = [], to = [-1000, 330, 400], aim = TURRETS.map((m) => toward(o, m, to)), rows = [0, 1].map((i) => salvo(things, fx, o, i, aim[i], t, 0.55 + i * 0.2, 7, (q) => add(to, [(hash(q, i) - 0.5) * 300, 200 * hash(q, 4), 300]), { notes, speed: 760, before: i ? 0 : 2 }));
    HEARD.drum ??= notes.filter(([, what]) => what !== 'burst'); prison(things, fx, o, { aim, turn: [rows[0].turn, rows[1].turn, 0], spent: [...rows[0].spent, ...rows[1].spent], catch: toward(o, CATCH, to) }, 0.6);
    const c = of(PRISON, o, [0, 29, -32]); return { eye: add(c, [-150 + 10 * t, 46, 215 - 8 * t]), look: add(c, [-14, 8, 0]) };
  },
  /** Down her flank: the gang fires out of its cells, a line of flashes from her bow to her stern; what you shoot up, blast doors slam over. */
  flank(t, things, fx) {
    const notes = [[0, 'come', 0.6]], o = { at: [60 - 16 * t, 44, -470], yaw: Math.PI / 2 + 0.2, pitch: 0.02, roll: -0.05 }, x = -330 + 116 * t, me = ship(things, fx, [x, -20 + 26 * Math.sin(t * 1.9), -60 + 16 * Math.sin(t * 1.3)], [1, 0.22 * Math.cos(t * 1.9), -0.12], -0.5 + 0.5 * Math.sin(t * 1.9), 1.9);
    prison(things, fx, o, { aim: TURRETS.map((m) => toward(o, m, me.at)), dark: t > 3.3 ? ['l2'] : [], doors: { l2: clamp((t - 3.4) / 0.2) ** 2 } }, 0.8); flank(fx, o, -1, (p) => [mix(p[0], me.at[0], 0.6), me.at[1] - 10, me.at[2]], t, { t0: 0.25, every: 1.35, waves: 4, notes, reach: 900, skip: t > 3.3 ? ['l2'] : [] });
    mineAt(fx, me, of(PRISON, o, [-10, 0, 36]), t, 1.2, 24); for (let i = 0; i < 7; i++) burst(fx, of(PRISON, o, [-12, 8 - 16 * hash(i, 1), 28 + 16 * hash(i, 2)]), t - 1.9 - i * 0.2, 50 + 30 * hash(i, 3), i); notes.push([1.9, 'burst'], [2.5, 'burst'], [3.2, 'break'], [3.6, 'slam']); slammed(fx, o, -1, 2, t - 3.6); HEARD.flank ??= notes;
    for (let i = 0; i < 8; i++) { const a = t - 0.8 - i * 0.55; if (a > 0 && a < 0.3) { put(fx, 'glow', [on(me, [(hash(i, 1) - 0.5) * 16, 3, (hash(i, 2) - 0.5) * 16]), 16, COLD, 1.4 * (1 - a / 0.3)]); } }
    return { eye: [x + 30, 34, 190], look: [x + 60 - 6 * t, 24, -300] };
  },
  /** Two cuffs on a long chain, fired spinning. */
  cuffs(t, things, fx) {
    const o = { at: [330, 170, -940], yaw: Math.PI - 0.95, pitch: 0.08 }, me = ship(things, fx, [-150, -44, 170], [-0.8, 0.25, -1], 0.9, 1.8), c = [-60 + 40 * t, 14 - 30 * t, 20 + 60 * t], spin = t * 5 + 0.7, arm = (a) => [Math.cos(a) * 92, Math.sin(a) * 78, Math.sin(a) * 30];
    prison(things, fx, o, { aim: TURRETS.map((m) => toward(o, m, me.at)) }, 0.8); chain(things, add(c, arm(spin)), add(c, arm(spin + Math.PI)), 0, 1.15);
    for (const e of [0, Math.PI]) { things.push({ model: 'a cuff', at: add(c, arm(spin + e)), roll: spin + e, yaw: 0.35, pitch: 0.2, scale: 1.45 }); for (let q = 1; q < 16; q++) { const a = add(c, arm(spin + e - q * 0.07)), b = add(c, arm(spin + e - (q + 1) * 0.07)); put(fx, 'line', [a, b, 4 * (1 - q / 17), RUST, 0.7 * (1 - q / 17)]); } }
    const g = of(PRISON, o, [0, 22, -56]), w = unit(sub(c, g)); put(fx, 'flame', [g, w, 26, 130, RUST, 0.9]); for (let q = 0; q < 16; q++) put(fx, 'smoke', [lerp3(g, c, q / 17), 12 + q * 0.6, 0x7a7066, 0.3 * (1 - q / 22), q]);
    return { eye: [-10, 14, 372], look: [10, 28, -260] };
  },
  /** One cuff has you, the other a lump of wreck: swing it, and it goes through her flank. */
  swung(t, things, fx) {
    const o = { at: [170, 70, -560], yaw: Math.PI - 1.2, pitch: 0.05, roll: 0.05 }, hit = of(PRISON, o, [-16, -2, -2]), me = ship(things, fx, [-168, -58, 90], [-0.75, 0.1, -0.75], 1.1, 2.2), lump = add(hit, [-6, 0, 36]), grip = on(me, [0, 0, 5]), way = unit(sub(lump, grip));
    prison(things, fx, o, { dark: ['l1'] }, 0.7); things.push({ model: 'a wreck', at: lump, yaw: 0.7, pitch: 0.4, roll: 0.9, scale: 1.5 }, { model: 'a cuff', at: grip, yaw: me.yaw, pitch: me.pitch, roll: me.roll + 0.6, scale: 0.8 }); chain(things, add(grip, way, 14), add(lump, way, -58), -14, 1.1); things.push({ model: 'a cuff', at: add(lump, way, -50), ...heading(way, 0.4), scale: 1.9 });
    for (let q = 0; q < 9; q++) burst(fx, add(hit, [(hash(q, 1) - 0.5) * 130, (hash(q, 2) - 0.5) * 110, 0]), 0.1 + 0.4 * hash(q, 3), 80 + 50 * hash(q, 4), q); for (let q = 0; q < 70; q++) { const w = unit([hash(q, 5) - 0.75, hash(q, 6) - 0.45, 0.3 + hash(q, 7)]); put(fx, 'ember', [add(hit, w, 40 + 190 * hash(q, 8)), 1.6 + 2 * hash(q, 9), 0xffb050, 2.4]); }
    return { eye: [-40, 26, 330], look: [10, 20, -260] };
  },
  /** Five gang ships, a riot plate on each nose, side by side: nothing gets through from the front. */
  riot(t, things, fx) { return line(false, t, things, fx); },
  /** A rocket at a seam, and the wall is open. */
  seam(t, things, fx) { return line(true, t, things, fx); },
  /** Canisters burst into thick yellow clouds: no lock, no sight; her ships slip in and out of them. */
  gas(t, things, fx) {
    const o = { at: [260, 190, -1000], yaw: Math.PI - 1.05, pitch: 0.08 }, me = ship(things, fx, [-60, -52, 170], [0.3, 0.1, -1], -0.4, 1); prison(things, fx, o, { aim: TURRETS.map((m) => toward(o, m, me.at)) }, 0.7);
    for (const [q, c] of CLOUDS.entries()) cloud(fx, c, q, t, 0); for (const [q, to] of [[0, [30, 130, -200]], [1, [-190, 120, -260]]]) { const a = of(PRISON, o, [-6, 21, 41 - q * 97]); for (let i = 0; i < 24; i++) { const u = i / 24, p = add(lerp3(a, to, u), [0, 150 * Math.sin(u * Math.PI), 0]); put(fx, 'smoke', [p, 9 + 10 * (1 - u), 0xa8973c, 0.5 * (0.3 + 0.7 * u), i]); if (i === 23) put(fx, 'glow', [p, 20, 0xffe070, 1.2]); } }
    for (const [at, way] of [[[70, -36, 24], [-0.9, -0.1, 0.6]], [[-196, 30, 10], [0.8, -0.35, 0.5]]]) { const m = ace(things, fx, at, way, 0.5); shots(fx, on(m, [0, 0, -12]), me.at, t, { t0: t - 0.3, n: 4, gap: 0.08, speed: 600, wide: 1.8, long: 28, hex: RUST, flash: 12 }); }
    return { eye: [-20, 10, 372], look: [6, 24, -260] };
  },
  /** Fire sets a cloud alight, and burns whoever is in it. */
  lit(t, things, fx) {
    const o = { at: [260, 190, -1000], yaw: Math.PI - 1.05, pitch: 0.08 }, me = ship(things, fx, [-130, -50, 160], [-0.5, 0.2, -1], 0.8, 2); prison(things, fx, o, {}, 0.7); cloud(fx, CLOUDS[0], 0, t, 1); cloud(fx, CLOUDS[1], 1, t, 0); cloud(fx, CLOUDS[2], 2, t, 0.45);
    for (const [at, way, r] of [[[120, 50, 20], [0.9, 0.5, 0.4], 1.2], [[-20, -20, 20], [-0.8, -0.6, 0.5], -0.8]]) { const m = ace(things, fx, at, way, r), back = sub(on(m, [0, 0, 1]), at); for (let q = 0; q < 12; q++) { put(fx, 'glow', [add(at, back, q * 9), 13 + q, HOT, 0.6 * (1 - q / 13)]); put(fx, 'smoke', [add(at, back, 20 + q * 10), 9 + 2 * q, 0x1c1714, 0.5 * (1 - q / 13), q]); } } mineAt(fx, me, CLOUDS[0], t, t - 0.4, 4);
    return { eye: [-20, 10, 372], look: [6, 24, -260] };
  },
  /** She rams: her bow comes round on you, her old engines flare, and what is in her way is crushed. */
  ram(t, things, fx) {
    const o = { at: [40, 36, -720], yaw: Math.PI - 0.13, pitch: 0.05, roll: -0.05 }, nose = of(PRISON, o, [0, 2, -93]), me = ship(things, fx, [-150, -46, 170], [-1, 0.15, -0.5], 1, 2.4); prison(things, fx, o, { aim: TURRETS.map((m) => toward(o, m, me.at)) }, 2.4);
    for (const [x, y] of [[-3.7, 4.6], [3.7, 4.6], [-3.7, -4.4], [3.7, -4.4], [-19.6, -4.6], [19.6, -4.6]]) { const p = of(PRISON, o, [x, y, 86]); put(fx, 'glow', [p, 460, HOT, 0.5], [p, 190, 0xffd0a0, 0.7]); }
    const stone = add(nose, outOf(o, [0, -2, -14])); rock(things, 0, add(stone, [-70, -66, 0]), 30, 1); rock(things, 1, add(stone, [84, 60, 0]), 26, 2); for (let q = 0; q < 12; q++) rock(things, q % 2, add(stone, [(hash(q, 1) - 0.5) * 420, (hash(q, 2) - 0.5) * 300, 60 * hash(q, 3)]), 4 + 9 * hash(q, 4), q);
    for (let q = 0; q < 20; q++) put(fx, 'smoke', [add(stone, [(hash(q, 5) - 0.5) * 210, (hash(q, 6) - 0.5) * 170, 20 * hash(q, 7)]), 26 + 30 * hash(q, 8), 0x8a7f72, 0.3, q]); for (let q = 0; q < 60; q++) { const w = unit([hash(q, 5) - 0.5, hash(q, 6) - 0.5, 0.4 * hash(q, 7)]); put(fx, 'ember', [add(stone, w, 40 + 130 * hash(q, 8)), 1.6, 0xffc070, 2]); }
    return { eye: [-40, -10, 372], look: [16, 24, -260] };
  },
  /** She has run past: her engines are white-hot and bare until she has turned. */
  bare(t, things, fx) {
    const o = { at: [10, 50, -680], yaw: 0.42, pitch: -0.04, roll: 0.08 }, me = ship(things, fx, [-110, -46, 165], [0.42, 0.32, -1], -0.4, 1.8); prison(things, fx, o, {}, 0.12); const bells = [[-3.7, 4.6], [3.7, 4.6], [-3.7, -4.4], [3.7, -4.4], [-19.6, -4.6], [19.6, -4.6]];
    for (const [q, [x, y]] of bells.entries()) { const p = of(PRISON, o, [x, y, 81]); put(fx, 'glow', [p, 40, HOT, 0.55], [p, 15, 0xffe0b8, 0.7]); for (let i = 0; i < 5; i++) put(fx, 'smoke', [add(p, [(hash(i, q) - 0.5) * 40, 14 + 26 * i, 20]), 16 + 9 * i, 0x5a5048, 0.26 * (1 - i / 6), i + q]); }
    const to = of(PRISON, o, [3.7, -4.4, 84]); mineAt(fx, me, to, t, t - 0.5, 5); for (let q = 0; q < 5; q++) burst(fx, add(to, [(hash(q, 1) - 0.5) * 60, (hash(q, 2) - 0.5) * 50, 14]), 0.08 + 0.3 * hash(q, 3), 44 + 24 * hash(q, 4), q);
    for (const [i, c] of [[0, [-300, 90, -300]], [1, [-240, -20, -180]]]) { rock(things, i, c, 20, i); for (let q = 0; q < 6; q++) rock(things, q % 2, add(c, [(hash(q, i) - 0.5) * 130, (hash(q, i + 2) - 0.5) * 110, (hash(q, 3) - 0.5) * 90]), 4 + 7 * hash(q, 4), q); }
    return { eye: [-40, 6, 372], look: [16, 24, -260] };
  },
};
