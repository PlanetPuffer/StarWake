// The sheet of the three middle-sized flyers, second round: each in space and over a planet, what it does, and all at one scale.  npm run round -- docs/mockups/bloom-army/flyers-sheet.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { add, facing, less, rnd, unit } from './field.js';
import { AMBER, BURNS, HOT, YOU, list, strike, thrown } from './flight.js';
import { BATTERY, SKY, gunMouth } from './sky.js';

const GUNBOAT = 'gunboat hegemony', HIGH = 115, ZERO = [0, 0, 0], SPACE = 'space', LAND = 'desert';
export const MODELS = [...SKY, ...ALL.filter((m) => m.name === GUNBOAT)];
const up = ([x, y, z]) => [x, y + HIGH, z];
/** A picture: `things` ([model, at, state, how it is turned]), the light of the flyers' fires in it. */
const one = (label, place, things, eye, look = ZERO, { lights = [], rings = [], bolts = [], ...more } = {}) => ({ label, place, fov: 40, ...more, eye: up(eye), look: up(look),
  things: things.map(([model, at, state = {}, turn = {}]) => ({ model, at: up(at), state, ...turn })), lights: [...things.flatMap(([model, , state = {}], i) => BURNS[model]?.(i, state) ?? []), ...lights.map((l) => ({ ...l, at: up(l.at) }))], rings: rings.map((r) => ({ ...r, at: up(r.at) })), bolts: bolts.map((b) => ({ ...b, at: up(b.at) })) });
const row = (title, height, shots, font = 26) => ({ ...(title && { title }), height, font, shots });
const you = (at, turn = {}) => [YOU, at, { burn: 12 }, { scale: 1.25, ...turn }];
const pulses = (a, b, n) => { const way = unit(less(b, a)); return list(n, (i) => ({ at: add(a, less(b, a), (i + 0.5) / n), way, kind: 'pulse', owner: 'player' })); };

// The shutter: hit, and throwing.
const FRONT = [-0.45, 0.02, -0.9], ME = [-46, -8, -96], BURST = thrown(0, [-3, 0, -6], unit(FRONT), { n: 70, half: 0.62, speed: 120, life: 3 }), AHEAD = facing(unit(FRONT));
// The striker's shot.
const LANCE = { model: 'striker', at: ZERO }, AT = [-12, -8, -150], AIMED = strike({ aims: 0, go: 1.4, thing: () => ({ ...LANCE, ...facing(unit(AT)) }), mark: () => AT });
// The gunner's bursts, from all three at once.
const PREY = [-62, -26, -96], shots = (aim, n = 5) => BATTERY.flatMap((_, i) => [-1, 1].flatMap((k) => { const a = gunMouth(i, aim, k), way = unit(less(aim, a)); return list(n, (m) => ({ at: add(a, way, 9 + 15 * m + 5 * rnd(i + m + k)), way, kind: 'bolt', owner: 'enemy' })); })), flare = (bolts) => bolts.map(({ at }) => ({ at, color: AMBER, size: 8 })), mouths = (aim) => BATTERY.flatMap((_, i) => [-1, 1].map((k) => ({ at: gunMouth(i, aim, k), color: HOT, size: 11 })));
const FIRE = shots(PREY);

const ORDER = [[YOU, 0], [GUNBOAT, 18], ['striker', 72], ['shutter', 150], ['gunner', 224]], stand = (turn, off = 0) => ORDER.map(([model, x]) => [model, [116 - x, 0, off], {}, turn]), wide = [[0, 10, -330], ZERO, { fov: 30, clear: true, lights: [] }];
const dark = (turn) => ({ ...one('', LAND, stand(turn), ...wide.slice(0, 2), { ...wide[2], outline: true }), lights: [] });
export const ROUND = { place: LAND, wide: 1500, rows: [
  row('1. The shutter: soaks up your fire, then throws it all back', 620, [one('In space: three unlike blades of shell round a lit eye', SPACE, [['shutter', ZERO], you([-50, -4, -30], { yaw: -1.9, roll: 0.3 })], [-68, 15, -86], [-6, -1, 0])], 28),
  row(null, 350, [one('Side, over a planet', LAND, [['shutter', ZERO]], [92, 8, -6], [0, 0, 2]), one('Behind', LAND, [['shutter', ZERO]], [50, 24, 74], [0, 0, 2])]),
  row(null, 440, [
    one('It gets in your way and glows with what you fire', SPACE, [['shutter', ZERO, { glow: 0.8 }, AHEAD], ['gunner', [70, 24, 120], {}, { yaw: 1.2 }], you(ME, { yaw: AHEAD.yaw + Math.PI })], [-88, 12, -150], [4, 2, 0], { fov: 34, bolts: pulses(ME, [-10, 0, -22], 6), lights: list(4, (i) => ({ at: [-11 + 6 * rnd(i), 8 * (rnd(i + 2) - 0.5), -23], color: AMBER, size: 16 })) }),
    one('Full, it opens and throws it all back. Hit the eye now', LAND, [['shutter', ZERO, { open: 1, glow: 0.7 }, AHEAD]], [-72, 12, -62], [-9, 0, -12], { fov: 50, bolts: BURST.bolts(0.42), lights: BURST.lights(0.42), rings: [26, 40].map((radius) => ({ at: add(ZERO, unit(FRONT), 26), radius, color: 0xffa050, light: 0.7, thick: 0.025, turn: [AHEAD.pitch, AHEAD.yaw, 0] })) })]),
  row('2. The striker: one great shot, along a line you can see', 620, [one('Over a planet: three collars of shell round one bore, and an eye that follows you', LAND, [['striker', ZERO, { aim: [-60, 10, -60] }]], [-66, 22, -56], [0, -1, -3])], 28),
  row(null, 350, [one('Side, in space', SPACE, [['striker', ZERO], you([30, -14, -30], { yaw: 0.4 })], [104, 6, 0], [0, 0, -3]), one('Behind', SPACE, [['striker', ZERO]], [44, 26, 80], [0, 0, 2])]),
  row(null, 440, [
    one('It draws apart; its light and its line run out to you', SPACE, [['striker', ZERO, AIMED.state(1.05), facing(unit(AT))], you(AT, { yaw: 2.7, roll: 0.5 })], [92, 34, -22], [-4, -2, -66], { fov: 60, lights: AIMED.lights(1.05) }),
    one('It claps shut and fires. Be out of the line', LAND, [['striker', ZERO, AIMED.state(1.52), facing(unit(AT))]], [-88, 20, -78], [-4, -2, -34], { fov: 50, lights: AIMED.lights(1.52), rings: AIMED.rings(1.58) })]),
  row('3. The gunner, new: their plain fighting ship', 620, [one('In space: two unlike hulls under one back, and three great guns that swing', SPACE, [['gunner', ZERO, { aim: [10, -16, -170] }], you([-50, 3, -30], { yaw: -1.9, roll: 0.3 })], [-76, 22, -84], [-2, 1, -6])], 28),
  row(null, 350, [one('Its gun side, over a planet', LAND, [['gunner', ZERO, { aim: [110, 20, -190] }]], [98, 10, -30], [0, 2, 0]), one('Behind', LAND, [['gunner', ZERO]], [50, 34, 98], [0, 1, 2])]),
  row(null, 440, [
    one('All three guns follow you, in short heavy bursts', SPACE, [['gunner', ZERO, { aim: PREY, kick: [1, 0, 1], charge: 0.3 }], you(PREY, { yaw: -0.9, roll: -0.7 })], [-116, 10, -146], [-32, -13, -46], { fov: 46, bolts: FIRE, lights: [...flare(FIRE), ...mouths(PREY)] }),
    one('No gun covers its belly and left side: come at it there', LAND, [['gunner', ZERO, { aim: [60, 60, -90] }], you([-34, -40, 34], { yaw: -0.75, pitch: 0.75 })], [-58, -58, 66], [-2, -2, 0], { fov: 46, bolts: pulses([-34, -40, 34], [-10, -10, 8], 4), lights: [{ at: [-10, -11, 8], color: HOT, size: 16 }] })]),
  row('At one scale: your ship, a navy gunboat, the striker, the shutter, the gunner', 380, [one('', LAND, stand({ yaw: 0.8 }), ...wide)]),
  row('In outline, from the side and from above', 380, [dark({ yaw: 1.25 })]), row(null, 520, [dark({ yaw: 0, pitch: Math.PI / 2 })]),
] };
