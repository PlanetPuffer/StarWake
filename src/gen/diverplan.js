// The diving warship, the ocean planets' mini-boss (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The diving
// warship"), as data the sim and the picture both read. Nothing here draws or moves.
//
// Lengths are the world's, in its own frame: forward -z, up +y, y 0 its waterline as it lies up.
import { Quaternion, Vector3 } from 'three';

/**
 * - `sink`: how far down it goes; its tower is under then, its masts are not. `keel`: how far under its waterline it reaches; `long` and `beam` how long and wide.
 * - `houses`, its two gun houses, and `small`, its four small guns: `at` the pivot, `mouths` from there with the gun level and ahead, `rest` the way it looks at
 *   rest, `arc` how far either side of that it turns, `dip` and `lift` how far down and up (radians); a house's `size` round, as a target.
 * - `tubes`: where its missiles leave the deck. `core`: its vents, between the houses, under two long lids. `solids`: what ships and shots stop on.
 */
export const DIVER = deepFreeze({
  name: 'Diving warship', long: 235, beam: 30, keel: 14, sink: 46, radius: 122,
  houses: [
    { name: 'fore', at: [0, 15, -62], mouths: [[-3.2, 3.6, -31], [3.2, 3.6, -31]], rest: 0, arc: 2.5, dip: 0.12, lift: 0.95, size: 13 },
    { name: 'aft', at: [0, 15, 68], mouths: [[-3.2, 3.6, -31], [3.2, 3.6, -31]], rest: Math.PI, arc: 2.5, dip: 0.12, lift: 0.95, size: 13 },
  ],
  small: [[1, -36], [-1, -36], [1, 48], [-1, 48]].map(([s, z]) => ({ at: [s * 13, 12, z], mouths: [[-0.9, 1.6, -9], [0.9, 1.6, -9]], rest: -s * Math.PI / 2, arc: 1.75, dip: 0.3, lift: 1.35 })),
  tubes: [[5, 12.5, -98], [-5, 12.5, -98], [5, 12.5, -88], [-5, 12.5, -88], [0, 12.5, 96]],
  core: { at: [0, 15, 26], radius: 15 },
  masts: [[0, 66, -14], [3, 60, -8], [-3, 57, -20]],
  solids: [
    { type: 'cylinder', center: [0, 0, 0], radius: 14, half: 76 },
    { type: 'cylinder', center: [0, 1, -96], radius: 9, half: 21 },
    { type: 'cylinder', center: [0, 1, 96], radius: 9, half: 21 },
    { type: 'box', center: [0, 27, -14], half: [6, 14, 17] },
    { type: 'box', center: [0, 18, 108], half: [1.5, 13, 9] },
  ],
});
function deepFreeze(o) { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; }

const _q = new Quaternion(), _p = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** How far `gun` falls short of looking `yaw` round from the bow (radians, left up): 0 if it bears. */
export const shortOf = (gun, yaw) => Math.max(0, Math.abs(wrap(yaw - gun.rest)) - gun.arc);

/** How `gun` must be laid to look at `to` (its own frame), into `out`: { yaw, pitch }, within what it can. */
export function layFor(gun, to, out) {
  const x = to.x - gun.at[0], y = to.y - gun.at[1], z = to.z - gun.at[2];
  out.yaw = wrap(gun.rest + clamp(wrap(Math.atan2(-x, -z) - gun.rest), -gun.arc, gun.arc));
  out.pitch = clamp(Math.atan2(y, Math.sqrt(x * x + z * z)), -gun.dip, gun.lift);
  return out;
}

/** Mouth `m` of `gun` laid as `aim` ({ yaw, pitch }), in its own frame, into `at`, and the way it looks into `way`. */
export function mouthAt(gun, aim, m, at, way) {
  _q.setFromAxisAngle(Y, aim.yaw).multiply(_p.setFromAxisAngle(X, aim.pitch));
  at.fromArray(gun.mouths[m % gun.mouths.length]).applyQuaternion(_q);
  at.x += gun.at[0]; at.y += gun.at[1]; at.z += gun.at[2];
  way.set(0, 0, -1).applyQuaternion(_q);
}
