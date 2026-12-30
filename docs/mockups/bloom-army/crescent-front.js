// The last part of the film of the Crescent and its pods: a front line on another planet, the same ship high and small above it, two pods coming down behind the Bloom's side. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/crescent-front.js <out> --stills | --film
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { BELLS } from './bells.js';
import { HOT, SHOT, WEST, shotLights, shotThing } from './bell-crowd.js';
import { SHIPS, STREAKS, coming } from './crescent-pods.js';
import { SHELL, add, clamp, dust, ease, facing, lands, less, rnd, round, shaken, unit } from './field.js';
import { PODS } from './pod.js';
import { impact } from './shell-pods.js';
import { SKY } from './sky.js';

const TANK = 'attacker compact tank', GUNS = 'attacker compact field-siegegun', EARTH = 0xb98a5c;
export const MODELS = [...SHIPS.filter((m) => m.name !== 'planet'), ...STREAKS, ...PODS, ...BELLS, SHOT, ...SKY, ...ALL.filter((m) => [TANK, GUNS].includes(m.name))];
const { sin } = Math;
// The Compact's line runs across the picture near by, firing away from the eye (-z); the Bloom's comes on beyond it, its pods behind that.
const TANKS = [[-44, 4], [-14, -8], [22, 2], [58, -10]].map(([x, z], i) => ({ x, z, yaw: 0.12 * (rnd(i) - 0.5), v: 1.6 + rnd(i + 3) })), BIG = [[-74, 26], [88, 22]];
const LINE = Array.from({ length: 13 }, (_, i) => ({ x: -96 + i * 16 + 9 * (rnd(i) - 0.5), z: -58 - 40 * rnd(i + 7), beat: rnd(i + 2), first: 0.3 + 1.8 * rnd(i + 5) }));
const HIGH = unit([0.12, 0.42, -0.9]).map((v) => v * 2100), IN = [[[-46, 0, -190], 2.5], [[36, 0, -215], 3.7]].map(([p, hits]) => coming(add(HIGH, [0, -80, 0]), p, hits, 4.6, { steep: [160, 520] }));
const tank = (i, t) => [TANKS[i].x, 0, TANKS[i].z - TANKS[i].v * t], bell = (b, t) => [b.x, 0, b.z + 3.4 * t];
const OURS = Array.from({ length: 26 }, (_, n) => ({ t: 0.1 + n * 0.19, i: n % 4 })).map(({ t, i }, n) => { const p = tank(i, t), from = add(p, [0, 7.5, -13]), b = bell(LINE[(n * 5) % 13], t), to = add(b, [10 * (rnd(n) - 0.5), 2 + 3 * rnd(n + 1), 6 * (rnd(n + 2) - 0.5)]); return { t, from, to, end: lands(t, from, to, 330) }; });
const THEIRS = LINE.flatMap((b, i) => Array.from({ length: 4 }, (_, k) => { const t = b.first + k * 1.3, from = add(bell(b, t), [0, 3, 4]), to = add(tank(i % 4, t + 0.5), [12 * (rnd(i + k) - 0.5), 1 + 6 * rnd(i * 3 + k), -4]); return { t, from, to, way: unit(less(to, from)), end: lands(t, from, to, 150) }; }));
const front = {
  seconds: 5.0, words: ['And on any front', 'The same ship over a battle: pods behind the Bloom\'s own line.'],
  events: [...IN.flatMap((p) => impact(p.hits, p.land, 0.8)), ...OURS.flatMap(({ t, from, to, end }, n) => [[t, { do: 'muzzle', at: from, color: 0xffd28a, light: 3 }], ...(n % 2 ? dust(end, [to[0], 1, to[2]], 1.5) : [[end, { do: 'hit', at: to }]])]), ...THEIRS.flatMap(({ t, from, to, end }) => [[t, { do: 'muzzle', at: from, color: HOT, light: 2 }], [end, { do: 'hit', at: to }]]), ...Array.from({ length: 60 }, (_, i) => [i * 0.086, { do: i % 3 ? 'soot' : 'billow', at: [-120 + 240 * rnd(i), 2 + 6 * rnd(i + 5), -40 - 130 * rnd(i + 9)], way: [2, 4, 0], size: 4 + 3 * rnd(i + 1), life: 2.2 }])],
  play(t) {
    const eye = shaken([-26 + 3 * t, 19, 56 - 2 * t], t, [[0.6, 0.5], [2.5, 0.8], [3.7, 0.7]]), turn = (b) => (WEST + Math.PI / 2 > 3 ? Math.PI : 0) + 0.3 * (rnd(b.beat * 9) - 0.5);
    return { eye, look: [10, 34 - 12 * ease((t - 1.8) / 2), -150], fov: 56,
      things: [{ model: 'crescent far', at: add(HIGH, [3 * t, 0, 0]), yaw: -1.6, pitch: -0.6, scale: 0.95, state: { air: 0x99908c, thick: 0.45 } }, ...TANKS.map((k, i) => ({ model: TANK, at: tank(i, t), yaw: k.yaw, stands: true })), ...BIG.map(([x, z]) => ({ model: GUNS, at: [x, 0, z], yaw: x < 0 ? -0.15 : 0.15, stands: true })),
        ...LINE.map((b) => ({ model: 'skirt', at: bell(b, t), yaw: turn(b), scale: 0.78, stands: true, state: { walk: b.beat + 0.34 * t, look: 0, aim: [0, 0.05] } })), ...IN.flatMap((p) => (p.there(t) ? p.things(t, eye) : t >= p.hits ? [{ model: 'crater', at: p.land, stands: true, state: { earth: EARTH } }, { model: 'pod', at: p.land, stands: true, state: { open: Math.round(16 * clamp((t - p.hits - 1.5) / 0.8) ** 2) / 16 } }] : [])),
        ...[[66, 44, -130, 0], [8, 66, -190, 2]].map(([x, y, z, k]) => { const at = [x + 38 * t, y + 3 * sin(t + k) - 2 * t, z + 16 * t]; return { model: k ? 'gunner' : 'striker', at, ...facing([0.9, -0.06, 0.4]), state: { breathe: sin(t * 2.6 + k), aim: [0, 0, -60] } }; }),
        ...THEIRS.flatMap(({ t: t0, from, way, end }) => (t >= t0 && t < end ? [shotThing(add(from, way, (t - t0) * 150), way)] : []))],
      lights: [...IN.flatMap((p) => p.lights(t, eye)), ...THEIRS.flatMap(({ t: t0, from, way, end }) => (t >= t0 && t < end ? shotLights(add(from, way, (t - t0) * 150), way) : []))], bolts: OURS.flatMap(({ t: t0, from, to }) => round(t, t0, from, to, 330, SHELL)) };
  },
};
export const SCENES = { front };
export const HEARD = { lands: IN.map((p) => p.hits), ours: OURS.map((s) => s.t), theirs: THEIRS.map((s) => s.t) };
export const ROUND = { place: 'desert', film: [1920, 1080], rows: [{ height: 700, shots: [{ label: '', ...front.play(3) }] }], scenes: Object.values(SCENES) };
