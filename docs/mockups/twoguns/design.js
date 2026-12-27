// The two guns, chapter 3's relic (docs/superpowers/specs/2026-12-27-standoff-design.md), second round: three pairs, each gun a small craft
// built round a great gun, one of each navy, for every ship you fly; from in front, from behind, from your seat, firing, and the blast.
//   node tests/tools/modelcheck.mjs --from docs/mockups/twoguns/design.js
//   npm run round -- docs/mockups/twoguns/design.js <out folder> [--stills | --film]
import { MODELS as KIT } from '../../../scripts/studio/kitmodels.js';
import { starwakePalette } from '../../../src/gen/palettes.js';
import { compactHalf, hegemonyHalf } from './halves.js';
import { compactHawk, hegemonyHawk } from './hawks.js';
import { compactStar, hegemonyStar } from './stars.js';
import { blast, flown, turned, volley } from './flight.js';
import { ease, mix } from './parts.js';

const SIDES = ['compact', 'hegemony'], UNIT = 0.62;
// The Starwake's own paint a side, the Hegemony's a step lighter: so small a thing is lost against the dark in it.
const PAINT = { compact: starwakePalette('compact'), hegemony: { ...starwakePalette('hegemony'), body: 0x8b929d, accent: 0xdd8a2a, patch: 0x5f6773, dark: 0x2b3038, engine: 0xffd49a, glow: 0xffc873 } };
// `wide`: how far in toward your ship a gun reaches from its middle; `mouth`: where its shots leave, from there.
const PAIRS = [
  { id: 'halves', draw: [compactHalf, hegemonyHalf], wide: 0.1, mouth: [0.33 * UNIT, 0, -3.5 * UNIT] },
  { id: 'hawks', draw: [compactHawk, hegemonyHawk], wide: 1.27, mouth: [0, 0.62 * UNIT, -3.6 * UNIT] },
  { id: 'stars', draw: [compactStar, hegemonyStar], wide: 1.2, mouth: [0, 0, -3.85 * UNIT] },
];
const guns = PAIRS.flatMap(({ id, draw }) => SIDES.map((side, i) => ({ name: `${id} ${side}`, origin: true, palette: PAINT[side], unit: UNIT, radius: 2, flame: 0.75, draw: (k) => draw[i](k, i ? 1 : -1), base: { act: 1 }, poses: { Folded: { act: 0 }, 'Letting its heat out': { charge: 1 } } })));
const crosshair = { name: 'crosshair', origin: true, palette: { ...PAINT.compact, glow: 0xbfeee0 }, radius: 1, flame: 1, draw(k) { for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.rod([x * 0.8, y * 0.8, 0], [x * 2, y * 2, 0], 0.13, { paint: 'lamp' }); k.box([0.3, 0.3, 0.3], [0, 0, 0], { paint: 'lamp', both: false }); } };
const stock = (name) => ({ ...KIT.find((m) => m.name === name), origin: true });
export const MODELS = [...guns, crosshair, ...['wayfarer', 'gunship', 'starwake', 'dart rogue', 'strafer rogue', 'gunboat rogue'].map(stock)];

// ---------- the sheet ----------
const AIMED = { model: 'crosshair', at: [0, 0, -40] };
const SEAT = { eye: [0, 3.2, 11], look: [0, 0, -40], fov: 70 }, BACK = { ...SEAT, eye: [0, 3.84, 13.2] }; // render/camera.js; the Starwake's a fifth further
const alone = (id, x, state) => SIDES.map((side, i) => ({ model: `${id} ${side}`, at: [(i ? 1 : -1) * x, 0, 0], state: { act: 1, burn: 10, ...state } }));
const seat = (pair, ship, label) => ({ label, things: [...flown(pair, ship, 0).things, AIMED], ...(ship === 'starwake' ? BACK : SEAT), look: [0, ship === 'starwake' ? -6 : -8, -40], fov: ship === 'starwake' ? 63 : 40 }); // (the lower middle of the screen)
const large = (pair, title, x, height = 372) => ({ title, height, shots: [
  { label: 'From in front', things: alone(pair.id, x), eye: [-4.4, 2.1, -5.2], look: [0.1, -0.05, -0.15], fov: 33 },
  { label: 'From behind', things: alone(pair.id, x), eye: [0.5, 2.3, 8.4], look: [0, -0.05, 0], fov: 26 }] });
const seats = (pair) => ({ height: 236, shots: [seat(pair, 'wayfarer', 'From your seat: Wayfarer'), seat(pair, 'gunship', 'Gunship'), seat(pair, 'starwake', 'Starwake')] });

/** A fight from your seat: three rogues ahead, each gun's shot on the one you shoot, and the blast among them. */
function fight(pair, ship, { first = 0.6, eye = SEAT.eye, act } = {}) {
  const foe = (t) => [6 * Math.sin(0.5 * t - 0.7), 1.6 + Math.sin(0.8 * t), -46], near = (t) => [add(foe(t), [-6.5, 3.4, 2]), add(foe(t), [7, -1.6, -3])];
  const how = { target: foe, shots: [[first, first + 2], [first + 0.55]], ...(act && { act }) }, shots = volley(pair, ship, how), gone = shots.hits[2], heart = foe(gone), last = blast(heart, gone);
  const events = [...shots.events, ...last.events, [gone + 0.34, { do: 'explosion', at: near(gone + 0.34)[0], size: 0.3 }], [gone + 0.42, { do: 'explosion', at: near(gone + 0.42)[1], size: 0.3 }], [gone + 0.02, { do: 'explosion', at: heart, size: 0.22 }]];
  return { events, gone, play: (t) => ({
    things: [...flown(pair, ship, t, how).things, { model: 'crosshair', at: add(foe(t), [0, 0, 6]) },
      ...(t < gone + 0.05 ? [{ model: 'gunboat rogue', at: foe(t), yaw: 1.1, state: { burn: 0.6 } }] : []), ...(t < gone + 0.34 ? [{ model: 'dart rogue', at: near(t)[0], yaw: 1.3, state: { burn: 0.6 } }] : []), ...(t < gone + 0.42 ? [{ model: 'strafer rogue', at: near(t)[1], yaw: 0.9, state: { burn: 0.6 } }] : [])],
    bolts: shots.bolts(t), rings: [...shots.marks(t, gone), ...last.rings(t)], lights: last.lights(t), eye, look: SEAT.look, fov: 70 }) };
}
const add = (a, b) => a.map((v, i) => v + b[i]);
/** A picture out of a scene that plays, `t` seconds in, with the bursts under way. */
const still = ({ play, events }, t, label, view = {}) => ({ label, ...play(t), effects: events.filter(([at]) => at <= t && t - at < 1.5).map(([at, e]) => ({ ...e, ago: t - at })), ...view });

// ---------- the film ----------
/** Beside `ship` in flight, folded, then waking; `far` how far off it is seen from. */
const beside = (pair, ship, words, far) => ({ words, seconds: 3.7, play(t) {
  const u = ease(t / 3.7), a = mix(-2.35, -1.2, u), d = far * mix(1, 0.86, u); // round from its bow to its flank
  return { ...flownOnly(pair, ship, t, { act: (at) => ease((at - 1.4) / 0.8), fly: (at) => ({ roll: 0.05 * Math.sin(at), pitch: 0.02 * Math.sin(1.3 * at) }) }), eye: [Math.sin(a) * d, far * 0.3, Math.cos(a) * d], look: [-far * 0.16, 0, 0], fov: 38 };
} });
const flownOnly = (...args) => ({ things: flown(...args).things });
/** Hard over one way and back, from your seat's side: they lean, and swing late. */
const turning = (pair, ship, words) => ({ words, seconds: 4.6, play(t) {
  const yaw = (at) => 1.25 * (ease((at - 0.3) / 1.5) - 1.9 * ease((at - 2.1) / 1.9)), rate = (at) => (yaw(at + 0.05) - yaw(at - 0.05)) / 0.1;
  const fly = (at) => ({ yaw: yaw(at), roll: 0.55 * rate(at), pitch: 0.06 * Math.abs(rate(at)) }), behind = { yaw: yaw(t - 0.22) }, long = ship === 'starwake' ? 1.3 : 1;
  return { ...flownOnly(pair, ship, t, { fly, burn: 11 }), eye: turned([0, 3.4 * long, 10.4 * long], behind), look: turned([0, -4, -40], behind), fov: ship === 'starwake' ? 62 : 50 };
} });
/** From your seat: each fires in turn, and the blast. */
const battle = (pair, ship, words) => { const { play, events } = fight(pair, ship, { first: 0.9, eye: ship === 'starwake' ? BACK.eye : SEAT.eye }); return { words, seconds: 4.9, events, play: (t) => ({ ...play(t), look: [0, -2.4, -40], fov: ship === 'starwake' ? 66 : 54 }) }; };
/** Close behind one gun (`i`) as it fires, lets its heat out, and folds; or, `join`, as the two become one behind you. */
const shot = (pair, ship, words, i, { join = false } = {}) => {
  const far = () => [0, 3, -260], times = [[0.5], [0.5]], how = { target: far, shots: [i ? [] : times[0], i ? times[1] : []], act: (t) => 1 - (join ? 0 : ease((t - 2.1) / 0.8)), joined: (t) => (join ? ease((t - 1.9) / 1.3) : 0) }, { events, bolts } = volley(pair, ship, how);
  const at = flown(pair, ship, 0, how).things[1 + i].at, s = i ? 1 : -1;
  return { words, seconds: 3.8, events, play(t) {
    const u = join ? ease((t - 1.7) / 1.4) : 0, near = [at[0] - s * 1.9, at[1] + 1.35, at[2] + mix(3.6, 3.2, t / 3.8)];
    return { ...flownOnly(pair, ship, t, how), bolts: bolts(t), eye: near.map((v, c) => mix(v, [3.4, 4.4, 9.6][c], u)), look: at.map((v, c) => mix(v + [0, 0, -0.9][c], [0, 1.1, 1.4][c], u)), fov: 44 };
  } };
};
const [HALVES, HAWKS, STARS] = PAIRS, shown = fight(HALVES, 'gunship');

export const ROUND = {
  place: 'space',
  rows: [
    large(HALVES, 'A. One great gun, split in two', 1.0), seats(HALVES),
    { height: 250, shots: [
      { label: 'Joined: landing, or a jump', things: alone('halves', 0), eye: [-4.8, 2.4, -5.9], look: [0, 0.08, -0.3], fov: 34 },
      { label: 'Joined, from behind', things: alone('halves', 0), eye: [2.8, 2.3, 7.9], look: [0, 0, 0], fov: 34 }] },
    large(HAWKS, 'B. Two hawks', 1.5), seats(HAWKS),
    large(STARS, 'C. Two turning stars', 1.5), seats(STARS),
    { title: 'Each fires in turn; when both have hit one enemy, the blast', height: 392, shots: [
      still(shown, 1.22, 'Firing', { eye: [9.6, 2.9, 7.2], look: [1.6, 0.2, -7], fov: 46 }),
      still(shown, shown.gone + 0.24, 'The blast', { fov: 44, look: [1, -4, -40] })] },
  ],
  scenes: [
    beside(HALVES, 'gunship', ['A. One great gun, split in two', 'folded as you cruise, open for a fight'], 10.5),
    turning(HALVES, 'gunship', ['A. They lean with you', 'and swing a little late']),
    battle(HALVES, 'gunship', ['A. They fire at what you shoot, in turn', 'both on one enemy: the blast']),
    shot(HALVES, 'gunship', ['A. A shot, and its heat let out', 'then, to land or jump, the halves join'], 0, { join: true }),
    beside(HAWKS, 'wayfarer', ['B. Two hawks', 'their wings swing out for a fight'], 11),
    turning(HAWKS, 'wayfarer', ['B. They lean with you', 'and swing a little late']),
    battle(HAWKS, 'wayfarer', ['B. They fire in turn', 'both on one enemy: the blast']),
    shot(HAWKS, 'wayfarer', ['B. A shot, its heat let out', 'and the wings fold'], 1),
    beside(STARS, 'starwake', ['C. Two turning stars', 'their blades stand out for a fight'], 20),
    turning(STARS, 'starwake', ['C. They lean with you', 'the same pair on every ship']),
    battle(STARS, 'starwake', ['C. They fire in turn', 'both on one enemy: the blast']),
    shot(STARS, 'starwake', ['C. With each shot the star turns a step', 'and its blades lie back when it is over'], 0),
  ],
};
