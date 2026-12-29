// What the flyers' two films move by: a ship flown by hand, the eye behind it, guns, rockets, bursts, and a flyer stood where it is with its lights.
import { add, clamp, ease, facing, lands, len, less, mix, rnd, round, shaken, unit } from './field.js';
import { frame, point } from './rig.js';
import { gunMouth } from './sky.js';

const { sin, cos, PI } = Math;
export const YOU = 'your ship', MATE = 'interceptor', AMBER = 0xff8a30, HOT = 0xffd8a0, PULSE = { kind: 'pulse', owner: 'player' }, HEAVY = { kind: 'bolt', owner: 'enemy' };
export const list = (n, f) => Array.from({ length: n }, (_, i) => f(i)), flat = (n, f) => list(n, f).flat();
export const heads = (yaw, pitch = 0) => [-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)];
/** How far `t` has come from `from` to `to`, 0 to 1, eased; and a shell's slow rise and fall. */
export const span = (t, from, to) => ease((t - from) / (to - from)), breath = (t, k = 0) => sin(t * 2.6 + k);

// ---------- flying ----------
/** A flight from `start` by `keys` ([[second, heading, nose up, speed], ...]): where it is, the way it heads and how it banks at `t`. */
export function fly(start, keys, model = YOU) {
  const at = (t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]], q = ease((t - a[0]) / (b[0] - a[0])); return a.map((v, k) => mix(v, b[k], q)); };
  const step = 1 / 60, track = [start]; for (let n = 0; n < 600; n++) { const [, yaw, pitch, speed] = at(n * step); track.push(add(track[n], heads(yaw, pitch), speed * step)); }
  const place = (t) => { const x = clamp(t, 0, 9.9) / step, i = Math.floor(x); return add(mix(track[i], track[i + 1], x - i), heads(at(0)[1], at(0)[2]), Math.min(0, t) * keys[0][3]); };
  return { at: place, way: (t) => heads(at(t)[1], at(t)[2]), thing: (t, more = {}) => ({ model, at: place(t), yaw: at(t)[1], pitch: at(t)[2], roll: clamp((at(t + 0.2)[1] - at(t - 0.1)[1]) * 2.2, -1.25, 1.25) + 0.05 * sin(t * 2.3), scale: 1.25, state: { burn: 14 }, ...more }) };
}
/** Seen from behind the ship that flies `f`, its nose a little late to follow; `toward` ([place, how much]) draws the eye that way. */
export const chase = (f, t, { back = 22, up = 7, toward, fov = 58, hits = [], side = 0 } = {}) => {
  const me = f.at(t), late = f.way(t - 0.22), ahead = add(me, f.way(t - 0.08), 60), look = toward ? mix(ahead, toward[0], toward[1]) : ahead, w = toward ? unit(mix(late, unit(less(toward[0], me)), toward[1] * 0.75)) : late;
  return { eye: shaken(add(add(add(me, w, -back), [0, up, 0]), [-w[2], 0, w[0]], side), t, hits), look, fov };
};

// ---------- your guns ----------
/** Your guns from second `a` to `b`, a pair every `gap`: `target(t, n)` is where each lands. */
export const volley = (f, a, b, gap, target) => { const out = []; for (let t = a, n = 0; t < b; t += gap, n++) { const { yaw } = facing(f.way(t)), k = n % 2 ? 2 : -2, from = add(f.at(t), [k * cos(yaw) - 3 * sin(yaw), -0.3, -k * sin(yaw) - 3 * cos(yaw)]), to = target(t + 0.14, n); out.push({ t, a: from, b: to, end: lands(t, from, to, 620) }); } return out; };
export const shotsAt = (all, t) => all.flatMap((s) => round(t, s.t, s.a, s.b, 620, PULSE));
export const hitsOf = (all) => all.flatMap(({ b, end }) => [[end, { do: 'spray', at: b, color: AMBER, light: 1.4 }], [end, { do: 'flame', at: b, color: 0xffb060, size: 4, life: 0.1, light: 1.2 }]]);
/** A rocket of yours, away at `t0` from `a`, there (`b`) at `end`. */
export const rocketOf = (t0, end, a, b) => { const at = (t) => { const q = clamp((t - t0) / (end - t0)); return add(mix(a, b, q ** 1.5), [0, 3 * sin(PI * q), 0]); }, on = (t) => t > t0 && t < end; return { t0, end, b, bolts: (t) => (on(t) ? [{ at: at(t), way: unit(less(at(t + 0.02), at(t))), kind: 'rocket', owner: 'player' }] : []), lights: (t) => (on(t) ? [{ at: at(t), color: 0xffc070, size: 10 }] : []), events: list(Math.floor((end - t0) / 0.033), (i) => [t0 + i * 0.033, { do: 'puff', at: at(t0 + i * 0.033), size: 2.4 }]) }; };
export const boom = (t, p, size) => [[t, { do: 'explosion', at: p, size }], [t, { do: 'debris', at: p, size: 7 * size }]], sparks = (t, p, n = 14, wide = 6) => list(n, (i) => [t + 0.015 * i, { do: 'spray', at: add(p, [sin(i * 2.4) * wide, cos(i * 1.7) * wide, sin(i * 3.1) * wide]), color: AMBER, light: 1.5 }]);

// ---------- the flyers ----------
const glow = (i, at, size) => [{ on: i, at, color: AMBER, size: size * 1.5 }, { on: i, at, color: 0xffe6c0, size: size * 0.6 }];
/** The light of each one's fires, and the shutter's eye when it is bare. */
export const BURNS = { shutter: (i, { open = 0, glow: g = 0 }) => [...glow(i, [0, 0, 24], 9), ...(open > 0.3 ? glow(i, [0, 0, -7], 11 * open * (0.5 + g)) : [])], striker: (i) => [...glow(i, [0, 0, 28], 11), ...glow(i, [8.2, 8.2, 28], 5)], gunner: (i) => [...glow(i, [12.5, -2.5, 36], 11), ...glow(i, [-12.5, -0.5, 30], 9)] };
/** `things`, and the lights of the fires of those of them that are flyers. */
export const lit = (things) => ({ things, lights: things.flatMap((m, i) => (BURNS[m.model] && !m.state?.dead ? BURNS[m.model](i, m.state ?? {}) : [])) });
/** Places on a thing told in the world's, and the world's told in its own. */
const stand = ({ at, yaw = 0, pitch = 0, roll = 0 }) => frame(at, [pitch, yaw, roll]);
export const placeOn = (thing, p) => point(stand(thing), p), placeIn = (thing, p) => point(stand(thing).invert(), p).map((v) => Math.round(v * 4) / 4);
/** What the shutter throws back at `t0` from `from` along `way`: `n` heavy bolts, spread `half` (radians) about it; `end(bolt)` how long one flies. */
export function thrown(t0, from, way, { n = 54, half = 0.55, speed = 165, life = 2.0, end = () => Infinity } = {}) {
  const side = unit([way[2], 0, -way[0]]), up = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]];
  const all = list(n, (i) => { const a = i * 2.39996, r = half * Math.sqrt((i + 0.5) / n), w = unit(add(add(way, side, Math.tan(r) * cos(a)), up, Math.tan(r) * sin(a))); return { way: w, t: t0 + 0.12 * rnd(i), v: speed * (0.88 + 0.24 * rnd(i + 9)), from: add(from, w, 9) }; }).map((b) => ({ ...b, stop: Math.min(life, end(b)) }));
  const where = (t) => all.flatMap(({ way: w, t: t1, v, from: a, stop }) => { const d = t - t1; return d > 0 && d < stop ? [{ at: add(a, w, d * v), way: w }] : []; });
  return { all, bolts: (t) => where(t).map((b) => ({ ...b, ...HEAVY })), lights: (t) => where(t).flatMap(({ at, way: w }) => [{ at, color: AMBER, size: 9 }, { at: add(at, w, -4), color: 0xff5a20, size: 6 }]) };
}
/** The gunner's fire: bursts of four from gun after gun from `a` to `b`, `thing(t)` the gunner, `aims(t)` what its guns look at and `mark(t, n, i, from)` where a shot of gun `i` ends; `every` seconds between bursts of one gun, `stops` when each is shot off. */
export function battery(a, b, thing, aims, mark, { guns = [0, 1, 2], every = 1.0, speed = 250, stops = [99, 99, 99] } = {}) {
  const shots = guns.flatMap((i, g) => { const out = []; for (let t = a + g * 0.31, n = g * 7; t < b; t += every) for (let k = 0; k < 4; k++, n++) { const t0 = t + k * 0.11, own = thing(t0), from = placeOn(own, gunMouth(i, placeIn(own, aims(t0)), k % 2 ? 1 : -1)), to = mark(t0, n, i, from); out.push({ i, t: t0, from, to, end: lands(t0, from, to, speed) }); } return out.filter((s) => s.t < stops[i]); });
  return { shots, kick: (t) => [0, 1, 2].map((i) => { const last = shots.filter((s) => s.i === i && s.t <= t).at(-1); return last ? Math.round(10 * Math.exp(-(t - last.t) * 16)) / 10 : 0; }), bolts: (t) => shots.flatMap((s) => round(t, s.t, s.from, s.to, speed, HEAVY)), lights: (t) => shots.flatMap((s) => [...round(t, s.t, s.from, s.to, speed, { color: AMBER, size: 10 }), ...(t >= s.t && t < s.t + 0.08 ? [{ at: s.from, color: HOT, size: 17 }] : [])]), events: shots.map((s) => [s.t, { do: 'muzzle', at: s.from, color: 0xffa050, light: 3 }]) };
}
/** The striker's shot: its line shows from `aims` on, it fires at `go` from where `thing(go)` has its muzzle at `mark`, and `past` beyond. */
export function strike({ aims, go, thing, mark, speed = 480, past = 0 }) {
  const mouth = (t) => placeOn(thing(t), [0, 0, -37]), a = mouth(go), way = unit(less(mark(go), a)), far = len(less(mark(go), a)) + past, end = go + far / speed;
  const state = (t) => ({ draw: Math.round(20 * (t < go ? span(t, aims, go - 0.25) : t < go + 0.12 ? mix(1, -0.5, (t - go) / 0.12) : mix(-0.5, 0, span(t, go + 0.5, go + 1.4)))) / 20, charge: t < go ? clamp((t - aims) / (go - aims)) : clamp(1 - (t - go) * 2), kick: t < go ? 0 : Math.exp(-(t - go) * 3) });
  const line = (t) => { if (t < aims || t > go) return []; const from = mouth(t), to = mark(t), w = unit(less(to, from)), L = len(less(to, from)) + past, q = clamp((t - aims) / (go - aims - 0.35)), n = Math.floor(L / 2.8); return list(n, (i) => ({ at: add(from, w, i * 2.8), color: i % 4 ? 0xff5a20 : 0xffc080, size: t > go - 0.3 ? 8 : 5 })).filter((_, i) => i / n < q); };
  const flash = (t) => { const d = t - go; return d >= 0 && d < 0.3 ? [{ at: a, color: HOT, size: 60 * (1 - d / 0.3) }, { at: a, color: AMBER, size: 90 * (1 - d / 0.3) }] : []; };
  const slug = (t) => { const d = (t - go) * speed; return d > 0 && d < far ? list(14, (i) => ({ at: add(a, way, Math.max(0, d - i * 5)), color: i ? AMBER : HOT, size: 22 - i * 1.2 })) : []; };
  return { go, end, way, hit: add(a, way, far), state, lights: (t) => [...line(t), ...flash(t), ...slug(t)], rings: (t) => { const d = (t - go) / 0.45, f = facing(way); return d > 0 && d < 1 ? [[14, 20], [26, 34]].map(([k, w]) => ({ at: add(a, way, k * d), radius: 5 + w * d, color: 0xff8a40, light: 1.1 * (1 - d), thick: 0.04, turn: [f.pitch, f.yaw, 0] })) : []; } };
}
