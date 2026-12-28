// The sky fortress, the mini-boss of the cities, the lava worlds and the gas giant (docs/superpowers/specs/2026-12-24-planet-fights-design.md,
// "The sky fortress"), as data the sim and the picture both read. Nothing here draws or moves. Both navies' have the same parts in the
// same places, so that one fight serves both.
//
// Lengths are the world's, in its own frame: forward -z, up +y, y 0 the height its fans turn at.
import { Quaternion, Vector3 } from 'three';

const UPRIGHT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2); // a cylinder stood on end
const gun = (name, at, rest, size, arc = 1.7) => ({ name, at, mouths: [[-2.7 * size, 4.6 * size, -26 * size], [2.7 * size, 4.6 * size, -26 * size]], rest, arc, dip: 0.2, lift: 1.2, size: 10 * size });

/**
 * - `fans`, what holds it up, and what is shot at first: `at` the middle of the disc, `r` its blades' reach, `side` the way out from the hull (1 right), `turns` the way
 *   round it goes, `size` round as a target, its duct within what a shot meets of it (nine tenths). Any `falls` of them gone and it lists, sinks and its core hangs bare; `hull` is each one's, set so that the fight is
 *   as long as the spec measured it with three engines of 160 to break.
 * - `turrets`, its six guns: `at` the pivot, `mouths` from there with the gun level and ahead, `rest` the way it looks at rest, `arc` how far either side of that
 *   it turns, `dip` and `lift` how far down and up (radians), `size` round as a target, over the hull it stands on. `flak`, its four long barrels abreast, the same; it turns right round.
 * - `tips`: how far a fan's disc tips to steer, at the most (radians). `racks`: the two boxes of rockets, `tubes` where each leaves, straight up. `hatches`: where its two missiles leave its back.
 * - `jaws`: the bow that opens; what it launches runs down two `rails`, one each side, from behind its hangar's black wall to clear of its bow, none wider than `widest` from its middle; `at`, where it is heard. `beam`: the lens the beam goes straight down from.
 * - `core`: under its keel, in plates that fall open, `size` round as a target, the frame it hangs in with it. `solids`: what ships and shots stop on. `pieces`: what it breaks into as it dies.
 */
export const FORT = deepFreeze({
  name: 'Sky fortress', long: 293, wide: 270, top: 108, keel: 89, radius: 170, falls: 2, tips: 0.32,
  fans: [
    { name: 'fan-1', at: [83, 0, -48], r: 37, side: 1, turns: 1, size: 62, hull: 240 },
    { name: 'fan-2', at: [76, 0, 58], r: 31, side: 1, turns: -1, size: 56, hull: 240 },
    { name: 'fan-3', at: [-83, 0, -48], r: 37, side: -1, turns: -1, size: 62, hull: 240 },
    { name: 'fan-4', at: [-76, 0, 58], r: 31, side: -1, turns: 1, size: 56, hull: 240 },
  ],
  turrets: [
    gun('turret-1', [110, 15.5, 9], -1.2, 1.2), gun('turret-2', [-110, 15.5, 9], 1.2, 1.2),
    gun('turret-3', [18, 22, -70], -0.6, 1.05), gun('turret-4', [-18, 22, -70], 0.6, 1.05),
    gun('turret-5', [15, 20.5, 104], -2.5, 1.0), gun('turret-6', [-15, 20.5, 104], 2.5, 1.0),
  ],
  flak: { at: [0, 32, -22], mouths: [-19.8, -15.4, 15.4, 19.8].map((x) => [x, 8, -46]), rest: 0, arc: Math.PI, dip: 0.1, lift: 1.3, size: 20 },
  racks: [1, -1].map((s, i) => ({ name: `rack-${i + 1}`, at: [s * 41, 15, 9], tubes: [-7.5, -2.5, 2.5, 7.5].map((z) => [s * 41, 24, 9 + z]) })),
  hatches: [1, -1].map((s, i) => ({ name: `hatch-${i + 1}`, at: [s * 11, 45, 12] })),
  jaws: { at: [0, -6, -150], rails: { from: [11.8, -7, -80], to: [7.5, -9, -172] }, widest: 5 },
  beam: { at: [0, -89, 6] },
  core: { at: [0, -70, 6], radius: 13, size: 22, hull: 720 },
  solids: [
    { type: 'cylinder', center: [0, -4, 0], radius: 34, half: 98 },
    { type: 'box', center: [0, -44, 0], half: [26, 23, 60] },
    { type: 'box', center: [0, 0, -123], half: [29, 17, 31] },
    { type: 'box', center: [0, 32, 24], half: [25, 14, 66] },
    { type: 'box', center: [0, 58, 49], half: [17, 14, 27] },
    { type: 'cylinder', center: [0, -70, 6], radius: 24, half: 18, turn: UPRIGHT },
    { type: 'box', center: [0, -46, 88], half: [8, 26, 30] }, { type: 'box', center: [0, 0, 116], half: [24, 12, 17] },
    ...[1, -1].flatMap((s) => [
      { type: 'box', center: [s * 44, 8, 9], half: [18, 18, 26] },
      { type: 'box', center: [s * 43, -1, -81], half: [17, 17, 27] }, { type: 'box', center: [s * 36, 0, 97], half: [17, 15, 24] }, { type: 'box', center: [s * 28, 26, 108], half: [7, 21, 30] },
      { type: 'cylinder', center: [s * 83, -3, -48], radius: 51, half: 20, turn: UPRIGHT }, { type: 'cylinder', center: [s * 76, -3, 58], radius: 45, half: 20, turn: UPRIGHT },
      { type: 'box', center: [s * 103, 1, 8], half: [23, 11, 24] },
    ]),
  ],
  pieces: 7,
});
function deepFreeze(o) { if (o && typeof o === 'object' && !(o instanceof Quaternion)) { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; }

/** Which of its pieces the point [x, y, z] of it goes with as it breaks up: its bow, its middle, its stern, then each fan by its place. */
export function pieceOf([x, , z]) {
  for (let i = 0; i < FORT.fans.length; i++) { const { at, r } = FORT.fans[i]; if (Math.sign(x) === Math.sign(at[0]) && (x - at[0]) ** 2 + (z - at[2]) ** 2 < (r + 19) ** 2) return 3 + i; }
  return z < -46 ? 0 : z < 48 ? 1 : 2; // (at the joints of its hull's plates)
}
