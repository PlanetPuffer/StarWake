// The two guns, chapter 3's relic (docs/superpowers/specs/2026-12-27-standoff-design.md): three looks of the pair, and the
// best of them beside ships of every width, from the pilot's seat, firing, and the blast.
//   node tests/tools/modelcheck.mjs --from docs/mockups/twoguns/design.js split deck heart
//   npm run round -- docs/mockups/twoguns/design.js <out folder>
import { MODELS as KIT } from '../../../scripts/studio/kitmodels.js';
import { createRng } from '../../../src/core/rng.js';
import { LOOKS } from './guns.js';

const COLD = 0x3f9cff, HOT = 0xff7a1c, LIGHT = { compact: COLD, hegemony: HOT }, SIDES = ['compact', 'hegemony'];
const PAINTS = {
  compact: { body: 0xe9e6dc, accent: 0x2a6cd0, patch: 0xa9b6c6, dark: 0x4a566a, glow: COLD, engine: COLD, rim: null, finish: 'clean' },
  hegemony: { body: 0xb0b5bc, accent: 0xe87a24, patch: 0x949ba5, dark: 0x6a7380, glow: HOT, engine: HOT, rim: null, finish: 'clean' },
};
const UNIT = 0.68; // a gun is some 3 long, two thirds of the Wayfarer
const BEST = 'split', MOUTH = LOOKS.find((l) => l.id === BEST).mouth;

const runs = (part, into, why) => ({ kind: 'cuts', part, into, why });
// It runs back into its house as it fires, as on the warships, and the check tips it as far as any turret goes; here the whole gun turns.
const HOUSE = 'moving part 0 (hinge 0, 0, 0.1)', TUBES = 'moving part 1 (hinge 0, 0.24, 0.1)', OWN = "the warships' great gun as it is already drawn (guns.js heavy)";
const ALLOW = {
  split: [], heart: [runs('moving part 0 (hinge 0, 0, -0.9)', 'the hull', 'its barrel runs back into the gun it is fired from')],
  deck: [runs(TUBES, HOUSE, OWN), runs(TUBES, 'the hull', OWN), { kind: 'carried', part: TUBES, why: OWN }],
};
const guns = LOOKS.flatMap(({ id, draw }) => SIDES.map((side) => ({
  name: `${id} ${side}`, origin: true, palette: { ...PAINTS[side], ...(id === 'deck' && { dark: 0x828b97 }) }, unit: UNIT, radius: 2, flame: 0.7, draw: draw[side], base: { act: 1 },
  poses: { Tucked: { act: 0 }, Firing: { kick: 1 } }, travel: { act: [0, 1], kick: [0, 1] }, allow: ALLOW[id],
})));
const bolt = (side) => ({ name: `bolt ${side}`, origin: true, palette: { ...PAINTS[side], glow: side === 'compact' ? 0xa8d4ff : 0xffc08a }, radius: 1, flame: 1, draw(k) { k.rod([0, 0, -1.6], [0, 0, 1.6], 0.09, { paint: 'lamp', seg: 8 }); } });
const cross = { name: 'crosshair', origin: true, palette: { ...PAINTS.compact, glow: 0xbfeee0 }, radius: 1, flame: 1, draw(k) { for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.rod([x * 0.8, y * 0.8, 0], [x * 2, y * 2, 0], 0.13, { paint: 'lamp' }); k.box([0.3, 0.3, 0.3], [0, 0, 0], { paint: 'lamp', both: false }); } };
const stock = (name) => ({ ...KIT.find((m) => m.name === name), origin: true });
// The Switchblade drawn by its kit, so that its wings open and shut (the game's own mesh stands still here).
const { show, ...blade } = stock('switchblade');
export const MODELS = [...guns, ...SIDES.map(bolt), cross, ...['nightjar', 'gunship', 'starwake', 'dart rogue', 'strafer rogue'].map(stock), { ...blade, radius: 4, flame: 1 }];

// ---------- where they stand ----------
// Half of each ship's width (measured of its model at its size). Everything else is the same for all.
const HALF = { nightjar: 2.27, gunship: 2.7, switchblade: 3.83, starwake: 7.75 };
const APART = 1.3, STATION = [-0.1, 0.7]; // past the wing tip, and [up, back]
/** The pair of `look` at `x` either side of [0, up, back], the nose of each turned in on what is `aim` ahead, its light with it. */
function pair(look, x, { up = 0, back = 0, aim = Infinity, state = {}, on = 0, glow = 1 } = {}) {
  const { glows } = LOOKS.find((l) => l.id === look), things = [], lights = [];
  SIDES.forEach((side, i) => {
    const s = i ? 1 : -1;
    things.push({ model: `${look} ${side}`, at: [s * x, up, back], yaw: s * Math.atan2(x, aim), state: { act: 1, burn: 5, ...state } });
    for (const [gx, gy, gz, size] of glows(s)) lights.push({ on: on + i, at: [gx, gy, gz], size: size * UNIT * glow * 0.8, color: LIGHT[side] });
  });
  return { things, lights };
}
/** `ship` with the best pair at its sides. */
function flown(ship, { aim, state, shipState = {} } = {}) {
  const guns = pair(BEST, HALF[ship] + APART, { up: STATION[0], back: STATION[1], aim, state, on: 1 });
  return { things: [{ model: ship, at: [0, 0, 0], state: { act: 1, speed: 0.5, burn: 10, ...shipState } }, ...guns.things], lights: guns.lights };
}
const SEAT = { eye: [0, 3.2, 11], look: [0, 0, -40], fov: 70 }; // render/camera.js
const AIMED = { model: 'crosshair', at: [0, 0, -40], yaw: 0 };
/** Shots strung from each gun of a pair `x` apart to `to`, and the flash at each mouth. */
function shots(x, to, along) {
  const things = [], lights = [];
  SIDES.forEach((side, i) => {
    const s = i ? 1 : -1, from = [s * x, STATION[0], STATION[1] - MOUTH * UNIT], way = to.map((v, k) => v - from[k]), long = Math.hypot(...way), yaw = Math.atan2(-way[0], -way[2]), pitch = Math.asin(way[1] / long);
    for (const t of along) { const at = from.map((v, k) => v + way[k] * t); things.push({ model: `bolt ${side}`, at, yaw, pitch }); lights.push({ at, size: 2.6, color: LIGHT[side] }); }
    lights.push({ at: from, size: 3.4, color: LIGHT[side] }, { at: from, size: 1.3, color: 0xffffff });
  });
  return { things, lights };
}
/** The blast at `c`, `r` out: the Compact's fire thrown one way and the Hegemony's the other, turning into each other. */
function blast(c, r) {
  const rng = createRng(11), lights = [], dim = { [COLD]: 0x1b4c86, [HOT]: 0x8a3c0a };
  for (const [color, s] of [[COLD, -1], [HOT, 1]]) {
    for (let i = 0; i < 40; i++) {
      const u = Math.sqrt(rng.range(0.04, 1)), a = (s > 0 ? 0 : Math.PI) + rng.range(-1.25, 1.25) + u * 0.9, d = r * (0.15 + 0.85 * u);
      lights.push({ at: [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d * 0.8, c[2] + rng.range(-0.3, 0.3) * r], size: r * (0.8 - 0.45 * u) * rng.range(0.7, 1.2), color: dim[color] });
    }
    for (let i = 0; i < 34; i++) { // sparks past its edge
      const a = (s > 0 ? 0 : Math.PI) + rng.range(-1.6, 1.6) + 0.9, d = r * rng.range(0.9, 1.35);
      lights.push({ at: [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d * 0.8, c[2]], size: r * rng.range(0.05, 0.13), color: i % 3 ? color : 0xffffff });
    }
  }
  return [...lights, { at: c, size: r * 0.9, color: 0xfff2e0 }];
}

// ---------- the sheet ----------
const FRONT = { eye: [-3.4, 1.7, -4.6], look: [0.05, -0.05, -0.25], fov: 32 }, BACK = { eye: [0.9, 1.7, 5.2], look: [0, -0.05, -0.2], fov: 32 };
const look = (id, height, title) => ({ title, height, shots: [{ label: 'From the front', ...pair(id, 1.05), ...FRONT }, { label: 'From behind, as you see them', ...pair(id, 1.05), ...BACK }] });
const beside = (label, ship, away, o = {}) => ({ label, ...flown(ship, o), eye: [-0.62 * away, 0.5 * away, 0.78 * away], look: [0, -0.2, 0], fov: 36 });
const gunshots = shots(HALF.gunship + APART, [0, 0, -60], [0.12, 0.32, 0.55, 0.78]), firing = flown('gunship', { aim: 60, state: { kick: 1 } });
const joined = pair(BEST, 0, { up: 1.75, back: 1.2, state: { act: 0, burn: 0 }, on: 1, glow: 0.8 }), close = pair(BEST, 0.03, { state: { act: 0, burn: 2 }, glow: 0.8 });
const HIT = [0, 0, -42];
export const ROUND = {
  place: 'space',
  rows: [
    look('split', 360, 'A. One gun, split into two halves (my pick)'),
    { height: 270, shots: [{ label: 'Landing or jumping: the halves join', ...close, eye: [-3.6, 1.5, -3.4], look: [0, 0, -0.35], fov: 32 }, { label: 'And ride behind you as one gun', things: [{ model: 'gunship', at: [0, 0, 0], state: { act: 1, burn: 4 } }, ...joined.things], lights: joined.lights, eye: [-5.6, 4.2, 6.6], look: [0, 0.1, 0.4], fov: 40 }] },
    look('deck', 270, "B. The warships' own great guns, made small"),
    look('heart', 270, 'C. Guns round a burning heart'),
    { title: 'The same pair fits every ship: only the gap between them changes', height: 250, shots: [beside('Nightjar, the smallest', 'nightjar', 11.5), beside('Gunship', 'gunship', 12.5), beside('Starwake, the largest', 'starwake', 27)] },
    { height: 250, shots: [beside('Switchblade, blades open', 'switchblade', 14.5, { shipState: { burn: 4 } }), beside('Switchblade, blades shut: they stay put', 'switchblade', 14.5, { shipState: { act: 0, burn: 4 } })] },
    { title: 'From your seat: clear of the crosshair and the view ahead', height: 380, shots: [
      { label: 'Gunship', ...(({ things, lights }) => ({ things: [...things, AIMED], lights }))(flown('gunship')), ...SEAT },
      { label: 'Firing at what you shoot', things: [...firing.things, AIMED, { model: 'dart rogue', at: [0, 0, -60], yaw: 0.9 }, ...gunshots.things], lights: [...firing.lights, ...gunshots.lights], ...SEAT }] },
    { title: 'Both have hit the same enemy: the blast, and it hurts those near', height: 392, shots: [
      { label: '', things: [...firing.things, { model: 'strafer rogue', at: [0, 0, -40], yaw: 1.1 }, { model: 'dart rogue', at: [-13, 5, -36], yaw: 1.4 }, { model: 'strafer rogue', at: [14, 3, -38], yaw: -0.9 }], lights: [...firing.lights, ...blast(HIT, 9)], eye: [0, 3.2, 11], look: [0, -1.4, -40], fov: 56 }] },
  ],
};
