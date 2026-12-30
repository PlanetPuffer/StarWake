// The sheet of the three middle-sized flyers, third round: at half the size they had, beside your ship and a gunboat, and what is new in how they fire.  npm run round -- docs/mockups/bloom-army/flyers-sheet.js <out>
// `flyers-before.jpg`, the second round's at the same scale, was drawn with sky.js as it stood in commit 12967598e.
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { add, facing, less, rnd, unit } from './field.js';
import { BURNS, YOU, battery, blast, list, placeIn, strike, thrown } from './flight.js';
import { SKY } from './sky.js';

const GUNBOAT = 'gunboat hegemony', HIGH = 115, ZERO = [0, 0, 0], SPACE = 'space', LAND = 'desert';
export const MODELS = [...SKY, ...ALL.filter((m) => m.name === GUNBOAT)];
const up = ([x, y, z]) => [x, y + HIGH, z];
/** A picture: `things` ([model, at, state, how it is turned]), the light of the flyers' fires in it. */
const one = (label, place, things, eye, look = ZERO, { lights = [], rings = [], bolts = [], ...more } = {}) => ({ label, place, fov: 40, ...more, eye: up(eye), look: up(look),
  things: things.map(([model, at, state = {}, turn = {}]) => ({ model, at: up(at), state, ...turn })), lights: [...things.flatMap(([model, , state = {}], i) => BURNS[model]?.(i, state) ?? []), ...lights.map((l) => (l.on === undefined ? { ...l, at: up(l.at) } : l))], rings: rings.map((r) => ({ ...r, at: up(r.at) })), bolts: bolts.map((b) => ({ ...b, at: up(b.at) })) });
const row = (title, height, shots, font = 26) => ({ ...(title && { title }), height, font, shots });
const you = (at, turn = {}) => [YOU, at, { burn: 12 }, { scale: 1.25, ...turn }], boat = (at, turn) => [GUNBOAT, at, {}, turn];
// All at one scale, before and after, seen from the same place.
const LINE = [[YOU, 122, { scale: 1.25 }], [GUNBOAT, 100], ['striker', 50], ['shutter', -18], ['gunner', -86]], now = (turn, off = 0) => LINE.map(([model, x, o]) => [model, [x, off, 0], {}, { ...turn, ...o }]), wide = [[0, 10, -330], ZERO, { fov: 25.5, clear: true }];
const dark = (turn) => ({ ...one('', LAND, now(turn), ...wide.slice(0, 2), { ...wide[2], outline: true }), lights: [] });
// The gunner: a second and a half of its fire at a ship that swings across.
const G0 = { model: 'gunner', at: ZERO, yaw: 0 }, PREY = (t) => [-16 + 22 * t, -9 - 3 * t, -66], RUN = battery(0, 1.5, () => G0, (t) => PREY(t + 0.2), (t, n, i, from) => { const to = PREY(t + 0.34), g = n * 2.4, r = 2 + 3 * rnd(n); return add(add(to, [Math.cos(g) * r, Math.sin(g) * r, 0]), unit(less(to, from)), 60); }), AT = 1.38;
// The striker: its line and rings, and the blast beside you.
const MARK = [-6, -4, -100], LANCE = strike({ aims: 0, go: 1.4, thing: () => ({ model: 'striker', at: ZERO, ...facing(unit(MARK)) }), mark: () => MARK, from: () => [0, 0, 0], past: 60 }), HIT = blast(0, ZERO, { from: () => [-20, 14, 66] });
const FRONT = [-0.45, 0.02, -0.9], AHEAD = facing(unit(FRONT)), BURST = thrown(0, [-1.5, 0, -3], unit(FRONT), { n: 60, half: 0.62, speed: 60, life: 3 });
export const ROUND = { place: LAND, wide: 1500, rows: [
  row('Before, and now: about half the size. Your ship, a navy gunboat, striker, shutter, gunner', 330, [{ label: 'Before', picture: 'docs/mockups/bloom-army/flyers-before.jpg' }], 28),
  row(null, 330, [one('Now', LAND, now({ yaw: 0.8 }), ...wide)], 28), row(null, 200, [dark({ yaw: 1.25 })]),
  row('The gunner: relentless', 620, [one('Three twin guns, one after another, no gap; the shots follow you', SPACE, [['gunner', ZERO, { aim: placeIn(G0, PREY(AT + 0.2)), kick: RUN.kick(AT), charge: 0.3 }], you(PREY(AT), { yaw: -1.4, roll: -0.5 })], [62, 20, -52], [8, -5, -34], { fov: 48, bolts: RUN.bolts(AT), lights: RUN.lights(AT) })], 28),
  row(null, 350, [one('Beside a gunboat', LAND, [['gunner', ZERO], boat([-25, -7, -12], { yaw: 0.2 })], [-44, 12, -52], [-5, -1, -3]), one('Behind', SPACE, [['gunner', ZERO], you([-20, -4, 14], { yaw: 0.2 })], [26, 16, 50], [-2, 0, 2])]),
  row('The striker: its shot bursts near you', 440, [
    one('First its line, with rings as wide as the blast', SPACE, [['striker', ZERO, LANCE.state(1.1), facing(unit(MARK))], you([-14, -8, -70], { yaw: 2.2, roll: 0.5 })], [44, 26, 22], [-4, -3, -40], { fov: 56, lights: LANCE.lights(1.1), rings: LANCE.rings(1.1) }),
    one('It passes near you, and goes off', SPACE, [['striker', [14, 6, -84], {}, facing(unit([-14, -6, 84]))], you([21, -3, 4], { yaw: -0.9, roll: -0.8 })], [-14, 14, 66], [3, 0, 0], { fov: 46, lights: HIT.lights(0.42), rings: HIT.rings(0.42) })], 26),
  row(null, 350, [one('Beside a gunboat', LAND, [['striker', ZERO, { aim: [-60, 10, -60] }], boat([-23, -6, -12], { yaw: 0.2 })], [-42, 13, -48], [-5, -1, -3]), one('Behind', SPACE, [['striker', ZERO], you([-17, -4, 12], { yaw: 0.2 })], [26, 16, 46], [-2, 0, 2])]),
  row('The shutter: as it was, smaller', 350, [one('Beside a gunboat', LAND, [['shutter', ZERO], boat([-24, -6, -12], { yaw: 0.2 })], [-42, 11, -50], [-5, -1, -3]), one('Full, it throws your fire back', SPACE, [['shutter', ZERO, { open: 1, glow: 0.7 }, AHEAD]], [-38, 7, -34], [-5, 0, -7], { fov: 50, bolts: BURST.bolts(0.42), lights: BURST.lights(0.42), rings: [15, 23].map((radius) => ({ at: add(ZERO, unit(FRONT), 14), radius, color: 0xffa050, light: 0.7, thick: 0.025, turn: [AHEAD.pitch, AHEAD.yaw, 0] })) })]),
] };
