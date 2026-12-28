// The Gate's sixteen attacks, each a scene: what stands where at second `t`, in the world's units (see scenes.js). In each a
// part of it lights first (the warning), then the thing comes, and a ship flies the way out.
import * as THREE from 'three';
import { TAU, clamp, ease, hash, mix } from './blocks.js';
import { COLD, RUST, add, burst, lerp, put, shots, sub, unit } from './fx.js';
import { HOLDS, N, PETALS, R, bowPoint, hornAt, hornRest, hornTurn, mouthOf, on as ringPoint, shipGun } from './gate.js';
import { LIME, RED, arcAt, arcLight, flicker, gate, heading, heart, lit, mine, ofArc, on, shotOf, yours } from './scenes.js';

const FIRE = 0xff6a26, BLOOD = 0xff3a22, GOLD = 0xffa840, JADE = 0x62e63c, ICE = 0x58a8ff, STEP = TAU / N;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)), ring = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
/** 0 before `from`, 1 for `long`, 0 again, eased over `soft`. */
const during = (t, from, long, soft = 0.3) => ease((t - from) / soft) * (1 - ease((t - from - long) / soft));
/** A smooth way through `points` ([second, place]). */
export const way = (points) => (t) => {
  const n = points.length, i = Math.max(0, Math.min(n - 2, points.findLastIndex(([s]) => s <= t))), at = (j) => points[clamp(j, 0, n - 1)], [t0, a] = at(i), [t1, b] = at(i + 1), h = t1 - t0, u = (t - t0) / h;
  const slope = (j) => { const [s0, p] = at(j - 1), [s1, q] = at(j + 1); return sub(q, p).map((v) => v / (s1 - s0)); }, m0 = slope(i), m1 = slope(i + 1);
  if (u < 0) return a.map((v, c) => v + m0[c] * h * u); if (u > 1) return b.map((v, c) => v + m1[c] * h * (u - 1));
  const u2 = u * u, u3 = u2 * u; return a.map((v, c) => v * (2 * u3 - 3 * u2 + 1) + m0[c] * h * (u3 - 2 * u2 + u) + b[c] * (3 * u2 - 2 * u3) + m1[c] * h * (u3 - u2));
};
/** A ship on `path` at `t`, leaning into its turns. */
export const flown = (path, t) => { const p = path(t), a = sub(p, path(t - 0.1)), b = sub(path(t + 0.1), p), d = unit(add(a, b)), pull = sub(b, a).map((v) => v / 0.01), l = Math.hypot(d[2], d[0]) || 1, side = (pull[0] * -d[2] + pull[2] * d[0]) / l; return yours(p, d, clamp(-side / 160, -1.25, 1.25)); };
/** You on `path`, your engine lit and the dust you go through. */
export function pilot(things, fx, path, t, k = 0.6) {
  const me = flown(path, t); things.push(me); lit(fx, me, COLD, k);
  for (let i = 0; i < 170; i++) put(fx, 'ember', [me.at.map((v, c) => v + ((((hash(i, c + 40) * 700 - v) % 700) + 700) % 700) - 350), 0.5 + hash(i, 44) * 0.6, 0x9fb4d8, 0.55]);
  return me;
}
/** A squadmate on `path`. */
const mate = (things, fx, path, t, k = 1.4) => { const m = flown(path, t); things.push(m); lit(fx, m, COLD, k); return m; };
/** The eye behind the ship on `path`, both turned `w` of the way from its nose to `to`: the ship stays in the middle, low. */
export function chase(path, t, { far = 38, up = 10.5, side = 0, to = null, w = 0.5, lean = 0.3, shake = 0 }) {
  const p = path(t), d = unit(sub(path(t + 0.05), path(t - 0.4))), l = Math.hypot(d[0], d[2]) || 1, right = [-d[2] / l, 0, d[0] / l], jolt = [0, 1, 2].map((c) => shake * Math.sin(t * (47 + c * 13) + c) * Math.sin(t * 23 + c * 2));
  const gaze = to ? unit(lerp(d, unit(sub(to, p)), w)) : d, eye = add(add(add(add(p, gaze, -far), right, side), [0, up, 0]), jolt), roll = flown(path, t).roll * lean;
  return { eye, look: add(add(eye, gaze, 500), jolt, 2), up: add([0, 1, 0], right, -roll) };
}
/** A round sheet of fire in the ring's plane at `o`, from `r0` to `r1`, open over `gap` ([from, to] angles) if given. */
function disc(fx, o, r0, r1, z, { gap = null, hex = FIRE, k = 1, grain = 1.3, cells = 22, salt = 0, heat = () => 1, t = 0 }) {
  const [from, to] = gap ? [gap[1], gap[0] + TAU] : [0, TAU];
  put(fx, 'fire', { hex, k, grain, salt, cells, rows: range(12, (q) => { const u = q / 11; return range(gap ? 97 : 73, (i, n = gap ? 96 : 72) => { const a = from + ((to - from) * i) / n, w = mix(r0, r1, u) * (1 + 0.05 * u * Math.sin(a * 9 + t * 5) + 0.03 * u * Math.sin(a * 23 - t * 8)), lip = gap ? Math.max(clamp(1 - (i * (to - from) * w) / n / 26), clamp(1 - ((n - i) * (to - from) * w) / n / 26)) : 0; return [...on(o, ring(w, a, z)), (q === 11 ? 0 : 1) * heat(u, a) + 1.1 * lip * (q < 11 ? 1 : 0)]; }); }) });
}
/** Fire on the face of the ring between its hole and its rim. */
const ablaze = (fx, o, t, k, hex = FIRE) => { if (k > 0) for (const [z, salt] of [[-235, 0], [-275, 3]]) disc(fx, o, 285, 285 + 480 * k, z, { hex, k: 0.75 * k, salt, t, grain: 1.1, heat: (u) => 1.15 * (1 - u) ** 0.8 }); };
/** A ribbon of fire along the places `was(age)` was, `long` seconds back, `wide` to each side by `across` (or what that is, `across(age, p)`). */
const trail = (fx, was, long, wide, across, hex, k = 1, n = 22, salt = 0) => put(fx, 'fire', { hex, k, grain: wide / 70, salt, rows: range(n, (i) => { const age = (i / (n - 1)) * long, p = was(age), w = wide * (0.35 + 0.65 * (i / n)); const side = typeof across === 'function' ? across(age, p) : across; return [-1, -0.4, 0, 0.4, 1].map((e) => [...add(p, side, e * w), (1 - i / (n - 1)) ** 1.2 * [0, 0.9, 1.5, 0.9, 0][Math.round((e + 1) * 2) === 1 ? 1 : e === 0 ? 2 : Math.abs(e) === 1 ? 0 : 3]]); }) });
/** Where the point of arc `i` is, at `o` in state `s`. */
const tip = (o, s, i) => ofArc(o, s, i, bowPoint(i, s));

/** Three crossed ways: along `d`, as near `up` as can be, and the third. */
const frame = (d, up) => { const X = new THREE.Vector3(...d).normalize(), Y = new THREE.Vector3(...up).addScaledVector(X, -X.dot(V.fromArray(up))).normalize(); return new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y)); };
const V = new THREE.Vector3(), BOW = [0.68, 0.73, 0], DECK = [0.62, -0.58, -0.52];
// ---- The barrel: hollow, then filled ----
/** The hollow fire comes at `from` and is shut off at `shut`; the hole takes light at `fills`, its fire comes at `fire`, `wide` from its middle, and is over at `ends`. */
const BARREL = { from: 1.2, shut: 3.5, fills: 3.3, fire: 5.3, ends: 7.1, wide: 190 };
/** The middle of the barrel, `z` along, at second `q`: it sways as it stands. */
const barrelMid = (z, q) => { const v = clamp((z + 1450) / 2300); return [150 * v * Math.sin(q * 0.8 + v * 2), 110 * v * Math.cos(q * 0.65 + v * 1.7), z]; };
const BARREL_Z = (q) => 560 - 270 * Math.min(q, 2.6) - 110 * Math.max(0, q - 2.6), OFF = way([[0, [30, 30, 0]], [1.6, [-20, -30, 0]], [2.9, [26, 20, 0]], [3.6, [-10, 12, 0]], [4.5, [-138, 48, 0]], [5.5, [-288, 92, 0]], [6.3, [-396, 124, 0]], [7.8, [-520, 160, 0]]]);
/** You: up the middle of the hollow one, then out to the side before the middle burns. */
const INSIDE = (q) => add(barrelMid(BARREL_Z(q), q), OFF(q));
// ---- The cuts: three horns, three slashes ----
/** Its slashes: the arc whose horn it is, when it swings (after 0.95 s of winding back), the way it goes across your sky, and who for. */
const CUTS = [{ arc: 1, at: 1.15, across: [0.84, -0.54, 0], whom: (q) => WEAVE(q) }, { arc: 3, at: 2.1, across: [-0.86, -0.5, 0], whom: (q) => lerp(WEAVE(q), WING[0](q), 0.4) }, { arc: 5, at: 3.05, across: [0.2, -0.98, 0], whom: (q) => WEAVE(q) }];
const SWING = 0.55, BACK = -1.95, THROUGH = 1.75, BURNS = 2.4;
/** You between them, and your two squadmates. */
const WEAVE = way([[0, [-40, -10, 400]], [1, [-10, 0, 312]], [1.6, [60, 84, 262]], [2, [92, 92, 232]], [2.6, [190, -10, 184]], [3, [214, -20, 152]], [3.4, [306, 0, 116]], [3.9, [400, 50, 60]], [4.6, [560, 110, -50]], [6.4, [1120, 170, -470]]]);
const WING = [way([[0, [130, -46, 330]], [1.1, [150, -46, 262]], [1.7, [240, 40, 220]], [2.3, [310, 60, 180]], [2.9, [450, -30, 120]], [6.4, [1100, -60, -300]]]), way([[0, [-170, 30, 330]], [1.1, [-190, 0, 262]], [1.7, [-300, -100, 220]], [2.3, [-330, -140, 180]], [3, [-270, -300, 130]], [6.4, [-300, -900, -200]]])];
/** The whole of it at second `q`: it turns its edge to you, rolls the next horn up between two slashes, and throws its weight after each. */
const turning = (q) => { const u = ease(q / 1.05), at = CUTS.reduce((p, c) => add(p, c.across, 46 * (during(q, c.at + 0.1, 0.25, 0.3)) - 34 * during(q, c.at - 0.6, 0.45, 0.35)), [0, -10, -950 - 75 * Math.max(0, q - 0.9)]); return { at, yaw: Math.PI + mix(0.55, 1.4, u), pitch: 0, roll: CUTS.reduce((r, c) => r + 0.07 * Math.sign(c.across[0]) * (during(q, c.at - 0.6, 0.45, 0.35) - during(q, c.at + 0.1, 0.25, 0.3)), 0) }; };
const rolled = (q) => ({ spin: -0.36 - 2 * STEP * (CUTS.slice(1).reduce((sum, c) => sum + ease((q - c.at + 0.75) / 0.8), 0) + 0.12 * (1 - ease(q / 1.1)) * -1), wake: 1, door: 1, unfold: 0.36 });
const rootOf = (c, q) => ofArc(turning(q), rolled(q), c.arc, hornAt(c.arc, rolled(q), 0));
/** The way a horn points `a` round its slash (0: straight at whom it is for) and the way it moves there. It swings a dished way, not a flat one. */
const DISH = 0.3, slash = (c) => (c.plane ??= (() => { const d = unit(sub(c.whom(c.at - 0.3), rootOf(c, c.at))), m = unit(add(c.across, d, -c.across.reduce((sum, v, i) => sum + v * d[i], 0))), n = new THREE.Vector3(...d).cross(V.fromArray(m)).toArray(), C = Math.cos(DISH), S = Math.sin(DISH); return { e: add(d.map((v) => v * C), n, -S), m, n: add(n.map((v) => v * C), d, S) }; })());
const arm = (c, a) => { const { e, m, n } = slash(c), C = Math.cos(DISH); return add(add(e.map((v) => v * C * Math.cos(a)), m, C * Math.sin(a)), n, Math.sin(DISH)); };
/** Arc `c.arc`'s horn at `q`: wound back, held a breath, then through, its point dragged behind it and whipping past at the end, and slowly home to its place. */
function lashed(c, q) {
  const v = (q - c.at) / SWING, wind = ease((v * SWING + 0.95) / 0.8), after = Math.max(0, v - 1) * SWING, home = ease((after - 0.35) / 0.75), rest = hornRest(c.arc, rolled(q)), held = wind * (1 - home);
  if (held <= 0) return { turn: rest };
  const a = mix(BACK, THROUGH, ease(v)) - 0.16 * ease((v * SWING + 0.3) / 0.3) * (1 - clamp(v * 3)) + 0.22 * Math.sin(after * 9) * Math.exp(-after * 5), way = arm(c, a), { m, e } = slash(c), along = add(m.map((x) => x * Math.cos(a)), e, -Math.sin(a)), o = turning(q);
  const flat = unit(add(along, way, -along.reduce((sum, x, i) => sum + x * way[i], 0))), inRing = (p) => V.fromArray(p).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(o.pitch, o.yaw, o.roll, 'YXZ')).invert()).toArray();
  const turn = new THREE.Quaternion(...rest).slerp(new THREE.Quaternion(...hornTurn(c.arc, rolled(q), inRing(way), inRing(flat.map((x) => -x)))), held), drag = v <= 0 ? 0.35 * ease((v * SWING + 0.3) / 0.3) : v < 1 ? mix(0.35, 0, v) - Math.sin(v * TAU) * (v < 0.5 ? 1.05 : 0.85) : 0.55 * Math.sin(after * 11) * Math.exp(-after * 4.5);
  return { turn: turn.toArray(), claw: mix(1, 0.62 + 0.75 * drag, held), whip: 1.15 * drag * held, lean: 0.2 * held * Math.sin(Math.PI * clamp(v)), reach: 1 + held * (0.06 + 0.14 * Math.sin(Math.PI * clamp(v))) };
}
const slashing = (q) => ({ ...rolled(q), lash: Object.fromEntries(CUTS.map((c) => [c.arc, lashed(c, q)])) });
/** Where the place `along` a slashing horn is at second `q`; past its point, on the fire that streams off it. */
const edgeAt = (c, q, along) => { const o = turning(q), s = { ...rolled(q), lash: { [c.arc]: lashed(c, q) } }, p = (x) => ofArc(o, s, c.arc, hornAt(c.arc, s, x)); return along <= 66 ? p(along) : add(p(66), unit(sub(p(66), p(30))), (along - 66) * 10); };
/** What a horn has cut: a sheet of fire where its edge has passed, white at first, which stays where it is until it burns out from where the cut began. */
const SCARS = 44, ACROSS = [36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 68, 70, 73], swept = (c) => (c.swept ??= range(SCARS, (i) => { const q = c.at + SWING * mix(0.1, 0.97, i / (SCARS - 1)); return { q, row: ACROSS.map((x) => edgeAt(c, q, x)) }; }));
function scar(fx, c, t, salt) {
  const cut = swept(c).filter(({ q }) => q <= t); if (cut.length < 2) return; const { n } = slash(c), last = cut.length - 1;
  const left = (q) => { const age = t - q; return (1 - ease((age - BURNS + 0.5) / 0.6)) * (0.62 + 0.4 * Math.exp(-age * 9)); }, cool = new THREE.Color(GOLD).lerp(new THREE.Color(BLOOD), ease((t - c.at - 0.3) / 1.1)).getHex(); // gold, then red, so the newest is told from the oldest
  for (const [lift, k, more] of [[0, 0.9, 0], [16, 0.4, 4]]) put(fx, 'fire', { hex: cool, k, grain: 1.25, salt: salt * 3 + more, rows: cut.map(({ q, row }, i) => row.map((p, j) => [...add(p, n, lift), left(q) * [0, 1.25, 0.95, 0.6, 0.46, 0.42, 0.42, 0.46, 0.55, 0.8, 1.5, 2.1, 1.1, 0][j] * clamp(i / 5) * (i === last && t < c.at + SWING ? 1.5 : 1)])) });
  for (let i = 0; i < 150; i++) { const { q, row } = cut[Math.floor(hash(i, salt) * cut.length)], age = t - q, p = row[5 + Math.floor(hash(i, salt + 4) * 8)]; put(fx, 'ember', [add(p, [hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5], 90 * age), 2.4 + 3 * hash(i, 6), GOLD, 2.2 * Math.min(1, left(q)) * (0.4 + 0.6 * Math.sin(t * 9 + i) ** 2)]); }
}
/** Every attack: `(t) => { eye, look, up }`, what stands in it put in `things`, what burns in `fx`. */
export const ATTACKS = {
  // ---- 1. Asleep ----
  wall(t, things, fx) { // its whole face lets go one wall of fire as wide as itself; the slice before its one sleeping arc is open, and turns
    const o = { at: [0, 30, -1500 + 25 * t], yaw: Math.PI, pitch: 0 }, spin = (s) => 0.2 + 0.3 * s, s = { spin: spin(t), guns: 0 }, go = 1.7, z = 230 + 427 * Math.max(0, t - go), open = spin(t) + STEP - 0.12, warn = clamp(t / 1.5) * (t < go ? 1 : Math.exp(-(t - go) * 1.5));
    gate(things, fx, o, s, { t, light: 0.4 + 1.2 * warn, burn: 0.35, heart: 0.3 + 2 * warn });
    for (let i = 0; i < N; i++) if (i !== 1) for (const [d, r] of [[-22, 44], [0, 34], [20, 44], [0, 22], [-14, 32], [14, 32]]) put(fx, 'glow', [ofArc(o, s, i, arcAt([d, r, -24])), 130 * warn, FIRE, 1.1 * warn * clamp(t * 1.4 - (44 - r) / 40)]);
    if (t > go) { const u = clamp((t - go) * 1.6), w = { ...o, at: add(o.at, [0, 0, z]) }, gap = [open - 0.27, open + 0.27]; for (const [back, k, salt] of [[0, 1, 0], [-50, 0.6, 2]]) disc(fx, w, 20, mix(520, 830, u), back, { gap, k, salt, t, grain: 1.5, heat: (v) => 0.8 + 0.35 * v }); for (let i = 0; i < 260; i++) { const a = hash(i, 2) * TAU, r = 820 * Math.sqrt(hash(i, 3)); if (Math.abs(((a - open + Math.PI * 9) % TAU) - Math.PI) < 0.3) continue; put(fx, 'ember', [on(w, ring(r, a, 20 + 160 * hash(i, 4) * u)), 3 + 4 * hash(i, 5), GOLD, 2]); } }
    const path = way([[0, [-190, -90, 420]], [1.8, [-150, -60, 260]], [3.4, [120, 90, 110]], [4.5, [255, 215, 0]], [7, [260, 200, -330]]]); // the open slice comes round to where it meets you at 4.4 s
    pilot(things, fx, path, t); mate(things, fx, (s) => add(path(s - 0.15), [58, 26, 34]), t); mate(things, fx, way([[0, [420, -160, 300]], [3, [560, 420, 60]], [4.4, [780, 900, -20]], [7, [900, 1300, -200]]]), t, 2);
    if (t > 4.75) { const p = path(t); return { eye: add(p, [40, 26, -120]), look: add(lerp(p, on({ ...o, at: add(o.at, [0, 0, z]) }, [0, 0, 0]), 0.45), [0, 0, 200]) }; } // it goes on behind you, its slice still turning
    return chase(path, t, { far: 46, up: 12, to: o.at, w: 0.72, shake: 2.4 * Math.exp(-((t - 4.45) ** 2) * 9) });
  },
  pinwheel(t, things, fx) { // its engines swing out: six long arms of fire that turn with it, a wheel four times its size
    const turn = (s) => 0.4 * s + 0.36 * Math.max(0, s - 0.8) ** 1.35, s = { spin: turn(t) }, o = { at: [0, 0, -900], yaw: Math.PI + 0.25, pitch: 0.3 }, u = ease((t - 1.1) / 1.2), g = clamp(t / 1.1);
    gate(things, fx, o, s, { t, light: 0.5, burn: 0.4 + 1.1 * g, heart: 0.3, long: 300 });
    const arm = (i, r) => i * STEP + turn(t) + 0.62 - ((r - 560) / 1000) * 1.25;
    if (u > 0) for (let i = 0; i < N; i++) for (const flat of [true, false]) put(fx, 'fire', { hex: JADE, k: 1.05, grain: 0.9, salt: i + (flat ? 0 : 9), rows: range(34, (q) => { const v = q / 33, r = 545 + 1150 * v * u, a = arm(i, r), w = 80 + 210 * v, p = ring(r, a, 0), d = unit(sub(ring(r + 5, arm(i, r + 5), 0), p)); return [-1, -0.45, 0, 0.45, 1].map((e, j) => [...on(o, flat ? [p[0] - d[1] * e * w, p[1] + d[0] * e * w, 10] : [p[0], p[1], 10 + e * w * 0.8]), [0, 0.7, 1.35, 0.7, 0][j] * (1 - v) ** 0.45]); }) });
    const round = (q) => on(o, ring(860 + 25 * Math.sin(2 * q), turn(q) + 0.62 - 0.33 + 2.5 * STEP, -20)), far = way([[0, [160, -60, 1150]], [2, [120, -40, 800]], [4, [60, -40, 100]]]), path = (q) => lerp(far(q), round(q), ease((q - 2.1) / 1.4)); // in from afar, then midway between two arms, round with them
    pilot(things, fx, path, t, 0.8);
    return chase(path, t, { far: 50, up: 17, to: o.at, w: mix(0.95, 0.5, ease((t - 2.7) / 1.1)) });
  },
  lid(t, things, fx) { // it comes over you like a lid, and fire falls from its whole rim, all round you: out under the hem
    const o = { at: [0, 470 - 30 * t, -60 - 40 * t], yaw: Math.PI, pitch: -Math.PI / 2 + 0.06 }, s = { spin: 0.35 * t }, from = 1.2, h = 1300 * clamp((t - from) / 3.3) ** 1.15, g = clamp(t / from);
    gate(things, fx, o, s, { t, light: 1 + g, burn: 0.8, heart: 0.5 });
    for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; put(fx, 'glow', [on(o, ring(690, a, -120)), 90 * g, FIRE, 0.9 * g]); }
    if (h > 0) for (const [r, k, salt] of [[720, 1.15, 0], [760, 0.6, 4]]) put(fx, 'fire', { hex: FIRE, k, salt, cells: 52, rows: range(16, (q) => range(97, (i) => { const a = (i / 96) * TAU, v = q / 15, down = h * v * (1 + (0.05 * Math.sin(a * 11 + t * 3) + 0.03 * Math.sin(a * 29 - t * 7)) * v); return [...on(o, ring(r + 40 * v, a, -100 - down)), v === 1 ? 0 : 0.7 + 0.75 * clamp((v - 0.75) / 0.2)]; })) });
    if (h > 0) for (let i = 0; i < 260; i++) { const a = hash(i, 1) * TAU; put(fx, 'ember', [on(o, ring(730 + 50 * hash(i, 2), a, -100 - h * (0.8 + 0.3 * ((hash(i, 3) + t * 0.9) % 1)))), 3 + 4 * hash(i, 4), GOLD, 2.2]); }
    const path = way([[0, [60, 40, 380]], [1.6, [30, 30, 60]], [2.7, [-10, -200, -330]], [3.6, [-20, -690, -760]], [4.2, [-20, -730, -1100]], [5.2, [0, -640, -1500]]]);
    pilot(things, fx, path, t, 0.8); mate(things, fx, (q) => add(path(q - 0.22), [70, 26, 0]), t, 1.2);
    if (t > 4) { const p = path(t); return { eye: add(p, [70, -30, -170]), look: add(lerp(p, o.at, 0.62), [0, 60, 0]) }; } // the hem shuts behind you
    return chase(path, t, { far: 44, up: 9, to: [0, mix(330, -560, ease((t - 1.6) / 1.6)), -1500], w: 0.75, shake: 2.5 * Math.exp(-((t - 3.8) ** 2) * 5) });
  },
  // ---- 2. Awake ----
  barrel(t, things, fx) { // hollow first: fire stands out of the rim of its hole, and inside there is none; then filled: its eye takes light, and the middle burns
    const o = { at: [0, 0, -1700], yaw: Math.PI }, s = { spin: 0.3 + 0.3 * t, wake: 1, door: 1 }, { from, shut, fills, fire, ends } = BARREL, long = 2350, g = clamp(t / from) * (1 - ease((t - shut) / 0.4)), full = ease((t - fills) / (fire - fills - 0.25)) * (1 - ease((t - ends) / 0.4));
    gate(things, fx, o, s, { t, light: 1.1 }); for (let i = 0; i < N; i++) put(fx, 'glow', [ofArc(o, s, i, arcAt(mouthOf(i))), 90 * g, LIME, 1.4 * g]);
    if (t < from + 0.1) for (let q = 0; q < 12; q++) { const c = barrelMid(-1450 + 200 * q, t); for (let i = 0; i < 24; i++) put(fx, 'line', [add(c, ring(300, (i / 24) * TAU, 0)), add(c, ring(300, ((i + 1) / 24) * TAU, 0)), 1.4, LIME, 0.5 * g]); }
    const head = ease((t - from) / 0.8), tail = clamp((t - shut) / 0.75); // it goes out from the root, as it came
    if (head > 0 && tail < 1) for (const [r, k, salt] of [[300, 1, 0], [330, 0.4, 4]]) put(fx, 'fire', { hex: JADE, k: k * (t < 1.9 ? 0.8 : 0.62), grain: 3.2, cells: 20, salt, rows: range(40, (q) => { const v = mix(tail, head, q / 39), c = barrelMid(-1450 + long * v, t); return range(41, (i) => { const a = (i / 40) * TAU; return [...add(c, ring(r * (1 + 0.03 * Math.sin(a * 5 + q * 0.7 - t * 9)), a, 0)), (q === 39 ? 0 : tail ? clamp(q / 9) : 1) * (0.75 + 0.5 * Math.max(0, Math.sin(q * 0.55 - t * 15)))]; }); }) });
    if (full > 0) { // the hole fills with light, edge to edge, and spills over
      for (const z of [-90, -210]) disc(fx, o, 0, 150 * full + 40, z, { hex: z < -100 ? GOLD : FIRE, k: 1.5 * full, t, salt: z, grain: 0.8, heat: (u) => 1.5 - 0.6 * u });
      put(fx, 'glow', [on(o, [0, 0, -240]), 460 * full, FIRE, 1.1 * full * flicker(t)], [on(o, [0, 0, -240]), 190 * full, 0xffffff, 0.9 * full]);
      for (let i = 0; i < 90; i++) { const v = (hash(i, 2) + t * (0.5 + 0.4 * hash(i, 3))) % 1; put(fx, 'ember', [add(barrelMid(-1450 + 1500 * v, t), ring(150 * hash(i, 4), hash(i, 5) * TAU, 0)), 3 + 3 * hash(i, 6), GOLD, 2.4 * full * (1 - v)]); }
    }
    const out = clamp((t - fire) / 0.7), gone = clamp((t - ends) / 0.6), swell = mix(0.35, 1, ease((t - fire) / 0.7));
    if (out > 0 && gone < 1) for (const [share, hex, k, salt] of [[1, FIRE, 0.95, 0], [0.66, GOLD, 0.6, 5], [0.3, 0xffe0b0, 0.6, 9]]) put(fx, 'fire', { hex, k, grain: 2.6, cells: 9, salt, rows: range(56, (q) => { const v = mix(gone, out, q / 55), c = barrelMid(-1450 + long * v, t), lap = Math.max(0, 0.62 * Math.sin(v * 23 - t * 13) + 0.5 * Math.sin(v * 41.7 - t * 17 + 2) + 0.25 * Math.sin(v * 9.3 - t * 8)) ** 1.5, r = BARREL.wide * share * swell * mix(0.72, 1, clamp(v * 6)) * (0.86 + 0.24 * lap) * (out < 1 ? 1 + 0.5 * clamp((q - 48) / 6) * (1 - out) : 1); return range(41, (i) => { const a = (i / 40) * TAU; return [...add(c, ring(r * (1 + 0.09 * Math.sin(a * 3 + v * 16 - t * 6) + 0.05 * Math.sin(a * 7 - v * 40 + t * 9)), a, 0)), (q === 55 ? 0 : gone ? clamp(q / 13) : 1) * (0.72 + 0.55 * lap)]; }); }) }); // it comes in great rolls, one behind another, not as a beam
    if (out > 0 && gone < 1) for (let i = 0; i < 160; i++) { const v = mix(gone, out, (hash(i, 7) + t * 0.9) % 1), a = hash(i, 8) * TAU + v * 3; put(fx, 'ember', [add(barrelMid(-1450 + long * v, t), ring(BARREL.wide * swell * (1 + 0.5 * hash(i, 9)), a, 0)), 3 + 4 * hash(i, 10), GOLD, 2.2]); }
    const me = pilot(things, fx, INSIDE, t, t > 4.1 && t < 6.2 ? 1.5 : 0.8); if (t > 1.6 && t < 3.6) mine(fx, me, o.at, t, 1.8, 14);
    mate(things, fx, (q) => add(barrelMid(BARREL_Z(q) - 70, q), lerp([70, 50, 0], [560, 420, 0], ease((q - 3.9) / 2.3))), t, 1.5); mate(things, fx, way([[0, [900, 300, 700]], [6, [760, 420, -500]], [8, [700, 460, -800]]]), t, 2.4);
    return chase(INSIDE, t, { far: 50, up: 11, to: lerp(o.at, barrelMid(-1000, t), ease((t - 4.4) / 1)), w: mix(0.45, 0.94, ease((t - 3.4) / 0.8)), shake: 3.5 * during(t, fire + 0.2, ends - fire, 0.3) });
  },
  /** The same from the side. */
  barrelAside(t, things, fx) { ATTACKS.barrel(t, things, fx); put(fx, 'glow', [INSIDE(t), 42, 0xffffff, 0.9]); const u = ease(t / 8); return { eye: lerp([-1500, 430, 420], [-1420, 560, 260], u), look: [0, 0, -640] }; },
  door(t, things, fx) { // it comes over you with its face ablaze, and its door shuts as you go through
    const pass = 4.35, o = { at: [0, 0, mix(-2300, 120, clamp(t / pass)) + 420 * Math.max(0, t - pass)], yaw: Math.PI }, s = { spin: 0.2 + 0.4 * t, wake: 1, door: 1 - 0.62 * ease((t - 3.3) / 1.5) }, k = ease((t - 0.7) / 0.9);
    if (t > 4.6) s.door = Math.max(0, s.door - ease((t - 4.6) / 0.3));
    gate(things, fx, o, s, { t, light: 1.1, burn: 1.3 }); if (t < 5.6) ablaze(fx, o, t, k * (1 - ease((t - 5) / 0.6)));
    for (let i = 0; i < PETALS; i++) { const a = (i / PETALS) * TAU + s.spin; put(fx, 'glow', [on(o, ring(268, a, -40)), 110 * k, LIME, 1.4 * k * clamp((5.4 - t) / 0.4)]); }
    const path = way([[0, [130, 150, 560]], [1.6, [150, 60, 400]], [3.2, [20, -50, 230]], [4.35, [-30, -40, 60]], [5.2, [-20, 5, -330]], [7, [60, 60, -760]]]);
    pilot(things, fx, path, t, 1.4); mate(things, fx, way([[0, [420, 200, 360]], [2.4, [760, 560, 200]], [4.4, [1050, 980, 100]], [7, [900, 900, -500]]]), t, 2.4);
    if (t > 4.88) burst(fx, on(o, [0, 0, -30]), t - 4.88, 330, 3, JADE, 1.3);
    if (t < 4.75) return chase(path, t, { far: 44, up: 11, to: o.at, w: 0.6, lean: 0.5, shake: 3 * Math.exp(-((t - 4.5) ** 2) * 5) });
    const p = path(t); return { eye: add(p, [46, 20, -95]), look: add(lerp(p, o.at, 0.45), [0, 0, 0]) }; // behind it: the door slammed on your heels
  },
  oldwar(t, things, fx) { // its three swallowed warships still fight each other, across you
    const o = { at: [0, 20, -1150], yaw: Math.PI + 0.12, pitch: 0.1 }, s = { spin: 0.5 + 0.16 * t, wake: 1, door: 1, unfold: 0.25 }, ships = [0, 2, 4], gun = Object.fromEntries(ships.map((i) => [i, add(ofArc(o, s, i, shipGun(i, s)), unit(sub(on(o, [0, 0, -1]), o.at)), 150)]));
    gate(things, fx, o, s, { t, light: 1 });
    ships.forEach((i, n) => { for (const m of [1, 2]) { const j = ships[(n + m) % 3], a = gun[i], b = gun[j], d = unit(sub(b, a)), side = unit([d[1], -d[0], 0]), hex = shotOf(i) === RUST ? FIRE : ICE, at = 1.15 + 0.12 * n + 0.2 * m, far = Math.hypot(...sub(b, a)), off = m === 1 ? 26 : -26;
      const g = clamp(t / 0.6) * clamp((at + 0.4 - t) / 0.3); if (g > 0) { put(fx, 'glow', [a, 150 * g, hex, 1.6 * g]); put(fx, 'line', [a, b, 1.6, hex, 0.7 * g]); }
      for (let q = 0; q < 3; q++) shots(fx, add(a, side, off + (q - 1) * 24), add(b, side, off + (q - 1) * 24), t, { t0: at + q * 0.05, n: 30, gap: 0.125, speed: 1050, hex, wide: hex === FIRE ? 13 : 8, long: hex === FIRE ? 60 : 130, flash: 60, reach: far, k: 0.8 });
      for (let q = 0; q < 14; q++) burst(fx, add(b, [hash(q, i) * 120 - 60, hash(q, j) * 120 - 60, 0]), t - at - far / 1050 - q * 0.22, 95, q + i * 7, hex, 0.5); } });
    const path = way([[0, [-520, -330, 520]], [1.4, [-330, -200, 330]], [2.5, [-60, 30, 90]], [3.6, [110, 90, -130]], [5, [20, 30, -420]]]);
    const me = pilot(things, fx, path, t, 1.5); mine(fx, me, on(o, [0, 0, 200]), t, 1.8, 24); mate(things, fx, way([[0, [420, 300, 320]], [2.4, [180, 200, -160]], [5, [-120, -90, -620]]]), t, 1.8);
    return chase(path, t, { far: 50, up: 14, to: o.at, w: 0.7 });
  },
  slot(t, things, fx) { // the swallowed Hegemony ship's time fuses: a floor of bursts and a ceiling of them, and one slot between
    const o = { at: [0, 60, -1650 + 60 * t], yaw: Math.PI, pitch: 0.04 }, s = { spin: 0.35 + 0.3 * t, wake: 1, door: 1 }, from = 1.1, high = (q) => mix(230, 62, ease((q - from - 0.2) / 2.2)), tilt = (q) => 0.5 * Math.sin((q - 0.6) * 1.15), path = way([[0, [40, 20, 480]], [1.3, [0, 0, 300]], [2.6, [30, 0, 40]], [3.8, [-20, 0, -220]], [5, [0, 10, -520]]]);
    gate(things, fx, o, s, { t, light: 1.1 }); const gun = ofArc(o, s, 0, shipGun(0, s)), me = path(t), roll = tilt(t), across = [Math.cos(roll), Math.sin(roll), 0], upward = [-Math.sin(roll), Math.cos(roll), 0], g = clamp(t / 0.8);
    put(fx, 'glow', [gun, 170 * g, FIRE, 1.6 * g]);
    for (const e of [-1, 1]) for (let q = -4; q <= 4; q++) if (t < from + 0.5) put(fx, 'line', [add(add([0, 0, 420], across, q * 170), upward, e * high(t)), add(add([0, 0, -1300], across, q * 170), upward, e * high(t)), 1.1, FIRE, 0.65 * g * clamp((from + 0.5 - t) / 0.3)]);
    const lay = ease((t - from) / 0.7), slab = (e, off) => range(26, (q) => range(33, (i) => { const x = (i / 32) * 2 - 1, v = q / 25, z = -1500 + (me[2] + 1420) * v * lay, lift = high(t) + off + 16 * Math.sin(x * 9 + z * 0.012 + t * 3) + 330 * Math.abs(x) ** 3 * 0.25; return [...add(add([0, 0, z], across, x * 1150), upward, e * lift), (1 - x ** 8) * (q === 25 ? 0 : 1) * (0.95 + 0.25 * Math.sin(z * 0.02 + t * 11))]; }));
    if (lay > 0 && t < 4.6) for (const e of [-1, 1]) { const k = 1 - ease((t - 4.2) / 0.4); for (const [off, dim, salt] of [[0, 0.95, 0], [70, 0.6, 3], [150, 0.4, 7]]) put(fx, 'fire', { hex: salt ? BLOOD : FIRE, k: dim * k, grain: 1.7, salt: salt + e, rows: slab(e, off) }); for (let q = 0; q < 5; q++) { const to = add(add([0, 0, -500 - 160 * q], across, (q - 2) * 260), upward, e * (high(t) + 40)); shots(fx, gun, to, t, { t0: from - 0.35 + q * 0.09, n: 22, gap: 0.16, speed: 1700, hex: FIRE, wide: 7, long: 90, flash: 90, reach: Math.hypot(...sub(to, gun)), k: 1 }); } }
    for (let i = 0; i < 110; i++) { // the shells going off in them: each a place in the slot's own frame, over again
      const long = 0.62, start = from + hash(i, 1) * 0.55, n = Math.floor((t - start) / long), age = t - start - n * long; if (n < 0 || t > 4.5) continue;
      const e = i % 2 ? 1 : -1, x = (hash(i, n + 20) * 2 - 1) * 900, z = me[2] - 60 - 1100 * hash(i, n + 50) ** 0.8, size = 62 + 46 * hash(i, n), lift = high(t) + size * 0.55 + 20 * hash(i, n + 8), at = add(add([me[0] * 0, 0, z], across, x), upward, e * lift), v = age / long;
      put(fx, 'glow', [at, size * (0.5 + 0.8 * v), i % 5 ? FIRE : GOLD, 0.9 * (1 - v) ** 1.3], [at, size * 0.26, 0xfff0d0, 1.8 * Math.max(0, 1 - v * 2.6)]); put(fx, 'smoke', [add(at, upward, e * 20), size * (0.6 + 0.6 * v), v < 0.25 ? 0xa05a2c : 0x2c2624, 0.55 * (1 - v), i]);
      for (let q = 0; q < 5; q++) put(fx, 'ember', [add(at, unit([hash(q, i) - 0.5, hash(i, q) - 0.5, hash(q, n) - 0.5]), size * 1.3 * v ** 0.5), 3.4 * (1 - v), GOLD, 2.4 * (1 - v)]);
    }
    const m = flown(path, t); m.roll = roll; things.push(m); lit(fx, m, COLD, 0.8); mine(fx, m, o.at, t, 1.4, 26); const w = { ...m, at: add(add(m.at, across, 62), [0, 0, 1], 26) }; things.push(w); lit(fx, w, COLD, 0.8);
    return { eye: add(add(m.at, [0, 0, 1], 44), upward, 9), look: add(m.at, [0, 6, -420]), up: add([0, 1, 0], across, -Math.sin(roll) * 0.55) };
  },
  // ---- 3. Unfolded ----
  cartwheel(t, things, fx) { // on its edge, its horns and bows for spokes, it rolls across the sky and over you; you go through between two of them
    const go = 0.9, cross = 4.4, yaw = Math.PI - 0.3, along = [Math.cos(yaw), 0, -Math.sin(yaw)], left = (q) => (q < go ? 640 * (cross - go) : 640 * (cross - q)), o = (q) => ({ at: add(add([0, 10, 0], along, -640), [0.12, 0, -1], left(q)), yaw }), st = (q) => ({ spin: -0.56 + 1.9 * (cross - 0.32 - q), wake: 1, door: 1, unfold: 1 }), s = st(t), w = o(t); // (between two of its tips, 32 degrees round, there is a quarter of the ring)
    gate(things, fx, w, s, { t, light: 1.2, burn: 1.4 });
    for (let i = 0; i < N; i++) { const hex = HOLDS[i] === 'bastion' ? FIRE : HOLDS[i] ? ICE : JADE; put(fx, 'glow', [tip(w, s, i), 120, hex, 1.3]); }
    const hot = ease((t - 0.3) / 0.8); for (let i = 0; i < N; i++) { const at = bowPoint(i, s), a0 = Math.atan2(at[1], at[0]) + i * STEP + s.spin, r1 = 10 * Math.hypot(at[0], at[1]), hex = HOLDS[i] === 'bastion' ? FIRE : HOLDS[i] ? ICE : JADE; for (const [z, k, salt] of [[-225, 1.15, 0], [40, 0.7, 3]]) put(fx, 'fire', { hex, k: k * hot, grain: 1.5, salt: salt + i, rows: range(14, (q) => range(13, (j) => { const v = q / 13, u = j / 12, r = mix(440, r1 + 130, u); return [...on(w, ring(r, a0 + 0.02 + 0.6 * v * (0.6 + 0.4 * u), z)), (1 - v) ** 1.3 * (j === 12 || j === 0 ? 0.2 : 1.25)]; })) }); } // behind every spoke, a fan of fire; between two, nothing
    const path = way([[0, [120, -110, 420]], [1.6, [20, -60, 330]], [3, [40, 0, 190]], [cross, [0, 10, 0]], [5.4, [-20, 30, -380]], [7, [-60, 80, -900]]]), me = pilot(things, fx, path, t, t > 4.55 ? 1.6 : 0.8);
    if (t < 3) mine(fx, me, w.at, t, 0.7, 20); mate(things, fx, way([[0, [220, -40, 380]], [2.4, [330, 120, 230]], [4.4, [900, 560, 100]], [7, [1300, 1200, -500]]]), t, 1.6);
    if (t < 4.55) return chase(path, t, { far: 44, up: 13, to: lerp(w.at, [0, 0, -700], ease((t - 2.6) / 1.5)), w: 0.85, shake: 5 * Math.exp(-((t - 4.45) ** 2) * 4) });
    const p = path(t); return { eye: add(p, [40, 26, -110]), look: lerp(p, w.at, 0.3) }; // from the far side: it rolls on, and you are through it
  },
  twist(t, things, fx) { // each horn and bow fires past you, six beams round you; the ring turns and they twist like a rope
    const o = { at: [0, 0, -1750], yaw: Math.PI }, s = { spin: 0.2 + 0.35 * t, wake: 1, door: 1, unfold: 1 }, wring = 2.45 * ease((t - 1.3) / 2.4), far = 2500;
    gate(things, fx, o, s, { t, light: 1.1 });
    for (let i = 0; i < N; i++) { const a = tip(o, s, i), r = Math.hypot(a[0], a[1]), q = Math.atan2(a[1], a[0]) + wring, b = [Math.cos(q) * r, Math.sin(q) * r, a[2] + far], hex = HOLDS[i] === 'bastion' ? FIRE : HOLDS[i] ? ICE : JADE, k = t < 1.2 ? 0 : during(t, 1.2, 3.4, 0.2); put(fx, 'glow', [a, 60 + 130 * clamp(t / 1.2), hex, 1.8 * clamp(t / 1.2)]); if (t < 1.25) put(fx, 'line', [a, b, 2, hex, 0.8 * clamp(t / 0.5)]); if (k > 0) put(fx, 'beam', [a, b, 28, hex, 0.85 * k]); }
    const path = way([[0, [60, -40, 420]], [1.8, [20, 0, 250]], [3, [-30, 60, 60]], [3.9, [-210, 260, -150]], [4.9, [-620, 640, -330]]]);
    pilot(things, fx, path, t, 0.8); mate(things, fx, way([[0, [-40, 40, 360]], [2.4, [120, -60, 130]], [3.6, [520, -330, 0]], [5, [900, -600, 0]]]), t, 1.4);
    return chase(path, t, { far: 50, up: 14, to: [0, 0, -1500], w: 0.85 });
  },
  cuts(t, things, fx) { // edge on, it slashes with its horns, one after another; where an edge has passed, the dark stays cut
    const o = turning(t), s = slashing(t); gate(things, fx, o, s, { t, light: 1.2, burn: 1.2 });
    CUTS.forEach((c, n) => {
      const g = clamp((t - c.at + 0.95) / 0.75) * (1 - ease((t - c.at - 0.6) / 0.6)), blow = during(t, c.at + 0.08, 0.3, 0.1);
      if (g > 0) for (let q = 4; q < 66; q += 6) put(fx, 'glow', [edgeAt(c, t, q), 54 - 0.5 * q + 14 * blow, q % 12 === 4 ? GOLD : FIRE, (0.75 + 0.3 * blow) * g * clamp(g * 2.4 - q / 48)]);
      if (t < c.at && g > 0) for (let i = 0; i < 40; i++) { const at = (j) => add(rootOf(c, c.at), arm(c, mix(-1.35, 1.35, j / 40)), 730); if (i % 2) put(fx, 'line', [at(i), at(i + 1), 1, BLOOD, 1.6 * g * clamp(g * 1.6 - Math.abs(i - 20) / 34)]); } // where it will pass
      if (t > c.at) scar(fx, c, t, n);
    });
    const wing = [flown(WING[0], t), flown(WING[1], t)]; for (const m of wing) { things.push(m); lit(fx, m, COLD, 1.5); }
    pilot(things, fx, WEAVE, t, 0.9);
    return chase(WEAVE, t, { far: 54, up: 15, to: add(o.at, [0, 60, 330]), w: 0.93, shake: CUTS.reduce((sum, c) => sum + 7 * Math.exp(-((t - c.at - 0.3) ** 2) * 60), 0) });
  },
  /** The same from the side. */
  cutsAside(t, things, fx) { ATTACKS.cuts(t, things, fx); for (const [path, k] of [[WEAVE, 46], [WING[0], 30], [WING[1], 30]]) put(fx, 'glow', [path(t), k, path === WEAVE ? 0xffffff : COLD, 0.9]); const u = ease(t / 6); return { eye: lerp([-1010, 330, 420], [-1120, 520, 560], u), look: lerp([40, 60, -400], [60, 20, -430], u) }; },
  // ---- 4. Broken ----
  letgo(t, things, fx) { // one whole arc lets go with its warship, and comes at you with every gun firing
    const o = { at: [150, 140, -2300], yaw: Math.PI - 0.1, pitch: 0.05 }, go = 1.1, age = t - go, s = { spin: 0.9, wake: 1, door: 0, apart: 1, roll: 0.3 * t, out: age > 0 ? [2] : [] };
    gate(things, fx, o, s, { t, burn: 0.5, light: 1.1 }); const home = ofArc(o, { ...s, roll: 0.3 * go }, 2, ringPoint(0, R, 0)), g = clamp(t / go);
    if (age < 0) { const p = ofArc(o, s, 2, ringPoint(0, R, 0)); put(fx, 'glow', [p, 420 * g, ICE, 0.9 * g], [p, 200, 0xffffff, 0.5 * g]); }
    burst(fx, home, age, 420, 2, RED, 1.2);
    const along = way([[go, home], [2.5, [-40, -20, -1400]], [4.5, [20, -170, 60]], [5.2, [50, -190, 560]], [6.2, [90, -230, 860]], [7.5, [120, -260, 1080]]]), dead = clamp((t - 4.75) / 0.5), wreck = clamp((t - 5) / 2);
    // Its bow along its way and its deck up to you: the ship lies askew in its arc, by `BOW` and `DECK`.
    const pose = (q) => { const d = unit(sub(along(q + 0.03), along(q - 0.03))), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(frame(d, [0.15 * Math.sin(q), 0.93, 0.36]).multiply(frame(BOW, DECK).transpose())), 'YXZ'); return { at: along(q), yaw: e.y, pitch: e.x + 0.22 * Math.max(0, q - 5) ** 1.5, roll: e.z + 0.5 * Math.max(0, q - 4.9) ** 1.6 }; };
    const path = way([[0, [30, -10, 470]], [2.4, [40, -10, 330]], [3.5, [30, 90, 240]], [4.3, [20, 210, 110]], [4.75, [50, 400, 10]], [7, [-30, 330, -270]]]), me = pilot(things, fx, path, t);
    if (age > 0) {
      const a = pose(t), local = (p) => on(a, [(p[0] - R) * 10, p[1] * 10, p[2] * 10]); things.push({ model: 'loose arc', ...a, state: { wreck } }); arcLight(fx, local, t, 2, { light: 1.2 * (1 - 0.8 * dead), wake: 1 - dead, burn: 2.2 * (1 - dead) * (dead ? 0.6 + 0.4 * Math.sin(t * 60) : 1), long: 420 });
      const d = unit(sub(along(t + 0.03), along(t - 0.03))), tail = add(a.at, d, -260), seen = unit(sub(me.at, a.at)); put(fx, 'glow', [tail, 330, JADE, 0.9 * (1 - dead)]);
      for (let i = 0; i < 15; i++) burst(fx, add(local([R + 9 * (hash(i, 2) - 0.5), 56 * (hash(i, 3) - 0.5), 16 * (hash(i, 5) - 0.5)]), seen, 110), t - 4.8 - i * 0.14, i === 9 ? 620 : 260 + 200 * hash(i, 4), i, i % 3 ? FIRE : GOLD, i === 9 ? 1.5 : 1.1); // her drive dies, and she goes up along her length
      if (dead) for (let i = 0; i < 60; i++) { const old = ((hash(i, 8) + t * 0.55) % 1) * Math.min(1.5, t - 4.8), p = pose(t - old), far = 60 + 170 * old; put(fx, 'smoke', [add(p.at, [hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5], 260 * (0.6 + old)), far, old < 0.3 ? 0xb05a26 : 0x2c2523, 0.42 * dead * (1 - old / 1.5), i]); if (i < 26) put(fx, 'glow', [add(local([R + 9 * (hash(i, 6) - 0.5), 56 * (hash(i, 7) - 0.5), 12 * (hash(i, 9) - 0.5)]), seen, 100), 80 + 70 * hash(i, 1), i % 4 ? FIRE : GOLD, 1.1 * dead * flicker(t, i)]); }
      const [gx, gy, gz] = shipGun(2, { wake: 1, unfold: 0.45 }); if (t < 4.7) for (let q = 0; q < 6; q++) shots(fx, on(a, [(gx - R) * 10 + (q % 2 ? 34 : -34), gy * 10 - 70 * q, gz * 10]), add(me.at, [(q % 2 ? 1 : -1) * (46 + 26 * (q >> 1)), 40 - 22 * q, 40]), t, { t0: 1.9 + q * 0.07, n: 18, gap: 0.16, speed: 1150, hex: ICE, wide: 4.5, long: 110, flash: t > 3.7 ? 18 : 60, reach: 1900, k: 0.8 });
    }
    if (t < 3.6) mine(fx, me, along(t), t, 1.5, 18); mate(things, fx, way([[0, [230, 130, 330]], [3, [330, 120, 160]], [4.4, [620, 60, 0]], [7, [900, 0, -300]]]), t, 2);
    if (t < 5.1) return chase(path, t, { far: 48, up: 13, to: age > 0 ? add(along(t), [0, 60, 0]) : o.at, w: 0.6, shake: 6 * Math.exp(-((t - 4.6) ** 2) * 5) });
    const p = path(t); return { eye: add(p, [-60, -10, -110]), look: lerp(p, along(t), 0.3) }; // looking back: she goes by, and burns
  },
  millstones(t, things, fx) { // its two wheels part, one before you and one behind, and come together
    const hit = 3.05, u = clamp((t - 0.9) / (hit - 0.9)), D = t < hit ? mix(mix(760, 1050, ease(t / 0.9)), 215, u ** 2.6) : 215 + 60 * Math.sin(Math.min(1, (t - hit) / 0.4) * Math.PI * 0.5), spin = 0.35 * t, half = (z, dir, out, yaw) => { const o = { at: [0, 0, z], yaw }, s = { spin: spin * dir, wake: 1, apart: 0.3, out, husk: true, unfold: 0.6 }; gate(things, fx, o, s, { t, light: 1.3, burn: 1 }); return [o, s]; };
    half(-D, 1, [1, 3, 5], Math.PI); half(D, 1, [0, 2, 4], 0);
    if (t < hit) for (const z of [-1, 1]) disc(fx, { at: [0, 0, z * (D - 225)], yaw: 0 }, 300, 300 + 420 * clamp(t / 0.9), 0, { hex: z > 0 ? JADE : FIRE, k: 1.1, t, salt: z, heat: (v) => 1.2 - v });
    const age = t - hit, flat = { at: [0, 0, 0], yaw: 0 }; if (age > 0) { const grow = 1 - (1 - clamp(age / 1.7)) ** 2.2, r = mix(500, 1650, grow), k = (1 - clamp(age / 1.75)) ** 0.8; for (const z of [-24, 24]) disc(fx, flat, r * mix(0.35, 0.8, grow), r, z, { k: 1.4 * k, t, salt: z, grain: 1.6, heat: (v) => 0.5 + v }); put(fx, 'glow', [[0, 0, 0], 1500, 0xffffff, 1.6 * Math.exp(-age * 7)]); for (let i = 0; i < 14; i++) burst(fx, ring(520 + 130 * hash(i, 1), (i / 14) * TAU, 0), age - 0.02 * i, 280, i, i % 3 ? FIRE : GOLD, 1.2); }
    const path = way([[0, [120, -30, 160]], [1.4, [20, 0, 40]], [2.4, [-420, 110, 40]], [3.1, [-980, 330, 330]], [5, [-1880, 760, 1120]]]); pilot(things, fx, path, t, t < 2.45 ? 0.8 : 1.6); mate(things, fx, way([[0, [60, 90, -60]], [1.5, [40, 260, 0]], [3, [60, 950, 60]], [5, [200, 1900, 200]]]), t, 2.6);
    if (t < 2.45) return chase(path, t, { far: 46, up: 13, to: [0, 0, -D], w: mix(0.95, 0.6, ease((t - 1.5) / 0.9)) });
    const e = ease((t - 1.6) / 2); return { eye: lerp([-1750, 850, 1350], [-1900, 930, 1300], e), look: lerp([0, 0, 0], [-200, 60, 0], e) };
  },
  geysers(t, things, fx) { // you skim its broken ring; its plates glow, and pillars of fire go up out of them, one after another, to left and right
    const o = { at: [0, 0, -600], yaw: Math.PI, pitch: -0.5 }, s = { spin: 0.2, wake: 1, door: 0, apart: 0.16 }, turn = (q) => 0.5 + 0.62 * q, a = turn(t), r = 470, up = (q) => unit(sub(on(o, ring(r, q, -1000)), on(o, ring(r, q, 0))));
    gate(things, fx, o, s, { t, light: 1.4, burn: 0.5 });
    const side = (i) => (i % 2 ? 1 : -1) * (96 + 30 * hash(i, 4)), weave = (q) => { const x = (q - 0.62) / 0.22, i = Math.floor(x), v = x - i, from = -Math.sign(side(i)) * 52, to = -Math.sign(side(i + 1)) * 52; return i < 0 ? 0 : mix(from, to, ease(v)); };
    for (let i = 0; i < 18; i++) for (const far of [0, 1]) { const q = 0.62 + i * 0.22 + far * 0.11, off = side(i) * (far ? -2.3 : 1), age = (a - q + 0.45) / 0.62, g = clamp((age + 0.75) / 0.7); if (g <= 0 || age > 1.9) continue; // it goes up when you are most of a second off
      const base = on(o, ring(r + off, q, -175)), n = up(q), k = age < 0 ? 0 : 1 - clamp((age - 1.3) / 0.6), rise = 1 - (1 - clamp(age / 0.4)) ** 2, tall = 620 + 160 * hash(i, 6); put(fx, 'glow', [add(base, n, 14), 70 * g, FIRE, 1.1 * g * (age < 0 ? 1 : k)]);
      if (age > 0 && k > 0) { const e = unit(sub(on(o, ring(r + 60, q, 0)), on(o, ring(r, q, 0)))), c = new THREE.Vector3(...n).cross(V.fromArray(e)).toArray(); put(fx, 'fire', { hex: far ? BLOOD : FIRE, k: 0.8 * k, cells: 5, grain: 2.2, salt: i, rows: range(14, (m) => range(17, (j) => { const v = m / 13, b = (j / 16) * TAU, w = (26 + 44 * v ** 1.6 + 26 * Math.max(0, 1 - v * 7)) * (1 + 0.12 * Math.sin(b * 3 + m - t * 9)); return [...add(add(add(base, n, tall * rise * v), e, Math.cos(b) * w), c, Math.sin(b) * w), v === 1 ? 0 : m === 0 ? 0.1 : 1.25 - 0.7 * v]; })) }); burst(fx, add(base, n, 20), age * 0.62, 60, i, FIRE, 0.8); for (let m = 0; m < 24; m++) { const v = (hash(m, i) + t * 1.3) % 1; put(fx, 'ember', [add(add(add(base, n, tall * rise * v * 1.15), e, (hash(m, 1) - 0.5) * 190 * v), c, (hash(m, 2) - 0.5) * 190 * v), 4 * (1 - v), GOLD, 2.3 * k]); } }
    }
    const path = (q) => { const b = turn(q); return on(o, ring(r + weave(b), b, -345 - 10 * Math.sin(q * 3))); }, p = path(t), ahead = on(o, ring(r, a + 0.55, -250)), n = up(a), me = flown(path, t), swing = unit(sub(path(t + 0.05), path(t - 0.05)));
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...swing), new THREE.Vector3(...add(n, on(o, ring(1, a, 0)).map((v, c) => v - o.at[c]), (weave(turn(t + 0.12)) - weave(turn(t - 0.12))) * 0.03))), e = new THREE.Euler().setFromRotationMatrix(m, 'YXZ'); // the ring's face is its ground
    pilot([], fx, path, t, 0.01); const ship = { ...me, yaw: e.y, pitch: e.x, roll: e.z }; things.push(ship); lit(fx, ship, COLD, 0.8);
    const gaze = unit(sub(ahead, p)); return { eye: add(add(p, gaze, -44), n, 26), look: ahead, up: n };
  },
  // ---- 5. The heart ----
  spring(t, things, fx) { // the heart springs from one of its own dead arcs to the next, and you are between them
    const wreck = [[-760, 260, -1500], [420, -160, 900], [-900, 100, -1350]], beat = 1.95, from = 1.1, fly = 0.95, at = (q) => { const n = q < from ? 0 : clamp(Math.floor((q - from) / beat), 0, 1), v = clamp((q - from - n * beat) / fly); return { n, v, p: lerp(wreck[n], wreck[n + 1], v ** 1.35), next: v >= 1 && n < 1 ? n + 1 : n }; }, now = at(t);
    // Its dead arcs hang in the dark; the one it goes for lights, and a lane as wide as itself.
    const o = { at: [0, 0, -300], yaw: Math.PI + 0.2, pitch: 0.12 }; wreck.forEach((p, i) => { const c = add(p, unit(sub(p, [0, 0, -200])), 330); things.push({ model: 'loose arc', at: c, yaw: 1.3 * i, pitch: 0.6 * i, roll: 0.8 + i }); if (i === now.next + 1) put(fx, 'glow', [c, 420, GOLD, 0.8]); });
    const a = wreck[now.next], b = wreck[now.next + 1], d = unit(sub(b, a)), wait = now.v === 0 || (now.v >= 1 && now.n === 0), g = wait ? clamp((t - (now.v === 0 ? 0 : from + fly)) / 0.4) : 0, e1 = unit([d[2], 0, -d[0]]), e2 = new THREE.Vector3(...d).cross(V.fromArray(e1)).toArray();
    const taut = wait ? g : 1 - clamp((now.v - 0.8) / 0.2); if (taut > 0) for (let i = 0; i < 6; i++) { const c = (i / 6) * TAU, side = add(e1.map((v) => v * Math.cos(c) * 420), e2, Math.sin(c) * 420); put(fx, 'beam', [add(add(a, side), d, -200), add(b, side), 3 + 3 * taut, GOLD, 0.8 * taut]); }
    const h = { at: add(now.p, d, wait ? -170 * g : 0), ...heading(d), roll: 0 }; heart(things, fx, h, { grown: 1, spin: 3 * t }, { t, burn: 0, light: 1.1 + 0.5 * (wait ? g : 1) });
    if (now.v > 0 && now.v < 1) for (let i = 0; i < 6; i++) { const c = (i / 6) * TAU, side = add(e1.map((v) => v * Math.cos(c)), e2, Math.sin(c)); trail(fx, (age) => add(at(Math.max(from + now.n * beat, t - age)).p, side, 330), 0.45, 150, add(e1.map((v) => v * -Math.sin(c)), e2, Math.cos(c)), i % 2 ? GOLD : FIRE, 1, 20, i); }
    for (let n = 0; n < 2; n++) for (let q = 0; q < 5; q++) burst(fx, add(wreck[n + 1], [hash(q, n) * 500 - 250, hash(n, q) * 500 - 250, hash(q, 9) * 200 - 100]), t - from - n * beat - fly + 0.06 - q * 0.06, 300, n + q, q % 2 ? GOLD : FIRE, 1.1);
    const path = way([[0, [-60, 0, 60]], [0.7, [-120, 40, -10]], [1.6, [-660, 400, -120]], [2.6, [-600, 480, -60]], [3.6, [-440, 600, -60]], [5, [-200, 560, -420]]]); pilot(things, fx, path, t, 0.8); mate(things, fx, way([[0, [150, 80, -60]], [1.7, [380, 260, -300]], [5, [-300, 500, -500]]]), t, 1.5);
    return chase(path, t, { far: 46, up: 14, to: now.p, w: 0.97, shake: 6 * Math.exp(-((t - from - 0.55) ** 2) * 20) + 6 * Math.exp(-((t - from - beat - 0.45) ** 2) * 20) });
  },
  flower(t, things, fx) { // it opens like a flower: six petals of fire rise, curl over and come down all round it
    const o = { at: [0, 60, -900], yaw: Math.PI + 0.1, pitch: 0.95 }, s = { grown: 1, spin: 0.25 * t }, u = 1.02 * ease((t - 0.9) / 2.1), g = clamp(t / 0.9);
    heart(things, fx, o, s, { t, burn: 0.4, light: 0.7 + 0.7 * g }); for (let j = 0; j < PETALS; j++) put(fx, 'glow', [on(o, ring(420, (j / PETALS) * TAU + s.spin, -40)), 200 * g, FIRE, 1.2 * g]);
    const P = [[190, -60], [260, -900], [1050, -1080], [1330, 120]], at = (v) => [0, 1].map((c) => (1 - v) ** 3 * P[0][c] + 3 * (1 - v) ** 2 * v * P[1][c] + 3 * (1 - v) * v * v * P[2][c] + v ** 3 * P[3][c]);
    if (u > 0) for (let j = 0; j < PETALS; j++) { const mid = (j / PETALS) * TAU + s.spin; for (const [k, lift, salt] of [[1.05, 0, 0], [0.6, 40, 5]]) put(fx, 'fire', { hex: j % 2 ? BLOOD : FIRE, k, grain: 1.5, salt: salt + j, rows: range(30, (q) => { const v = (q / 29) * u, [r, z] = at(v), half = 0.41 * Math.sin(Math.PI * clamp(0.16 + v * 0.84)) ** 0.6; return range(13, (i) => { const e = (i / 12) * 2 - 1; return [...on(o, ring(r, mid + e * half, z - lift - 60 * (1 - e * e) * v)), (i === 0 || i === 12 ? 0 : 0.75 + 0.6 * Math.abs(e) ** 4) * (0.8 + 0.7 * clamp((v - u + 0.2) / 0.2)) * (q === 29 ? 0 : 1) * (1 - 0.35 * v)]; }); }) });
      for (let q = 0; q < 26; q++) { const [r, z] = at(u * (0.75 + 0.25 * hash(q, j))), e = hash(q, j + 7) - 0.5, fall = 240 * ((t + hash(q, 3)) % 1); put(fx, 'ember', [on(o, ring(r + 30 * hash(q, 2), mid + e * 0.8, z + fall)), 7, GOLD, 2.2]); } }
    const path = way([[0, [820, 640, 900]], [1.6, [720, 600, 620]], [2.8, [380, 560, 60]], [3.7, [40, 440, -480]], [5, [-280, 380, -700]]]), me = pilot(things, fx, path, t, 0.8); mine(fx, me, o.at, t, 2.9, 20);
    return chase(path, t, { far: 46, up: 13, to: o.at, w: 0.9 });
  },
  whole(t, things, fx) { // its dead arcs come home from all over the sky: for a breath it is whole again, and then it bursts
    const shut = 3.6, end = 4.9, o = { at: [0, 0, -500], yaw: Math.PI, pitch: 0.06 }, u = clamp((t - 0.9) / (shut - 0.9)), far = 1 - u ** 1.9, gone = Math.max(0, t - end);
    const s = { spin: 0.3 + 0.22 * t, wake: 1, apart: Math.min(1, far * 1.6), roll: 0.5 * far, torn: gone > 0, lost: 2.1 * far + 5.2 * (1 - Math.exp(-gone * 0.9)), unfold: 0, door: 1, husk: t < shut || gone > 0.15 };
    if (gone) s.apart = 1 - Math.exp(-gone * 2);
    gate(things, fx, o, s, { t, light: t < end ? 0.6 + 1.4 * u : 0.6, burn: t < end ? 0.5 + 1.8 * u : 0 });
    if (t < shut) heart(things, fx, o, { grown: 1 - ease((t - 1.8) / 1.6), spin: s.spin }, { t, burn: 0, light: 0.6 + u });
    for (let i = 0; i < N; i++) { const mid = (v) => ofArc(o, v, i, ringPoint(0, R, 0)), p = mid(s); if (t < shut && t > 0.9) { const d = unit(sub(p, o.at)); trail(fx, (age) => add(p, d, age * 900 + 80), 0.8, 120, unit([-d[1], d[0], 0]), i % 2 ? JADE : BLOOD, 1.1 * u ** 0.4, 18, i); } if (t < 1) put(fx, 'glow', [p, 300, i % 2 ? JADE : BLOOD, 1.2 * clamp(t)]); burst(fx, p, t - shut + 0.05 * (i % 2), 330, i, i % 2 ? JADE : GOLD, 0.9); for (let q = 0; q < 5; q++) burst(fx, add(p, [hash(q, i) * 420 - 210, hash(i, q) * 420 - 210, 60]), gone - q * 0.13, 380, q + i * 5, q % 2 ? FIRE : GOLD, 1.3); }
    if (t < shut) { const k = clamp((t - 0.2) / 0.5) * (0.7 + 0.3 * Math.sin(t * 14)); for (const r of [330, 760]) for (let i = 0; i < 48; i++) put(fx, 'line', [on(o, ring(r, (i / 48) * TAU, -120)), on(o, ring(r, ((i + 1) / 48) * TAU, -120)), 4, BLOOD, 1.2 * k]); }
    if (t > shut && t < end + 0.1) { const k = ease((t - shut) / (end - shut)); ablaze(fx, o, t, 0.8 + k, GOLD); put(fx, 'glow', [o.at, 500 + 900 * k, GOLD, 1.2 * k]); }
    if (gone) { const grow = 1 - (1 - clamp(gone / 2)) ** 2.4, k = (1 - clamp(gone / 2.1)) ** 0.9; for (const [z, salt] of [[-20, 0], [40, 4]]) disc(fx, o, 1500 * grow * 0.7 + 60, 1500 * grow + 200, z, { k: 1.5 * k, t, salt, grain: 1.9, hex: salt ? BLOOD : GOLD, heat: (v) => 0.35 + 1.1 * v }); put(fx, 'glow', [o.at, 2300, 0xffffff, 1.4 * Math.exp(-gone * 5)], [o.at, 900, GOLD, 0.9 * Math.exp(-gone * 1.2)]); }
    const path = way([[0, [-160, -90, 1150]], [1.5, [40, 20, 720]], [2.3, [150, 60, 520]], [2.9, [130, 80, 520]], [3.7, [60, 90, 700]], [5, [60, 90, 960]], [7.6, [120, 130, 1450]]]); pilot(things, fx, path, t, 0.8); mate(things, fx, (q) => add(path(q - 0.12), [-52, 24, -20]), t);
    if (t < 2.7) return chase(path, t, { far: 60, up: 18, to: o.at, w: 0.95 });
    mine(fx, flown(path, t), o.at, t, 0.3, 14); const p = path(t), v = ease((t - 2.7) / 1); return { eye: add(p, lerp([70, 40, 150], [48, 26, 112], v)), look: lerp(p, o.at, 0.35) }; // you flee toward the eye, and it shuts behind you
  },
};
