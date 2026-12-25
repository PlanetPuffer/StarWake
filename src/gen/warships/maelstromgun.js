// The Maelstrom's six gun houses (docs/superpowers/specs/2026-12-24-four-bosses-design.md, §4): where they stand, and
// their three pieces (the ring, which stays on the hull; the house, which turns; the two barrels, which raise in slots
// cut up its face and roof). Each turns all the way round and lifts its barrels nearly straight up. A turret is drawn
// in its own frame, +y out of its deck, -z toward the bow at rest, in units of GUN_UNIT of the world's.
import { Quaternion, Vector3 } from 'three';
import { TAU, loft, panel } from './ringwork.js';

/** A gun unit in the world's units: the pieces below at the size the owner asked for (§4: smaller than first drawn). */
export const GUN_UNIT = 6.5;
/** The barrels' hinge over the ring, how far the muzzles are ahead of it and each barrel's distance from the middle (gun units). */
export const GUN = { y: 0.95, long: 3.35, x: 0.43 };
/** What is hit of a gun house, in the world's units: a ball of `radius`, its middle `high` over the ring. */
export const HOUSE = { radius: 9, high: 6 };
/** How low and high the barrels go (radians over the deck), and the cosine of the widest angle off the deck's normal they fire at. */
export const PITCH = [(-5 * Math.PI) / 180, (88 * Math.PI) / 180];
export const CONE = -0.09;

const DEG = Math.PI / 180, UP = new Vector3(0, 1, 0);
/**
 * A turret `lean` off straight up, on side `s`, its ring's middle at `p` (hull units): its deck's normal `n`, and its
 * frame's right, up and aft, `[R, n, F]`, as the sim has a part stood on that normal (sim/boss.js createMount).
 */
function stand(name, s, [x, y, z], lean) {
  const n = [s * Math.sin(lean), Math.cos(lean), 0], rest = new Quaternion().setFromUnitVectors(UP, new Vector3(...n));
  const R = new Vector3(1, 0, 0).applyQuaternion(rest).toArray(), F = new Vector3(0, 0, 1).applyQuaternion(rest).toArray();
  return { name: `${name}${s > 0 ? '' : '-left'}`, p: [s * x, y, z], n, frame: [R, n, F] };
}
const pair = (name, p, lean) => [1, -1].map((s) => stand(name, s, p, lean));
/** The six: two on the shoulders looking up, two on the flanks looking out, two under the belly looking down; canted, so no way out is left to one mount. */
export const TURRETS = [...pair('shoulder', [2.9, 3.0, 3.0], 15 * DEG), ...pair('flank', [3.85, 0, 9.2], 76 * DEG), ...pair('belly', [2.3, -3.15, 4.8], 165 * DEG)];

/** The ring sunk in the deck: a deep armoured skirt, its lip, a dark race the house turns in, and its holding-down blocks. */
export function barbette(k) {
  k.drum([0, 0], [[-0.85, 1.25, 1.25, 'dark'], [-0.45, 1.55, 1.55, 'dark'], [0.18, 1.55, 1.55, 'patch'], [0.3, 1.42, 1.42, 'dark'], [0.3, 1.26, 1.26, 'soot'], [0.14, 1.2, 1.2, 'soot'], [0.14, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 20, both: false });
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; k.box([0.2, 0.22, 0.2], [Math.sin(a) * 1.49, 0.14, Math.cos(a) * 1.49], { paint: 'dark', both: false, cut: 0.03 }); }
}

/** The house: two sloped armoured cheeks and a spine between them leave two slots, open up the face and back along the roof. */
export function house(k) {
  k.drum([0, 0], [[0.16, 1.16, 1.16, 'dark'], [0.42, 1.16, 1.16, 'dark'], [0.42, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 20, both: false });
  for (const s of [1, -1]) {
    const cheek = (z, out, top) => [z, [[s * 0.66, 0.36], [s * out, 0.36], [s * (out + 0.06), 0.62], [s * (out - 0.24), top], [s * 0.66, top]]];
    const C = loft(k, [cheek(-1.4, 0.98, 0.72), cheek(-0.62, 1.28, 1.42), cheek(0.75, 1.3, 1.5), cheek(1.5, 1.08, 1.32)]);
    for (const [z0, z1] of [[-1.34, -0.68], [-0.56, 0.3], [0.36, 0.72], [0.8, 1.44]]) {
      panel(k, C, 3, [z0, z1], [0.07, 0.93], { rise: 0.055, paint: 'patch' }); // the roof, out to the shoulder
      panel(k, C, 2, [z0, z1], [0.1, 0.9], { rise: 0.065, paint: z0 > 0.7 ? 'dark' : 'patch' }); // the sloped side
    }
    // The slot: black to its floor, between a pale lip up the face and back along the roof.
    k.box([0.46, 0.04, 2.0], [s * GUN.x, 0.45, -0.3], { paint: 'soot', both: false, cut: 0 });
    for (const x of [0.2, 0.67]) for (const [a, b] of [[[-1.4, 0.74], [-0.62, 1.43]], [[-0.62, 1.43], [0.68, 1.5]]]) k.rod([s * x, a[1], a[0]], [s * x, b[1], b[0]], 0.055, { seg: 6, paint: 'metal' });
    k.box([0.5, 0.09, 0.12], [s * GUN.x, 1.48, 0.68], { paint: 'metal', both: false, cut: 0 });
  }
  // The spine between the slots, the roof behind them and the back with its door and rungs.
  const spine = (z, top) => [z, [[-0.2, 0.36], [0.2, 0.36], [0.2, top - 0.08], [0.1, top], [-0.1, top], [-0.2, top - 0.08]]];
  loft(k, [spine(-1.3, 0.74), spine(-0.62, 1.34), spine(0.62, 1.46)]);
  const back = (z, w, top) => [z, [[-w, 0.36], [w, 0.36], [w, top], [-w, top]]];
  const B = loft(k, [back(0.62, 0.66, 1.5), back(1.2, 0.66, 1.5), back(1.52, 0.66, 1.3)]);
  panel(k, B, 2, [0.68, 1.16], [0.08, 0.92], { rise: 0.05, paint: 'patch' });
  k.box([0.52, 0.66, 0.08], [0, 0.82, 1.54], { paint: 'dark', both: false, cut: 0.02 });
  for (let i = 0; i < 4; i++) k.box([0.3, 0.04, 0.09], [-0.5, 0.5 + i * 0.22, 1.56], { paint: 'metal', both: false, cut: 0 });
  // The hatch, the gunlayer's hooded sight and the rangefinder's arms.
  k.drum([0.9, 0], [[1.45, 0.23, 0.23, 'dark'], [1.64, 0.23, 0.23, 'metal'], [1.66, 0.16, 0.16, 'dark'], [1.66, 0.01, 0.01, 'dark']], { stand: [0, 0.3], seg: 10, both: false });
  k.box([0.3, 0.26, 0.5], [-0.92, 1.62, -0.05], { paint: 'dark', both: false, cut: 0.06 });
  k.box([0.2, 0.09, 0.05], [-0.92, 1.64, -0.32], { paint: 'lamp', both: false, cut: 0 });
  k.rod([-1.72, 1.14, 0.95], [1.72, 1.14, 0.95], 0.13, { seg: 8, paint: 'dark' });
  for (const s of [1, -1]) k.box([0.3, 0.32, 0.34], [s * 1.72, 1.14, 0.95], { paint: 'patch', both: false, cut: 0.05 });
  k.rod([-0.68, GUN.y, 0], [0.68, GUN.y, 0], 0.16, { seg: 10, paint: 'dark' }); // the trunnion
}

/** The two barrels about their trunnion (the origin): mantlet and breech, recoil sleeve and its collars, barrel, muzzle. */
export function barrels(k) {
  for (const x of [-GUN.x, GUN.x]) {
    // Its mantlet: a drum about the trunnion that fills the slot at whatever height the barrel stands.
    k.rod([x - 0.19, 0, 0], [x + 0.19, 0, 0], 0.37, { seg: 14, paint: 'dark' });
    k.rod([x - 0.21, 0, 0], [x + 0.21, 0, 0], 0.17, { seg: 10, paint: 'metal' });
    k.box([0.34, 0.46, 0.34], [x, 0, -0.32], { paint: 'patch', both: false, cut: 0.1 });
    k.box([0.28, 0.32, 0.36], [x, 0, 0.36], { paint: 'dark', both: false, cut: 0.04 });
    k.rod([x, 0, -0.3], [x, 0, -1.55], 0.19, { r1: 0.17, seg: 10, paint: 'patch' });
    for (const z of [-0.95, -1.55]) k.rod([x, 0, z], [x, 0, z - 0.11], 0.22, { seg: 10, paint: 'dark' });
    k.rod([x, 0, -1.66], [x, 0, -GUN.long + 0.3], 0.125, { r1: 0.1, seg: 10, paint: 'metal' });
    k.rod([x, 0, -GUN.long + 0.34], [x, 0, -GUN.long], 0.16, { seg: 10, paint: 'dark' });
    k.rod([x, 0, -GUN.long], [x, 0, -GUN.long - 0.01], 0.085, { seg: 8, paint: 'soot' });
  }
}
