// The first half of the film of the Bloom's three middle-sized flyers: each at work in open space, as you meet it from your ship. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/flyers-space.js <out> --stills | --film      then flyers-ground.js, and flyers-sound.mjs over both
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { add, clamp, facing, less, mix, rnd, unit } from './field.js';
import { AMBER, HOT, MATE, battery, boom, breath, chase, fly, hitsOf, list, lit, placeOn, rocketOf, shotsAt, span, sparks, strike, thrown, volley } from './flight.js';
import { SKY } from './sky.js';

export const MODELS = [...SKY, ...ALL.filter((m) => m.name === MATE)];
const { sin, cos, PI, exp } = Math;

// ---------- the shutter: it stands in the way, and soaks up what you fire ----------
const S1 = fly([0, 0, 30], [[0, 0.02, 0.02, 20], [1.6, -0.42, 0.02, 26], [3.2, 0.36, 0.03, 26], [5.4, 0.3, 0.02, 18]]), WARD = [10, 8, -250];
const C1 = (t) => add(mix(S1.at(t - 0.45), WARD, 0.46), [0, 3, 0]), onBlades = (c, from, n) => { const w = unit(less(from, c)); return add(add(c, w, 26), [15 * (rnd(n) - 0.5), 17 * (rnd(n + 5) - 0.5), 4 * (rnd(n + 8) - 0.5)]); };
const V1 = volley(S1, 0.5, 4.5, 0.08, (t, n) => onBlades(C1(t), S1.at(t), n)).filter((_, n) => n % 18 < 13), soaked = (all, t, from = 0, to = 1) => mix(from, to, all.filter((s) => s.end < t).length / all.length);
/** What was fired at it glows where it went in. */
const embers = (all, t) => all.flatMap(({ b, end }) => { const d = t - end; return d > 0 && d < 0.45 ? [{ at: b, color: AMBER, size: 17 * (1 - d / 0.45) }] : []; });
const ward = (t, c, more = {}) => ({ model: 'shutter', at: c, ...facing(unit(less(S1.at(t - 0.3), c))), state: { breathe: breath(t), ...more } });
const GUARDED = (t) => [{ model: 'gunner', at: [-74, 34, -225], yaw: 2.4, state: { breathe: breath(t, 1), aim: [80, 10, -40] } }, { model: 'striker', at: [86, 26, -215], yaw: 2.6, state: { breathe: breath(t, 2) } }];
const soak = {
  seconds: 4.8, words: ['The shutter', 'It gets between you and the others, and soaks up your fire.'],
  events: V1.map(({ b, end }) => [end, { do: 'spray', at: b, color: AMBER, light: 1 }]),
  play(t) { const c = C1(t), L = lit([ward(t, c, { glow: soaked(V1, t) }), S1.thing(t), ...GUARDED(t)]); return { ...chase(S1, t, { fov: 52, toward: [c, 0.6], side: -3 }), ...L, lights: [...L.lights, ...embers(V1, t)], bolts: shotsAt(V1, t) }; },
};
// Full, it throws it all back; then its eye is bare.
const C2 = [4, 5, -122], OPENS = 1.15, THROWS = 1.45, S2 = fly([-4, 0, 22], [[0, 0, 0.02, 18], [1.1, -0.1, 0.05, 20], [1.45, -1.15, 0.4, 78], [2.15, -0.75, 0.15, 60], [2.75, 0.55, -0.24, 26], [3.6, 0.85, -0.2, 12], [6, 0.95, -0.16, 5]]);
const WAY2 = unit(less(S2.at(0.9), C2)), B2 = thrown(THROWS, add(C2, WAY2, 6), WAY2, { n: 74, half: 0.62, speed: 120, life: 2.6 }), HIT2 = 4.4, EYE2 = add(C2, WAY2, 7);
const V2 = volley(S2, 3.0, 4.35, 0.085, (t, n) => add(EYE2, [7 * (rnd(n) - 0.5), 7 * (rnd(n + 3) - 0.5), 0])), R2 = rocketOf(3.75, HIT2, add(S2.at(3.75), [0, -2, 0]), EYE2);
const throwBack = {
  seconds: 5.6, words: ['Full, it throws it all back', 'Then its eye is bare for three seconds. Or go round it from the start.'],
  events: [...sparks(THROWS, add(C2, WAY2, 16), 20, 14), ...hitsOf(V2), ...R2.events, ...boom(HIT2, EYE2, 1.5), ...boom(HIT2 + 0.35, add(C2, [9, 5, 4]), 1.0), ...boom(HIT2 + 0.7, add(C2, [-10, -4, 8]), 1.1)],
  play(t) {
    const d = Math.max(0, t - HIT2), w = { model: 'shutter', at: add(C2, WAY2, -10 * (1 - exp(-d * 2))), ...facing(WAY2), roll: 0.7 * d * d, state: { breathe: breath(t), open: span(t, OPENS, OPENS + 0.35) - 0.25 * d, glow: t < THROWS ? 0.85 + 0.15 * sin(t * 26) : Math.max(0.12, 1 - (t - THROWS) * 1.6), dead: d ? 1 : 0, crack: d ? 40 : 0, aim: null } }, L = lit([w, S2.thing(t)]), f = clamp((t - THROWS) / 0.4);
    return { ...chase(S2, t, { fov: 56, toward: [C2, mix(0.45, 0.72, span(t, 2.2, 3.2))], hits: [[THROWS, 0.9], [HIT2, 1.1]] }), ...L, lights: [...L.lights, ...B2.lights(t), ...R2.lights(t), ...(t < THROWS && t > 0.2 ? [{ at: add(C2, WAY2, 22), color: AMBER, size: 60 * span(t, 0.2, THROWS) }] : f < 1 && t >= THROWS ? [{ at: add(C2, WAY2, 18), color: HOT, size: 130 * (1 - f) }] : [])], bolts: [...B2.bolts(t), ...shotsAt(V2, t), ...R2.bolts(t)],
      rings: f > 0 && f < 1 ? [30, 52].map((r) => ({ at: add(C2, WAY2, 24), radius: 12 + r * f, color: 0xffa050, light: 1.2 * (1 - f), thick: 0.04, turn: [facing(WAY2).pitch, facing(WAY2).yaw, 0] })) : [] };
  },
};

// ---------- the striker ----------
const S3 = fly([0, 0, 40], [[0, 0.1, 0.02, 34], [1.75, 0.1, 0.02, 34], [2.2, -1.1, 0.3, 74], [2.8, -0.3, 0.1, 44], [3.6, 0.7, -0.05, 18], [6, 0.95, -0.08, 9]]), SEEN3 = fly([0, 0, 40], [[0, 0.1, 0.02, 34], [9, 0.1, 0.02, 34]]);
const T3 = (t) => { const at = add([-46, 14, -178], [5, 0, 1], t), k = span(t, 0, 1.2), f = facing(unit(less(SEEN3.at(Math.min(t, 2.3)), at))); return { model: 'striker', at, yaw: mix(f.yaw - 0.9, f.yaw, k), pitch: f.pitch * k }; };
const K3 = strike({ aims: 0.8, go: 2.3, thing: T3, mark: SEEN3.at, past: 260 }), OUT3 = 4.55, V3 = volley(S3, 3.35, 4.5, 0.085, (t, n) => placeOn(T3(t), [6 + 4 * rnd(n), 8 * (rnd(n + 2) - 0.5), 14 * (rnd(n + 4) - 0.5)])), R3 = rocketOf(3.9, OUT3, add(S3.at(3.9), [0, -2, 0]), placeOn(T3(OUT3), [4, 2, 2]));
const lance = {
  seconds: 5.3, words: ['The striker', 'It draws its whole body apart, shows its line, and fires. Turn out of the line.'],
  events: [[K3.go, { do: 'muzzle', at: placeOn(T3(K3.go), [0, 0, -38]), color: 0xffa050, light: 6 }], ...hitsOf(V3), ...R3.events, ...boom(OUT3, R3.b, 2.2), ...boom(OUT3 + 0.3, placeOn(T3(OUT3), [2, 0, 22]), 1.5)],
  play(t) { const d = Math.max(0, t - OUT3), own = T3(t), st = { ...K3.state(t), breathe: breath(t), aim: [0, 0, -90], dead: d ? 1 : 0, crack: d ? 30 : 0 }, L = lit([{ ...own, roll: 0.8 * d * d, pitch: own.pitch - 0.3 * d, state: st }, S3.thing(t)]); return { ...chase(S3, t, { fov: 54, toward: [own.at, mix(0.45, 0.66, span(t, 2.6, 3.4))], hits: [[K3.go, 1.1], [OUT3, 0.9]] }), ...L, lights: [...L.lights, ...K3.lights(t), ...R3.lights(t)], rings: K3.rings(t), bolts: [...shotsAt(V3, t), ...R3.bolts(t)] }; },
};

// ---------- the gunner ----------
const S4 = fly([-60, 0, 26], [[0, -0.8, 0.02, 34], [2.2, -1.15, 0.1, 36], [3.6, -0.75, 0.0, 34], [6, -0.6, -0.08, 30]]), M4 = fly([-34, 14, -22], [[0, -1.1, 0.0, 34], [2.4, -1.35, 0.16, 40], [6, -0.9, 0.05, 38]], MATE);
const T4 = (t) => ({ model: 'gunner', at: [-34 + 32 * t, 14, -112 - 5 * t], yaw: -1.75 + 0.07 * t, roll: 0.05 * sin(t) }), aim4 = (t) => (t % 2.4 < 1.5 ? S4.at(t + 0.35) : M4.at(t + 0.35));
const F4 = battery(0.4, 4.6, T4, aim4, (t, n, i, from) => { const to = aim4(t), w = unit(less(to, from)), g = n * 2.4, r = 5 + 5 * rnd(n); return add(add(to, [cos(g) * r, sin(g) * r, 0]), w, 120); });
const broadside = {
  seconds: 4.8, words: ['The gunner', 'Their plain fighting ship. It holds off your side, and three guns follow you.'],
  events: F4.events,
  play(t) { const own = T4(t), L = lit([{ ...own, state: { aim: placeAim(own, aim4(t)), kick: F4.kick(t), breathe: breath(t), charge: 0.3 } }, S4.thing(t), M4.thing(t)]); return { ...chase(S4, t, { fov: 54, toward: [add(own.at, [0, -4, 0]), 0.62], back: 21, up: 6 }), ...L, lights: [...L.lights, ...F4.lights(t)], bolts: F4.bolts(t) }; },
};
/** `at` as a flyer's guns are told of it, smoothly. */
function placeAim(own, at) { const c = cos(own.yaw), s = sin(own.yaw), [x, y, z] = less(at, own.at); return [x * c - z * s, y, x * s + z * c]; }
const S5 = fly([-10, -44, 44], [[0, 0.05, 0.1, 30], [1.6, 0.0, 0.18, 26], [3.4, -0.14, 0.14, 18], [6, -0.2, 0.1, 12]]), T5 = (t) => ({ model: 'gunner', at: [6, 0, -84 - 13 * t], yaw: 0.25 - 0.09 * t, roll: -0.12 }), M5 = fly([60, 40, -70], [[0, 0.8, 0.05, 40], [6, 1.3, 0.1, 40]], MATE);
const OFF5 = [2.5, 4.05], F5 = battery(0.3, OFF5[1], T5, (t) => M5.at(t + 0.3), (t, n, i, from) => { const to = M5.at(t + 0.3), g = n * 2.4; return add(add(to, [cos(g) * 7, sin(g) * 7, 0]), unit(less(to, from)), 90); }, { guns: [0, 2], stops: [99, 0, OFF5[0]] }), mount = (i, t) => placeOn(T5(t), [[2.5, 17, 2], [-12.5, -0.5, -31], [25, -2, 3.5]][i]);
const V5 = [...volley(S5, 1.0, 2.45, 0.085, (t, n) => add(mount(2, t), [5 * (rnd(n) - 0.5), 5 * (rnd(n + 3) - 0.5), 5 * (rnd(n + 5) - 0.5)])), ...volley(S5, 2.75, 4.0, 0.085, (t, n) => add(placeOn(T5(t), [-10, -9, 6]), [8 * (rnd(n) - 0.5), 3 * (rnd(n + 3) - 0.5), 8 * (rnd(n + 5) - 0.5)]))], R5 = rocketOf(3.4, OFF5[1], add(S5.at(3.4), [0, -2, 0]), placeOn(T5(OFF5[1]), [-6, -9, 12]));
const beneath = {
  seconds: 5.0, words: ['No gun covers its belly', 'Come from under it. Or shoot its guns off, one by one.'],
  events: [...F5.events, ...hitsOf(V5), ...R5.events, ...boom(OFF5[0], mount(2, OFF5[0]), 1.5), ...sparks(OFF5[0], mount(2, OFF5[0]), 12, 5), ...boom(OFF5[1], R5.b, 1.5), ...boom(OFF5[1] + 0.3, placeOn(T5(OFF5[1]), [12, 0, 20]), 1.1), ...boom(OFF5[1] + 0.6, placeOn(T5(OFF5[1]), [-10, 4, -14]), 1.6), ...list(20, (i) => { const t = OFF5[0] + 0.08 * i; return [t, { do: 'soot', at: mount(2, t), size: 4, life: 1.2 }]; })],
  play(t) {
    const own = T5(t), d = Math.max(0, t - OFF5[1]), g = Math.max(0, t - OFF5[0]), lost = [0, 0, g > 0 ? 1 : 0];
    const L = lit([{ ...own, roll: own.roll - 0.5 * d * d, pitch: -0.3 * d, state: { aim: placeAim(own, M5.at(t + 0.3)), kick: d ? [0, 0, 0] : F5.kick(t), lost, breathe: breath(t), dead: d ? 1 : 0, crack: d ? 40 : 0 } }, S5.thing(t), M5.thing(t)]);
    return { ...chase(S5, t, { fov: 52, toward: [add(own.at, [2, -4, 0]), 0.7], back: 20, up: 4, side: -5, hits: [[OFF5[0], 0.5], [OFF5[1], 1.1]] }), ...L, lights: [...L.lights, ...F5.lights(t), ...R5.lights(t)], bolts: [...F5.bolts(t), ...shotsAt(V5, t), ...R5.bolts(t)] };
  },
};
export const SCENES = { soak, throwBack, lance, broadside, beneath };
/** When what is heard happens, in each scene's own seconds (flyers-sound.mjs). */
export const HEARD = { guns: { soak: V1, throwBack: V2, lance: V3, beneath: V5 }, theirs: { broadside: F4.shots, beneath: F5.shots }, rockets: { throwBack: [3.75, HIT2], lance: [3.9, OUT3], beneath: [3.4, OFF5[1]] }, throws: { throwBack: [OPENS, THROWS] }, strikes: { lance: [0.8, K3.go] }, off: { beneath: OFF5[0] } };
export const ROUND = { place: 'space', sky: ['blue', 4.14], rows: [{ height: 700, shots: [{ label: '', ...soak.play(3) }] }], scenes: Object.values(SCENES) };
