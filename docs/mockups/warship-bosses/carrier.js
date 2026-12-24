// The Carrier as a boss, redrawn from the bulwark the game flies today: a deep armoured hull, a flight deck over an open
// hangar gallery, a stepped island to starboard with its mast, a bay in a sponson on each quarter, a bank of engines. Drawn
// with the ship kit; a unit is 10 of the world's. `plan.js` says where its parts stand.
import { armour, dish, fittings, flakGun, hash, lamp, mast, parked, posts, quads, windows } from './parts.js';
import { CARRIER } from './plan.js';

const DECK = 2.1; // the deck's top
const BREAK = -9.2; // where the fore deck tears off

/** The deck's outline from the bow: two catapult horns with a notch between, broader to starboard for the island. `[x, z]`. */
const FORE = [[-3.3, -21], [-0.9, -21], [-0.55, -19.6], [0.55, -19.6], [0.9, -21], [3.3, -21], [4.0, -17]];
const AFT = [[4.4, -11], [4.4, 2.2], [5.6, 3.4], [5.6, 12.4], [4.5, 13.8], [4.3, 18.6], [-4.3, 18.6], [-4.6, 12], [-4.6, -11], [-4.0, -17]];

const wide = (z) => (z < -17 ? 3.3 + (0.7 * (z + 21)) / 4 : z < -11 ? 4 + (0.5 * (z + 17)) / 6 : 4.5);

/** Its hull. `fore`: whether the fore deck still stands; `bridge` 'shut' (its blast shutters down) or 'bare'. */
export function carrierHull(k, { form = 3, fore = true, bridge = 'shut' } = {}) {
  // The lower hull: a ram bow, sloped flanks, an armour belt.
  const H = k.hull([[-20.3, 0.3, 0.5, 0.8, 0, -0.55], [-18.6, 1.15, 0.85, 1.5, 0, -0.65], [-14, 2.2, 1.05, 2.3, 0, -0.8], [-8, 2.9, 1.15, 2.8, 0, -0.9], [5, 3.1, 1.15, 3.0, 0, -0.9], [13, 2.9, 1.15, 2.6, 0, -0.85], [17.4, 2.45, 1.05, 2.0, 0, -0.75]], {
    section: 'belt', smooth: true, cuts: [-19.4, -19.0], ends: ['dark', 'dark'],
    paint: (z, s) => (z < -19.4 ? 'dark' : z < -19 ? 'accent' : Math.abs(s) > 3 && Math.abs(s) < 4 ? 'patch' : 'body'),
  });
  armour(k, H, [-17.8, 16.6], 14, [3.05, 3.98], { rise: 0.13, gap: 0.14, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
  armour(k, H, [-16.8, 16.4], 9, [4.08, 4.92], { rise: 0.09, gap: 0.16, paint: 'patch' });
  armour(k, H, [-16, 16], 12, [2.08, 2.8], { rise: 0.07, gap: 0.12, slant: 0.12 });
  for (const [s, on, salt] of [[2.86, 0.6, 1], [2.93, 0.4, 5], [4.02, 0.3, 9]]) windows(k, H, -15.6, 16.2, s, { tall: 0.035, gap: 0.22, on, salt });
  // The keel: a dark fin of plate under it, its reserve hatches either side, a ventral sensor.
  k.hull([[-10, 0.35, 0.4, 0.3, 0, -3.7], [-7, 0.7, 0.5, 0.6, 0, -3.9], [9, 0.75, 0.5, 0.75, 0, -4.0], [13, 0.4, 0.4, 0.3, 0, -3.7]], { section: 'block', paint: 'dark' });
  posts(k, [0.86, -4.1, -6], [0.86, -4.1, 9], 9, [0.14, 0.7, 0.3], { paint: 'body' });
  for (const [x, , z] of CARRIER.hatches) { k.box([1.3, 0.16, 2.1], [x / 10, -3.86, z / 10], { paint: 'accent', both: false }); k.box([1.0, 0.2, 1.8], [x / 10, -3.88, z / 10], { paint: 'dark', both: false }); }

  // Under the bow a second, smaller tower hangs, for the half of space below it: steps, windows, a mast pointing down.
  const V = k.hull([[-9.4, 0.5, 0.5, 0.5, 0, -4.4], [-8.4, 0.95, 0.9, 1.0, 0, -4.4], [-4.6, 0.95, 0.9, 1.1, 0, -4.4], [-3.0, 0.5, 0.6, 0.6, 0, -4.3]], { section: 'belt', paint: 'body' });
  windows(k, V, -8.2, -4, 3.4, { tall: 0.12, gap: 0.24, on: 0.6, salt: 11, off: 0.03 });
  k.box([1.7, 0.6, 1.5], [0, -5.7, -7.2], { paint: 'dark', both: false, nose: [0.8, 0.8], tail: [0.9, 0.9] });
  lamp(k, [1.3, 0.1, 0.05], [0, -5.68, -7.96], { paint: 'vein' });
  k.rod([0, -5.8, -6.4], [0, -8.4, -5.9], 0.08, { r1: 0.03, seg: 6, paint: 'metal' });
  for (const [y, w] of [[-6.9, 0.7], [-7.6, 0.4]]) k.box([w * 2, 0.05, 0.07], [0, y, -6.2], { paint: 'metal', both: false, cut: 0 });

  // The hangar gallery between hull and deck: a dark lit wall behind a colonnade, craft and stores in it.
  k.box([4.6, 1.45, 32.5], [0, 0.95, -0.6], { paint: 'soot', both: false, cut: 0 });
  const long = [[-16.4, 15.4]];
  for (const [a, b] of long) {
    for (let z = a, i = 0; z <= b; z += 0.92, i++) {
      k.box([0.2, 1.4, 0.22], [Math.min(3.5, wide(z) - 0.85), 0.95, z], { paint: i % 4 ? 'metal' : 'body', both: true, cut: 0 });
      if (hash(i, 3) > 0.35) lamp(k, [0.05, 0.14, 0.42], [2.33, 1.35, z + 0.46], { both: true, paint: 'vein' });
      if (hash(i, 4) > 0.5) k.box([0.5, 0.3 + 0.4 * hash(i, 6), 0.5], [2.65, 0.55, z + 0.46], { paint: ['patch', 'metal', 'accent'][i % 3], both: true, cut: 0.02 });
    }
    k.box([0.16, 0.12, b - a], [3.36, 0.42, (a + b) / 2], { paint: 'body', both: true, cut: 0 });
  }
  for (let z = -15; z < 16; z += 2.3) k.rod([2.75, -0.5, z], [wide(z) - 0.25, 1.5, z], 0.13, { r1: 0.1, seg: 6, paint: 'dark', both: true });

  deck(k, fore);
  if (!fore) tornDeck(k);
  island(k, bridge);

  // Gun tubs let into the deck's edge, on a bracket; the ones this ship has no gun for are lidded.
  CARRIER.guns.forEach(([x, , z], i) => {
    if (!fore && z / 10 < BREAK) return;
    const live = i < CARRIER.forms[form].guns;
    k.drum([x / 10, 0], [[0.55, 0.75, 0.75, 'body'], [1.05, 1.24, 1.24, 'body'], [1.5, 1.3, 1.3, 'patch'], [2.12, 1.3, 1.3, 'patch'], [2.26, 1.28, 1.28, 'patch'], [2.26, 1.08, 1.08, 'dark'], [2.02, 1.06, 1.06, 'soot'], [2.02, 0.01, 0.01, 'soot']], { stand: [0, z / 10], seg: 18, both: false });
    if (!live) k.drum([x / 10, 0], [[2.0, 1.02, 1.02, 'patch'], [2.3, 1.02, 1.02, 'patch'], [2.42, 0.7, 0.7, 'body'], [2.42, 0.01, 0.01, 'body']], { stand: [0, z / 10], seg: 14, both: false });
  });
  // Each tub's foot: a housing built out from the hull's side under it, on two raked girders.
  for (const [x, , z] of CARRIER.guns) {
    if (!fore && z / 10 < BREAK) continue;
    const s = Math.sign(x), Z = z / 10, X = x / 10;
    k.box([2.3, 1.15, 2.0], [X - s * 0.95, 1.12, Z], { paint: 'body', both: false, nose: [0.9, 0.6], tail: [0.9, 0.6], cut: 0.14 });
    for (const dz of [-0.62, 0.62]) k.rod([s * 2.9, -1.0, Z + dz], [X - s * 0.1, 0.75, Z + dz], 0.24, { r1: 0.2, seg: 6, paint: 'patch' });
  }
  // The flank's sponsons: a housing at each bay, whether it has one or is plated over.
  CARRIER.bays.forEach(([x, y, z], i) => {
    const s = Math.sign(x), Z = z / 10, Y = y / 10;
    k.box([1.5, 3.0, 6.4], [s * 3.5, Y, Z], { paint: 'body', both: false, section: 'block', nose: [0.5, 0.7], tail: [0.5, 0.7], cut: 0.5 });
    for (const dz of [-2.75, 2.75]) k.box([1.7, 3.1, 0.4], [s * 3.62, Y, Z + dz], { paint: 'dark', both: false });
    if (i >= CARRIER.forms[form].bays) { // blanked: plates bolted over
      k.box([0.3, 2.3, 4.8], [s * 4.2, Y, Z], { paint: 'patch', both: false });
      for (const dz of [-1.6, 0, 1.6]) k.box([0.36, 2.4, 0.2], [s * 4.24, Y, Z + dz], { paint: 'dark', both: false });
      k.box([0.36, 0.2, 4.9], [s * 4.24, Y + 0.5, Z], { paint: 'dark', both: false });
    }
  });
  CARRIER.flak.forEach(([x, y, z], i) => { const s = Math.sign(x), up = y > 0 ? 1 : -1; k.box([1.5, 1.1, 1.9], [x / 10 - s * 0.35, y / 10 - up * 0.5, z / 10], { paint: 'body', both: false, nose: [0.6, 0.6], tail: [0.6, 0.6] }); void i; });
  // Side flares: racks of tubes between the bays.
  for (const z of [-1.4, 0, 1.4]) { k.box([0.3, 0.55, 1.0], [3.42, -0.05, z], { paint: 'dark', both: true }); for (const d of [-0.3, 0, 0.3]) k.box([0.06, 0.3, 0.18], [3.58, -0.05, z + d], { paint: 'soot', both: true, cut: 0 }); }

  // The stern: a stepped block, two great bells and four small, radiators over them.
  k.box([6.4, 3.6, 2.4], [0, -0.85, 17.6], { paint: 'body', both: false, section: 'belt', nose: [1, 1], tail: [0.86, 0.88] });
  k.box([5.6, 3.0, 0.4], [0, -0.85, 18.8], { paint: 'dark', both: false, section: 'belt' });
  for (const z of [17, 17.9]) k.box([6.6, 0.5, 0.3], [0, -0.7, z], { paint: 'dark', both: false });
  k.bell([1.45, -0.55, 20.3], 1.05, 1.05, { both: true });
  k.bell([0, -2.05, 19.7], 0.6, 0.6, { both: false });
  k.bell([2.55, -1.75, 19.4], 0.42, 0.42, { both: true });
  for (let i = 0; i < 6; i++) k.fin([[0, -0.9], [0.95, -0.5], [0.95, 0.7], [0, 0.9]], 0.08, [3.15, -0.5 - i * 0.34 + 0.5, 15.6], Math.PI / 2, { paint: i % 2 ? 'dark' : 'metal', both: true });
}

/** The flight deck: plate on girders, two catapults out to the horns, a landing strip, lifts, lights. */
function deck(k, fore) {
  const whole = [...FORE, ...AFT], cut = [[4.35, BREAK], ...AFT.slice(1, -2), [-4.6, BREAK]];
  k.sheet(fore ? whole : cut, 1.82, 0.56, { paint: 'patch', edge: 'body', cut: 0.12 });
  const top = fore ? -20.6 : BREAK + 0.6;
  // Its plating, a hair apart in tone; the strip it lands on is dark, dashed down the middle.
  k.detail(() => {
    for (let z = -20, i = 0; z < 18; z += 1.9, i++) for (let x = -3.6, j = 0; x < 4.2; x += 1.3, j++) {
      if (z < top || Math.abs(x) > wide(z) - 0.8 || hash(i, j) < 0.45) continue;
      k.box([1.18, 0.05, 1.76], [x, DECK + 0.01, z + 0.95], { paint: ['body', 'patch', 'body', 'dark'][Math.floor(hash(j, i + 9) * 4)], both: false, cut: 0.015 });
    }
  });
  k.box([2.5, 0.06, 26], [-2.2, DECK + 0.03, 5.2], { paint: 'dark', both: false, cut: 0.02 });
  for (const x of [-3.42, -0.98]) k.box([0.1, 0.07, 26], [x, DECK + 0.05, 5.2], { paint: 'accent', both: false, cut: 0 });
  for (let z = -6.6; z < 17.4; z += 2.1) k.box([0.16, 0.07, 1.15], [-2.2, DECK + 0.05, z], { paint: 'accent', both: false, cut: 0 });
  for (let i = 0; i < 7; i++) k.box([0.17, 0.07, 1.3], [-3.1 + i * 0.3, DECK + 0.05, 17.3], { paint: 'accent', both: false, cut: 0 });
  // Lights down both edges and both sides of the strip.
  for (let z = -20.4; z < 18.2; z += 1.6) {
    if (z < top) continue;
    lamp(k, [0.06, 0.05, 0.24], [-(wide(z) - 0.24), DECK + 0.05, z]);
    if (z < 2.4) lamp(k, [0.06, 0.05, 0.24], [wide(z) - 0.3, DECK + 0.05, z]);
    if (z > -7) lamp(k, [0.07, 0.07, 0.16], [-3.62, DECK + 0.05, z]);
  }
  // Coamings along the edges.
  for (const [z0, z1] of [[-20.8, -17], [-16.8, -11], [-10.8, BREAK], [BREAK, 2], [4, 12], [14, 18.4]]) {
    if (z0 < top - 0.7) continue;
    const m = (z0 + z1) / 2, l = z1 - z0 - 0.1, x = wide(m) - 0.05, skew = (wide(z1) - wide(z0)) / (z1 - z0);
    k.box([0.18, 0.3, l], [-x, 1.84, m], { paint: 'body', both: false, rot: [0, -skew, 0] });
    if (z1 < 3) k.box([0.18, 0.3, l], [x - 0.05, 1.84, m], { paint: 'body', both: false, rot: [0, skew, 0] });
  }
  // The catapults: a slot between rails, its shuttle, a blast screen raised behind it.
  if (fore) for (const x of [2.1, -2.1]) {
    k.box([0.86, 0.06, 13.2], [x, DECK + 0.03, -14.2], { paint: 'dark', both: false, cut: 0.02 });
    for (const d of [-0.3, 0.3]) k.box([0.09, 0.12, 13.2], [x + d, DECK + 0.06, -14.2], { paint: 'metal', both: false, cut: 0 });
    k.box([0.14, 0.03, 13], [x, DECK + 0.065, -14.2], { paint: 'soot', both: false, cut: 0 });
    for (let z = -20.4; z < -8; z += 0.9) for (const d of [-0.56, 0.56]) lamp(k, [0.05, 0.04, 0.26], [x + d, DECK + 0.07, z]);
    k.box([1.5, 0.95, 0.1], [x, DECK + 0.26, -6.7], { paint: 'dark', both: false, rot: [0.95, 0, 0], cut: 0.03 });
    for (const d of [-0.5, 0, 0.5]) k.rod([x + d, DECK, -6.1], [x + d, DECK + 0.4, -6.5], 0.05, { seg: 5, paint: 'dark' });
    k.box([1.7, 0.3, 0.5], [x, 1.8, -21.0], { paint: 'dark', both: false });
  }
  // Two lifts, one down with a craft on it, hazard-edged; craft parked and stores.
  for (const [x, z, down] of [[1.2, -3.4, 0], [1.2, 1.4, 1]]) {
    k.box([2.1, 0.05, 2.5], [x, DECK + 0.03, z], { paint: 'accent', both: false, cut: 0.02 });
    k.box([1.86, 0.06, 2.26], [x, DECK + 0.045, z], { paint: down ? 'soot' : 'dark', both: false, cut: 0.02 });
    for (const [a, b] of [[-0.95, -1.15], [0.95, -1.15], [-0.95, 1.15], [0.95, 1.15]]) lamp(k, [0.12, 0.06, 0.12], [x + a, DECK + 0.07, z + b]);
  }
  k.detail(() => {
    parked(k, [1.2, DECK + 0.06, -3.3], 1.05, 0.0);
    for (const [x, z, t] of [[3.4, -2.6, 0.9], [3.5, -0.9, 0.9], [3.5, 0.8, 0.9], [3.6, 15.4, 2.4], [3.5, 17, 2.4]]) parked(k, [x, DECK + 0.04, z], 1.0, t);
    for (const [x, z] of [[2.7, 3], [2.5, 14.2], [0.1, -5.6]]) { k.box([0.3, 0.2, 0.5], [x, DECK + 0.12, z], { paint: 'accent', both: false }); k.box([0.24, 0.16, 0.2], [x, DECK + 0.28, z + 0.1], { paint: 'glass', both: false }); }
  });
  fittings(k, [-4.2, 4], DECK + 0.05, [-19, 18], 60, 4, { keep: (x, z) => z > top + 0.4 && Math.abs(x) < wide(z) - 0.5 && !(x > -3.7 && x < -0.7) && !(Math.abs(Math.abs(x) - 2.1) < 0.8 && z < -6) && !(x > 0 && x < 2.4 && z > -5 && z < 3) && !(x > 2.6 && z > 2), big: 0.8 });
}

/** Where the fore deck was: bent girders and the stumps of the catapults over the bare bow. */
function tornDeck(k) {
  for (let i = 0; i < 11; i++) {
    const x = -4 + i * 0.8, l = 0.8 + 2.4 * hash(i, 1), b = 0.5 - 1.3 * hash(i, 2);
    k.rod([x, 1.75, BREAK + 0.3], [x + 0.5 * (hash(i, 3) - 0.5), 1.75 + b, BREAK - l], 0.13, { r1: 0.05, seg: 5, paint: i % 3 ? 'dark' : 'metal' });
  }
  for (let i = 0; i < 7; i++) { const x = -3.7 + i * 1.2; k.box([0.95, 0.09, 0.9 + hash(i, 6)], [x, 1.8 - 0.25 * hash(i, 7), BREAK - 0.4], { paint: i % 2 ? 'patch' : 'body', both: false, rot: [0.5 * (hash(i, 8) - 0.7), 0.3 * (hash(i, 9) - 0.5), 0.3 * (hash(i, 5) - 0.5)] }); }
  for (let z = -16.2, i = 0; z < BREAK - 0.4; z += 1.15, i++) k.box([4.5, 0.1, 1.02], [0, 1.72, z], { paint: ['metal', 'patch', 'body', 'patch'][i % 4], both: false, cut: 0.02 }); // its floor, laid bare
  // The fore end of the gallery stands roofless: frames, and what was in it.
  for (let z = -16; z < BREAK; z += 1.5) { k.rod([-2.4, 0.5, z], [-2.5, 1.2 + 0.8 * hash(z, 1), z - 0.3], 0.11, { seg: 5, paint: 'dark' }); k.rod([2.4, 0.5, z], [2.5, 1.1 + 0.9 * hash(z, 2), z + 0.2], 0.11, { seg: 5, paint: 'dark' }); }
}

/** The island: three steps of sloped armour, the bridge's band of glass, stacks, a mast, a dish. */
function island(k, bridge) {
  const x = 4.15;
  const A = k.hull([[3.6, 0.8, 0.4, 0.4, x, 2.7], [4.6, 1.15, 1.0, 0.7, x, 2.7], [10.6, 1.15, 1.1, 0.7, x, 2.7], [12, 0.75, 0.6, 0.6, x, 2.6]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body') });
  for (const [z0, z1] of [[4.8, 6.6], [6.75, 8.6], [8.75, 10.5]]) k.plate(A, [z0, z1], [2.1, 3.0], { rise: 0.09, both: false }), k.plate(A, [z0, z1], [-3.0, -2.1], { rise: 0.09 });
  const B = k.hull([[4.7, 0.6, 0.4, 0.4, x, 4.2], [5.4, 0.95, 0.75, 0.6, x, 4.2], [8.6, 0.95, 0.85, 0.6, x, 4.2], [9.6, 0.62, 0.5, 0.5, x, 4.1]], { section: 'belt', paint: 'body' });
  for (const [h, z0, z1, s, salt] of [[A, 4.4, 11.2, 2.62, 2], [A, 4.6, 10.8, 1.5, 3], [B, 5.4, 9, 2.6, 4], [B, 5.6, 8.8, 1.5, 6]]) windows(k, h, z0, z1, s, { tall: 0.13, gap: 0.24, on: 0.6, salt, off: 0.12 });
  // The bridge: a broad visor that looks up the deck, wings out over both sides.
  k.box([3.1, 0.2, 2.1], [x - 0.1, 5.05, 5.9], { paint: 'body', both: false, nose: [0.8, 1], tail: [0.8, 1] });
  const glass = bridge === 'bare' ? 'fire' : 'glass';
  k.box([2.6, 0.62, 1.7], [x - 0.1, 5.42, 5.85], { paint: glass === 'fire' ? 'vein' : 'glass', both: false, nose: [0.82, 0.92], tail: [0.86, 1], cut: 0.05 });
  if (bridge === 'shut') { for (const dy of [-0.16, 0.02, 0.2]) k.box([2.7, 0.1, 1.78], [x - 0.1, 5.42 + dy, 5.85], { paint: 'dark', both: false, nose: [0.82, 1], tail: [0.86, 1], cut: 0.03 }); lamp(k, [2.2, 0.05, 0.05], [x - 0.1, 5.35, 4.98], { paint: 'vein' }); } else {
    for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) k.rod([x - 0.1 + a * 0.82, 5.12, 4.98], [x - 0.1 + a * 0.8, 5.75, 5.02], 0.05, { seg: 4, paint: 'dark' });
    k.box([2.5, 0.12, 0.7], [x - 0.1, 5.98, 4.6], { paint: 'dark', both: false, rot: [-0.75, 0, 0] });
  }
  k.box([2.9, 0.22, 2.3], [x - 0.1, 5.82, 6.0], { paint: 'accent', both: false, nose: [0.78, 0.8], tail: [0.8, 0.9] });
  k.box([1.4, 0.7, 1.5], [x, 6.2, 6.6], { paint: 'body', both: false, nose: [0.7, 0.7] });
  // Radiators raked aft of it, and a sensor drum.
  for (let i = 0; i < 4; i++) k.fin([[0, -0.9], [1.9 - i * 0.2, 0.1], [1.9 - i * 0.2, 0.9], [0, 0.8]], 0.09, [x - 0.66 + i * 0.44, 4.5, 9.7], Math.PI / 2, { paint: i % 3 ? 'dark' : 'metal', both: false });
  k.drum([x, 0], [[4.9, 0.5, 0.5, 'dark'], [5.5, 0.5, 0.5, 'patch'], [5.62, 0.36, 0.36, 'dark'], [5.62, 0.01, 0.01, 'dark']], { stand: [0, 8.1], seg: 12, both: false });
  mast(k, [x, 6.4, 7.1], 3.2, { r: 0.1, arms: [[0.35, 1.15], [0.6, 0.8], [0.82, 0.45]] });
  dish(k, [x - 0.1, 6.5, 6.2], 0.62, { yaw: 0.5, pitch: 0.35 });
  dish(k, [x + 0.3, 5.0, 10.2], 0.4, { yaw: 2.6, pitch: 0.4 });
  for (const [dx, z, h] of [[-0.9, 5.4, 1.3], [0.9, 5.6, 1.6], [0.8, 11.2, 1.8]]) k.rod([x + dx, z > 10 ? 3.3 : 5.9, z], [x + dx, (z > 10 ? 3.3 : 5.9) + h, z + 0.15], 0.035, { r1: 0.012, seg: 4, paint: 'metal' });
}

/** A flank bay's mouth and what shuts it, as its own part, facing -z about its mount: `open` its doors up, `dead` burnt out. */
export function carrierBay(k, { open = false, dead = false } = {}) {
  const W = 4.6, H = 2.2;
  for (const y of [H / 2 + 0.06, -H / 2 - 0.06]) k.box([W + 0.7, 0.34, 0.7], [0, y, -0.1], { paint: 'body', both: false, nose: [0.96, 0.7] });
  k.box([0.42, H + 0.4, 0.7], [W / 2 + 0.16, 0, -0.1], { paint: 'body', both: true, nose: [0.8, 0.96] });
  for (let i = 0; i < 9; i++) k.box([0.26, 0.12, 0.04], [-2.2 + i * 0.55, H / 2 + 0.07, -0.47], { paint: 'accent', both: false, cut: 0 });
  k.box([W, H, 0.1], [0, 0, 0.42], { paint: open ? 'metal' : 'soot', both: false, cut: 0 });
  if (open || dead) {
    for (const x of [-1.6, -0.55, 0.55, 1.6]) k.box([0.12, H, 0.3], [x, 0, 0.26], { paint: 'dark', both: false, cut: 0 });
    if (!dead) {
      quads(k, [[[W / 2 - 0.1, H / 2 - 0.75, 0.34], [-W / 2 + 0.1, H / 2 - 0.75, 0.34], [-W / 2 + 0.1, H / 2 - 0.15, 0.34], [W / 2 - 0.1, H / 2 - 0.15, 0.34]]], 'vein');
      for (let i = 0; i < 8; i++) lamp(k, [0.2, 0.08, 0.1], [-2 + (i * 4) / 7, -H / 2 + 0.2, -0.38]);
      parked(k, [-1.05, -H / 2 + 0.2, 0.0], 1.0, 0); parked(k, [1.05, -H / 2 + 0.2, 0.0], 1.0, 0);
    }
    for (let i = 0; i < 3; i++) k.box([W - 0.1, 0.16, 0.12], [0, H / 2 - 0.1 - i * 0.05, -0.2 + i * 0.1], { paint: 'metal', both: false, cut: 0 });
    k.box([W, 0.12, 0.9], [0, -H / 2 + 0.08, -0.55], { paint: 'dark', both: false });
  } else {
    for (let i = 0; i < 7; i++) k.box([W - 0.06, H / 7 - 0.05, 0.22], [0, -H / 2 + (i + 0.5) * (H / 7), 0.02], { paint: i % 2 ? 'patch' : 'body', both: false, cut: 0.04 });
    for (const x of [-1.5, 1.5]) k.box([0.2, H, 0.28], [x, 0, 0], { paint: 'dark', both: false, cut: 0.03 });
    for (const x of [-1.9, 1.9]) lamp(k, [0.16, 0.16, 0.05], [x, -H / 2 - 0.06, -0.47]);
  }
}
export { flakGun };
