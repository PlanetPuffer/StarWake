// The Bastion's shape (docs/superpowers/specs/2026-12-24-capital-look-design.md, "The Hegemony ship"): the stations its hulls
// are drawn through and the places its parts and guns stand, in the ship kit's units (loft.js UNIT of the world's to one),
// for its plan (../bastionplan.js) to put solids to and for its drawing (bastion.js, bastionbow.js) to draw. An ironclad:
// sloped armour hung on a dark frame, stepping up to a castle aft; a deep keel; a cleft across its back with the furnace
// down in it under claws; a bow in three broad steps over a deep chin. Its bow toward -z, up +y.

/** Half sections, as the kit's: from the top round the right side to the keel. */
export const SECTION = Object.freeze({
  iron: [[0, 1], [0.24, 1], [0.86, 0.12], [1, -0.02], [1, -0.62], [0.5, -1], [0, -1]], // ridge, sloped roof, shoulder, upright flank, bilge, floor
  step: [[0, 1], [0.66, 1], [1, 0.34], [1, -0.5], [0.8, -1], [0, -1]],
  shelf: [[0, 1], [0.55, 1], [1, 0.2], [1, -0.6], [0.8, -1], [0, -1]],
  quarter: [[0, 1], [0.6, 1], [1, 0.4], [1, -0.5], [0.6, -1], [0, -1]],
  castle: [[0, 1], [0.5, 1], [0.8, 0.3], [1, -1], [0, -1]],
  chin: [[0, 1], [1, 1], [1, -0.42], [0.62, -1], [0, -1]],
  keel: [[0, 1], [1, 1], [1, -0.2], [0.46, -1], [0, -1]],
  block: [[0, 1], [0.84, 1], [1, 0.76], [1, -0.76], [0.84, -1], [0, -1]],
});
/** Each hull's stations: [z, half width, top, bottom, x, y]. */
export const HULL = Object.freeze({
  fore: [[-22, 14.5, 8.3, 7.3], [-12, 14.8, 9.4, 7.4], [-8, 13.4, 9.8, 7.4], [-6.3, 12.2, 9.3, 7.4]],
  aft: [[6.3, 12.2, 10.0, 7.4], [8, 13.4, 11.2, 7.4], [12, 14.8, 11.6, 7.4], [22, 14.8, 12.4, 7.4], [30, 13.6, 11.4, 7.0], [38, 11.6, 7.8, 6.0], [41, 11, 6.0, 5.4]],
  shelfFore: [[-25.2, 1.6, 0.4, 0.6, 14.0, 1.2], [-22.6, 3.7, 0.9, 1.0, 15.0, 1.3], [-9.2, 3.7, 0.9, 1.0, 15.0, 1.3], [-7.8, 2.8, 0.7, 0.9, 14.0, 1.3]],
  shelfAft: [[7.8, 2.8, 0.7, 0.9, 14.0, 1.4], [9.2, 3.7, 0.9, 1.0, 15.0, 1.4], [23.4, 3.7, 0.9, 1.0, 15.0, 1.4], [25.2, 3.0, 0.9, 1.0, 14.8, 1.4]],
  quarter: [[24.8, 1.6, 2.4, 2.8, 14.2, -1.8], [27.6, 4.2, 3.4, 3.6, 14.4, -1.8], [38.0, 4.6, 3.3, 3.4, 14.4, -1.8], [43.0, 3.6, 2.6, 2.8, 14.0, -1.8]],
  cleft: [[-6.4, 10.4, 2.0, 7.4], [6.4, 10.4, 2.0, 7.4]],
  castle: [[15.6, 3.4, 0.6, 1.4, 0, 11.4], [19.4, 6.0, 4.6, 1.6, 0, 11.4], [31.6, 6.2, 4.8, 1.6, 0, 11.4], [35.0, 4.6, 2.2, 1.6, 0, 11.0]],
  tower: [[19.2, 2.2, 0.5, 0.6, 0, 16.0], [21.8, 4.1, 3.4, 0.6, 0, 16.0], [30.0, 4.2, 3.6, 0.6, 0, 16.0], [32.4, 3.0, 1.6, 0.6, 0, 15.8]],
  top: [[21.6, 1.8, 0.4, 0.5, 0, 19.4], [23.0, 2.9, 1.6, 0.5, 0, 19.4], [28.4, 2.9, 1.8, 0.5, 0, 19.4], [30.0, 2.0, 0.9, 0.5, 0, 19.4]],
  bow: [[-45, 9.0, 0.3, 1.7, 0, -2.5], [-41.0, 12.6, 3.6, 4.8, 0, -1.4], [-34, 15.0, 3.8, 5.8, 0, -1.4], [-21.9, 18.2, 4.0, 6.2, 0, -1.4]],
  bowMiddle: [[-37.6, 8.4, 0.2, 1.4, 0, 2.6], [-34.4, 11.4, 3.2, 1.4, 0, 2.6], [-21.9, 14.0, 3.4, 1.4, 0, 2.6]],
  bowTop: [[-29.4, 5.2, 0.6, 1.2, 0, 5.8], [-26.8, 7.6, 2.9, 1.2, 0, 5.8], [-21.9, 9.0, 3.1, 1.2, 0, 5.8]],
  chin: [[-43.4, 7.2, 1.4, 0.6, 0, -5.0], [-40.6, 9.0, 1.4, 6.6, 0, -5.0], [-36, 9.6, 1.4, 10.0, 0, -5.0], [-27, 8.6, 1.4, 10.4, 0, -5.0], [-18, 4.4, 1.4, 9.0, 0, -5.2], [-12, 3.0, 1.4, 8.6, 0, -5.2]],
  keel: [[-26, 0.5, 1, 1.0, 0, -6], [-17, 2.2, 1, 5.4, 0, -6], [-6, 3.4, 1, 9.4, 0, -6], [10, 3.6, 1, 10.4, 0, -6], [22, 3.0, 1, 8.8, 0, -6], [34, 1.7, 1, 3.4, 0, -6], [40, 0.9, 1, 0.8, 0, -6]],
});

/** Its bays: their middles along the ship and up it, their mouths' distance from its keel line, and their size, the same as every capital's. */
export const BAYS = Object.freeze({ zs: [-19.6, -12.4, 12.8, 20], y: -2.4, mouth: 14.7, tall: 3.6, long: 4, deep: 3.2 });
const CLAW = [[11.4, -5.2], [11.9, 1.2], [10.3, 6.4], [6.7, 10.4]], SHORT = [[11.4, -5.2], [11.9, 0], [11.5, 2.8], [10.6, 4.6]];
/** The claws over its furnace, a pair at each: where it stands, and the way a claw goes, from its root up. The middle pair is short: the way in from abeam, down to the forge, is over it. */
export const CLAWS = Object.freeze([{ z: -4.9, way: CLAW }, { z: -0.6, way: SHORT }, { z: 4.7, way: CLAW }]);
/** Its furnace's middle, over the cleft's floor, how wide it is and how high its crown. */
export const FORGE = Object.freeze({ y: 3, radius: 3.4, foot: 0.8, crown: 4.4 });
/** Its two stacks: their feet, how high and how wide each is, and how far it leans back for each unit up. */
export const STACKS = Object.freeze({ xs: [-4.9, 4.9], y: 11, z: 11, high: 7.4, wide: 1.3, back: 0.42 });
/** Its engines' middles across it, how high they lie, and where their mouths are. */
export const ENGINES = Object.freeze({ xs: [-7.8, -2.6, 2.6, 7.8], y: -2, mouth: 45, radius: 1.8 });

const SIDES = [1, -1];
const pair = (name, [x, y, z], [a, b, c], unit, rest, foot) => SIDES.map((s) => ({ name: `${name}-${s > 0 ? 'starboard' : 'port'}`, at: [s * x, y, z], up: [s * a + 0, b, c], unit, rest: s * rest, foot }));
/** Its main batteries: `at` its foot, `up`, its `unit` (works.js batteryFit), the way it rests (radians round from the bow, to port), and how deep its
 * barbette is, in its units: as far as the hull under the whole of its rim, which falls away fast under one on a slope (tests/gunseats.test.js). */
export const GUNS = Object.freeze([
  { name: 'main-fore-1', at: [0, 10.0, -23.8], up: [0, 1, 0], unit: 1.8, rest: 0, foot: 1.4 },
  { name: 'main-fore-2', at: [0, 11.3, -13.4], up: [0, 1, 0], unit: 1.95, rest: 0, foot: 1.4 },
  { name: 'main-aft', at: [0, 10.5, 37.2], up: [0, 1, 0], unit: 1.65, rest: Math.PI, foot: 2.5 },
  ...pair('main-shoulder', [9.7, 7.7, 32.6], [0.34, 1, 0], 1.3, -1.25, 3.8),
  ...pair('main-prong', [6.9, 6.7, -32.0], [0, 1, 0], 1.45, 0, 1.2),
  ...pair('main-keel', [8.6, -8.7, -8.2], [0.2, -1, 0], 1.6, 0, 1.8),
]);
const both = (list) => list.flatMap(([[x, y, z], [a, b, c], foot]) => SIDES.map((s) => ({ at: [s * x, y, z], up: [s * a + 0, b, c], foot })));
/**
 * Its small guns, four a section. They lean out no further than their feet need, and none faces abeam: square to it they
 * landed twice on a raider what the old ship's did (see the spec's "Built"). The third pair's collars, out past the roots, are drawn in under them.
 */
export const POINTS = Object.freeze(both([
  [[10.1, 6.01, -23.6], [0.35, 1, 0]], [[9.1, 6.72, 26.6], [0.7, 1, 0]], [[11.3, -5.3, -0.6], [0, -1, 0], { deep: 0.9, wide: 1, inn: 0.4 }], // …the third pair hangs under the middle claws' roots
  [[10.03, -6.77, -20], [0.35, -1, 0]], [[10.53, -6.66, 20], [0.35, -1, 0]], [[8.5, -7.53, 0], [0, -1, 0]],
]));
/**
 * Its terrace batteries, each over a pair of its bays, leaning out: of its guns they are what a bombing run from abeam goes for first (see
 * sim/fleetjobs.js partFor), and what a repair in a battle mends; a small gun is not.
 */
export const TERRACES = Object.freeze(both([[[12.6, 4.6, -15.8], [0.12, 1, 0]], [[12.6, 5.0, 16.4], [0.12, 1, 0]]]));
/** Its fire control, a section's each: the fore works' low on the face of its chin, under the overhang of its bow, so that a pilot must go down round the bow for it (nearer, the ship falls too fast: see the spec's "Built"); the after works' on its stern, between the louvres over its engines, so that one must go round behind for it. */
export const NODES = Object.freeze([{ at: [0, -7, -43.08], up: [0, -0.42, -0.91] }, { at: [0, -16.8, 2], up: [0, -1, 0] }, { at: [0, 3.2, 42.2], up: [0, 0, 1] }]);
/** The collars (works.js) its small guns and its fire control stand in. */
export const COLLARS = Object.freeze([...POINTS.map(({ at, up, foot }) => ({ at, up, u: 0.84, deep: 1.8, ...foot })), ...NODES.map(({ at, up }) => ({ at, up, u: 0.7, deep: 1.8 }))]);
/** Its two coolant stacks, low in the cleft at opposite ends beside the furnace, each its back to an end wall and facing across: hit from in it or over it, not from beside the ship. */
export const COOLANT = Object.freeze([{ at: [-3.9, 3.3, -5.3], up: [0, 0, 1] }, { at: [3.9, 3.3, 5.3], up: [0, 0, -1] }]);
/** The stations of the casemate under a terrace battery at `[x, y, z]`, to starboard. */
export const casemateKeys = ([x, y, z]) => [[z - 6.15, 0.8, 0.4, 3.2, x - 1.9, y - 1.9], [z - 2.7, 2.7, 0.1, 4.4, x - 0.5, y - 0.1], [z + 2.7, 2.7, 0.1, 4.4, x - 0.5, y - 0.1], [z + 5.4, 1.1, 0.4, 3.2, x - 1.8, y - 1.7]];
