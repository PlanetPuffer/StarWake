// The second half of the film of the Bloom's three middle-sized flyers: the same over Cairn, against the wall's guns and what stands under it. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/flyers-ground.js <out> --stills | --film      after flyers-space.js, and flyers-sound.mjs over both
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { G, GUNS, POSTS, SHELL, TOP, add, clamp, dust, facing, lands, less, mix, muzzle, on, rnd, round, unit } from './field.js';
import { AMBER, HOT, MATE, battery, boom, breath, chase, flat, fly, hitsOf, list, lit, placeOn, rocketOf, shotsAt, span, sparks, strike, thrown, volley } from './flight.js';
import { PODS } from './pod.js';
import { SKY } from './sky.js';

const { sin, cos, PI, exp } = Math, WEST = PI / 2, TANK = 'attacker hegemony tank', FLAK = 'attacker hegemony field-flaktank';
export const MODELS = [...SKY, ...PODS, ...ALL.filter((m) => [MATE, TANK, FLAK, ...GUNS.map((g) => g.model)].includes(m.name))];
/** A pod of theirs, dug in at [x, z]. */
const pod = (x, z, yaw = 0) => [{ model: 'pod', at: on(x, z, -5), yaw, state: {} }, { model: 'crater', at: on(x, z), state: {} }];
const placeAim = (own, at) => { const c = cos(own.yaw), s = sin(own.yaw), [x, y, z] = less(at, own.at); return [x * c - z * s, y, x * s + z * c]; };
const smoke = (x, z, a, b, size = 7) => list(Math.floor((b - a) / 0.09), (i) => [a + i * 0.09, { do: 'soot', at: on(x + 4 * rnd(i), z + 5 * (rnd(i + 4) - 0.5), 8), size, life: 2.4 }]);
/** What its fires blow off the ground under `p(t)`. */
const downwash = (p, a, b, wide) => flat(Math.floor((b - a) / 0.1), (i) => { const t = a + i * 0.1, g = i * 2.4, [x, , z] = p(t); return [[t, { do: 'billow', at: on(x + sin(g) * wide, z + cos(g) * wide, 1), way: [sin(g) * 15, 2.4, cos(g) * 15], size: 3.6, life: 1.1 }]]; });

// ---------- the shutter: between the wall's guns and two pods still digging in; then their own shells come back at them ----------
const CA = (t) => on(-6 - 5 * Math.min(t, 3), -6, 36), FULL = 2.75, BACK = 3.05, SA = fly([24, 40, 116], [[0, 0.42, -0.02, 15], [3, 0.5, 0.0, 11], [6, 0.6, 0.02, 7]]), WAYA = unit(less(on(POSTS[1][0], 0, 20), CA(BACK)));
const SHELLS = list(26, (n) => { const t = 0.05 + n * 0.1, a = add(muzzle(n % 3), [0, rnd(n) * 2, 0]), c = CA(t + 0.4), w = unit(less(a, c)), b = add(add(c, w, 26), [0, 20 * (rnd(n + 3) - 0.4), 26 * (rnd(n + 7) - 0.5)]); return { t, a, b, end: lands(t, a, b, 330) }; });
const BA = thrown(BACK, add(CA(BACK), WAYA, 6), WAYA, { n: 70, half: 0.62, speed: 150, end: ({ from, way }) => { for (let d = 0; d < 400; d += 4) { const [x, y, z] = add(from, way, d); if (x < -122 && x > -200 && y < G(x, z) + TOP || y < G(x, z)) return d / 150; } return 2; } }), DOWNS = BA.all.filter((b) => b.stop < 2).map((b) => [b.t + b.stop, add(b.from, b.way, b.v * b.stop)]).filter(([, [x]]) => x < -70);
const WRECK = [[4.15, 1], [4.4, 0]];
const over = {
  seconds: 5.2, words: ['Over the ground', "It shields the pods from the wall's guns, then gives it all back."],
  events: [...SHELLS.flatMap((s) => [[s.t, { do: 'muzzle', at: s.a, color: 0xffd28a, light: 3 }], [s.end, { do: 'spray', at: s.b, color: AMBER, light: 1.4 }], [s.end, { do: 'flame', at: s.b, color: 0xffb060, size: 5, life: 0.12 }]]), ...sparks(BACK, add(CA(BACK), WAYA, 18), 18, 14), ...DOWNS.filter((_, i) => i % 2 === 0).flatMap(([t, p]) => dust(t, p, 1.6)), ...WRECK.flatMap(([t, i]) => [...boom(t, on(...POSTS[i], TOP + 5), 1.6), ...smoke(...POSTS[i], t, 5.2)]), ...downwash(CA, 0, 5.2, 24)],
  play(t) {
    const c = CA(t), f = clamp((t - BACK) / 0.45), L = lit([{ model: 'shutter', at: c, ...facing(WAYA), state: { breathe: breath(t), open: Math.round(20 * span(t, FULL, FULL + 0.32)) / 20, glow: t < BACK ? clamp(t / 2.4) : Math.max(0.12, 1 - (t - BACK) * 1.4) } }, SA.thing(t), ...pod(26, -2), ...pod(52, -40, 1), ...GUNS]);
    return { ...chase(SA, t, { fov: 58, toward: [add(mix(c, on(-120, 20, 20), 0.36), [0, -9, 0]), 0.85], side: 6, up: 8, hits: [[BACK, 0.7], [WRECK[0][0], 0.6]] }), ...L, lights: [...L.lights, ...BA.lights(t), ...SHELLS.flatMap(({ b, end }) => { const d = t - end; return d > 0 && d < 0.5 ? [{ at: b, color: AMBER, size: 20 * (1 - d / 0.5) }] : []; }), ...(f > 0 && f < 1 ? [{ at: add(c, WAYA, 16), color: HOT, size: 130 * (1 - f) }] : [])], bolts: [...SHELLS.flatMap((s) => round(t, s.t, s.a, s.b, 330, SHELL)), ...BA.bolts(t)],
      rings: f > 0 && f < 1 ? [30, 50].map((r) => ({ at: add(c, WAYA, 22), radius: 12 + r * f, color: 0xffa050, light: 1.2 * (1 - f), thick: 0.04, turn: [facing(WAYA).pitch, facing(WAYA).yaw, 0] })) : [], near: [[c[0], c[2]], 90] };
  },
};

// ---------- the striker takes a gun off the wall ----------
const SB = fly([-22, 58, -112], [[0, 2.5, -0.1, 14], [2.4, 2.35, -0.08, 14], [6, 2.2, -0.05, 12]]), MARKB = on(...POSTS[1], TOP + 5), TB = (t) => { const at = add(on(10, 8, 44), [-5, 0, -1], t), f = facing(unit(less(MARKB, at))); return { model: 'striker', at, yaw: mix(f.yaw + 0.5, f.yaw, span(t, 0, 1)), pitch: f.pitch }; }, KB = strike({ aims: 0.6, go: 2.1, thing: TB, mark: () => MARKB });
const snipe = {
  seconds: 4.0, words: ['The striker', "It picks off the wall's guns, and your wingmen, the same way."],
  events: [[KB.go, { do: 'muzzle', at: placeOn(TB(KB.go), [0, 0, -38]), color: 0xffa050, light: 6 }], ...boom(KB.end, MARKB, 1.7), ...boom(KB.end + 0.25, add(MARKB, [6, 4, 8]), 1.1), ...sparks(KB.end, MARKB, 16, 9), ...smoke(...POSTS[1], KB.end, 4), ...downwash((t) => TB(t).at, 0, 4, 20)],
  play(t) { const own = TB(t), L = lit([{ ...own, state: { ...KB.state(t), breathe: breath(t), aim: [0, 0, -90] } }, SB.thing(t), ...GUNS.filter((_, i) => i !== 1 || t < KB.end)]); return { ...chase(SB, t, { fov: 56, toward: [mix(own.at, MARKB, 0.4), 0.86], side: 9, up: 9, hits: [[KB.go, 0.8], [KB.end, 0.8]] }), ...L, lights: [...L.lights, ...KB.lights(t)], rings: KB.rings(t), near: [[-60, -10], 130] }; },
};

// ---------- the gunner over a column of yours; you come up under it ----------
const TC = (t) => ({ model: 'gunner', at: on(-4 - 7 * t, -30, 40), yaw: WEST + 0.5 - 0.05 * t, roll: 0.04 * sin(t * 1.3) }), COLUMN = [[-62, 26], [-84, 6], [-58, -4], [-92, 42]], rolls = (n, t) => [COLUMN[n][0] - 5 * t, COLUMN[n][1]], LOST = [[1.75, 0], [3.0, 2]], SC = fly([56, 26, 64], [[0, 0.75, -0.05, 22], [2, 0.7, 0.0, 18], [3.6, 0.65, 0.12, 12], [6, 0.6, 0.14, 8]]), ENDC = 4.15;
const aimC = (t) => { const n = t < 1.9 ? 0 : t < 3.1 ? 2 : 1, [x, z] = rolls(n, t); return on(x, z, 4); }, FC = battery(0.15, ENDC, TC, aimC, (t, n) => { const [x, , z] = aimC(t); return on(x + 13 * (rnd(n) - 0.5), z + 13 * (rnd(n + 5) - 0.5), 1); }, { every: 0.85 });
const UNDER = (t, n = 0) => placeOn(TC(t), [-8 + 6 * (rnd(n) - 0.5), -10, 8 * (rnd(n + 3) - 0.5) + 4]), VC = volley(SC, 1.3, 4.05, 0.085, UNDER), RC = rocketOf(3.4, ENDC, add(SC.at(3.4), [0, -2, 0]), UNDER(ENDC));
const column = {
  seconds: 5.2, words: ['The gunner', 'It goes for vehicles too. While its guns are on them, get under it.'],
  events: [...FC.events, ...FC.shots.flatMap((s) => dust(s.end, s.to, 1.2)), ...LOST.flatMap(([t, n]) => [...boom(t, on(...rolls(n, t), 4), 1.5), ...smoke(...rolls(n, t), t, 5.4, 5)]), ...hitsOf(VC), ...RC.events, ...boom(ENDC, RC.b, 1.6), ...boom(ENDC + 0.3, placeOn(TC(ENDC), [14, 0, 16]), 1.8), ...boom(ENDC + 0.6, placeOn(TC(ENDC), [-10, 2, -16]), 1.6), ...downwash((t) => TC(t).at, 0, ENDC, 26), ...list(14, (i) => [ENDC + 0.09 * i, { do: 'soot', at: add(TC(ENDC).at, [8 * (rnd(i) - 0.5), 4 - 9 * (0.09 * i) ** 2, 12 * (rnd(i + 3) - 0.5)]), size: 7, life: 1.6 }])],
  play(t) {
    const own = TC(t), d = Math.max(0, t - ENDC), falls = { ...own, at: add(own.at, [0, -14 * d * d, 0]), roll: own.roll - 0.4 * d * d, pitch: -0.25 * d };
    const L = lit([{ ...falls, state: { aim: placeAim(own, aimC(t)), kick: d ? [0, 0, 0] : FC.kick(t), breathe: breath(t), charge: 0.3, dead: d ? 1 : 0, crack: d ? 40 : 0 } }, SC.thing(t), ...COLUMN.map((_, n) => { const gone = LOST.find(([, k]) => k === n)?.[0] ?? 99, [x, z] = rolls(n, Math.min(t, gone)); return { model: n % 2 ? FLAK : TANK, at: on(x, z), yaw: WEST, pitch: Math.atan2(G(x - 4, z) - G(x + 4, z), 8), roll: t > gone ? 0.35 : 0, scale: 1.3, state: {} }; }), ...GUNS]);
    return { ...chase(SC, t, { fov: 56, toward: [add(mix(own.at, on(-70, 10, 6), 0.3), [0, -4, 0]), 0.82], side: 7, up: 5, hits: [[LOST[0][0], 0.4], [ENDC, 1.1]] }), ...L, lights: [...L.lights, ...FC.lights(t), ...RC.lights(t)], bolts: [...FC.bolts(t), ...shotsAt(VC, t), ...RC.bolts(t)], near: [[-50, 0], 110] };
  },
};
export const SCENES = { over, snipe, column };
/** When what is heard happens, in each scene's own seconds (flyers-sound.mjs). */
export const HEARD = { guns: { column: VC }, theirs: { column: FC.shots }, rockets: { column: [3.4, ENDC] }, throws: { over: [FULL, BACK] }, strikes: { snipe: [0.6, KB.go, KB.end] }, wall: { over: SHELLS.map(({ t }) => t) }, blows: { over: WRECK.map(([t]) => t), column: LOST.map(([t]) => t) } };
export const ROUND = { place: 'cairn', rows: [{ height: 700, shots: [{ label: '', ...over.play(3.4) }] }], scenes: Object.values(SCENES),
  alone: { over: [{ height: 440, shots: [{ label: '', ...over.play(3.75) }, { label: '', ...column.play(2.4) }] }] } };
