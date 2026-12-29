// The film of the Bloom's common soldier, our pick of the four takes (the hooded): a crowd crosses Cairn's field, fires, is seen from your ship, and one reaches a tank.
//   npm run round -- docs/mockups/bloom-army/trooper-film.js <out> --stills | --film      then trooper-sound.mjs beside this
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { FLAK, G, GUN, GUNS, add, barrage, clamp, dust, ease, facing, lands, less, mix, on, rnd, round, shaken, unit } from './field.js';
import { SCALE, STRIDE, TROOPERS } from './troopers.js';
import { AMBER, CROWD, HOT, PACE, SHOT, WEST, at, firesAt, from, kicked, mouth, shotLights, shotThing, trooper } from './trooper-crowd.js';

const ID = 'hooded', TANK = 'attacker hegemony tank', FAST = 150;
export const MODELS = [...TROOPERS.filter((m) => m.name === ID), SHOT, ...ALL.filter((m) => [TANK, GUN, FLAK].includes(m.name))];
/** What the crowd does from second `t0` of its own walk on, for `long` seconds: who fires when (`fires`: from which second of the scene), what they hit, and who falls ({ index: second }). */
function advance({ t0, long, fires = 0, fallen = {}, who = CROWD, watch = () => null, steps = [] }) {
  const all = who.map((c, i) => ({ c, i, end: fallen[i] ?? 99, shots: firesAt(c, t0 + long + 1).filter((s) => s - t0 > fires && s - t0 < (fallen[i] ?? 99) - 0.1) }));
  const bolts = all.flatMap(({ c, i, shots }) => shots.map((s, n) => { const a = mouth(ID, c, s), b = on(-150, a[2] + 60 * (rnd(i * 7 + n) - 0.5), 4 + 14 * rnd(i + n * 3)); return { t: s - t0, a, b, end: lands(s - t0, a, b, FAST) }; }));
  const falls = Object.entries(fallen).map(([i, t]) => ({ t, p: on(...at(who[i], t0 + t), 3) }));
  // Where a foot of one near the camera comes down, and when.
  const treads = steps.flatMap((i) => { const c = who[i], per = (STRIDE[ID] * SCALE[ID] * c.big) / (PACE * c.pace), out = []; for (let k = 0; k < 40; k++) { const s = (Math.ceil(2 * c.beat) / 2 - c.beat + k / 2) * per - t0; if (s > 0 && s < Math.min(long, fallen[i] ?? 99)) { const [x, z] = at(c, s + t0), side = (Math.ceil(2 * c.beat) + k) % 2 ? 1 : -1; out.push([s, on(x - 1.2, z - side * 1.0)]); } } return out; });
  return {
    bolts, falls, treads,
    events: [...bolts.flatMap(({ t, a, b, end }) => [[t, { do: 'flame', at: a, color: AMBER, size: 1.0, life: 0.12, light: 1.3 }], [end, { do: 'flame', at: b, color: AMBER, size: 2.6, life: 0.18 }]]), ...falls.flatMap(({ t, p }) => [[t, { do: 'explosion', at: p, size: 0.8 }], [t, { do: 'debris', at: p, size: 5 }], [t + 0.7, { do: 'billow', at: add(p, [-3, -2.4, 0]), way: [-3, 2, 0], size: 3, life: 1 }]]), ...treads.map(([t, p]) => [t, { do: 'billow', at: add(p, [0, 0.3, 0]), way: [1, 1.4, 0], size: 1.3, life: 0.8 }])],
    things: (t) => [
      ...all.map(({ c, i, end, shots }) => { const w = trooper(ID, c, t0 + Math.min(t, end), { shots, watch: watch(t, i) }), q = t - end; return q < 0 ? w : { ...w, pitch: -1.35 * ease(q / 0.75) ** 1.6, state: { ...w.state, kick: 0, charge: 0, crack: 5, dead: q > 0.5 ? 1 : 0 } }; }),
      ...bolts.flatMap(({ t: s, a, b }) => round(t, s, a, b, FAST, {}).map(({ at: p, way }) => shotThing(p, way))),
    ],
    lights: (t) => bolts.flatMap(({ t: s, a, b }) => [...round(t, s, a, b, FAST, {}).flatMap(({ at: p, way }) => shotLights(p, way)), ...(t >= s && t < s + 0.1 ? [{ at: a, color: HOT, size: 4 }] : [])]),
  };
}
const SHELL_AT = (list) => (t, n) => { const [x, z] = list[n % list.length]; return on(x + 12 * (rnd(n * 3) - 0.5), z + 12 * (rnd(n * 5) - 0.5), 1); };

// 1. They come on, toward you.
const EYE = (t) => mix([-31, G(-31, 6) + 5.4, 6], [-35, G(-35, 5) + 5.8, 4], t / 5);
const near = CROWD.map((c, i) => [Math.hypot(at(c, 2.5)[0] + 33, at(c, 2.5)[1] - 5), i]).sort((a, b) => a[0] - b[0]).slice(0, 9).map(([, i]) => i);
const come = (() => {
  const crowd = advance({ t0: 0, long: 5, fires: 2.6, steps: near, watch: (t, i) => { const [x, z] = at(CROWD[i], t), e = EYE(t); return Math.hypot(x - e[0], z - e[2]) < 34 && (i + Math.floor(t * 0.6 + rnd(i) * 3)) % 3 ? [e[0], e[2]] : null; } });
  return { seconds: 5, crowd, words: ["The Bloom's common soldier", 'Hatched from the shell of its nests, up on two legs.'], events: crowd.events, play: (t) => ({ eye: shaken(EYE(t), t, crowd.treads.filter(([, p]) => Math.hypot(p[0] - EYE(0)[0], p[2] - EYE(0)[2]) < 20).map(([s]) => [s, 0.09])), look: mix([-4, 4.2, -5], [-10, 4.0, -3], ease(t / 5)), fov: 50, near: [[-8, 2], 48], things: crowd.things(t), lights: crowd.lights(t) }) };
})();
// 2. They fire on the wall, and the wall answers.
const fire = (() => {
  const T0 = 5, fallen = { 7: 1.55, 18: 3.4 }, crowd = advance({ t0: T0, long: 4.8, fallen, steps: [23, 24, 25, 26, 27, 28] }), wall = barrage(0.3, 4.4, 0.26, SHELL_AT([[-42, -30], [-20, -4], [-44, 14], [-6, 24], [-30, 40], [4, -34]]));
  return { seconds: 4.8, crowd, words: ['One plain gun, one plain blow', 'There are always more of them.'], events: [...crowd.events, ...wall.events], play: (t) => ({ eye: shaken(mix([34, 13, 32], [26, 12, 30], ease(t / 4.8)), t, [[1.55, 0.4], [3.4, 0.4]]), look: mix([-40, 3, -4], [-50, 4, -6], ease(t / 4.8)), fov: 52, near: [[-10, 4], 62], things: [...GUNS, ...crowd.things(t)], bolts: wall.at(t), lights: crowd.lights(t) }) };
})();
// 3. As you see them, from your ship.
const air = (() => {
  const T0 = 9, long = 5.4, ME = (t) => [72 - 19 * t, 36 - 1.0 * t, 42 - 7.5 * t], first = [23, 27, 12, 9].map((i, n) => ({ i, t: 1.5 + n * 0.75 }));
  const fallen = Object.fromEntries(first.map(({ i, t }) => [i, t])), crowd = advance({ t0: T0, long, fallen, watch: (t, i) => (i % 3 ? [ME(t)[0], ME(t)[2]] : null) }), wall = barrage(0.2, 5, 0.34, SHELL_AT([[-60, -34], [-34, 0], [-58, 20], [-24, 34], [-48, 44]]));
  const mine = first.flatMap(({ i, t }) => [-0.24, -0.16, -0.08, 0].flatMap((d, n) => [1, -1].map((k) => { const b = add(on(...at(CROWD[i], T0 + t), 3), [(rnd(n + i) - 0.5) * 5 * (d ? 1 : 0), 0, (rnd(n + i + 9) - 0.5) * 5 * (d ? 1 : 0)]), s = t + d - 0.12, a = add(ME(s), [-3, -0.6, k * 1.6]); return { s, a, b, v: Math.hypot(...less(b, a)) / 0.12, d }; })));
  return { seconds: long, crowd, mine, words: ['From your ship', 'Light burns in every open back.'], events: [...crowd.events, ...wall.events, ...mine.filter(({ d }) => d).map(({ s, b }) => [s + 0.12, { do: 'spray', at: b, color: 0x8fd8ff, light: 0.8 }])], play: (t) => { const me = ME(t); return { eye: add(me, [21, 9.5, 9]), look: add(me, [-40, -21, -17]), fov: 56, near: [[-20, 4], 80], things: [...GUNS, { model: 'your ship', at: me, ...facing([-19, -5, -7.5]), roll: 0.12 * Math.sin(t * 1.3), scale: 1.2, state: { burn: 12 } }, ...crowd.things(t)], bolts: [...wall.at(t), ...mine.flatMap(({ s, a, b, v }) => round(t, s, a, b, v, { kind: 'bolt', owner: 'player' }))], lights: crowd.lights(t) }; } };
})();
// 4. One of them reaches a tank.
const reach = (() => {
  const TK = [-26.8, 6], HERO = { x: -14.2, z: 6.6, turn: 0, beat: 0.2, pace: 1, breath: 0, big: 1 }, HITS = [1.7, 3.1], who = CROWD.filter((c) => at(c, 3)[1] < -6 || at(c, 3)[0] > 8), crowd = advance({ t0: 3, long: 3.8, who, fallen: {} }), long = 3.8, SWING = 1.5, hit = add(on(...TK), [4.9, 4.4, 1.6]);
  return { seconds: long, crowd, HITS, words: ['What it reaches, it breaks open', 'The great hook comes down.'], events: [...crowd.events, ...HITS.flatMap((s) => [[s, { do: 'spray', at: hit, color: 0xffb060, light: 1 }], [s + 0.03, { do: 'spray', at: add(hit, [0.3, -0.8, 0.5]), color: 0xffb060, light: 0.8 }], [s, { do: 'debris', at: hit, size: 5 }], [s + 0.05, { do: 'soot', at: add(hit, [-1, 1, 0]), size: 2.4, life: 1.6 }]]), ...Array.from({ length: 18 }, (_, i) => [0.05 + i * 0.2, { do: 'soot', at: add(on(...TK), [-3, 8, 0]), size: 2.8, life: 1.6 }])],
    play(t) {
      const stop = 0.95, hero = trooper(ID, HERO, t, { stop }), q = HITS.map((h) => (t - (h - 0.49 * SWING)) / SWING).find((x) => x > 0 && x < 1) ?? 0, rock = HITS.reduce((s, h) => s + (t > h ? 0.09 * Math.exp(-(t - h) * 4) * Math.cos((t - h) * 11) : 0), 0);
      const settle = ease((t - stop + 0.2) / 0.35);
      return { eye: shaken(mix([-21, 6.4, 27], [-20, 5.2, 24], ease(t / long)), t, HITS.map((h) => [h, 0.5])), look: [-20.4, 3.0, 5], fov: 39, near: [[-20, 6], 34], things: [{ ...hero, state: { ...hero.state, walk: settle < 1 ? hero.state.walk : null, strike: q, aim: 0.15, look: -0.2 } }, { model: TANK, at: on(...TK), yaw: 0.12, roll: rock }, ...crowd.things(t)], lights: crowd.lights(t) };
    } };
})();
export const SCENES = { come, fire, air, reach };
/** When what is heard happens, in each scene's own seconds (trooper-sound.mjs). */
export const HEARD = Object.fromEntries(Object.entries(SCENES).map(([id, { crowd, HITS = [], mine = [] }]) => [id, { shots: crowd.bolts.map((b) => b.t), falls: crowd.falls.map((f) => f.t), treads: crowd.treads.map(([t]) => t), hits: HITS, mine: mine.filter((_, i) => i % 2 === 0).map((m) => m.s) }]));
export const ROUND = { place: 'cairn', rows: [{ title: 'A crowd of the hooded', height: 700, shots: [{ label: '', ...fire.play(2.0) }] }], scenes: Object.values(SCENES) };
