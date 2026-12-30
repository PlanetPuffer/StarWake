// The second part of the film of the Crescent and its pods, from the ground at Cairn: the ship small and pale in the sky, lines of fire leaving it, one met by flak; two land among the
// outer guns, dig in and open, and the bells come out for a gun. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/crescent-ground.js <out> --stills | --film
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { BELLS } from './bells.js';
import { HOT, SHOT, at, mouth, shotLights, shotThing, trooper } from './bell-crowd.js';
import { SHIPS, STREAKS, coming, shards, spray } from './crescent-pods.js';
import { EARTH, FLAK, GUN, GUNS, SHELL, add, barrage, clamp, dust, ease, lands, less, mix, notch, on, rnd, round, shaken, shock, unit } from './field.js';
import { PODS } from './pod.js';
import { impact } from './shell-pods.js';

const BATTERY = 'defence flakbattery';
export const MODELS = [...SHIPS.filter((m) => m.name !== 'planet'), ...STREAKS, ...PODS, ...BELLS, SHOT, ...ALL.filter((m) => [GUN, FLAK, BATTERY].includes(m.name))];
const { sin, cos, PI } = Math;
// ---------- the ship in the sky ----------
const HIGH = unit([-0.94, 0.47, -0.45]).map((v) => v * 2100), LEAVES = add(HIGH, [-10, -85, 30]), SHIP = (t) => ({ model: 'crescent far', at: add(HIGH, [-2.5 * t, -0.6 * t, 1.5 * t]), yaw: -0.5, pitch: -0.6, scale: 0.85, state: { air: 0x8fa9d2, thick: 0.52 } });
/** The outer guns, on the plain before the wall. */
const OUTER = [[-86, 0, BATTERY, -1.2], [8, -10, BATTERY, 1.2], [-128, 66, GUN, 1.4]].map(([x, z, model, yaw]) => ({ model, at: on(x, z), yaw, scale: model === BATTERY ? 1 : 1.25 })), BARREL = (i) => add(OUTER[i].at, [0, 8, 0]);
const A = on(-34, 22), B = on(-86, -74);

// 1. They leave it and come.
const EYE = [58, 13, 70], C = [[[-300, 210], 5.3], [[-420, -190], 6.0], [[-150, -40], 6.6, 0], [[-520, 60], 7.4], [[-34, 22], 7.6], [[-86, -74], 8.3]].map(([[x, z], hits]) => coming(LEAVES, on(x, z), hits, 5.2));
const MET = C[2], BURSTS = 5.35, HELD_UP = barrage(3.4, BURSTS - 0.25, 0.07, (t, n) => { const k = clamp((t - 3.4) / 1.6), wide = mix(60, 13, k); return add(MET.at(Math.min(t + 0.1, BURSTS)), [(rnd(n) - 0.5) * wide, (rnd(n + 3) - 0.5) * wide, (rnd(n + 7) - 0.5) * wide]); });
const flak = HELD_UP.events.flatMap(([t, e]) => (e.do === 'muzzle' ? [[t, e]] : e.do === 'debris' ? [[t, { do: 'flame', at: e.at, color: 0xffd090, size: 9, life: 0.16 }], [t, { do: 'soot', at: e.at, size: 5, life: 1.1 }]] : []));
const FALLING = MET.up(BURSTS).map((v) => -v * 90);
const skyward = {
  seconds: 6.4, words: ['From the ground', 'The ship stands far off. Its pods come down in lines of fire.'],
  events: [...flak, [BURSTS, { do: 'explosion', at: MET.at(BURSTS), size: 4 }], [BURSTS + 0.12, { do: 'explosion', at: add(MET.at(BURSTS), [8, -6, 4]), size: 2.6 }], [BURSTS, { do: 'debris', at: MET.at(BURSTS), size: 18 }], ...spray(BURSTS, MET.at(BURSTS), FALLING), ...impact(5.3, C[0].land, 0.8), ...impact(6.0, C[1].land, 0.8)],
  play(t) {
    const q = ease((t - 2.2) / 3.2), eye = shaken([EYE[0] - 1.5 * t, EYE[1], EYE[2] - 2 * t], t, [[5.35, 0.8]]);
    return { eye, look: add(eye, mix(unit([-0.84, 0.36, -0.55]), unit([-0.88, 0.28, -0.48]), q)), fov: mix(44, 54, q), near: [[-50, 0], 220],
      things: [SHIP(t), ...GUNS, ...OUTER, ...C.flatMap((p) => (p === MET && t >= BURSTS ? shards(MET.at(BURSTS), t - BURSTS, FALLING) : p.things(t, eye)))], lights: C.flatMap((p) => (p === MET && t >= BURSTS ? [] : p.lights(t, eye))), bolts: HELD_UP.at(t) };
  },
};

// 2. Two among the outer guns.
const DOWN = [coming(LEAVES, A, 1.3, 5.2), coming(LEAVES, B, 2.3, 5.2)], beat = (t) => 0.5 + 0.5 * sin(t * 5.2);
const glow = (p, t, k) => [16, 30, 44].map((y) => ({ at: add(p, [0, y * 0.75, 0]), color: 0xff7a28, size: (24 + 18 * beat(t)) * k }));
const stood = (t, p, hits, state = {}, yaw = 0) => (t >= hits ? [{ model: 'crater', at: p, state: { earth: EARTH } }, { model: 'pod', at: p, yaw, roll: 0.04, state }] : []);
const YAW = [0.09, 0.3];
const TRY = barrage(0.1, 1.9, 0.11, (t, n) => add(DOWN[1].at(t + 0.1), [70 * (rnd(n) - 0.5), 60 * (rnd(n + 2) - 0.5), 70 * (rnd(n + 5) - 0.5)]));
const land = {
  seconds: 4.4, words: ['Down among the outer guns', 'Each drills itself in, its seams alight.'],
  events: [...TRY.events.filter(([, e]) => e.do === 'muzzle'), ...impact(1.3, A, 0.7), ...impact(2.3, B, 0.7), ...Array.from({ length: 34 }, (_, i) => { const p = i % 2 ? A : B, a = i * 2.4; return [(i % 2 ? 1.9 : 2.9) + i * 0.05, { do: i % 4 ? 'billow' : 'debris', at: add(p, [sin(a) * 13, 2, cos(a) * 13]), way: [0, 6, 0], size: i % 4 ? 4 : 5, life: 1.4 }]; })],
  play(t) {
    const eye = shaken([50 - 2.4 * t, 17 + 0.5 * t, 46 - 1 * t], t, [[1.3, 3.0], [2.3, 1.6]]), sinks = (h) => 3 * (1 - ease((t - h) / 1.1)), turns = (h) => 1.6 * ease((t - h) / 1.3);
    return { eye, look: [-62, 20 + 44 * (1 - ease(t / 1.4)), -26], fov: 56, near: [[-50, -10], 130], things: [...GUNS, ...OUTER, ...DOWN.flatMap((p) => p.things(t, eye)), ...[A, B].flatMap((p, i) => { const h = DOWN[i].hits; return stood(t, p, h, {}, YAW[i] - 1.6 + turns(h)).map((x) => (x.model === 'pod' ? { ...x, at: add(p, [0, sinks(h), 0]) } : x)); })],
      lights: [...DOWN.flatMap((p) => p.lights(t, eye)), ...[A, B].flatMap((p, i) => { const h = DOWN[i].hits; return t < h ? [] : [{ at: add(p, [0, 8, 0]), color: 0xffd8a0, size: 130 * Math.exp(-(t - h) * 5) }, ...glow(p, t, clamp((t - h - 0.7) / 1.3))]; })], rings: [...shock(t, 1.3, A, 150), ...shock(t, 2.3, B, 150)], bolts: TRY.at(t) };
  },
};

// 3. It opens, and the bells go for the gun.
const OPENS = 0.6, opened = (t, from = OPENS) => { const q = clamp((t - from) / 0.62); return q <= 0 ? 0.03 * clamp(t / from) : q < 1 ? q ** 2.2 : 1 - 0.07 * sin((t - from - 0.62) * 12) * Math.exp(-(t - from - 0.62) * 5); };
const GUN_AT = OUTER[0].at, TO = Math.atan2(GUN_AT[2] - A[2], -(GUN_AT[0] - A[0])), DIES = 6.1;
const SQUAD = [[1.5, 0, 0], [-1.5, -6.2, 0.6], [-1.8, 6.2, -0.5], [-8, 0.6, 0.12], [-8.5, -6.8, 1.15], [-8.5, 6.8, -0.95]].map(([ahead, side, off], i) => ({ x: A[0] - cos(TO) * ahead - sin(TO) * side, z: A[2] + sin(TO) * ahead - cos(TO) * side, turn: TO - off, beat: rnd(i + 2), pace: 2.8 + 0.14 * rnd(i + 3), breath: 6 * rnd(i + 4), big: 0.95 + 0.1 * rnd(i + 7), go: 0.95 + 0.24 * i }));
const FIRE = SQUAD.map((c, i) => { const all = []; for (let t = 2.5 + 0.35 * i; t < DIES; t += 1.25 + 0.3 * rnd(i)) all.push(t, t + 0.3); return all; });
const stands = (i, t) => { const c = SQUAD[i], own = Math.max(0, t - c.go), p = at(c, own), r = Math.hypot(p[0] - A[0], p[1] - A[2]), up = 5.6 * (1 - ease((r - 8) / 40)); return { c, own, up }; };
const rise = (i, t) => { const { c, own, up } = stands(i, t), b = trooper('skirt', c, own, { shots: FIRE[i].map((s) => s - c.go), watch: [GUN_AT[0], GUN_AT[2]], up: 0.04 }); return { ...b, at: add(b.at, [0, up, 0]) }; };
const SHOTS = SQUAD.flatMap((c, i) => FIRE[i].map((t, n) => { const { own, up } = stands(i, t), from = add(mouth('skirt', c, own), [0, up, 0]), to = add(BARREL(0), [8 * (rnd(n + i) - 0.5), -4 + 6 * rnd(n * 3 + i), 8 * (rnd(n + i * 5) - 0.5)]); return { t, from, to, way: unit(less(to, from)), end: lands(t, from, to, 120) }; }));
const BACK = Array.from({ length: 44 }, (_, n) => 1.5 + n * 0.1).filter((t) => t < DIES - 0.1 && t % 0.9 < 0.55).map((t, n) => { const from = add(add(BARREL(0), unit(less(A, GUN_AT)), 9), [0, 0, (n % 2 ? 2 : -2)]), to = add(A, [-20 + 26 * rnd(n), 3 + 5 * rnd(n + 1), 26 * (rnd(n + 2) - 0.5)]); return [t, from, to]; });
const open = {
  seconds: 6.9, words: ['The bells come out', 'Hard shells on four walls of plate. They go for the nearest gun.'],
  events: [[OPENS, { do: 'explosion', at: add(A, [0, 16, 0]), size: 0.9 }], ...Array.from({ length: 26 }, (_, i) => { const a = i * 2.4; return [OPENS + 0.02 * i, { do: 'billow', at: add(A, [sin(a) * 9, 4 + 8 * rnd(i), cos(a) * 9]), way: [sin(a) * 26, 6, cos(a) * 26], size: 5, life: 1.2 }]; }), ...[0, 1, 2, 3, 4].flatMap((i) => { const a = i * (2 * PI / 5) - YAW[0]; return dust(OPENS + 0.64, add(A, [sin(a) * 36, 0, -cos(a) * 36]), 2.2); }),
    ...SHOTS.flatMap(({ t, from, to, end }) => [[t, { do: 'muzzle', at: from, color: HOT, light: 2 }], [end, { do: 'hit', at: to }], [end, { do: 'flame', at: to, color: 0xff9a40, size: 4, life: 0.15 }]]), ...BACK.flatMap(([t, from, to]) => [[t, { do: 'muzzle', at: from, color: 0xffd28a, light: 3 }], [lands(t, from, to, 330), { do: 'billow', at: to, way: [0, 5, 0], size: 2.6, life: 0.7 }], [lands(t, from, to, 330), { do: 'hit', at: to }]]),
    [DIES, { do: 'explosion', at: BARREL(0), size: 0.5 }], ...Array.from({ length: 14 }, (_, i) => [DIES + 0.05 * i, { do: 'flame', at: add(BARREL(0), [8 * (rnd(i) - 0.5), i * 0.7 - 6, 8 * (rnd(i + 3) - 0.5)]), color: 0xff8a30, size: 7, life: 0.5 }]), [DIES, { do: 'debris', at: BARREL(0), size: 14 }], ...Array.from({ length: 12 }, (_, i) => [DIES + 0.15 + i * 0.07, { do: 'soot', at: add(BARREL(0), [0, 2 + i, 0]), size: 5, life: 1.6 }])],
  play(t) {
    const o = opened(t), out = t > OPENS + 0.2, q = ease((t - 1.6) / 4), eye = shaken(mix([-70, 22, 78], [-92, 12, 42], q), t, [[OPENS, 0.9], [OPENS + 0.62, 1.0], [DIES, 1.2]]);
    return { eye, look: mix(add(A, [-12, 14, 0]), add(mix(A, GUN_AT, 0.55), [0, 4.5, 0]), q), fov: mix(52, 48, q), near: [[-60, 10], 90],
      things: [...GUNS, ...OUTER, ...stood(9, A, 0, { open: o < 1 ? notch(o, 24) : 1 }, YAW[0]), ...stood(9, B, 0, { open: notch(clamp((t - 2.4) / 0.8) ** 2, 16) }, YAW[1]), ...(out ? SQUAD.map((_, i) => rise(i, t)) : []), ...SHOTS.flatMap(({ t: t0, from, to, way, end }) => (t >= t0 && t < end ? [shotThing(add(from, way, (t - t0) * 120), way)] : []))],
      lights: [...glow(A, t, t < OPENS ? 1.3 + t : 0), ...glow(B, t, t < 2.4 ? 1 : 0), { at: add(A, [0, 11, 0]), color: 0xffb060, size: t < OPENS ? 0.01 : 18 + 50 * Math.exp(-(t - OPENS) * 4) }, ...SHOTS.flatMap(({ t: t0, from, way, end }) => (t >= t0 && t < end ? shotLights(add(from, way, (t - t0) * 120), way) : []))], bolts: BACK.flatMap(([t0, from, to]) => round(t, t0, from, to, 330, SHELL)) };
  },
};
export const SCENES = { skyward, land, open };
/** When what is heard happens, in each scene's own seconds (crescent-sound.mjs). */
export const HEARD = { falls: [5.3, 6.0], met: BURSTS, lands: DOWN.map((p) => p.hits), opens: OPENS, other: 2.4, theirs: SHOTS.map((s) => s.t), back: BACK.map(([t]) => t), dies: DIES };
export const ROUND = { place: 'cairn', film: [1920, 1080], rows: [{ height: 700, shots: [{ label: '', ...open.play(4) }] }], scenes: Object.values(SCENES) };
