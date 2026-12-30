// The second part of the film of the Bloom's army, third round, on Cairn: the flyers over the ground, the bell in its three ways of standing, and a crowd of our pick. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/army-cairn.js <out> --stills | --film      after flyers-space.js, and army-sound.mjs over both
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { FLAK, G, GUN, GUNS, POSTS, SHELL, TOP, add, barrage, clamp, dust, ease, facing, lands, less, mix, muzzle, on, rnd, round, shaken, unit } from './field.js';
import { MATE, battery, boom, breath, chase, fly, list, lit, placeIn, shotsAt, span, volley } from './flight.js';
import { BELLS, SCALE, STRIDE } from './bells.js';
import { ACID } from './beast.js';
import { CROWD, HOT, PACE, SHOT, WEST, at, firesAt, mouth, shotLights, shotThing, trooper } from './bell-crowd.js';
import { SKY } from './sky.js';

export const PICK = 'skirt';
const TANK = 'attacker hegemony tank', FAST = 150, { sin, cos, PI } = Math;
export const MODELS = [...SKY, ...BELLS, SHOT, ...ALL.filter((m) => [TANK, MATE, GUN, FLAK].includes(m.name))];

// ---------- the flyers over the ground: the gunner after you, the shutter between the wall and the rest ----------
const S0 = fly([54, 30, 74], [[0, 0.95, -0.06, 34], [1.5, 0.5, 0.0, 36], [3.0, 1.25, 0.06, 38], [4.6, 0.7, 0.0, 34], [6, 0.9, 0, 32]]), T0 = (t) => { const c = S0.at(t - 0.5), g = 4.75 - 0.1 * t, p = add(c, [cos(g) * 58, 12 + 2 * sin(t), sin(g) * 58]), f = facing(unit(less(c, p))); return { model: 'gunner', at: p, yaw: f.yaw + 0.62, pitch: 0.3 * f.pitch, roll: -0.12 }; };
const F0 = battery(0.1, 5, T0, (t) => S0.at(t + 0.2), (t, n, i, from) => { const to = S0.at(t + 0.36 - 0.1 * (0.5 + 0.5 * sin(n * 0.21))), g = n * 2.39996, r = 1.6 + 4 * rnd(n), w = unit(less(add(to, [cos(g) * r, sin(g) * r, 0]), from)); for (let d = 40; d < 220; d += 3) { const p = add(from, w, d); if (p[1] < G(p[0], p[2])) return p; } return add(from, w, 220); });
const WARD = on(-62, 46, 34), WALL = barrage(0, 5, 0.2, (t, n) => add(WARD, [-14, 10 * (rnd(n) - 0.5), 14 * (rnd(n + 3) - 0.5)]));
const over = {
  seconds: 5, words: ['Over a planet too', 'The gunner after you, while the shutter soaks up the fire of the wall.'],
  events: [...F0.events, ...F0.shots.filter((s) => s.to[1] <= G(s.to[0], s.to[2]) + 1).flatMap((s) => dust(s.end, s.to, 0.9)), ...WALL.events.filter(([, e]) => e.do === 'muzzle'), ...list(25, (n) => [0.35 + 0.2 * n, { do: 'spray', at: add(WARD, [-13, 10 * (rnd(n) - 0.5), 14 * (rnd(n + 3) - 0.5)]), color: 0xff8a30, light: 1.4 }])],
  play(t) { const own = T0(t), L = lit([{ ...own, state: { aim: placeIn(own, S0.at(t + 0.2)), kick: F0.kick(t), breathe: breath(t), charge: 0.3 } }, S0.thing(t), { model: 'shutter', at: WARD, yaw: PI / 2, state: { breathe: breath(t), glow: clamp(t / 5) } }, ...GUNS]); return { ...chase(S0, t, { fov: 60, toward: [mix(own.at, WARD, 0.3), 0.6], back: 21, up: 7 }), ...L, lights: [...L.lights, ...F0.lights(t)], bolts: [...F0.bolts(t), ...WALL.at(t)], near: [[S0.at(t)[0] - 30, S0.at(t)[2] - 30], 110] }; },
};

// ---------- the soldier ----------
/** What `who` do from second `t0` of their own walk on, for `long` seconds: their shots, at `target(c, n)`, who is struck and who falls ({ index: second }). */
function advance(id, { t0, long, who = CROWD, fires = 0, hits = {}, fallen = {}, target = (c, n, a) => on(-150, a[2] + 60 * (rnd(n) - 0.5), 4 + 14 * rnd(n + 3)), watch = () => null, steps = [], shotsOf = (c) => firesAt(c, t0 + long + 1), up = 0.05 }) {
  const all = who.map((c, i) => ({ c, i, end: fallen[i] ?? 99, shots: shotsOf(c, i).filter((s) => s - t0 > fires && s - t0 < Math.min(long, fallen[i] ?? 99) - 0.1) }));
  const bolts = all.flatMap(({ c, i, shots }) => shots.map((s, n) => { const a = mouth(id, c, s), b = target(c, i * 7 + n, a); return { t: s - t0, a, b, end: lands(s - t0, a, b, FAST) }; }));
  const falls = Object.entries(fallen).map(([i, t]) => ({ t: +t, p: on(...at(who[i], t0 + +t), 3) }));
  const treads = steps.flatMap((i) => { const c = who[i], beats = id === 'three' ? 3 : 2, per = (STRIDE[id] * SCALE[id] * c.big) / (PACE * c.pace * beats), out = []; for (let k = 0; k < 60; k++) { const s = (k + 1 - ((c.beat * beats) % 1)) * per - t0; if (s > 0 && s < Math.min(long, fallen[i] ?? 99)) { const [x, z] = at(c, s + t0); out.push([s, on(x - 1.5, z + (k % 2 ? 1.6 : -1.6))]); } } return out; });
  return {
    bolts, falls, treads,
    events: [...bolts.flatMap(({ t, a, b, end }) => [[t, { do: 'flame', at: a, color: ACID, size: 1.3, life: 0.13, light: 1.6 }], [end, { do: 'flame', at: b, color: ACID, size: 2.6, life: 0.18 }]]), ...falls.flatMap(({ t, p }) => [[t, { do: 'explosion', at: p, size: 0.4 }], [t + 0.33, { do: 'billow', at: add(p, [0, -2.4, 1]), way: [0, 0.8, 0], size: 2.4, life: 0.8 }], [t + 0.75, { do: 'flame', at: p, color: 0xffb060, size: 5, life: 0.35, light: 2.2 }], [t + 0.75, { do: 'debris', at: p, size: 3 }]]), ...treads.map(([t, p]) => [t, { do: 'billow', at: add(p, [0, 0.2, 0]), way: [0.6, 1.0, 0], size: 1.2, life: 0.8 }])],
    things: (t) => [...all.map(({ c, i, end, shots }) => trooper(id, c, t0 + t, { shots, hits: (hits[i] ?? []).map((h) => h + t0), end: end + t0, watch: watch(t, i), up })), ...bolts.flatMap(({ t: s, a, b }) => round(t, s, a, b, FAST, {}).map(({ at: p, way }) => shotThing(p, way)))],
    lights: (t) => [...bolts.flatMap(({ t: s, a, b }) => [...round(t, s, a, b, FAST, {}).flatMap(({ at: p, way }) => shotLights(p, way)), ...(t >= s && t < s + 0.1 ? [{ at: a, color: HOT, size: 5 }] : [])]), ...falls.flatMap(({ t: s, p }) => { const d = (t - s - 0.7) / 0.6; return d > 0 && d < 1 ? [{ at: p, color: HOT, size: 14 * (1 - d) }] : []; })],
  };
}
/** Five of them come over uneven ground at a tank; they fire, the first is struck, holds, is struck again and falls. */
const SPOT = [57, -55], FIVE = [[0, 0, -0.1], [9, -9, -0.16], [12, 5, -0.05], [20, -3, -0.12], [24, -14, -0.1]].map(([x, z, turn], i) => ({ x: SPOT[0] + x, z: SPOT[1] + z, turn, beat: rnd(i + 2), pace: 1 - 0.04 * i, breath: i, first: 0, gap: 1, big: 1 })), FOE = [33, -64], BEAR = facing([20, 0, 8]).yaw;
const FIRES = [[1.3, 1.7, 2.7, 3.1], [1.9, 2.3, 3.7, 4.1], [1.55, 1.95, 3.3, 3.7], [2.5, 2.9, 4.4], [3.1, 3.5]], STRUCK = [2.2, 3.6], shell = (t) => ({ t: t - 0.13, a: on(FOE[0] + 8, FOE[1] + 3.2, 5.4), b: on(at(FIVE[0], t)[0] - 2.6, at(FIVE[0], t)[1] - 1.5, 4) });
const take = (id, words) => {
  const line = advance(id, { t0: 0, long: 5.2, who: FIVE, hits: { 0: [STRUCK[0]] }, fallen: { 0: STRUCK[1] }, shotsOf: (c, i) => FIRES[i], up: 0.02, watch: (t, i) => (i < 4 ? FOE : null), steps: [0, 1, 2], target: (c, n) => on(FOE[0] + 5 * (rnd(n) - 0.3), FOE[1] + 5 * (rnd(n + 1) - 0.5), 4 * rnd(n + 2) + 1.5) }), shells = STRUCK.map(shell);
  return { seconds: 5.2, line, words, events: [...line.events, ...shells.flatMap((s) => [[s.t, { do: 'muzzle', at: s.a, color: 0xffd28a, light: 3 }], [s.t + 0.13, { do: 'spray', at: s.b, color: 0xffd28a, light: 1.6 }], [s.t + 0.13, { do: 'debris', at: s.b, size: 2.2 }], [s.t + 0.13, { do: 'flame', at: s.b, color: 0xffc070, size: 3.4, life: 0.14 }]])],
    play: (t) => ({ eye: shaken(on(mix(40, 37, t / 5.2), mix(-39, -41, t / 5.2), 5.4), t, [[STRUCK[0], 0.12], [STRUCK[1], 0.2]]), look: on(mix(49, 44, ease(t / 5.2)), -58, 3.0), fov: 44, near: [[46, -52], 40], things: [{ model: TANK, at: on(...FOE), yaw: BEAR, pitch: 0.02 }, ...line.things(t)], lights: line.lights(t), bolts: shells.flatMap((s) => { const w = unit(less(s.b, s.a)), d = (t - s.t) * 230; return d > 0 && t < s.t + 0.13 ? [{ at: add(s.a, w, d), way: w, ...SHELL }] : []; }) }) };
};
const three = take('three', ['1. On three legs', 'A hard bell with a lit rim, one leg ahead and two behind. One foot at a time.']), four = take('four', ['2. On four legs', 'Flat crowned, its fire open at the top. Front and back step together, then the sides.']), skirt = take('skirt', ['3. On its own skirt', 'No legs: it walks on four walls of plate. The gun looks out of the lit slit, any way.']);

// ---------- the crowd ----------
const SHELLS_AT = (all) => (t, n) => { const [x, z] = all[n % all.length]; return on(x + 12 * (rnd(n * 3) - 0.5), z + 12 * (rnd(n * 5) - 0.5), 1); };
const EYE = (t) => mix(on(-32, 8, 4.6), on(-37, 5, 5.2), t / 4.4), close = CROWD.map((c, i) => [Math.hypot(at(c, 2.5)[0] + 33, at(c, 2.5)[1] - 5), i]).sort((a, b) => a[0] - b[0]).slice(0, 9).map(([, i]) => i);
const crowd = (() => {
  const line = advance(PICK, { t0: 0, long: 4.4, fires: 0.9, steps: close, fallen: { [close[4]]: 2.3 } }), wall = barrage(0.3, 4.2, 0.3, SHELLS_AT([[-20, -40], [4, -20], [-12, 44], [10, 20]]));
  return { seconds: 4.4, line, words: ['Thirty of the third, our pick', 'The plainest unit there is. There are always more.'], events: [...line.events, ...wall.events], play: (t) => ({ eye: shaken(EYE(t), t, line.treads.filter(([, p]) => Math.hypot(p[0] - EYE(0)[0], p[2] - EYE(0)[2]) < 18).map(([s]) => [s, 0.05])), look: mix(on(-4, -5, 3.4), on(-10, -3, 3.4), ease(t / 4.4)), fov: 52, near: [[-8, 2], 48], things: line.things(t), lights: line.lights(t), bolts: wall.at(t) }) };
})();
const air = (() => {
  const t0 = 5, long = 5.6, ME = fly([72, 30, 46], [[0, 1.18, -0.07, 21], [6, 1.24, -0.02, 21]]), first = [23, 27, 12, 9].map((i, n) => ({ i, t: 1.7 + n * 0.8 }));
  const aims = first.flatMap(({ i, t }) => volley(ME, t - 0.55, t - 0.1, 0.075, (s, n) => add(on(...at(CROWD[i], t0 + s), 3), [3 * (rnd(n + i) - 0.5), 2 * (rnd(n) - 0.5), 3 * (rnd(n + i + 9) - 0.5)])));
  const line = advance(PICK, { t0, long, fallen: Object.fromEntries(first.map(({ i, t }) => [i, t])), watch: (t, i) => { const p = ME.at(t); return i % 3 ? [p[0], p[2]] : null; } }), wall = barrage(0.2, 5.2, 0.34, SHELLS_AT([[-60, -34], [-34, 0], [-58, 20], [-24, 34], [-48, 44]]));
  return { seconds: long, line, aims, words: ['From your ship', 'You see each by its lit rim and the light in its crown.'], events: [...line.events, ...wall.events, ...aims.map((s) => [s.end, { do: 'spray', at: s.b, color: 0x8fd8ff, light: 0.8 }])], play: (t) => { const L = lit([ME.thing(t, { scale: 1.1 }), ...GUNS]); return { ...chase(ME, t, { back: 22, up: 9.5, fov: 54, toward: [on(-14, 2, 0), 0.45] }), near: [[-20, 4], 80], things: [...L.things, ...line.things(t)], lights: line.lights(t), bolts: [...wall.at(t), ...shotsAt(aims, t)] }; } };
})();
export const SCENES = { over, three, four, skirt, crowd, air };
/** When what is heard happens, in each scene's own seconds (army-sound.mjs). */
export const HEARD = { theirs: { over: F0.shots }, wall: { over: list(25, (n) => 0.2 * n) }, marches: Object.fromEntries(Object.entries({ three, four, skirt, crowd, air }).map(([id, { line, aims = [] }]) => [id, { shots: line.bolts.map((b) => b.t), falls: line.falls.map((f) => f.t), treads: line.treads.map(([t]) => t), hits: line.falls.length === 1 && id !== 'crowd' ? STRUCK : [], mine: aims.map((s) => s.t) }])) };
export const ROUND = { place: 'cairn', rows: [{ height: 700, shots: [{ label: '', ...crowd.play(2) }] }], scenes: Object.values(SCENES) };
