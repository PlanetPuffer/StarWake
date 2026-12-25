// The gun houses the three drawings share: the Maelstrom's (the ring sunk in the deck, the house that turns, the barrels
// that raise in slots cut up its face and roof), with two more pairs of barrels that fit the same house. In a turret's own
// frame +y is out of the hull, -z ahead at rest.
import { loft, panel, TAU } from './parts.js';

/** The barrels' hinge over the ring, how far the muzzles are ahead of it and each barrel's distance from the middle. */
export const GUN = { y: 0.95, z: 0.05, long: 3.35, x: 0.43 };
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
    const C = loft(k, [cheek(-1.4, 0.98, 0.72), cheek(-0.62, 1.28, 1.42), cheek(0.75, 1.3, 1.5), cheek(1.5, 1.08, 1.32)], { paint: () => 'patch' });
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
  loft(k, [spine(-1.3, 0.74), spine(-0.62, 1.34), spine(0.62, 1.46)], { paint: () => 'patch' });
  const back = (z, w, top) => [z, [[-w, 0.36], [w, 0.36], [w, top], [-w, top]]];
  const B = loft(k, [back(0.62, 0.66, 1.5), back(1.2, 0.66, 1.5), back(1.52, 0.66, 1.3)], { paint: () => 'patch' });
  panel(k, B, 2, [0.68, 1.16], [0.08, 0.92], { rise: 0.05, paint: 'patch' });
  k.box([0.52, 0.66, 0.08], [0, 0.82, 1.54], { paint: 'dark', both: false, cut: 0.02 });
  for (let i = 0; i < 4; i++) k.box([0.3, 0.04, 0.09], [-0.5, 0.5 + i * 0.22, 1.56], { paint: 'metal', both: false, cut: 0 });
  // The hatch, the gunlayer's hooded sight and the rangefinder's arms.
  k.drum([0.9, 0], [[1.45, 0.23, 0.23, 'dark'], [1.64, 0.23, 0.23, 'metal'], [1.66, 0.16, 0.16, 'dark'], [1.66, 0.01, 0.01, 'dark']], { stand: [0, 0.3], seg: 10, both: false });
  k.box([0.3, 0.26, 0.5], [-0.92, 1.62, -0.05], { paint: 'dark', both: false, cut: 0.06 });
  k.box([0.2, 0.09, 0.05], [-0.92, 1.64, -0.32], { paint: 'lamp', both: false, cut: 0 });
  k.rod([-1.72, 1.14, 0.95], [1.72, 1.14, 0.95], 0.13, { seg: 8, paint: 'dark' });
  for (const s of [1, -1]) k.box([0.3, 0.32, 0.34], [s * 1.72, 1.14, 0.95], { paint: 'patch', both: false, cut: 0.05 });
  k.rod([-0.68, GUN.y, GUN.z], [0.68, GUN.y, GUN.z], 0.16, { seg: 10, paint: 'dark' }); // the trunnion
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

const breech = (k, x) => {
  k.rod([x - 0.19, 0, 0], [x + 0.19, 0, 0], 0.37, { seg: 14, paint: 'dark' });
  k.rod([x - 0.21, 0, 0], [x + 0.21, 0, 0], 0.17, { seg: 10, paint: 'metal' });
  k.box([0.34, 0.46, 0.34], [x, 0, -0.32], { paint: 'patch', both: false, cut: 0.1 });
};
/** Flak: two short thin barrels one over the other in each slot, their muzzles flared. */
export function flak(k) {
  for (const x of [-GUN.x, GUN.x]) {
    breech(k, x);
    for (const y of [-0.13, 0.15]) {
      k.rod([x, y, -0.4], [x, y, -1.1], 0.13, { seg: 8, paint: 'dark' });
      k.rod([x, y, -1.1], [x, y, -2.0], 0.085, { seg: 8, paint: 'metal' });
      k.rod([x, y, -1.95], [x, y, -2.3], 0.1, { r1: 0.15, seg: 8, paint: 'dark' });
      k.rod([x, y, -2.3], [x, y, -2.31], 0.09, { seg: 8, paint: 'soot' });
    }
  }
}
/** Mortars: a fat short tube in each slot, thick at its lip. */
export function mortar(k) {
  for (const x of [-GUN.x, GUN.x]) {
    breech(k, x);
    k.rod([x, 0, -0.3], [x, 0, -1.7], 0.27, { r1: 0.3, seg: 12, paint: 'patch' });
    for (const z of [-0.7, -1.15]) k.rod([x, 0, z], [x, 0, z - 0.12], 0.34, { seg: 12, paint: 'dark' });
    k.rod([x, 0, -1.65], [x, 0, -1.95], 0.37, { seg: 12, paint: 'dark' });
    k.rod([x, 0, -1.95], [x, 0, -1.96], 0.25, { seg: 12, paint: 'soot' });
  }
}
