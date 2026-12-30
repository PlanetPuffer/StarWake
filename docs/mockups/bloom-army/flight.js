// What the flyers' two films move by: a ship flown by hand, the eye behind it, guns, rockets, bursts, and a flyer stood where it is with its lights.
import { add, clamp, ease, facing, lands, len, less, mix, rnd, round, shaken, unit } from './field.js';
import { ACID, HEART } from './beast.js';
import { frame, point } from './rig.js';
import { FIT, MUZZLE, gunMouth } from './sky.js';

const { sin, cos, PI } = Math;
export const YOU = 'your ship', MATE = 'interceptor', SPARK = 0xff8a30, HOT = HEART, PULSE = { kind: 'pulse', owner: 'player' }, HEAVY = { kind: 'bolt', owner: 'enemy' };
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
export const hitsOf = (all) => all.flatMap(({ b, end }) => [[end, { do: 'spray', at: b, color: SPARK, light: 1.4 }], [end, { do: 'flame', at: b, color: 0xffb060, size: 4, life: 0.1, light: 1.2 }]]);
/** A rocket of yours, away at `t0` from `a`, there (`b`) at `end`. */
export const rocketOf = (t0, end, a, b) => { const at = (t) => { const q = clamp((t - t0) / (end - t0)); return add(mix(a, b, q ** 1.5), [0, 3 * sin(PI * q), 0]); }, on = (t) => t > t0 && t < end; return { t0, end, b, bolts: (t) => (on(t) ? [{ at: at(t), way: unit(less(at(t + 0.02), at(t))), kind: 'rocket', owner: 'player' }] : []), lights: (t) => (on(t) ? [{ at: at(t), color: 0xffc070, size: 10 }] : []), events: list(Math.floor((end - t0) / 0.033), (i) => [t0 + i * 0.033, { do: 'puff', at: at(t0 + i * 0.033), size: 2.4 }]) }; };
export const boom = (t, p, size) => [[t, { do: 'explosion', at: p, size }], [t, { do: 'debris', at: p, size: 7 * size }]], sparks = (t, p, n = 14, wide = 6) => list(n, (i) => [t + 0.015 * i, { do: 'spray', at: add(p, [sin(i * 2.4) * wide, cos(i * 1.7) * wide, sin(i * 3.1) * wide]), color: SPARK, light: 1.5 }]);

// ---------- the flyers ----------
const glow = (kind, i, at, size) => { const q = FIT[kind], on = { on: i, at: at.map((v) => v * q) }; return [{ ...on, color: ACID, size: size * q * 1.5 }, { ...on, color: HOT, size: size * q * 0.6 }]; };
/** The light of each one's fires, and the shutter's eye when it is bare (told as they are drawn, at their true size once given out). */
export const BURNS = { shutter: (i, { open = 0, glow: g = 0 }) => [...glow('shutter', i, [0, 0, 24.8], 10), ...(open > 0.3 ? glow('shutter', i, [0, 0, -8], 13 * open * (0.5 + g)) : [])], striker: (i) => glow('striker', i, [0, 0, 28.3], 12.5), gunner: (i) => [...glow('gunner', i, [12.5, -2.5, 36.2], 12.5), ...glow('gunner', i, [-12.5, -0.4, 30], 10.4)] };
/** `things`, and the lights of the fires of those of them that are flyers. */
export const lit = (things) => ({ things, lights: things.flatMap((m, i) => (BURNS[m.model] && !m.state?.dead ? BURNS[m.model](i, m.state ?? {}) : [])) });
/** Places on a thing told in the world's, and the world's told in its own. */
const stand = ({ at, yaw = 0, pitch = 0, roll = 0 }) => frame(at, [pitch, yaw, roll]);
export const placeOn = (thing, p) => point(stand(thing), p), placeIn = (thing, p) => point(stand(thing).invert(), p).map((v) => Math.round(v * 4) / 4);
/** What the shutter throws back at `t0` from `from` along `way`: `n` heavy bolts, spread `half` (radians) about it; `end(bolt)` how long one flies. */
export function thrown(t0, from, way, { n = 54, half = 0.55, speed = 165, life = 2.0, end = () => Infinity } = {}) {
  const side = unit([way[2], 0, -way[0]]), up = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]];
  const all = list(n, (i) => { const a = i * 2.39996, r = half * Math.sqrt((i + 0.5) / n), w = unit(add(add(way, side, Math.tan(r) * cos(a)), up, Math.tan(r) * sin(a))); return { way: w, t: t0 + 0.12 * rnd(i), v: speed * (0.88 + 0.24 * rnd(i + 9)), from: add(from, w, 5) }; }).map((b) => ({ ...b, stop: Math.min(life, end(b)) }));
  const where = (t) => all.flatMap(({ way: w, t: t1, v, from: a, stop }) => { const d = t - t1; return d > 0 && d < stop ? [{ at: add(a, w, d * v), way: w }] : []; });
  return { all, bolts: (t) => where(t).map((b) => ({ ...b, ...HEAVY })), lights: (t) => where(t).flatMap(({ at, way: w }) => [{ at, color: ACID, size: 6 }, { at: add(at, w, -3), color: 0x5cb800, size: 4 }]) };
}
/**
 * The gunner's fire from `a` to `b`, without a gap: its three twin guns in turn, each a run of `run` seconds, barrel after barrel, the next begun before the last is done; every `long` seconds
 * a `breath` for all of them. `thing(t)` is the gunner, `aims(t)` what its guns look at, `mark(t, n, i, from)` where a shot of gun `i` ends; `stops`: when each is shot off.
 */
export function battery(a, b, thing, aims, mark, { gap = 0.065, run = 0.85, turn = 0.6, long = 3.6, breath: rest = 0.2, speed = 165, stops = [99, 99, 99] } = {}) {
  const shots = []; let n = 0;
  for (let from = a, k = 0; from < b; k++) {
    const i = k % 3, fresh = (k + 1) % Math.round(long / turn) === 0;
    for (let t = from; t < Math.min(b, from + run); t += gap, n++) if (t < stops[i]) { const own = thing(t), at = placeOn(own, gunMouth(i, placeIn(own, aims(t)), n % 2 ? 1 : -1)), to = mark(t, n, i, at); shots.push({ i, t, from: at, to, end: lands(t, at, to, speed) }); }
    from += turn + (fresh ? rest + run - turn : 0);
  }
  shots.sort((p, q) => p.t - q.t);
  return { shots, kick: (t) => [0, 1, 2].map((i) => { const last = shots.filter((s) => s.i === i && s.t <= t).at(-1); return last ? Math.round(10 * Math.exp(-(t - last.t) * 16)) / 10 : 0; }), bolts: (t) => shots.flatMap((s) => round(t, s.t, s.from, s.to, speed, HEAVY)), lights: (t) => shots.flatMap((s) => [...round(t, s.t, s.from, s.to, speed, { color: ACID, size: 6.5 }), ...(t >= s.t && t < s.t + 0.06 ? [{ at: s.from, color: HOT, size: 10 }] : [])]), events: shots.map((s) => [s.t, { do: 'muzzle', at: s.from, color: ACID, light: 2.4 }]) };
}
/** How near to somebody the striker's shot goes off, and how far its blast reaches. */
export const REACH = 18;
/** The blast at `at` from `t0`: a round ball of light out to its reach and no further, its edge a bright ring to whoever looks `from(t)`, one more laid flat; gone in `life` seconds. */
export function blast(t0, at, { reach = REACH, life = 0.95, from = () => [0, 0, 0] } = {}) {
  const q = (t) => (t - t0) / life, wide = (x) => reach * (1 - (1 - Math.min(1, x / 0.3)) ** 3);
  return { t0, at, lights: (t) => { const x = q(t); return x < 0 || x > 1 ? [] : [{ at, color: ACID, size: 2.7 * wide(x) * (1 - 0.3 * x) * (x < 0.3 ? 1 : 1 - (x - 0.3) / 0.7) }, { at, color: HOT, size: 1.1 * wide(x) * Math.max(0, 1 - x * 1.6) }, ...list(26, (i) => { const y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y), g = i * 2.39996, w = [cos(g) * r, y, sin(g) * r]; return { at: add(at, w, wide(x) * 0.94), color: i % 3 ? ACID : HOT, size: 7 * (1 - x) }; })]; },
    rings: (t) => { const x = q(t); if (x < 0 || x > 1) return []; const f = facing(unit(less(from(t), at))), k = x < 0.35 ? 1 : 1 - (x - 0.35) / 0.65; return [{ at, radius: wide(x), color: HOT, light: 1.7 * k, thick: 0.05, turn: [f.pitch, f.yaw, 0] }, { at, radius: wide(x) * 0.99, color: ACID, light: 0.9 * k, thick: 0.03, turn: [PI / 2, 0, 0] }]; },
    events: [[t0, { do: 'explosion', at, size: 2.6 }], [t0 + 0.05, { do: 'flame', at, color: HOT, size: 16, life: 0.25, light: 3 }]] };
}
/**
 * The striker's shot: from `aims` on its line shows, with rings about it as wide as its blast (whoever is inside them is too near); it fires at `go` from where `thing(go)` has its muzzle, at `mark`,
 * and goes off where it comes nearest to `near(t)`, if its blast would reach it there, or else `past` beyond its mark. `from(t)`: the eye.
 */
export function strike({ aims, go, thing, mark, near = null, speed = 420, past = 120, from }) {
  const mouth = (t) => placeOn(thing(t), MUZZLE), a = mouth(go), way = unit(less(mark(go), a)), far = len(less(mark(go), a)) + past;
  let stop = far, best = 60; if (near) for (let d = 0; d < far; d += 2) { const off = len(less(near(go + d / speed), add(a, way, d))); if (off < best) { best = off; if (off < REACH) stop = d; } }
  const end = go + stop / speed, burst = blast(end, add(a, way, stop), { from });
  const state = (t) => ({ draw: Math.round(20 * (t < go ? span(t, aims, go - 0.25) : t < go + 0.12 ? mix(1, -0.5, (t - go) / 0.12) : mix(-0.5, 0, span(t, go + 0.5, go + 1.4)))) / 20, charge: t < go ? clamp((t - aims) / (go - aims)) : clamp(1 - (t - go) * 2), kick: t < go ? 0 : Math.exp(-(t - go) * 3) });
  const told = (t) => { const at = mouth(t), to = mark(t), w = unit(less(to, at)); return { at, w, L: len(less(to, at)) + past }; };
  const line = (t) => { if (t < aims || t > go) return []; const { at, w, L } = told(t), q = clamp((t - aims) / 0.5), n = Math.floor(L / 2.4); return list(n, (i) => ({ at: add(at, w, i * 2.4), color: i % 4 ? 0x5cb800 : HOT, size: t > go - 0.3 ? 5 : 3 })).filter((_, i) => i / n < q); };
  const flash = (t) => { const d = t - go; return d >= 0 && d < 0.3 ? [{ at: a, color: HOT, size: 32 * (1 - d / 0.3) }, { at: a, color: ACID, size: 50 * (1 - d / 0.3) }] : []; };
  const slug = (t) => { const d = (t - go) * speed; return d > 0 && d < stop ? list(16, (i) => ({ at: add(a, way, Math.max(0, d - i * 3.4)), color: i ? ACID : HOT, size: 17 - i })) : []; };
  const warns = (t) => { if (t < aims + 0.4 || t > go) return []; const { at, w, L } = told(t), f = facing(w), k = clamp((t - aims - 0.4) / 0.4) * (t > go - 0.3 ? 1.5 : 1); return list(Math.floor(L / 34), (i) => ({ at: add(at, w, 26 + 34 * i + ((t * 40) % 34)), radius: REACH, color: ACID, light: 0.5 * k, thick: 0.018, turn: [f.pitch, f.yaw, 0] })); };
  return { go, end, way, hit: burst.at, best, state, lights: (t) => [...line(t), ...flash(t), ...slug(t), ...burst.lights(t)], rings: (t) => { const d = (t - go) / 0.45, f = facing(way); return [...warns(t), ...burst.rings(t), ...(d > 0 && d < 1 ? [[7, 11], [13, 18]].map(([k, w]) => ({ at: add(a, way, k * d), radius: 3 + w * d, color: ACID, light: 1.1 * (1 - d), thick: 0.04, turn: [f.pitch, f.yaw, 0] })) : [])]; }, events: [[go, { do: 'muzzle', at: a, color: ACID, light: 6 }], ...burst.events] };
}
