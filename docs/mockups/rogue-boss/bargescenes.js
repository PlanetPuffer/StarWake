// The barge's nine attacks acted out, each with the player's ship meeting it (barge-sheet.js films them). World units; ahead of the camera is -z.
// Every scene is a function of its second alone; `HEARD` says what is heard in it and when, for barge-sound.mjs.
import * as THREE from 'three';
import { add, put, sub, unit } from '../starwake-boss/fx.js';
import { heading, lit, on, yours } from '../starwake-boss/scenes.js';
import { ACROSS, BARRELS, CATCH, DECKS, DRUMS, FIGHT, STRETCHES, TURRETS, drumAt, eyeOf, magnetAt, muzzleOf, stretchOf, windowAt } from './bargefight.js';
import { CHAMBERS } from './bargekit.js';
import { TAU, clamp, hash, mix } from './bargekit.js';
import { AMBER, drive, of, rock, smooth } from './bargekit.js';

const HOT = 0xff6a1c, RUST = 0xffa050, COLD = 0x7fc4ff, MINE = 0xb8ffb0, ICE = 0x9fe0ff, PULL = 0x9a8cff;
const V = (a) => new THREE.Vector3(...a), E = new THREE.Euler(), dist = (a, b) => Math.hypot(...sub(a, b)), lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), minus = (a) => a.map((v) => -v);
const turnOf = (o) => new THREE.Quaternion().setFromEuler(E.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ')), inHer = (o, d) => V(d).applyQuaternion(turnOf(o).invert()).toArray(), outOf = (o, d) => V(d).applyQuaternion(turnOf(o)).toArray();
const any = (i, salt) => unit([0, 1, 2].map((c) => hash(i, salt + c * 3) - 0.5));
/** A burst at `p`, `age` seconds ago, `size` across: the game's own explosion, asked for once, the frame it goes off (`eventsOf`). */
const FRAME = 1 / 60, burst = (fx, p, age, size) => { if (age >= 0 && age < FRAME) put(fx, 'bursts', [p, size / 34]); };
/** The explosions of `scene` in its first `seconds`, as round.mjs has a scene's `events`. */
export const eventsOf = (scene, seconds) => Array.from({ length: Math.ceil(seconds / FRAME) }, (_, i) => { const fx = {}; SCENES[scene](i * FRAME, [], fx); return (fx.bursts ?? []).map(([at, size]) => [i * FRAME, { do: 'explosion', at, size }]); }).flat();
/** A smooth way through `keys` ([[second, place], ...]). */
const way = (keys) => {
  const of1 = (i) => keys[clamp(i, 0, keys.length - 1)];
  return (t) => { const i = clamp(keys.findLastIndex(([s]) => s <= t), 0, keys.length - 2), [[t0, a], [t1, b]] = [keys[i], keys[i + 1]], u = clamp((t - t0) / (t1 - t0)), [tp, p] = of1(i - 1), [tn, n] = of1(i + 2), long = t1 - t0;
    return a.map((v, c) => { const m0 = ((b[c] - p[c]) / (t1 - tp || 1)) * long, m1 = ((n[c] - v) / (tn - t0 || 1)) * long, w = u * u, q = w * u; return (2 * q - 3 * w + 1) * v + (q - 2 * w + u) * m0 + (3 * w - 2 * q) * b[c] + (q - w) * m1; }); };
};

// ---------- you ----------

/** Your ship on `path`: its nose along its flight and, by `aim` ([place, share]), at what it shoots; leaning into its turns. */
function me(things, fx, path, t, { aim = null, burn = 1.2, roll = 0, jolt = 0 } = {}) {
  const at = add(path(t), [0, 1, 2].map((c) => jolt * Math.sin(t * (61 + 17 * c) + c))), v = sub(path(t + 0.04), path(t - 0.04)), v2 = sub(path(t + 0.16), path(t + 0.08)), v0 = sub(path(t - 0.08), path(t - 0.16)), ahead = add(unit(v), [0, 0, -0.35]);
  const d = aim ? lerp3(unit(ahead), unit(sub(aim[0], at)), aim[1]) : ahead, m = yours(at, d, roll - clamp((v2[0] - v0[0]) * 0.045 + v[0] * 0.03, -1.2, 1.2)); things.push(m); lit(fx, m, COLD, Math.min(1.8, burn)); return m;
}
/** Your guns from `from` to `to` seconds, at `mark(s)`: pairs of shots, each a spark where it lands (`stops` how far short of its mark). */
function guns(fx, path, mark, t, [from, to], { speed = 1100, gap = 0.1, stops = 0, spark = 1 } = {}) {
  for (let s = from, i = 0; s < Math.min(t, to); s += gap, i++) {
    const a = add(path(s), [i % 2 ? 4 : -4, -0.5, -4]), goal = add(mark(s), any(i, 3), 16), d = unit(sub(goal, a)), long = dist(goal, a) - stops, far = (t - s) * speed;
    if (far < long) { put(fx, 'bolt', [add(a, d, far), d, 1.9, 34, MINE, 0.9]); if (t - s < 0.05) put(fx, 'glow', [a, 12, MINE, 1]); }
    else sparks(fx, add(a, d, long), t - s - long / speed, minus(d), i, spark);
  }
}
/** Sparks off plate at `p`, `age` seconds ago, thrown `back`. */
function sparks(fx, p, age, back, salt = 0, k = 1) {
  if (age < 0 || age > 0.35 || !k) return; const f = 1 - age / 0.35; put(fx, 'glow', [p, 20 * f * k, 0xffe0a0, 1.3 * f]);
  for (let j = 0; j < 7; j++) put(fx, 'ember', [add(p, add(back, any(j, salt), 1.6), 170 * age), 1.7 * f * k, 0xffd070, 2.6 * f]);
}
/** A little dust going by, so that speed is seen: `flow` units a second. */
function dust(fx, t, eye, flow) {
  const l = Math.hypot(...flow), d = unit(flow); for (let i = 0; i < 34; i++) { const p = [0, 1, 2].map((c) => { const w = [900, 520, 900][c], v = hash(i, c + 40) * w + flow[c] * t - eye[c]; return ((v % w) + w) % w - w / 2 + eye[c] - (c === 2 ? 380 : 0); }); put(fx, 'line', [p, add(p, d, 4 + l * 0.05), 0.35, 0x9fb0c8, 0.4]); }
}

/** The seat behind you at `p`: `back` and `up` off you, following `k` of your weaving; `look` far ahead. */
const seat = (p, look, { back = 60, up = 11, k = 0.88 } = {}) => ({ eye: [p[0] * k, p[1] * k + up, p[2] + back], look });

// ---------- her ----------

const STERN = [-21, -7, 7, 21];
/** Which way something at `at` on her looks to look at `to`. */
const toward = (o, at, to) => inHer(o, sub(to, of(FIGHT, o, at))), drumTo = (o, i, to) => toward(o, add(TURRETS[i].at, [0, TURRETS[i].up * 9, 0]), to), eyeTo = (o, to) => toward(o, add(CATCH.at, [0, 9, 0]), to);
/** The barge at `o`; her drums and her beam look at `to` unless `state` says otherwise. */
function she(things, fx, o, to, state = {}, burn = 0.7) {
  things.push({ model: FIGHT.name, ...o, state: { aim: TURRETS.map((_, i) => drumTo(o, i, to)), hold: eyeTo(o, to), ...state } });
  STERN.forEach((x, i) => { if (!(state.gone && i === 0)) drive(fx, FIGHT, o, [x, 0, 76], 4, 260 * burn, i % 3 ? HOT : COLD); });
}
/** Fire and smoke out of `n` places `at(i)`, going `up`. */
function blaze(fx, at, n, t, up, k = 1, size = 1) {
  for (let i = 0; i < n; i++) { const p = at(i); put(fx, 'glow', [p, size * (38 + 14 * Math.sin(t * 13 + i * 2)), HOT, 0.45 * k]); put(fx, 'flame', [p, up, 10 * size, size * (54 + 20 * Math.sin(t * 17 + i * 3)), HOT, 0.6 * k]); for (let j = 0; j < 3; j++) { const a = (t * 0.6 + hash(i, j)) % 1; put(fx, 'smoke', [add(p, up, size * (40 + 170 * a)), size * (16 + 46 * a), 0x3a3230, 0.4 * k * (1 - a), i + j]); } }
}
const rocketAt = (things, fx, p, d, spin = 0, k = 1) => { things.push({ model: 'a rocket', at: p, ...heading(d, spin), scale: 0.8 * k }); const b = add(p, d, -27 * k); put(fx, 'flame', [b, minus(d), 8 * k, 80 * k, RUST, 1.1]); put(fx, 'glow', [b, 26 * k, HOT, 1]); };

// ---------- the scenes ----------

/** The holding beam from `a` to `b`: `find` (0 to 1) its thin line, thickening; `power` the beam itself. */
function hold(fx, a, b, t, find, power) {
  const d = unit(sub(b, a)), l = dist(a, b), X = V(d).cross(V([0.2, 1, 0.1])).normalize().toArray(), Y = V(d).cross(V(X)).toArray(), at = (u, w, r) => add(add(add(a, d, u * l), X, Math.cos(w) * r), Y, Math.sin(w) * r);
  if (find > 0 && power < 0.05) { const f = find ** 2, blink = find > 0.75 ? 0.65 + 0.35 * Math.sin(t * 70) : 1; put(fx, 'beam', [a, b, 0.35 + 2.4 * f, ICE, (0.55 + 0.6 * f) * blink]); put(fx, 'glow', [b, 5 + 9 * f, ICE, 0.5 + 0.4 * f], [a, 30 + 70 * f, ICE, 0.3 + 0.5 * f]); }
  if (power <= 0.02) return;
  put(fx, 'beam', [a, b, 1.5 * power, ICE, 0.6 * power]); put(fx, 'glow', [a, 80 * power, ICE, 0.6], [a, 30, 0xffffff, 0.8 * power]);
  for (let h = 0; h < 3; h++) { let p = null; const n = 70; for (let i = 0; i <= n; i++) { const u = i / n, q = at(u, u * l * 0.035 - t * 16 + (h / 3) * TAU, (6 + 2 * Math.sin(u * 30 + t * 20 + h)) * power * Math.min(1, (1 - u) * 5)); if (p) put(fx, 'line', [p, q, 0.5, 0xbfe8ff, 0.4 * power]); p = q; } }
  for (let i = 0; i < 60; i++) { const u = 0.93 * ((hash(i, 1) + t * (0.7 + hash(i, 2))) % 1); put(fx, 'ember', [at(u, hash(i, 3) * TAU + t * 3, 6 + 14 * hash(i, 4)), 0.8 + 0.5 * hash(i, 5), 0xd0f0ff, 0.8 * power]); }
}

const NOTCH = 0.4;
/** Drum `i` at work from `t0`, `n` rockets, a notch round after each: its turn, its spent chambers, and its rockets on their way to `mark(q)`, which they miss or meet (`meets(q)`: it bursts there). */
function salvo(things, fx, o, i, look, t, t0, n, mark, { speed = 560, before = 0, meets = () => true, size = 70, bend = 1 } = {}) {
  let turn = before; const spent = Array.from({ length: before }, (_, j) => `${i}.${j}`), p0 = of(FIGHT, o, muzzleOf(i, look)), w = unit(outOf(o, look));
  for (let q = 0; q < n; q++) {
    const age = t - t0 - q * NOTCH; if (age < 0) continue; spent.push(`${i}.${(before + q) % CHAMBERS}`); turn = before + q + smooth(0.12, 0.3, age);
    if (age < 0.3) { const f = 1 - age / 0.3; put(fx, 'flame', [p0, w, 24, 130 * (1.3 - f * 0.5), RUST, 1.2 * f], [add(p0, w, -200), minus(w), 18, 90, RUST, 0.9 * f]); put(fx, 'glow', [p0, 90, RUST, f], [p0, 34, 0xffffff, f]); }
    if (age < 1.4) for (let s = 0; s < 3; s++) put(fx, 'smoke', [add(p0, w, 20 + 40 * age - s * 16), 20 + 40 * age + s * 6, 0x6a5a50, 0.42 * (1 - age / 1.4), q + s]);
    const to = mark(q), long = dist(p0, to) / speed, c = add(add(p0, w, 260), [(hash(q, i) - 0.5) * 260 * bend, (60 + 130 * hash(q, i + 1)) * bend, 0]), at = (v) => { const u = Math.max(0, v), e = u < 1 ? u * (0.55 + 0.45 * u) : 1; const l = lerp3(lerp3(p0, c, e), lerp3(c, to, e), e); return u < 1 ? l : add(to, unit(sub(to, c)), (u - 1) * long * speed * 1.4); }, u = age / long, end = meets(q) ? 1 : 1.5;
    if (u < end) rocketAt(things, fx, at(u), unit(sub(at(u + 0.02), at(u - 0.02))), age * 5); else if (meets(q)) burst(fx, at(1), age - long, size, q + i * 9);
    for (let s = 1; s < 26; s++) { const v = u - s * 0.02, old = s * 0.02 * long + Math.max(0, age - long * end); if (v > 0 && v < end && old < 1.2) put(fx, 'smoke', [at(v), 6 + 15 * old, 0xa09890, 0.36 * (1 - old / 1.2), s + q]); }
  }
  return { turn, spent };
}
const engines = (fx, m, size, hex = AMBER, k = 1) => { for (const s of [-1, 1]) { const b = on(m, [s * 8.5 * size, 0, 47 * size]); put(fx, 'glow', [b, 26 * size, hex, 0.9 * k]); put(fx, 'flame', [b, sub(on(m, [0, 0, 1]), m.at), 8 * size, 130 * size * k, hex, 0.9]); } };
/** A gang elite on `path`, at `t`. */
function elite(things, fx, path, t, { scale = 1, look = null, roll = 0 } = {}) {
  const v = sub(path(t + 0.04), path(t - 0.04)), v2 = sub(path(t + 0.3), path(t + 0.2)), v0 = sub(path(t - 0.1), path(t - 0.2)), right = V(unit(v)).cross(V([0, 1, 0])).toArray(), lean = clamp(right.reduce((q, c, i) => q + c * (v2[i] - v0[i]), 0) * 0.03, -1.1, 1.1);
  const m = { model: 'an elite', at: path(t), ...heading(look ? lerp3(unit(v), unit(sub(look, path(t))), 0.75) : v, roll - lean), scale }; things.push(m); engines(fx, m, scale); return m;
}
/** An elite's guns, all four in turn, from `from` to `to` seconds. */
function strafes(fx, path, to, t, [from, until], scale = 1) { for (let s = from, i = 0; s < Math.min(t, until); s += 0.07, i++) { const p = path(s), d = unit(sub(add(to(s), any(i, 6), 26), p)), side = V(d).cross(V([0, 1, 0])).normalize().toArray(), a = add(add(p, d, 70 * scale), side, (i % 2 ? 25 : -25) * scale), far = (t - s) * 950; if (far < dist(to(s), p) + 20) put(fx, 'bolt', [add(a, d, far), d, 2.8, 48, RUST, 1]); if (t - s < 0.05) put(fx, 'glow', [a, 30, RUST, 1.3]); } }

/** One blast of all nine scrap guns at `t0`: `n` pieces out of `mouth` along `w`, each with its own way; `each(p, i)` true where one is stopped. */
function blast(things, fx, o, w, t, t0, n, { stop = () => false } = {}) {
  const age = t - t0, warm = clamp((age + 0.8) / 0.8); if (age < 0 && warm > 0) for (const b of BARRELS) { const g = of(FIGHT, o, b); put(fx, 'glow', [g, 12 + 26 * warm ** 2, HOT, 1.1 * warm], [g, 10 * warm, 0xffe0a0, warm]); }
  if (age < 0 || age > 2.4) return; const mouth = of(FIGHT, o, [0, -5, -54]);
  if (age < 0.5) { const f = (1 - age / 0.5) ** 1.5; for (const [i, b] of BARRELS.entries()) { const g = of(FIGHT, o, b); put(fx, 'glow', [add(g, w, 20), 74 * f, RUST, 0.8 * f], [g, 26, 0xffffff, f]); put(fx, 'flame', [g, w, 22, (220 + 80 * hash(i, 2)) * (0.6 + 0.4 * f), RUST, f]); } }
  for (let i = 0; i < 40; i++) { const f = 1 - age / 2.4, r = (60 + 340 * hash(i, 9)) * (1 - Math.exp(-age * 5)); put(fx, 'smoke', [add(add(mouth, w, r), any(i, 5), 30 + r * 0.3), 24 + 60 * hash(i, 2) + 60 * age, i % 3 ? 0x6a5c50 : 0x8a6a4c, 0.3 * f, i]); }
  for (let i = 0; i < n; i++) { const a = hash(i, 2) * TAU, wide = 0.46 * hash(i, 3) ** 0.6, d = unit(add(add(w, outOf(o, [1, 0, 0]), Math.cos(a) * wide * 1.35), outOf(o, [0, 1, 0]), Math.sin(a) * wide * 0.8)), far = age * (620 + 520 * hash(i, 1)), p = add(mouth, d, far); if (far > 1500 || stop(p, i)) continue;
    const big = i % 9 === 0; things.push({ model: big ? `hull sheet ${i % 4}` : `scrap ${i % 3}`, at: p, yaw: hash(i, 4) * 6 + age * 5 * (hash(i, 8) - 0.5), pitch: hash(i, 5) * 6 + age * 9 * (hash(i, 7) - 0.5), roll: hash(i, 6) * 6, scale: big ? 0.32 + 0.2 * hash(i, 3) : 0.5 + 0.7 * hash(i, 7) ** 2 }); put(fx, 'line', [add(p, d, -10), add(p, d, -46 - 50 * hash(i, 8)), 1.1, HOT, 0.75 * Math.exp(-age * 0.9)]); if (i % 3 === 0) put(fx, 'glow', [p, 13, HOT, 0.6 * Math.exp(-age)]); }
}

/** Every window of the flank turned to you, one after another from her stern to her bow, `rounds` each, from `t0`, the whole length in `run` seconds; `out`, the stretches that are dark. */
function broadside(fx, o, s, to, t, { t0, run = 1.5, rounds = 4, out = [], speed = 620 }) {
  for (let n = 0; n < ACROSS; n++) for (let d = 0; d < DECKS; d++) { if (out.includes(stretchOf(n))) continue; const p = of(FIGHT, o, windowAt(s, d, n));
    for (let r = 0; r < rounds; r++) { const at = t0 + (1 - n / ACROSS) * run + r * 0.13 + 0.05 * hash(n, d), age = t - at; if (age < 0 || age * speed > 1150) continue; const j = any(n * 7 + r, d), w = unit(sub([p[0] + 40 * j[0], (d * 2 - 1) * 18 + 44 * j[1], to(at)[2]], p)); if (add(p, w, age * speed)[2] > to(t)[2] + 16) continue;
      if (age < 0.12) { const f = 1 - age / 0.12; put(fx, 'glow', [add(p, w, 8), 34 * f + 6, RUST, 1.6 * f], [p, 12, 0xffffff, f]); put(fx, 'flame', [p, w, 7, 50, RUST, 1.4 * f]); } put(fx, 'bolt', [add(p, w, age * speed), w, 2.6, 44, RUST, 1]); } }
}

/** The shell of scrap about `c`: piece `i`'s place in it at `t`, turned `turn` round; null where its gaps are. */
const SHELL = 210, RADII = [600, 400, 560], GAPS = [[0, 0.02, 0.44], [2.2, 0.35, 0.4], [4.2, -0.2, 0.42]];
const shellWay = (i) => { const y = 1 - (2 * (i + 0.5)) / SHELL, a = i * 2.399963, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
const kept = Array.from({ length: SHELL }, (_, i) => i).filter((i) => { const d = shellWay(i); return GAPS.every(([a, y, wide]) => { const g = unit([Math.sin(a), y, Math.cos(a)]); return Math.acos(clamp(g.reduce((q, v, c) => q + v * d[c], 0), -1, 1)) > wide; }); });
const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, -0.16)), shellAt = (i, c, turn, k = 1) => V(shellWay(i).map((v, q) => v * RADII[q] * k)).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).applyQuaternion(TILT).toArray().map((v, q) => v + c[q]);
/** A plate of the shell at `p`, its clean side turned away from `c`, turned `spin` in its own plane and tumbling by `loose`. */
const plate = (things, i, p, c, loose = 0) => { const h = heading(sub(p, c)), q = turnOf({ yaw: h.yaw, pitch: h.pitch - Math.PI / 2 }).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3 * (hash(i, 6) - 0.5) + loose * 6 * (hash(i, 16) - 0.5), hash(i, 3) * 6, 0.3 * (hash(i, 7) - 0.5) + loose * 8 * (hash(i, 17) - 0.5)))), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); things.push({ model: `hull sheet ${i % 4}`, at: p, yaw: e.y, pitch: e.x, roll: e.z, scale: 1.45 + 0.75 * hash(i, 5) }); };
/** What her magnets do to space: arcs of light in toward each. */
function draws(fx, o, t, k) { for (const q of [0, 1]) { const m = of(FIGHT, o, magnetAt(q)); put(fx, 'glow', [m, 130 * k, PULL, 0.8 * k], [m, 44 * k, 0xffffff, 0.8 * k]); for (let i = 0; i < 26; i++) { const d = any(i, q * 7 + 2), a = 1 - ((t * 1.3 + hash(i, q)) % 1), p = add(m, d, 60 + 420 * a); put(fx, 'line', [p, add(p, d, 50 * a + 10), 1.1, PULL, 0.8 * k * (1 - a)]); } } }

/** The magnets' light inside the shell, seen where it has a gap. */
const inside = (fx, o, k) => put(fx, 'glow', [add(o.at, [0, 0, 60]), 620, PULL, 0.42 * k]);

/** Scene by scene: [second, sound]. */
export const HEARD = {}, SCENES = {};
const every = (from, to, gap, what) => { const all = []; for (let t = from; t < to; t += gap) all.push([t, what]); return all; };

// 1. the holding beam
{
  const o = { at: [170, 120, -760], yaw: Math.PI - 0.8, pitch: -0.3, roll: 0.12 }, FIRE = 2.1, FREE = 4.3, spot = [-24, -6, 60], path = way([[0, [150, -50, 90]], [0.9, [40, 26, 60]], [1.6, [-60, -20, 70]], [FIRE, spot], [FREE, spot], [4.9, [-190, 50, 40]], [6.4, [-620, 170, -160]]]);
  HEARD.beam = [[0, 'come'], [0.1, 'line'], [0.9, 'line'], [1.5, 'line'], [FIRE, 'beam'], [FIRE + 0.1, 'held'], [2.55, 'rocket'], [2.95, 'rocket'], [3.35, 'rocket'], [4.45, 'burst'], [4.8, 'burst'], [FREE, 'free'], [FREE + 0.1, 'boost'], ...every(2.7, 4.2, 0.12, 'mine')];
  SCENES.beam = (t, things, fx) => {
    const got = smooth(FIRE - 0.03, FIRE + 0.04, t) * (1 - smooth(FREE, FREE + 0.12, t)), mount = of(FIGHT, o, [8, 20, 52]), at = path(t), lag = t < FIRE ? lerp3(add(path(t - 0.25), [(1 - smooth(0, 0.9, t)) * 130, (1 - smooth(0, 0.9, t)) * 90, 0]), at, smooth(0.9, 2, t)) : at, hold1 = eyeTo(o, lag), a = of(FIGHT, o, eyeOf(hold1));
    const m = me(things, fx, path, t, { aim: [add(mount, [120 * Math.sin(t * 3.2) * (1 - smooth(2.3, 2.8, t)), 0, 0]), got], burn: t < FIRE ? 1.4 : t < FREE ? 0.5 : 2.6, roll: 0.35 * Math.sin(t * 4) * got, jolt: 0.7 * got }), fired = [0, 1].map((i) => salvo(things, fx, o, i, drumTo(o, i, spot), t, 2.55 + i * 0.4, i ? 2 : 3, (q) => add(spot, [(i ? -1 : 1) * (30 + 26 * q), 20 - 24 * q, -34]), { speed: 480, size: 46 }));
    she(things, fx, o, spot, { hold: hold1, charge: Math.max(0.3, smooth(0.5, FIRE, t)) * (t < FREE ? 1 : 0.2), turn: [fired[0].turn, fired[1].turn, 0], spent: [...fired[0].spent, ...fired[1].spent] });
    hold(fx, a, add(m.at, unit(sub(a, m.at)), mix(9, 12, got)), t, t < FIRE ? 0.12 + 0.25 * smooth(0.3, 1.1, t) + 0.63 * smooth(1.1, FIRE, t) : 0, got);
    if (got > 0.02) {  for (let r = 0; r < 2; r++) { const u = (t * 1.3 + r / 2) % 1; for (let i = 0; i < 28; i++) { const [a0, a1] = [i, i + 1].map((q) => { const w = (q / 28) * TAU, e = 11 * (1.6 - u * 0.7); return on(m, [Math.cos(w) * e, Math.sin(w) * e * 0.5, 5 - 10 * r]); }); put(fx, 'line', [a0, a1, 0.14, ICE, 0.3 * got * Math.sin(u * Math.PI)]); } } const beat = Math.floor(t * 18); for (let i = 0; i < 4; i++) { let q0 = on(m, [(hash(i, beat) - 0.5) * 12, (hash(i, beat + 1) - 0.5) * 4, (hash(i, beat + 2) - 0.5) * 12]); for (let j = 0; j < 4; j++) { const q1 = add(q0, any(j + i * 5, beat), 3.2); put(fx, 'line', [q0, q1, 0.05, 0xbfe8ff, 0.7 * got]); q0 = q1; } } }
    guns(fx, path, () => mount, t, [2.7, 4.2]); for (let i = 0; i < 4; i++) burst(fx, add(mount, any(i, 2), 26), t - 3.5 - i * 0.25, 60, i, i % 2 ? ICE : RUST); put(fx, 'glow', [m.at, 60, ICE, 0.7 * smooth(FREE, FREE + 0.03, t) * (1 - smooth(FREE, FREE + 0.4, t))]);
    const v = seat([at[0], at[1], 65], [30 + at[0] * 0.45, 34 + at[1] * 0.3, -300], { back: mix(60, 40, got) + 40 * smooth(FREE + 0.3, 5.6, t), up: mix(11, 13, got) }); dust(fx, t, v.eye, [0, 0, 60]); return v;
  };
}

// 2. the rocket drums: one close by, then what it sends
{
  const o = { at: [0, -170, 0], yaw: 2.0, pitch: 0.02 }, to = [-1000, 300, 420]; HEARD.drum = [0, 1, 2, 3].flatMap((q) => [[0.35 + q * NOTCH, 'rocket'], [0.35 + q * NOTCH + 0.14, 'notch']]);
  SCENES.drum = (t, things, fx) => {
    const a = salvo(things, fx, o, 1, drumTo(o, 1, to), t, 0.35, 4, (q) => add(to, [(hash(q, 1) - 0.5) * 300, 200 * hash(q, 4), 300]), { speed: 760, before: 4, bend: 0.4 }); she(things, fx, o, to, { turn: [0, a.turn, 0], spent: a.spent });
    const c = of(FIGHT, o, [-25, 20, -12]); return { eye: add(c, [-138 + 8 * t, 34, 176 - 8 * t]), look: add(c, [-40, 16, 0]) };
  };
  const o2 = { at: [120, 70, -860], yaw: Math.PI - 0.6, pitch: -0.34, roll: 0.1 }, path = way([[0, [-90, -30, 60]], [0.8, [30, 40, 50]], [1.6, [150, -34, 40]], [2.4, [10, -60, 20]], [3.2, [-150, 40, 0]], [4, [-220, 80, -40]]]);
  HEARD.rockets = [...[0, 1, 2, 3, 4].flatMap((q) => [[q * NOTCH, 'rocket'], [q * NOTCH + 0.2, 'rocket']]), ...[1.5, 1.9, 2.3, 2.7, 3.1].map((s) => [s, 'burst']), [0.9, 'boost'], ...every(2.1, 3.3, 0.12, 'mine')];
  SCENES.rockets = (t, things, fx) => {
    const m = path(t), both = [0, 1].map((i) => salvo(things, fx, o2, i, drumTo(o2, i, m), t, -0.5 + i * 0.2, 7, (q) => add(path(-0.5 + i * 0.2 + q * NOTCH + 1.25), [(i ? 44 : -40), q % 2 ? 26 : -22, -40]), { speed: 680, size: 52, meets: (q) => q % 3 !== 1 }));
    she(things, fx, o2, m, { turn: [both[0].turn, both[1].turn, 0], spent: [...both[0].spent, ...both[1].spent, '0.7'] }); me(things, fx, path, t, { aim: [of(FIGHT, o2, [-25, 20, -12]), 0.7], burn: 1.7 }); guns(fx, path, () => of(FIGHT, o2, [-25, 20, -12]), t, [2.1, 3.3]); for (let i = 0; i < 4; i++) burst(fx, add(of(FIGHT, o2, [-25, 20, -14]), any(i, 5), 30), t - 2.9 - i * 0.12, 80, i);
    const v = seat(m, [m[0] * 0.6 + 30, 14 + m[1] * 0.4, -300]); dust(fx, t, v.eye, [0, 0, 160]); return v;
  };
}

// 3. the riot line: before it, then behind it
{
  const o = { at: [230, 330, -1500], yaw: Math.PI - 0.6, pitch: -0.3, roll: 0.08 }, N = 7, OVER = 2.6, wall = (t) => mix(-430, -30, smooth(-1.2, 3.6, t));
  /** Ship `i` of the line at `t`, its nose at +z. */
  const manned = (things, fx, i, t, z) => { const m = { model: 'a riot ship', at: [(i - (N - 1) / 2) * 84, 6 * Math.sin(t * 1.7 + i * 2) - 4, z + 5 * Math.abs(i - 3) ** 1.5], yaw: Math.PI + (i - 3) * 0.05, roll: 0.03 * Math.sin(t * 2 + i), scale: 1.02 }; things.push(m); put(fx, 'glow', [on(m, [0, -4, 38]), 32, AMBER, 0.7]); for (const s of [-1, 1]) put(fx, 'flame', [on(m, [s * 18, -6, 34]), [0, 0, -1], 5, 80, AMBER, 0.9]); return m; };
  const path = way([[0, [-40, -10, 70]], [0.9, [50, 20, 96]], [1.8, [-30, -6, 130]], [OVER, [-10, 24, 150]], [3.2, [6, 170, 40]], [3.8, [10, 210, -170]]]);
  HEARD.riot = [[0, 'come'], ...every(0.1, 2.5, 0.12, 'mine'), ...every(0.3, 2.5, 0.2, 'clang'), ...every(0.2, 3.2, 0.13, 'shot'), [OVER, 'boost']];
  SCENES.riot = (t, things, fx) => {
    she(things, fx, o, [0, 0, 0], { yard: 'none' }); const m = me(things, fx, path, t, { aim: [[0, 0, -400], 1 - smooth(OVER - 0.1, OVER + 0.2, t)], burn: t > OVER ? 1.8 : 1.2 });
    for (let i = 0; i < N; i++) { const s = manned(things, fx, i, t, wall(t)); for (const g of [-1, 1]) { const a = on(s, [g * 16, -6.3, -72]); for (let q = 0; q < 26; q++) { const at = q * 0.24 + 0.09 * hash(i, g + 3), age = t - at; if (age < 0 || age > 0.9) continue; const w = unit(sub(add(path(Math.min(at, OVER)), any(q + i * 5, g + 4), 60), a)); if (age < 0.07) { put(fx, 'glow', [a, 24, RUST, 1.3]); put(fx, 'flame', [a, w, 5, 36, RUST, 1.2]); } if (add(a, w, age * 620)[2] < m.at[2] + 14) put(fx, 'bolt', [add(a, w, age * 620), w, 2.2, 32, RUST, 0.9]); } } }
    const shield = (s) => [(hash(Math.floor(s * 2.5), 4) - 0.5) * 240, 6 + 40 * (hash(Math.floor(s * 3), 5) - 0.5), wall(s) + 60]; guns(fx, path, shield, t, [0.1, 2.5], { spark: 1.6 });
    const u = smooth(OVER, 3.6, t), v = { eye: [m.at[0] * 0.88, 11 + m.at[1] * 0.92, 60 + m.at[2]], look: lerp3([m.at[0] * 0.6, 10, -300], [0, 90, -300], u) }; dust(fx, t, v.eye, [0, 0, 90]); return v;
  };
  const DIES = new Map([[3, 0.75], [4, 1.35], [2, 1.95]]), line = (t) => 40 + 46 * t, back = way([[0, [40, 120, -110]], [0.6, [16, 26, -170]], [1.3, [70, 12, -140]], [2, [-70, 20, -110]], [3, [-60, 40, -60]]]), target = (s) => { const i = s < 0.75 ? 3 : s < 1.35 ? 4 : 2; return [(i - 3) * 84, -8, line(s) - 34]; };
  HEARD.behind = [...every(0.25, 1.95, 0.11, 'mine'), [0.75, 'break'], [1.35, 'break'], [1.95, 'break'], [2.1, 'boost']];
  SCENES.behind = (t, things, fx) => {
    const m = me(things, fx, back, t, { aim: [target(t), 1], burn: 1.3 });
    for (let i = 0; i < N; i++) { const dead = t - (DIES.get(i) ?? 99); if (dead < 0) { manned(things, fx, i, t, line(t)); continue; } const c = [(i - 3) * 84, -4, line(DIES.get(i))]; things.push({ model: 'a riot ship', at: add(c, [(i - 3 || 0.5) * 46 * dead, -50 * dead, 60 * dead]), yaw: Math.PI + dead * (i - 2.6), pitch: dead * 1.3, roll: dead * 0.9, scale: 1.02 }); for (let q = 0; q < 4; q++) burst(fx, add(c, any(q, i), 26), dead - q * 0.08, 62, q + i); for (let q = 0; q < 8; q++) things.push({ model: `scrap ${q % 3}`, at: add(c, any(q, i + 4), 24 + 150 * dead), yaw: q + 4 * dead, pitch: q * 2 + 5 * dead, scale: 0.9 }); }
    guns(fx, back, target, t, [0.25, 1.95], { spark: 1.6 }); const p = m.at, eye = [p[0] * 0.88, p[1] * 0.88 + 12, p[2] - 62]; dust(fx, t, [eye[0], eye[1], eye[2] + 760], [0, 0, -90]); return { eye, look: [p[0] * 0.55, 4, 200] };
  };
}

// 4. the elites: out of the yard, then on you
{
  const o = { at: [60, -150, -420], yaw: Math.PI - 0.5, pitch: -0.42, roll: 0.06 }, out = (i) => { const a = 0.05 + i * 0.45, start = of(FIGHT, o, [(i - 1) * 7, 0, 14 - i * 6]), end = [[-190, 150, 210], [150, 120, 240], [-40, 230, 260]][i]; return way([[a - 1, start], [a, start], [a + 0.5, add(start, outOf(o, [0, 170, -60]))], [a + 1.1, lerp3(add(start, outOf(o, [0, 200, -260])), end, 0.4)], [a + 1.9, end], [a + 2.4, add(end, [end[0], 40, 400])]]); }, OUT = [0, 1, 2].map(out);
  HEARD.leave = [[0, 'come'], [0.2, 'launch'], [0.7, 'launch'], [1.2, 'launch'], [2, 'boost']];
  SCENES.leave = (t, things, fx) => { she(things, fx, o, [-300, 200, 400], { yard: 'none' }); OUT.forEach((p, i) => elite(things, fx, p, t, { scale: 0.95, roll: [0.3, -0.35, 0.1][i] * smooth(0.6, 1.6, t - i * 0.5) })); return { eye: [-40 + 10 * t, 150, 320], look: [mix(20, 0, t / 2.6), mix(-40, 90, smooth(0.5, 1.9, t)), -160] }; };
  const o2 = { at: [300, 160, -1300], yaw: Math.PI - 0.7, pitch: -0.3, roll: 0.1 }, path = way([[0, [0, -10, 60]], [0.8, [-90, 34, 40]], [1.5, [-30, -30, 30]], [2.2, [70, 10, 0]], [3, [110, 40, -60]], [4.2, [60, 60, -120]]]);
  const A = way([[-0.5, [-520, 260, -700]], [0.5, [-260, 130, -330]], [1.1, [-90, 60, -60]], [1.6, [140, 30, 150]], [2.2, [500, 60, 300]], [4.4, [900, 300, 300]]]), B = way([[-0.5, [500, 160, -900]], [0.9, [330, 40, -520]], [1.7, [190, 30, -260]], [2.4, [150, 60, -250]], [3.1, [190, 90, -330]], [3.6, [150, 40, -400]], [4.4, [40, -120, -470]]]), C = way([[-0.5, [-200, -260, -1000]], [1.2, [-300, -90, -560]], [2.2, [-240, 60, -330]], [3, [-90, 130, -240]], [3.8, [160, 150, -140]], [4.4, [420, 160, 60]]]), DIES = 3.3;
  HEARD.elites = [...every(0.05, 1, 0.09, 'shot'), ...every(2.2, 3.4, 0.09, 'shot'), [1.0, 'boost'], ...every(1.8, 3.4, 0.11, 'mine'), [2.7, 'burst'], [3, 'burst'], [DIES, 'break']];
  SCENES.elites = (t, things, fx) => {
    she(things, fx, o2, [0, 0, 0], { yard: 'none' }); const m = me(things, fx, path, t, { aim: [t < 1.2 ? A(t) : B(t), smooth(0, 0.3, t) * (1 - 0.5 * smooth(1, 1.3, t) * (1 - smooth(1.4, 1.8, t)))], burn: 1.8 });
    elite(things, fx, A, t, { look: t < 0.9 ? m.at : null }); strafes(fx, A, path, t, [-0.3, 1.0]); if (t < DIES + 0.12) elite(things, fx, B, t, { roll: t > 2.7 ? 0.5 * Math.sin(t * 20) : 0 }); elite(things, fx, C, t, { look: m.at }); strafes(fx, C, path, t, [2.1, 3.5]);
    guns(fx, path, B, t, [1.8, 3.3], { spark: 1.6 }); for (const [i, s] of [2.5, 2.7, 3].entries()) burst(fx, add(B(t), any(i, 3), 30), t - s, 54, i); if (t > 2.6 && t < DIES) for (let j = 1; j < 16; j++) put(fx, 'smoke', [B(t - j * 0.04), 10 + j * 3, 0x4a4340, 0.5 * (1 - j / 16), j]);
    for (let i = 0; i < 5; i++) burst(fx, add(B(DIES), any(i, 8), 46), t - DIES - i * 0.09, 84, i, RUST, 1.1); if (t > DIES) for (let i = 0; i < 9; i++) things.push({ model: i % 3 ? `scrap ${i % 3}` : `hull sheet ${i % 4}`, at: add(B(DIES), any(i, 12), 30 + 190 * (t - DIES)), yaw: i + t * 3, pitch: t * 2 + i, scale: i % 3 ? 1.4 : 0.5 });
    const v = seat(m.at, [m.at[0] * 0.7 + 14, 24 + m.at[1] * 0.5, m.at[2] - 340]); dust(fx, t, v.eye, [-40, 0, 160]); return v;
  };
}

// 5. the scrap guns
{
  const o = { at: [150, -40, -660], yaw: Math.PI - 0.22, pitch: -0.16, roll: 0.1 }, NEAR = 1.2, FAR = 3.3, path = way([[0, [-70, -6, -120]], [0.7, [-20, 0, -150]], [NEAR - 0.1, [-10, 6, -150]], [1.6, [-250, 130, -60]], [2.4, [-150, 70, 330]], [3.2, [0, 30, 560]], [4, [-40, 60, 610]], [5.4, [60, 20, 640]]]), w = unit(sub([-20, -4, -100], of(FIGHT, o, [0, -5, -54]))), stone = [84, -60, -200];
  HEARD.scrap = [[0.3, 'line'], [NEAR, 'scrap'], [NEAR + 0.12, 'break'], [NEAR - 0.05, 'boost'], [2.4, 'line'], [FAR, 'scrap'], [4.1, 'clang'], [4.3, 'clang'], [4.5, 'clang'], ...every(4.0, 5, 0.12, 'mine')];
  SCENES.scrap = (t, things, fx) => {
    const m = me(things, fx, path, t, { aim: [of(FIGHT, o, [0, 0, -60]), t < 1 || t > 3 ? 0.9 : 0], burn: t > NEAR - 0.1 && t < 3 ? 2.6 : 1.1 }); she(things, fx, o, m.at, { yard: 'none' }); blast(things, fx, o, w, t, NEAR, 230, {}); blast(things, fx, o, unit(sub(path(FAR + 0.9), of(FIGHT, o, [0, -5, -54]))), t, FAR, 230, { stop: (p) => dist(p, m.at) < 26 });
    if (t < NEAR + 0.16) rock(things, 0, stone, 36, 1); else for (let i = 0; i < 22; i++) { const age = t - NEAR - 0.16; rock(things, i % 3, add(add(stone, any(i, 4), 16 + 130 * age * (0.4 + hash(i, 6))), w, 200 * age * (0.3 + hash(i, 7))), 6 + 13 * hash(i, 5), i + age * 2); } for (let i = 0; i < 5; i++) burst(fx, add(stone, any(i, 9), 30), t - NEAR - 0.14 - i * 0.05, 110, i);
    for (const [i, s] of [4.05, 4.25, 4.5].entries()) sparks(fx, add(m.at, any(i, 2), 14), t - s, [0, 0, 1], i, 0.5); guns(fx, path, () => of(FIGHT, o, [0, 4, -40]), t, [4, 5]);
    const p = path(t - 0.12), v = seat(p, [p[0] * 0.5 + 40, p[1] * 0.4, p[2] - 400], { back: 66, k: 0.85 }); dust(fx, t, v.eye, [0, 0, 60]); return v;
  };
}

// 6. the broadside
{
  const S = -1, FIRST = 1.0, SECOND = 3.9, HURT = [1, 2], DARK = [3.2, 3.7], path = way([[0, [210, 10, 20]], [1, [150, -20, 10]], [1.8, [0, 10, 0]], [2.5, [-120, -14, -10]], [3.05, [-130, 92, -20]], [3.6, [-70, 34, -20]], [4.3, [6, 6, -20]], [5.2, [24, 14, -30]], [6.8, [-20, -8, -60]]]);
  const o = (t) => { const u = smooth(0, 1.1, t); return { at: [20 - 6 * t, 30, mix(-760, -640, u)], yaw: mix(Math.PI - 0.7, Math.PI / 2 + 0.12, u), pitch: mix(-0.3, 0, u), roll: mix(0.1, -0.12, u) }; }, spot = (t, q) => of(FIGHT, o(t), windowAt(S, 0, (q + 0.5) * (ACROSS / STRETCHES)));
  HEARD.broadside = [...every(FIRST, FIRST + 1.9, 0.045, 'shot'), ...every(SECOND, SECOND + 0.45, 0.045, 'shot'), ...every(SECOND + 1.1, SECOND + 1.9, 0.045, 'shot'), [0, 'come'], [2.5, 'boost'], ...every(2.2, 3.7, 0.11, 'mine'), [2.8, 'burst'], [DARK[0], 'break'], [DARK[1], 'break'], ...every(4.6, 6.2, 0.12, 'mine')];
  SCENES.broadside = (t, things, fx) => {
    const b = o(t), out = HURT.filter((_, i) => t > DARK[i]), m = me(things, fx, path, t, { aim: [spot(t, t < DARK[0] ? 1 : 2), 0.85], burn: 1.7 }); she(things, fx, b, m.at, { dark: out.map((q) => `l${q}`), yard: 'none' });
    broadside(fx, b, S, path, t, { t0: FIRST }); broadside(fx, b, S, path, t, { t0: SECOND, out: HURT }); guns(fx, path, (s) => spot(s, s < DARK[0] ? 1 : 2), t, [2.2, 3.7]); guns(fx, path, (s) => of(FIGHT, o(s), [-25, 20, -12]), t, [4.6, 6.2]);
    for (const [j, q] of HURT.entries()) { for (let i = 0; i < 7; i++) burst(fx, add(spot(t, q), [(hash(i, j) - 0.5) * 130, (hash(i, j + 3) - 0.3) * 80, 10]), t - DARK[j] + 0.55 - i * 0.11, 44 + 30 * hash(i, 2), i + j * 9); const k = smooth(DARK[j] - 0.2, DARK[j] + 0.2, t); if (k > 0) blaze(fx, (i) => of(FIGHT, b, windowAt(S, i % 2, q * 7 + 1 + i)), 5, t, [0.1, 1, 0.25], k); }
    const v = seat(m.at, [m.at[0] * 0.55, 24 + m.at[1] * 0.2, -400], { back: 70, k: 0.88 }); dust(fx, t, v.eye, [70, 0, 0]); return v;
  };
}

// 7. the corkscrew
{
  const AXIS = [30, 26, -900], SPEED = 640, TURN = 0.64, START = 0.5, turn = (t) => 0.6 + TURN * (t < START ? 0.5 * Math.max(0, t) ** 2 / START : t - START / 2), o = (t) => ({ at: AXIS, yaw: Math.PI, pitch: -0.02, roll: turn(t) }), FAN = [0.07, 0.15, 0.24, 0.33], ANGLES = TURRETS.map(({ at, up }) => Math.atan2(at[1] + up * 9, at[0])), GAP = (ANGLES[1] + ANGLES[2] + TAU) / 2;
  const HITS = 5.3;
  const gapAt = (t, r, z = 0) => { const p = of(FIGHT, o(t - (z - AXIS[2] - 80) / SPEED), [Math.cos(GAP) * r / 7, Math.sin(GAP) * r / 7, 0]); return [p[0], p[1], z]; }, path = (t) => lerp3([-150, -60, 40], gapAt(t, mix(128, 96, smooth(4.6, 6.2, t)), mix(20, -230, smooth(4.4, 6.6, t))), smooth(0.4, 1.7, t));
  HEARD.corkscrew = [[0, 'come'], ...every(START, 6.6, 0.17, 'rocket'), ...every(START + 0.08, 6.6, 0.34, 'notch'), ...every(4.4, 6.4, 0.12, 'mine'), [HITS, 'burst'], [5.7, 'break'], [1.2, 'boost']];
  SCENES.corkscrew = (t, things, fx) => {
    const m = me(things, fx, path, t, { aim: [of(FIGHT, o(t), [-10, 8, -30]), 0.8], burn: 1.6 }), notch = Math.max(0, (t - START) / 0.17), step = Math.floor(notch) + smooth(0.2, 0.8, notch % 1), out = (i) => { const a = ANGLES[i]; return [Math.cos(a) * 0.17, Math.sin(a) * 0.17, -1]; };
    she(things, fx, o(t), m.at, { aim: [0, 1, 2].map(out), turn: [step, step, step], spent: [0, 1, 2].flatMap((i) => [0, 1, 2, 3].map((c) => `${i}.${(Math.floor(notch) + c + 4) % 8}`)) }, 0.9);
    for (let i = 0; i < 3; i++) for (let q = 0; q < 40; q++) { const s = START + q * 0.17, age = t - s; if (age < 0) break; const b = o(s), g = of(FIGHT, b, muzzleOf(i, out(i))), a = ANGLES[i], side = outOf(b, [Math.cos(a), Math.sin(a), 0]), fwd = outOf(b, [0, 0, -1]); if (age < 0.14) { const f = 1 - age / 0.14; put(fx, 'glow', [g, 80 * f, RUST, f], [g, 26, 0xffffff, f]); put(fx, 'flame', [g, fwd, 20, 120, RUST, f]); }
      for (const [j, wide] of FAN.entries()) { const d = unit(add(fwd, side, wide - 0.13)), p = add(g, d, age * SPEED); if (p[2] > 190) continue; rocketAt(things, fx, p, d, age * 6 + j, 0.75); put(fx, 'line', [add(p, d, -50), add(p, d, -50 - Math.min(120, age * SPEED * 0.6)), 1.5, 0xffb070, 0.45]); } }
    guns(fx, path, (s) => of(FIGHT, o(s), [-25, 16, -20]), t, [4.4, 6.4]); for (let i = 0; i < 5; i++) burst(fx, add(of(FIGHT, o(t), [-25, 18, -16]), any(i, 5), 34), t - HITS - i * 0.1, 90, i);
    const eye = [mix(AXIS[0], m.at[0], 0.9), mix(AXIS[1], m.at[1], 0.9) + 7, 66 + m.at[2]]; dust(fx, t, eye, [0, 0, 120]); return { eye, look: [mix(AXIS[0], m.at[0], 0.5), mix(AXIS[1], m.at[1], 0.55), -500] };
  };
}

// 8. fire drums: tipped out after you, then caught in the yard
{
  const o = (t) => { const u = smooth(0.1, 0.9, t) - 0.35 * smooth(1.5, 3, t); return { at: [60, 150, -720], yaw: Math.PI - 0.45, pitch: mix(-0.25, -1.05, u), roll: mix(0.05, 0.25, u) }; }, LET = 0.75, LIT = 2.75, YOU = [-20, -20, 60];
  const flies = (i, t) => { const s = LET + 0.5 * hash(i, 21) + 0.02 * Math.floor(i / 8), p = of(FIGHT, o(Math.min(t, s)), drumAt(i)); if (t < s) return p; const goal = add(YOU, [(hash(i, 22) - 0.5) * 560, (hash(i, 23) - 0.5) * 330, 120 * hash(i, 24)]); return add(p, unit(sub(goal, p)), (t - s) * (330 + 190 * hash(i, 25))); };
  const FIRST = [...Array(DRUMS).keys()].reduce((a, b) => (dist(flies(b, LIT), [-10, 20, -190]) < dist(flies(a, LIT), [-10, 20, -190]) ? b : a), 0), c0 = flies(FIRST, LIT), goesAt = Array.from({ length: DRUMS }, (_, i) => LIT + 0.0044 * dist(flies(i, LIT), c0) + 0.06 * hash(i, 31)), path = way([[0, [-60, -40, 40]], [1, [20, 0, 50]], [2, [-20, -10, 80]], [2.8, [-10, 0, 90]], [3.3, [-120, 60, 120]], [4, [-330, 150, 130]], [5, [-600, 260, 60]]]);
  /** Drum `i` going up: every third by the game's own explosion, the rest a gout of fire and sparks, for a hundred flashes at once are only white. */
  const goes = (fx, p, age, size, i) => { if (i % 3 === 0) return burst(fx, p, age, size); if (age > 0.8) return; const f = 1 - age / 0.8, grow = 1 - f ** 3; put(fx, 'glow', [p, size * (0.4 + 0.5 * grow), HOT, 0.75 * f]); if (age < 0.1) put(fx, 'glow', [p, size * 0.5, 0xffe0a0, 0.9]); for (let j = 0; j < 12; j++) put(fx, 'ember', [add(p, any(j, i), size * (0.4 + 1.6 * hash(j, i)) * grow), 2.2 * f, j % 3 ? HOT : 0xffe0b0, 3 * f]); for (let j = 0; j < 3; j++) put(fx, 'smoke', [add(p, any(j, i + 3), size * 0.4 * grow), size * (0.2 + 0.4 * grow), 0x3a302c, 0.6 * f, i + j]); };
  HEARD.tipped = [[0, 'come'], [0.6, 'tip'], ...every(0.9, 2.4, 0.13, 'clang'), ...every(2.4, 2.75, 0.11, 'mine'), ...[0, 0.12, 0.25, 0.36, 0.5, 0.62, 0.75, 0.9, 1.05, 1.2].map((s, i) => [LIT + s, i % 3 ? 'burst' : 'break']), [2.95, 'boost']];
  SCENES.tipped = (t, things, fx) => {
    const m = me(things, fx, path, t, { aim: [c0, t < 2.9 ? 0.9 : 0], burn: t > 2.9 ? 2.6 : 1.2 }), out = t > LET - 0.3; she(things, fx, o(t), YOU, { yard: out ? 'none' : 'drums' });
    if (out) for (let i = 0; i < DRUMS; i++) { const p = flies(i, t), k = t - goesAt[i]; if (k < 0) { things.push({ model: 'a fuel drum', at: p, yaw: hash(i, 5) * 6, pitch: (hash(i, 6) - 0.5) * 8 * Math.max(0, t - 1), roll: (hash(i, 7) - 0.5) * 9 * Math.max(0, t - 1), scale: 1.05 }); if (k > -0.12) put(fx, 'glow', [p, 26, HOT, 1]); } else goes(fx, flies(i, goesAt[i]), k, 46 + 34 * hash(i, 8), i); }
    guns(fx, path, (s) => flies(FIRST, s), t, [2.4, LIT - 0.02], { gap: 0.09 }); const v = seat(m.at, [m.at[0] * 0.4 + 14, 50 + m.at[1] * 0.3, -300], { k: mix(0.88, 0.66, smooth(3, 4, t)) }); dust(fx, t, v.eye, [0, 0, 50]); return v;
  };
  const o2 = (t) => ({ at: [40, -20, -560], yaw: Math.PI - 0.62, pitch: -0.72 + 0.02 * t, roll: 0.16 - 0.1 * smooth(0.8, 2.6, t) }), B0 = 0.45, seq = Array.from({ length: DRUMS }, (_, i) => B0 + 0.0062 * dist(drumAt(i).map((v) => v * 7), drumAt(20).map((v) => v * 7)) * 0.42), TORN = 1.25, dive = way([[0, [-150, 70, 140]], [0.6, [-104, 64, 80]], [1.1, [-126, 82, 90]], [2, [-176, 110, 96]], [3.2, [-250, 150, 90]]]);
  HEARD.gutted = [...every(0, 0.5, 0.1, 'mine'), ...[0, 0.1, 0.2, 0.32, 0.45, 0.6].map((s, i) => [B0 + s, i % 2 ? 'burst' : 'break']), [TORN, 'break'], [TORN + 0.2, 'tear'], [1, 'boost']];
  SCENES.gutted = (t, things, fx) => {
    const b = o2(t), k = Math.max(0, t - TORN), f = clamp((t - B0) / 0.6); me(things, fx, dive, t, { aim: [of(FIGHT, b, drumAt(20)), t < 0.8 ? 1 : 0], burn: 2 }); she(things, fx, b, [-300, 100, 0], { yard: t < B0 + 0.35 ? 'drums' : 'none', dark: t > B0 + 0.3 ? ['l0', 'l1', 'l2', 'l3'] : [], off: k ? { at: [-10 * k - 9 * k * k, 3 * k, -3 * k], roll: 0.2 * k * k + 0.14 * k, yaw: -0.05 * k, pitch: 0.03 * k } : null });
    guns(fx, dive, () => of(FIGHT, b, drumAt(20)), t, [-0.3, 0.45]); for (let i = 0; i < DRUMS; i += 2) burst(fx, of(FIGHT, b, add(drumAt(i), [0, 3, 0])), t - seq[i], 60 + 60 * hash(i, 3)); if (f > 0) { put(fx, 'glow', [of(FIGHT, b, [0, 6, 10]), 420 * f, HOT, 0.5 * f * (1 - smooth(1.6, 3, t))]); blaze(fx, (i) => of(FIGHT, b, [-12 + 24 * hash(i, 1), -6, -14 + 5.5 * i]), 11, t, outOf(b, [0, 1, 0.2]), f, 1.7); }
    for (let i = 0; i < 9; i++) burst(fx, of(FIGHT, b, [-17, -4 + 8 * hash(i, 1), -40 + 11 * i]), t - TORN + 0.2 - 0.05 * i, 130, i, RUST, 1.1); if (k) for (let i = 0; i < 26; i++) things.push({ model: i % 4 ? `scrap ${i % 3}` : `hull sheet ${i % 4}`, at: add(of(FIGHT, b, [-18, 0, -44 + 3.6 * i]), add(any(i, 4), outOf(b, [-0.8, 0.6, 0])), 150 * k * (0.4 + hash(i, 6))), yaw: i + t * 2, pitch: i * 2 + t * 3, scale: i % 4 ? 1.5 : 0.6 });
    return { eye: [-60 - 14 * t, 60, 230 + 12 * t], look: [0, 0, -300] };
  };
}

// 9. the scrap storm: it gathers, it turns, it is flung out
{
  const o = (t) => ({ at: [30, 20, -1010], yaw: Math.PI - 0.8 + 0.04 * t, pitch: -0.26, roll: -0.22 + 0.05 * Math.sin(t * 1.4) }), TURNS = 0.62, turn = (t) => -2.75 + TURNS * t, path = way([[0, [-120, -10, 20]], [1.2, [-20, 40, 10]], [2.4, [90, -10, 0]], [3.4, [10, 10, -40]], [4.4, [-20, 20, -90]], [5.4, [-30, 20, -130]]]);
  const from = (i) => add(o(0).at, unit(add(shellWay(i), any(i, 11), 0.5)), 1000 + 900 * hash(i, 12)), GATE = 3.45;
  HEARD.gathers = [[0, 'pull'], [1.2, 'pull'], ...every(0.9, 2.3, 0.11, 'clang'), ...every(1.9, 4.5, 0.12, 'mine'), ...every(2.3, 3.4, 0.24, 'clang'), [3.9, 'burst'], [4.2, 'burst'], [4.4, 'burst']];
  SCENES.gathers = (t, things, fx) => {
    const b = o(t), pull = smooth(0, 0.6, t), m = me(things, fx, path, t, { aim: [b.at, 0.9], burn: 1.3 }); she(things, fx, b, m.at, { gone: true, yard: 'none', lift: 1, pull: 0.3 + 0.7 * pull }); draws(fx, b, t, pull * (1 - 0.5 * smooth(1.6, 2.4, t))); inside(fx, b, smooth(1, 2.2, t)); blaze(fx, (i) => of(FIGHT, b, [-17, -4, -34 + 15 * i]), 5, t, [0, 1, 0.1], 0.8);
    for (const i of kept) { const u = smooth(0, 1, (t - 0.9 * hash(i, 13)) / 1.35), p1 = shellAt(i, b.at, turn(t)), p = lerp3(V(sub(from(i), b.at)).applyAxisAngle(new THREE.Vector3(0, 1, 0), TURNS * t - 0.9 * (1 - u)).toArray().map((v, c) => v + b.at[c]), p1, u * u); if (dist(p, m.at) > 190) plate(things, i, p, b.at, 0.5 * (1 - u)); }
    const thru = (s) => s > GATE, mark = (s) => (thru(s) ? of(FIGHT, o(s), [6, 4, -20]) : add(b.at, unit(sub(path(s), b.at)), 590)); guns(fx, path, mark, t, [1.9, 4.6], { spark: 2, speed: 1300 }); for (let i = 0; i < 5; i++) burst(fx, add(of(FIGHT, b, [6, 6, -20]), any(i, 5), 50), t - GATE - 0.7 - i * 0.18, 90, i);
    const v = seat(m.at, [16 + m.at[0] * 0.4, 20, -500]); dust(fx, t, v.eye, [0, 0, 60]); return v;
  };
  const FLING = 0.8, AGAIN = 3.7, slip = way([[0, [-30, 10, 40]], [FLING, [-20, 0, 60]], [1.25, [90, 60, 80]], [1.7, [-10, 120, 70]], [2.2, [-80, 40, 20]], [3.2, [-10, 40, -240]], [4.8, [60, 60, -420]]]);
  HEARD.flung = [[0, 'pull'], [0.35, 'line'], [FLING, 'scrap'], [FLING + 0.1, 'break'], [1, 'boost'], [1.4, 'clang'], [1.7, 'clang'], ...every(2.3, 4.4, 0.11, 'mine'), [2.8, 'burst'], [3.2, 'burst'], [3.6, 'break'], [AGAIN, 'pull']];
  SCENES.flung = (t, things, fx) => {
    const T = t + 4.6, b = o(T), age = t - FLING, bare = age > 0, again = smooth(AGAIN, AGAIN + 0.5, t), pull = bare ? again : 1 + 0.6 * smooth(0.2, FLING, t); const m = me(things, fx, slip, t, { aim: [b.at, t < 0.9 || t > 2.1 ? 0.9 : 0.3], burn: t > 0.9 && t < 3.4 ? 2.4 : 1.2 }); she(things, fx, b, m.at, { gone: true, yard: 'none', lift: 1, pull, charge: 0.1 }); if (pull > 0.05) draws(fx, b, t, pull); if (!bare) inside(fx, b, 1 + t);
    blaze(fx, (i) => of(FIGHT, b, [-17, -4, -34 + 15 * i]), 5, t, [0, 1, 0.1], 0.8); if (bare && !again) blaze(fx, (i) => of(FIGHT, b, magnetAt(i)), 2, t, [0, 1, 0], 0.7);
    if (bare && age < 0.7) { const f = 1 - age / 0.7; put(fx, 'glow', [b.at, 300 + 700 * age, PULL, 0.9 * f], [b.at, 200 * f, 0xffffff, f]); }
    for (const i of kept) { const tight = 1 - 0.13 * smooth(0.1, FLING, t), shake = bare ? 0 : 9 * smooth(0.3, FLING, t), p0 = shellAt(i, b.at, turn(Math.min(T, 4.6 + FLING)), tight), d = unit(sub(p0, b.at)), far = bare ? age * (560 + 460 * hash(i, 14)) - 330 * hash(i, 15) * again * (t - AGAIN) : 0, p = add(add(p0, d, far), [0, 1, 2].map((c) => shake * Math.sin(t * 70 + i + c * 2))); if (dist(p, m.at) < 60 || far > 2600) continue;
      plate(things, i, p, b.at, Math.max(0, age)); if (bare && age < 1) put(fx, 'line', [add(p, d, -30), add(p, d, -120), 2, PULL, 0.6 * (1 - age)]); }
    guns(fx, slip, () => of(FIGHT, b, [4, 6, 0]), t, [2.3, 4.4], { spark: 1.6 }); for (let i = 0; i < 8; i++) burst(fx, add(of(FIGHT, b, [2, 6, -20 + 6 * i]), any(i, 5), 40), t - 2.7 - i * 0.2, 100, i);
    const v = seat(m.at, [18 + m.at[0] * 0.4, 18, -700]); dust(fx, t, v.eye, [0, 0, 80]); return v;
  };
}

// The gang's best, standing still, you beside it: for the sheet.
SCENES.best = (t, things, fx) => { const m = { model: 'an elite', at: [0, 0, 0], yaw: Math.PI - 0.72, pitch: -0.16, roll: 0.1 }; things.push(m); engines(fx, m, 1); me(things, fx, () => [66, -34, 40], t, { aim: [[-40, 60, -300], 1], burn: 0.6 }); return { eye: [0, 26, 142], look: [4, 0, 0] }; };
