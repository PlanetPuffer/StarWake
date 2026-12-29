// The third film: the Bloom's three middle-sized flyers at Cairn, as you meet them from your ship, then with army A under them. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/sky-film.js <out> --stills | --film      then sky-sound.mjs beside this
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { MODELS as ARMY, SCENES as BEFORE } from './army-moves.js';
import { G, GUNS, SHELL, add, clamp, dust, ease, facing, lands, len, less, mix, muzzle, on, rnd, round, shaken, unit } from './field.js';
import { PODS } from './pod.js';
import { SKY, YOKE } from './sky.js';

const MATE = 'interceptor', YOU = 'your ship';
export const MODELS = [...ARMY, ...SKY, ...PODS, ...ALL.filter((m) => m.name === MATE)];
const WEST = Math.PI / 2, AMBER = 0xff8a30, HOT = 0xffd8a0, PULSE = { kind: 'pulse', owner: 'player' }, list = (n, f) => Array.from({ length: n }, (_, i) => f(i)), flat = (n, f) => list(n, f).flat();
const { sin, cos, PI, exp } = Math, both = [1, -1], put = (yaw, [x, y, z]) => [x * cos(yaw) + z * sin(yaw), y, -x * sin(yaw) + z * cos(yaw)], heads = (yaw, pitch = 0) => [-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)];

// ---------- flying ----------
/** A flight from `start` by `keys` ([[second, heading, nose up, speed], ...]): where it is, the way it heads and how it banks at `t`. */
function fly(start, keys, model = YOU) {
  const at = (t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]], q = ease((t - a[0]) / (b[0] - a[0])); return a.map((v, k) => mix(v, b[k], q)); };
  const step = 1 / 60, track = [start]; for (let n = 0; n < 600; n++) { const [, yaw, pitch, speed] = at(n * step); track.push(add(track[n], heads(yaw, pitch), speed * step)); }
  const place = (t) => { const x = clamp(t, 0, 9.9) / step, i = Math.floor(x); return add(mix(track[i], track[i + 1], x - i), heads(at(0)[1], at(0)[2]), Math.min(0, t) * keys[0][3]); };
  return { at: place, way: (t) => heads(at(t)[1], at(t)[2]), thing: (t, more = {}) => ({ model, at: place(t), yaw: at(t)[1], pitch: at(t)[2], roll: clamp((at(t + 0.2)[1] - at(t - 0.1)[1]) * 2.2, -1.25, 1.25) + 0.05 * sin(t * 2.3), scale: 1.25, state: { burn: 14 }, ...more }) };
}
/** Seen from behind the ship that flies `f`, its nose a little late to follow; `toward` ([place, how much]) draws the eye that way. */
const chase = (f, t, { back = 22, up = 7, toward, fov = 58, hits = [], side = 0 } = {}) => {
  const me = f.at(t), late = f.way(t - 0.22), ahead = add(me, f.way(t - 0.08), 60), look = toward ? mix(ahead, toward[0], toward[1]) : ahead, w = toward ? unit(mix(late, unit(less(toward[0], me)), toward[1] * 0.75)) : late;
  return { eye: shaken(add(add(add(me, w, -back), [0, up, 0]), [-w[2], 0, w[0]], side), t, hits), look, fov };
};
/** Your guns from second `a` to `b`, a pair every `gap`: `target(t, n)` is where each lands. */
const volley = (f, a, b, gap, target) => { const out = []; for (let t = a, n = 0; t < b; t += gap, n++) { const from = add(f.at(t), put(facing(f.way(t)).yaw, [n % 2 ? 2 : -2, -0.3, -3])), to = target(t + 0.14, n); out.push({ t, a: from, b: to, end: lands(t, from, to, 620) }); } return out; };
const shotsAt = (all, t) => all.flatMap((s) => round(t, s.t, s.a, s.b, 620, PULSE)), hitsOf = (all, glance = false) => all.flatMap(({ b, end }) => [[end, { do: 'spray', at: b, color: glance ? 0x8fd8ff : AMBER, light: 1.4 }], [end, { do: 'flame', at: b, color: glance ? 0xbfeaff : 0xffb060, size: glance ? 2 : 4, life: 0.1, light: 1.2 }]]);
/** A rocket of yours, away at `t0` from `a`, there (`b`) at `end`. */
const rocketOf = (t0, end, a, b) => { const at = (t) => { const q = clamp((t - t0) / (end - t0)); return add(mix(a, b, q ** 1.5), [0, 3 * sin(PI * q), 0]); }; return { t0, end, b, bolts: (t) => (t > t0 && t < end ? [{ at: at(t), way: unit(less(at(t + 0.02), at(t))), kind: 'rocket', owner: 'player' }] : []), lights: (t) => (t > t0 && t < end ? [{ at: at(t), color: 0xffc070, size: 10 }] : []), events: list(Math.floor((end - t0) / 0.033), (i) => [t0 + i * 0.033, { do: 'puff', at: at(t0 + i * 0.033), size: 2.4 }]) }; };
const boom = (t, p, size) => [[t, { do: 'explosion', at: p, size }], [t, { do: 'debris', at: p, size: 7 * size }]], puff = (t, p, size = 4, way = [0, 3, 0]) => [t, { do: 'billow', at: p, way, size, life: 1.2 }];
/** What engines blow off the ground under `p(t)`, from second `a` to `b`. */
const downwash = (p, a, b, wide, every = 0.07) => flat(Math.floor((b - a) / every), (i) => { const t = a + i * every, g = i * 2.4, [x, , z] = p(t); return [puff(t, on(x + sin(g) * wide, z + cos(g) * wide, 1), 4.2, [sin(g) * 17, 2.6, cos(g) * 17])]; });

// ---------- the light of their engines, each on its own creature (thing `i`) ----------
const glow = (i, at, size) => [{ on: i, at, color: AMBER, size: size * 1.5 }, { on: i, at, color: 0xffe6c0, size: size * 0.6 }];
const BURNS = {
  yoke: (i, { tilt = 0, dead = false }, p = 1) => [...both.flatMap((k) => glow(i, [k * 19, -0.6, 43], 9 * (0.35 + tilt) * p)), ...both.flatMap((k) => both.flatMap((e) => (dead && k === -1 && e === 1 ? [] : glow(i, [k * YOKE.engine[0], YOKE.engine[1] - 8.2 * cos(1.05 * tilt), e * YOKE.engine[2] + 8.2 * sin(1.05 * tilt)], 8.5 * p))))],
  visor: (i, { tilt = 0.75 }, p = 1) => both.flatMap((k) => glow(i, [k * 33.4, -14.4 * sin(1.35 * tilt), 14.4 * cos(1.35 * tilt)], 8.5 * p)),
  hammerhead: (i, _, p = 1) => [...glow(i, [0, -0.4, 31], 11 * p), ...both.flatMap((k) => glow(i, [k * 8.7, -1.4, 23], 7.5 * p))],
};
/** `things`, and the lights of the engines of those of them that are flyers (`power` of each its own). */
const lit = (things) => ({ things, lights: things.flatMap((m, i) => (BURNS[m.model] && m.power !== 0 ? BURNS[m.model](i, m.state ?? {}, m.power ?? 1) : [])) });

// ---------- the hammerhead's blow ----------
const FACE = 27, RUN = 230;
/** It stands at `home` and turns to its mark from heading `was`; draws back till `go`, runs `RUN` a second along its line, strikes where `mark` says at `hit`, and brakes over `past`. */
function blow({ home, was, mark, go, hit, past = 70, drift = [0, 0, 0], ring = 9 }) {
  const p0 = add(home, drift, go), aim = mark(hit), way = unit(less(aim, p0)), L = len(less(aim, p0)) - FACE, f = facing(way), T = hit - go;
  const at = (t) => (t < go ? add(home, drift, t) : add(p0, way, t < hit ? L * ((t - go) / T) ** 1.35 : L + past * (1 - exp(-(t - hit) * 2.2))));
  const state = (t) => ({ cock: t < go ? ease((t - go + 1.5) / 1.3) : t < hit - 0.08 ? 1 : t < hit ? mix(1, -0.6, (t - hit + 0.08) / 0.08) : mix(-0.6, 0, ease((t - hit - 0.9) / 1.2)), brake: ease((t - hit - 0.12) / 0.4), charge: t < hit ? clamp((t - go + 1.5) / 1.4) : Math.max(0, 1 - (t - hit) * 2.5) });
  const thing = (t, more = {}) => { const q = ease((t - 0.1) / (go - 0.6)); return { model: 'hammerhead', at: at(t), yaw: mix(was, f.yaw, q), pitch: mix(0, f.pitch, q), state: state(t), power: t < go ? 0.5 : t < hit ? 2.1 : 0.35, ...more }; };
  /** Its line, drawn from its brow to its mark as its light fills: that way it will come. */
  const line = (t) => { if (t < go - 1.4 || t > hit) return []; const a = add(at(t), way, FACE + 2), far = len(less(aim, a)) + 30, q = clamp((t - go + 1.4) / 0.9), n = Math.floor(far / 2.6), bright = t > go - 0.35 ? 1.7 : 1; return list(n, (i) => ({ at: add(a, way, i * 2.6), color: i % 4 ? 0xff5a20 : 0xffc080, size: (i / n < q ? 5.2 : 0) * bright })).filter((l) => l.size); };
  const rings = (t) => { const out = []; if (t > go - 1.4 && t < hit) { const q = clamp((t - go + 1.4) / (hit - go + 1.4)); out.push({ at: mark(t), radius: ring, color: 0xff4a18, light: 0.95, thick: 0.05 }, { at: mark(t), radius: ring + 14 * (1 - q), color: 0xff6a28, light: 0.6, thick: 0.025 }); } const d = t - hit; if (d > 0 && d < 0.55) for (const [w, l] of [[52, 1.5], [34, 0.8]]) out.push({ at: aim, radius: 5 + w * (1 - (1 - d / 0.55) ** 2), color: 0xffb070, light: l * (1 - d / 0.55), thick: 0.035, turn: [f.pitch, f.yaw, 0] }); return out; };
  return { at, way, aim, thing, line, rings, state, go, hit };
}
// 1. It strikes a friend.
const S1 = fly([84, 50, 84], [[0, WEST, 0.02, 20], [3.2, WEST, 0.03, 18], [4.8, 1.75, 0.04, 12]]), M1 = fly([34, 55, 40], [[0, WEST, 0, 25], [5, WEST, 0, 25]], MATE);
const B1 = blow({ home: [-112, 74, -112], was: 1.0, mark: M1.at, go: 2.5, hit: 3.3, past: 40, drift: [5, 0, 5], ring: 7 }), FLUNG = unit(add(B1.way, [0, 0.35, 0]));
const mate1 = (t) => { const d = t - B1.hit; return d < 0 ? M1.at(t) : add(add(B1.aim, FLUNG, 52 * d), [0, 10 * d - 20 * d * d, 0]); };
const friend = {
  seconds: 4.7, words: ['The hammerhead', 'Its light fills, and its line shows who it will strike.'],
  events: [...boom(B1.hit, B1.aim, 1.3), ...list(12, (i) => [B1.hit + 0.02 * i, { do: 'spray', at: add(B1.aim, [sin(i * 2.4) * 5, cos(i * 1.7) * 5, 0]), color: AMBER, light: 1.6 }]), ...list(26, (i) => { const t = B1.hit + 0.05 * i; return [t, { do: 'soot', at: mate1(t), size: 4, life: 1.6 }]; })],
  play(t) { const d = t - B1.hit; const L = lit([B1.thing(t), S1.thing(t), M1.thing(t, { at: mate1(t), scale: 1.7, ...(d > 0 && { roll: 7 * d, pitch: 2.6 * d }) }), ...GUNS]); return { ...chase(S1, t, { fov: 52, toward: [mix(M1.at(t), d > 0 ? mate1(t) : B1.at(t), 0.4), mix(0.6, 0.85, ease((t - 2.4) / 0.8))], hits: [[B1.hit, 1.6]] }), ...L, lights: [...L.lights, ...B1.line(t)], rings: B1.rings(t), near: [[40, 0], 120] }; },
};
// 2. It comes for you: out of its line, then after its engines.
const S2 = fly([92, 58, 6], [[0, 1.5, 0, 36], [1.75, 1.5, 0, 36], [2.35, 0.75, 0.42, 62], [3.0, 2.0, 0.12, 50], [3.8, 3.75, -0.05, 22], [6, 4.0, -0.12, 14]]), SEEN = fly([92, 58, 6], [[0, 1.5, 0, 36], [9, 1.5, 0, 36]]);
const B2 = blow({ home: [-120, 66, -74], was: 2.3, mark: SEEN.at, go: 1.75, hit: 2.6, past: 84, drift: [8, 0, 2], ring: 7 }), TAIL = (t, k = 0) => add(B2.at(t), put(facing(B2.way).yaw, [k * 8.4, -1, 21])), OUT = 5.05;
const V2 = volley(S2, 3.85, 5.0, 0.09, (t, n) => add(TAIL(t, [0, 1, -1][n % 3]), [2 * rnd(n) - 1, 2 * rnd(n + 3) - 1, 2 * rnd(n + 6) - 1])), R2 = rocketOf(4.35, OUT, add(S2.at(4.35), [0, -2, 0]), TAIL(OUT));
const dodge = {
  seconds: 6.0, words: ['Turn out of its line', 'It turns slowly. When it brakes, its engines are yours.'],
  events: [...hitsOf(V2), ...R2.events, ...boom(OUT, R2.b, 2.3), ...boom(OUT + 0.25, add(R2.b, [6, 3, -4]), 1.0), ...list(18, (i) => { const t = OUT + 0.05 * i; return [t, { do: 'soot', at: add(TAIL(t), [0, -9 * (t - OUT) ** 2, 0]), size: 6, life: 1.6 }]; }), ...list(10, (i) => [B2.hit + 0.02 * i, { do: 'spray', at: add(B2.aim, [sin(i * 2.4) * 8, cos(i * 1.7) * 8, 0]), color: AMBER, light: 1.4 }])],
  play(t) {
    const d = Math.max(0, t - OUT), w = B2.thing(t), L = lit([{ ...w, at: add(w.at, [0, -9 * d * d, 0]), pitch: w.pitch - 0.35 * d, roll: 0.7 * d * d, power: d ? 0 : w.power, state: { ...w.state, crack: d ? 26 : 0 } }, S2.thing(t), ...GUNS]);
    return { ...chase(S2, t, { toward: [B2.at(t), mix(0.35, 0.6, ease((t - 2.7) / 0.8))], hits: [[B2.hit, 1.0], [OUT, 1.2]] }), ...L, lights: [...L.lights, ...B2.line(t), ...R2.lights(t)], rings: B2.rings(t).filter(() => t < 1.95 || t > B2.hit), bolts: [...shotsAt(V2, t), ...R2.bolts(t)], near: [[40, 40], 140] };
  },
};

// ---------- the visor: a roof over a bulwark and its runners ----------
const HEAVY = 6, SPEED = 24, goes = (model, x, z, far, state = {}, reach = 5) => { const X = x - far; return { model, at: on(X, z), yaw: WEST, pitch: Math.atan2(G(X - reach, z) - G(X + reach, z), 2 * reach), state: { far: far + 13464, ...state } }; };
const UNDER = [[14, -11], [15, 11], [28, -5], [29, 6]], ROOF = (x, z, up = 31) => on(x, z, up), walkers = (x, z, far) => [goes('ram', x, z, far, {}, 7), ...UNDER.map(([dx, dz], i) => goes('runner', x + dx, z + dz, far, { far: far + 5 * i }))];
/** Where a shot from `a` meets its roof when it is over `c`. */
const onRoof = (c, a, n) => { const w = unit(less(a, c)); return add(c, [w[0] * 23 + 7 * (rnd(n) - 0.5), Math.sqrt(1 - Math.min(0.9, w[0] ** 2)) * 21, clamp(w[2] * 26, -18, 18) + 12 * (rnd(n + 4) - 0.5)]); };
const C3 = (t) => ROOF(20 - HEAVY * t, 0), S3 = fly([150, 78, 66], [[0, 1.2, -0.17, 27], [3.2, 1.2, -0.15, 24], [4.8, 1.55, 0.02, 24]]);
const V3 = [...volley(S3, 0.75, 1.8, 0.085, (t, n) => onRoof(C3(t), S3.at(t), n)), ...volley(S3, 2.2, 3.5, 0.085, (t, n) => onRoof(C3(t), S3.at(t), n + 40))], AWAY = V3.map(({ b, end }, n) => ({ t: end, a: b, b: add(b, unit([rnd(n) - 0.2, 0.7 + 0.5 * rnd(n + 2), 1.6 * (rnd(n + 5) - 0.5)]), 34) }));
const roof = {
  seconds: 4.8, words: ['The visor', 'It turns its roof to your fire. Nothing under it is hurt.'],
  events: [...hitsOf(V3, true), ...downwash(C3, 0, 4.8, 24, 0.1)],
  play(t) { const c = C3(t), L = lit([{ model: 'visor', at: c, yaw: WEST, state: { shut: 1, lean: mix(0.55, -0.5, ease((t - 0.7) / 0.9)), tilt: 1.1, charge: 0.75 * clamp((t - 1) / 3.5) } }, S3.thing(t), ...walkers(20, 0, HEAVY * t), ...GUNS]); return { ...chase(S3, t, { toward: [add(c, [0, -6, 0]), 0.75], back: 20, up: 7, fov: 52, side: -4 }), ...L, bolts: [...shotsAt(V3, t), ...AWAY.flatMap((s) => round(t, s.t, s.a, s.b, 170, PULSE))], near: [[c[0], 0], 60] }; },
};
const C4 = (t) => ROOF(34 - HEAVY * Math.min(t, 3), 4), S4 = fly([-104, 56, 78], [[0, -1.15, -0.09, 24], [2.6, -1.1, -0.07, 20], [3.6, -1.0, 0.0, 8], [5.4, -0.95, 0.0, 6]]), OPENS = 1.15, HEART = 3.05;
const V4 = volley(S4, 2.0, 3.0, 0.09, (t, n) => add(C4(t), [-5 + 3 * rnd(n), 2 + 5 * rnd(n + 3), 8 * (rnd(n + 6) - 0.5)])), R4 = rocketOf(2.35, HEART, add(S4.at(2.35), [0, -2, 0]), add(C4(HEART), [-5, 4, 0])), DOWN4 = HEART + 1.15;
const GUNFIRE = list(16, (n) => ({ t: 3.6 + 0.11 * n, a: add(muzzle(n % 3), [0, rnd(n) * 2, 0]), b: on(16 + 30 * rnd(n + 2), 30 * (rnd(n + 5) - 0.5) + 4, 3) })).map((s) => ({ ...s, end: lands(s.t, s.a, s.b, 330) }));
const falls4 = (t) => { const d = clamp(t - HEART, 0, 1.15); return add(C4(t), [0, -20 * d * d + 0, 0]); };
const heart = {
  seconds: 5.4, words: ['When its seams burn, it must open', 'Its heart is bare then. Or fly in low, under its roof.'],
  events: [...hitsOf(V4), ...R4.events, ...boom(HEART, R4.b, 2.0), ...boom(HEART + 0.3, add(R4.b, [4, 0, 10]), 1.1), ...boom(DOWN4, add(falls4(DOWN4), [0, -8, 0]), 1.6), ...flat(14, (i) => [puff(DOWN4 + 0.01 * i, add(falls4(DOWN4), [sin(i * 2.4) * 12, -10, cos(i * 2.4) * 20]), 7, [sin(i * 2.4) * 16, 4, cos(i * 2.4) * 16])]), ...list(34, (i) => { const t = HEART + 0.07 * i; return [t, { do: 'soot', at: add(falls4(t), [0, 8, 0]), size: 7, life: 1.8 }]; }), ...list(8, (i) => puff(OPENS + 0.05 * i, add(C4(OPENS), [8, 14, 30 * (i / 7 - 0.5)]), 6, [6, 12, 0])), ...downwash(C4, 0, HEART, 24, 0.1),
    ...GUNFIRE.flatMap((s) => [[s.t, { do: 'muzzle', at: s.a, color: 0xffd28a, light: 3 }], ...dust(s.end, s.b, 1.1)])],
  play(t) {
    const d = Math.max(0, t - HEART), c = falls4(t), bright = t < OPENS ? 0.75 + 0.25 * clamp(t / 0.6) : Math.max(0.2, 1 - (t - OPENS) * 0.5), L = lit([{ model: 'visor', at: c, yaw: WEST, pitch: -0.22 * clamp(d / 1.1), roll: 0.3 * clamp(d / 1.1) ** 2, power: d ? 0 : 1, state: { shut: 1 - ease((t - OPENS) / 0.75), lean: 0.3, tilt: 1.1, charge: d ? 0 : bright, crack: d ? 40 : 0 } }, S4.thing(t), ...walkers(34, 4, HEAVY * t).slice(0, d > 0.9 ? 3 : 5), ...GUNS]);
    return { ...chase(S4, t, { toward: [add(c, [0, -2, 0]), 0.8], back: 19, up: 5, fov: 46, side: 7, hits: [[HEART, 1.1], [DOWN4, 0.8]] }), ...L, lights: [...L.lights, ...R4.lights(t), ...(t < OPENS + 0.5 ? both.map((k) => ({ at: add(c, [-8 * k, 20, 0]), color: AMBER, size: 26 * clamp(t / 0.8) })) : [])], bolts: [...shotsAt(V4, t), ...R4.bolts(t), ...GUNFIRE.flatMap((s) => round(t, s.t, s.a, s.b, 330, SHELL))], near: [[c[0], 4], 60] };
  },
};

// ---------- the yoke ----------
const RACK = [-15, 0, 15].flatMap((z) => [-5.6, 5.6].map((x) => [x, -8.6, z]));
const SMOKES = [-122, -26], smoke = (secs) => flat(Math.floor(secs / 0.12), (i) => [[i * 0.12, { do: 'soot', at: on(SMOKES[0] + 8 * rnd(i), SMOKES[1] + 14 * (rnd(i + 4) - 0.5), 12), size: 9, life: 3 }], ...(i % 3 ? [] : [[i * 0.12, { do: 'flame', at: on(SMOKES[0] + 6 * rnd(i), SMOKES[1] + 14 * (rnd(i + 4) - 0.5), 8), color: 0xff8030, size: 8, life: 0.4 }]])]); // where the wall is hurt
const STOP5 = -52, H5 = (t) => { const q = clamp(t / 2.5), x = mix(64, STOP5, 1 - (1 - q) ** 2); return on(x, -20, mix(56, 29, ease(t / 2.6))); }, S5 = fly([104, 44, 92], [[0, 1.19, -0.08, 38], [2.4, 1.12, -0.05, 26], [3.4, 1.0, 0, 9], [5.6, 0.95, 0, 8]]), LET = [2.95, 3.2, 3.45];
/** Runner `n` of its six: clasped, let go, down, and off to the wall. */
const dropped = (n, t, holds, lets, yaw = WEST) => {
  const pair = 2 - Math.floor(n / 2), t0 = lets[2 - pair], own = add(holds(Math.min(t, t0)), put(yaw, RACK[n])), d = t - t0; if (d <= 0) return { model: 'runner', at: own, yaw, state: {} };
  const floor = G(own[0], own[2]), T = Math.sqrt(Math.max(0.1, own[1] - floor) / 21), q = Math.min(d, T), run = Math.max(0, d - T - 0.12); return run ? { ...goes('runner', own[0], own[2], SPEED * run * clamp(run / 0.5 + 0.4)), state: { far: 13464 + SPEED * run + 9 } } : { model: 'runner', at: [own[0], Math.max(floor, own[1] - 21 * q * q), own[2]], yaw, state: {} };
};
const touches = (holds, lets) => flat(6, (n) => { const t0 = lets[Math.floor(n / 2)], p = add(holds(t0), put(WEST, RACK[n])), T = t0 + Math.sqrt((p[1] - G(p[0], p[2])) / 21); return list(4, (i) => puff(T, on(p[0], p[2], 0.6), 3, [sin(i * 1.6) * 8, 2, cos(i * 1.6) * 8])); });
const carry = {
  seconds: 5.4, words: ['The yoke', 'Carries six runners in, and sets them down where the wall is weak.'],
  events: [...smoke(5.4), ...downwash(H5, 1.5, 5.4, 26, 0.05), ...touches(H5, LET)],
  play(t) { const c = H5(t), rock = 0.05 * sin(PI * clamp((t - 1.2) / 1.3)), state = { open: ease((t - 2.25) / 0.6), tilt: 1 - ease((t - 0.9) / 1.4) }, L = lit([{ model: 'yoke', at: c, yaw: WEST, pitch: 3 * rock * 0.8, state }, S5.thing(t), ...list(6, (n) => dropped(n, t, H5, LET)), ...GUNS]); return { ...chase(S5, t, { toward: [add(c, [-8 * ease((t - 3.4) / 1.4), -9, 0]), 0.85], back: 20, up: 4.5, fov: 46, side: 9 }), ...L, near: [[c[0], -20], 80] }; },
};
const HIT6 = 1.75, GONE6 = 2.35, H6 = (t) => { const d = Math.max(0, t - HIT6); return on(96 - 27 * Math.min(t, HIT6) - 27 * (1 - exp(-d)) * 0.9, -8 + 7 * d, 62 - 6 * Math.min(t, HIT6) - 2.5 * d * d); }, LIST = (t) => 0.5 * ease((t - HIT6) / 0.8) - 0.2 * ease((t - GONE6) / 0.7) + 0.05 * Math.max(0, t - GONE6);
const DEAD = [-YOKE.engine[0], 0, YOKE.engine[2]], deadAt = (t) => { const a = LIST(t), [x, y, z] = DEAD; return add(H6(t), put(WEST, [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z])); }; // its near hind engine
const S6 = fly([168, 48, 158], [[0, 0.95, -0.02, 28], [2.2, 0.75, -0.02, 14], [5.2, 0.7, 0.0, 6]]), V6 = volley(S6, 0.45, 1.75, 0.08, (t, n) => add(deadAt(t), [3 * (rnd(n) - 0.5), 5 * (rnd(n + 2) - 0.5), 3 * (rnd(n + 4) - 0.5)]));
const POD0 = add(H6(GONE6), [0, -36, 0]), FALL6 = Math.sqrt((POD0[1] - G(POD0[0], POD0[2])) / 24), LAND6 = GONE6 + FALL6, podAt = (t) => { const d = clamp(t - GONE6, 0, FALL6); return [POD0[0] - 9 * d, POD0[1] - 24 * d * d, POD0[2] + 2 * d]; };
const tips = {
  seconds: 5.2, words: ['Break an engine and it tips', 'It lets its load go early, far out in the open.'],
  events: [...hitsOf(V6), ...boom(HIT6, deadAt(HIT6), 1.5), ...list(46, (i) => { const t = HIT6 + 0.075 * i; return [t, { do: 'soot', at: deadAt(t), size: 6, life: 2.2 }]; }), ...boom(LAND6, add(podAt(LAND6), [0, 6, 0]), 2.4), ...boom(LAND6 + 0.2, add(podAt(LAND6), [4, 12, 6]), 1.4), ...list(18, (i) => puff(LAND6 + 0.01 * i, add(podAt(LAND6), [sin(i * 2.4) * 8, 1, cos(i * 2.4) * 8]), 8, [sin(i * 2.4) * 20, 6, cos(i * 2.4) * 20]))],
  play(t) {
    const c = H6(t), a = LIST(t), holds = t < GONE6, p = add(c, put(WEST, [34.5 * sin(a), -34.5 * cos(a), 0])), L = lit([{ model: 'yoke', at: c, yaw: WEST, roll: a, pitch: -0.12 * ease((t - HIT6) / 0.8), state: { open: ease((t - GONE6 + 0.35) / 0.4), tilt: 0.8, crack: t > HIT6 ? 14 : 0, dead: t > HIT6 } }, S6.thing(t), ...(t < LAND6 ? [{ model: 'pod', at: holds ? p : podAt(t), yaw: WEST, roll: holds ? a : a + 0.9 * (t - GONE6), state: {} }] : list(5, (i) => { const d = t - LAND6, g = i * 1.257 + 0.4, v = [sin(g) * 24, 30 + 9 * rnd(i), cos(g) * 24], q = Math.min(d, (v[1] / 21) * 0.98); return { model: 'pod piece', at: add(podAt(LAND6), [v[0] * q, 6 + v[1] * q - 21 * q * q, v[2] * q]), yaw: g, pitch: 2.4 * q, roll: 1.6 * q, state: {} }; })), ...GUNS]);
    return { ...chase(S6, t, { toward: [mix(add(c, [0, -14, 0]), add(podAt(t), [0, 16, 0]), 0.45 * ease((t - GONE6) / 0.5)), 0.85], back: 20, up: 4.5, fov: 48, side: 10, hits: [[HIT6, 0.7], [LAND6, 1.1]] }), ...L, bolts: shotsAt(V6, t), near: [[c[0], c[2]], 90] };
  },
};

// ---------- all of them, over army A at the wall ----------
const C7 = (t) => ROOF(-44 - HEAVY * t, 26, 33), Y7 = (t) => { const q = clamp(t / 2.4), x = mix(70, -34, 1 - (1 - q) ** 2); return on(x, -58, mix(66, 29, ease(t / 2.5)) + 34 * ease((t - 4.1) / 1.6)); }, LET7 = [2.7, 2.95, 3.2], Z7 = (t) => on(96 - 22 * t, -128, 78 - 3 * t);
const M7 = fly([46, 80, 0], [[0, 1.3, 0.02, 34], [2.6, 1.2, 0.02, 34], [3.2, 0.2, 0.5, 60], [5.6, -0.3, 0.1, 50]], MATE), SEEN7 = fly([46, 80, 0], [[0, 1.3, 0.02, 34], [2.6, 1.2, 0.02, 34], [9, 1.2, 0.02, 34]]), B7 = blow({ home: [-150, 104, -150], was: 2.4, mark: SEEN7.at, go: 2.4, hit: 3.35, past: 60, drift: [6, 0, 4], ring: 7 });
const S7 = fly([104, 66, 26], [[0, 1.5, -0.03, 18], [5.6, 1.4, -0.04, 14]]), V7 = volley(S7, 0.6, 4.6, 0.11, (t, n) => add(C7(t), [8 + 9 * rnd(n), 17, 34 * (rnd(n + 3) - 0.5)])).filter((_, n) => n % 16 < 9);
const together = {
  seconds: 5.6, words: ['With the army on the ground', 'One brings more, one covers them, one comes for you.'],
  events: [...BEFORE.all.events, ...hitsOf(V7, true), ...downwash(C7, 0, 5.6, 24, 0.12), ...downwash(Y7, 1.6, 4.6, 26, 0.08), ...touches(Y7, LET7), ...smoke(5.6)],
  play(t) {
    const g = BEFORE.all.play(t), yoke = Y7(t), L = lit([{ model: 'visor', at: C7(t), yaw: WEST, state: { shut: 1, lean: -0.35, tilt: 1.1, charge: 0.5 * clamp(t / 5) } }, { model: 'yoke', at: yoke, yaw: WEST, state: { open: ease((t - 2.1) / 0.6) - ease((t - 3.8) / 0.8), tilt: 1 - ease((t - 0.8) / 1.4) + 0.8 * ease((t - 4.2) / 1) } }, { model: 'yoke', at: Z7(t), yaw: WEST, state: { tilt: 0.9 } }, B7.thing(t), S7.thing(t), M7.thing(t), { model: 'pod', at: add(Z7(t), [0, -34.5, 0]), yaw: WEST, state: {} }, ...list(6, (n) => dropped(n, t, Y7, LET7))]);
    return { ...chase(S7, t, { toward: [[-70, 32, -14], 0.6], back: 24, up: 9, fov: 62, hits: [[B7.hit, 0.8]] }), things: [...L.things, ...g.things.filter((m) => m.model !== YOU)], lights: [...L.lights, ...B7.line(t), ...g.lights], rings: [...B7.rings(t).filter(() => t < 2.9 || t > B7.hit), ...g.rings], bolts: [...g.bolts, ...shotsAt(V7, t)], near: [[-20, 0], 130] };
  },
};
export const SCENES = { friend, dodge, roof, heart, carry, tips, together };
/** When what is heard happens, in each scene's own seconds (sky-sound.mjs). */
export const HEARD = { blows: { friend: [B1.go, B1.hit], dodge: [B2.go, B2.hit], together: [B7.go, B7.hit] }, guns: { dodge: V2, roof: V3, heart: V4, tips: V6, together: V7 }, rockets: { dodge: [4.35, OUT], heart: [2.35, HEART] }, opens: OPENS, falls: DOWN4, wall: GUNFIRE.map(({ t }) => t), lets: { carry: LET, together: LET7 }, tip: [HIT6, GONE6, LAND6] };
export const ROUND = { place: 'cairn', rows: [{ title: 'The Bloom\'s flyers', height: 700, shots: [{ label: '', ...together.play(3) }] }], scenes: Object.values(SCENES) };
