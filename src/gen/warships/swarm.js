// The Swarm's machines (docs/superpowers/specs/2026-12-24-swarm-design.md): the drone, the command drone and the ship that
// brings them. Drawn into the ship kit, nose -z, up +y; the drone and the command drone by themselves (render/swarmlook.js),
// the launch ship as a warship's design (render/warship.js). The sim reads the launch ship's cells and cradles from here, so
// a drone leaves the very cell it is drawn in.
import { armour, clutter, face, hash, windows } from './fittings.js';

/** The world's units to one of each drawing's. */
export const DRONE_UNIT = 1.9, DECK_DRONE_UNIT = 1.75, COMMAND_UNIT = 1.4, FLAG_UNIT = 1.9, LAUNCH_UNIT = 10;
/** What the light a drone gives off is (the geometry's `slot`s): its gun's, its engines', and a command drone's lantern. */
const TELL = 'lamp', ENGINE = 'fire', LANTERN = 'vein';

const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
/** A drone's engines, [x, y, z] of each mouth and its half width: the far ends of its cross. */
export const DRONE_POD = Object.freeze({ x: 1.6, y: 1.25, z: 1.2, r: 0.3 });
export const DRONE_GUN = 3.2; // how far ahead of its middle its gun's muzzle is
/** The middle of each piece a drone breaks into, by the number its triangles carry: its body, its gun, and its arms, each with its engine. */
export const DRONE_PIECES = Object.freeze([[0, 0, 0.1], [0, 0, -2], ...CORNERS.map(([a, b]) => [a * 1.4, b * 1.1, 0.2])]);
export const COMMAND_POD = Object.freeze({ x: 4.5, y: 3.5, z: 3.7, r: 0.92 });

/**
 * A drone: a long gun through a small armoured body, and four engines held out on a cross of girders. Its gun is lit in
 * three slits down each side and round its muzzle, so the light is seen from wherever it points. (About 1,000 triangles.)
 */
export function drawDrone(k) {
  k.tag(1, () => { // its gun, one of the pieces it breaks into (DRONE_PIECES)
    // The gun: a six-sided sleeve with slits that light, a bare barrel, and a ring round its muzzle.
    k.drum([0, 0], [[-2.0, 0.175, 0.175, 'dark'], [-1.96, 0.28, 0.28, 'dark'], [-1.86, 0.34, 0.34, 'dark'], [-0.8, 0.38, 0.38, 'dark']], { seg: 6 });
    for (const s of [1, -1]) k.box([0.1, 0.17, 0.86], [s * 0.33, 0, -1.36], { paint: TELL, cut: 0, both: false });
    k.box([0.17, 0.1, 0.86], [0, 0.35, -1.36], { paint: TELL, cut: 0, both: false });
    k.drum([0, 0], [[-2.66, 0.153, 0.153, 'metal'], [-1.9, 0.18, 0.18, 'metal']], { seg: 6 });
    k.drum([0, 0], [[-DRONE_GUN, 0.02, 0.02, TELL], [-DRONE_GUN, 0.2, 0.2, 'metal'], [-DRONE_GUN + 0.06, 0.32, 0.32, 'metal'], [-2.72, 0.32, 0.32, 'metal'], [-2.66, 0.153, 0.153, 'metal']], { seg: 6 });
  });
  // The body: an armoured breech, its brow sloped to the gun, one band of the side's paint, two ribs of the cooler behind it.
  const h = k.hull([[-1.05, 0.34, 0.34, 0.34], [-0.62, 0.6, 0.56, 0.6], [0.35, 0.68, 0.62, 0.66], [0.72, 0.62, 0.56, 0.6], [1.3, 0.4, 0.36, 0.38]], {
    section: 'block', cuts: [0.02, 0.35], paint: (z) => (z > 0.02 && z < 0.35 ? 'accent' : z > 0.72 ? 'dark' : 'body'), ends: ['dark', 'soot'],
  });
  k.plate(h, [-0.56, -0.06], [0, 0.95], { rise: 0.07, paint: 'patch', both: true });
  CORNERS.forEach(([a, b], i) => k.tag(2 + i, () => {
    const { x, y, z, r } = DRONE_POD, X = a * x, Y = b * y;
    // A girder to each engine, and a stay from the breech.
    k.rod([a * 0.4, b * 0.36, 0.18], [X * 0.93, Y * 0.92, 0.3], 0.2, { r1: 0.13, seg: 4, paint: 'metal' });
    k.rod([a * 0.3, b * 0.3, -0.72], [X * 0.9, Y * 0.88, -0.05], 0.085, { seg: 4, paint: 'dark' });
    // The engine: an open mouth in front, an armoured shell, a collar and a throat to look down.
    k.drum([X, Y], [
      [-0.55, 0.02, 0.02, 'soot'], [-0.8, 0.2, 0.2, 'metal'], [-0.84, 0.28, 0.28, 'body'], [-0.42, 0.42, 0.42, 'body'], [0.45, 0.39, 0.39, 'patch'],
      [0.62, 0.32, 0.32, 'dark'], [z, r, r, 'soot'], [z - 0.26, 0.21, 0.21, ENGINE, 0.6], [z - 0.3, 0.02, 0.02, ENGINE, 1],
    ], { ring: 'square', both: false });
  }));
}

/**
 * A command drone: the drone's cross grown three times as big round an open middle, where its lantern hangs between two
 * plates; its four engines armoured and banded; a ring of aerial round the whole of it; and tall masts, over and under.
 */
function drawHeart(k) {
  // The lantern: a tall lit core in a cage of four posts, a collar at its head and its foot.
  k.drum([0, 0], [[-1.46, 0.6, 0.6, LANTERN], [-1.25, 0.9, 0.9, LANTERN], [-0.6, 1.3, 1.3, LANTERN], [0.6, 1.3, 1.3, LANTERN], [1.25, 0.9, 0.9, LANTERN], [1.46, 0.6, 0.6, LANTERN]], { seg: 8, stand: [0, 0] });
  for (const s of [1, -1]) k.drum([0, 0], [[s * 1.72 - 0.26, 0.6, 0.6, 'dark'], [s * 1.72 - 0.2, 1.15, 1.15, 'metal'], [s * 1.72 + 0.2, 1.15, 1.15, 'metal'], [s * 1.72 + 0.26, 0.6, 0.6, 'dark']], { seg: 12, stand: [0, 0] });
  // Two plates, fore and aft, that hold it: thick, cut at the corners, stepped, with a well in each toward the lantern.
  const bow = k.hull([[-3.5, 0.8, 0.8, 0.8], [-2.9, 1.7, 1.7, 1.7], [-2.45, 2.1, 2.1, 2.1], [-1.7, 2.1, 2.1, 2.1], [-1.55, 1.9, 1.9, 1.9]], { section: 'block', ends: ['dark', 'dark'] });
  k.plate(bow, [-2.4, -1.78], [1.15, 2.85], { rise: 0.09, paint: 'patch', both: true });
  const stern = k.hull([[1.55, 1.9, 1.9, 1.9], [1.7, 2.1, 2.1, 2.1], [2.5, 2.1, 2.1, 2.1], [3.3, 1.5, 1.5, 1.5]], { section: 'block', paint: (z) => (z > 2.5 ? 'dark' : 'body'), ends: ['dark', 'soot'] });
  k.plate(stern, [1.78, 2.42], [1.15, 2.85], { rise: 0.09, paint: 'patch', both: true });
  for (const [x, y] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (const t of [-0.7, 0, 0.7]) k.box([x ? 0.3 : 0.34, x ? 0.34 : 0.3, 0.9], [x * 1.5 + (x ? 0 : t), y * 1.5 + (x ? t : 0), 3.1], { paint: 'metal', cut: 0, both: false });
  for (const [a, b] of CORNERS) {
    k.rod([1.62 * a, 1.62 * b, -1.75], [1.62 * a, 1.62 * b, 1.75], 0.2, { seg: 6, paint: 'dark' });
    k.rod([1.62 * a, 1.62 * b, -0.35], [1.62 * a, 1.62 * b, 0.35], 0.3, { seg: 6, paint: 'metal' });
    const { x, y, z, r } = COMMAND_POD, X = a * x, Y = b * y;
    // Two deep girders to each engine, with lattice between them.
    for (const [z0, z1] of [[-2.1, -1.0], [2.1, 1.5]]) k.rod([1.5 * a, 1.5 * b, z0], [X, Y, z1], 0.42, { r1: 0.34, seg: 5, paint: 'metal' });
    for (const [p, q] of [[0.3, 0.55], [0.8, 0.55]]) k.rod([a * (1.5 + (x - 1.5) * p), b * (1.5 + (y - 1.5) * p), -2.1 + 1.1 * p], [a * (1.5 + (x - 1.5) * q), b * (1.5 + (y - 1.5) * q), 2.1 - 0.6 * q], 0.14, { seg: 5, paint: 'dark' });
    // The engine: a shell of armour with a mouth in front, its band, its collar, and a throat to look down.
    k.drum([X, Y], [
      [-1.75, 0.02, 0.02, 'soot'], [-1.75, 0.6, 0.6, 'soot'], [-2.45, 0.72, 0.72, 'metal'], [-2.5, 0.88, 0.88, 'body'], [-1.5, 1.2, 1.2, 'body'], [0.35, 1.2, 1.2, 'accent'], [0.95, 1.2, 1.2, 'body'],
      [1.7, 1.14, 1.14, 'patch'], [2.3, 0.98, 0.98, 'dark'], [2.42, 0.86, 0.86, 'dark'], [2.75, 0.9, 0.9, 'metal'], [z, r, r, 'soot'], [z - 0.7, 0.7, 0.7, ENGINE, 0.5], [z - 0.85, 0.03, 0.03, ENGINE, 1],
    ], { ring: 'square', both: false });
    k.box([0.5, 0.5, 2.4], [X + a * 1.12, Y + b * 1.0, -0.35], { paint: 'patch', both: false, nose: [0.5, 0.5] });
    k.box([0.26, 0.7, 0.9], [X + a * 1.24, Y - b * 0.2, 1.5], { paint: 'dark', cut: 0, both: false });
  }
  // Its gun, slung ahead of the bow plate, with the same slits as a drone's.
  k.drum([0, 0], [[-5.6, 0.275, 0.275, 'dark'], [-5.55, 0.46, 0.46, 'dark'], [-5.35, 0.56, 0.56, 'dark'], [-3.3, 0.74, 0.74, 'dark']], { seg: 6 });
  for (const s of [1, -1]) k.box([0.14, 0.3, 1.5], [s * 0.56, 0, -4.4], { paint: TELL, cut: 0, both: false });
  k.drum([0, 0], [[-6.9, 0.243, 0.243, 'metal'], [-5.4, 0.28, 0.28, 'metal']], { seg: 6 });
  k.drum([0, 0], [[-7.7, 0.03, 0.03, TELL], [-7.7, 0.32, 0.32, 'metal'], [-7.6, 0.5, 0.5, 'metal'], [-7.0, 0.5, 0.5, 'metal'], [-6.9, 0.243, 0.243, 'metal']], { seg: 6 });
}

/** …and what stands round it: its aerial and its masts. */
export function drawCommand(k) {
  drawHeart(k);
  // The aerial: twelve straight lengths round it, a fitting at every joint, held off by four stays.
  const at = (i, s = 1) => [Math.sin((i * Math.PI) / 6) * 7.5 * s, Math.cos((i * Math.PI) / 6) * 6.5 * s, 0.3];
  for (let i = 0; i < 12; i++) {
    k.rod(at(i), at(i + 1), 0.2, { seg: 5, paint: 'metal' });
    k.box(i % 3 ? [0.55, 0.55, 0.7] : [0.8, 0.8, 1.3], at(i), { paint: i % 3 ? 'metal' : 'body', both: false });
  }
  for (const s of [1, -1]) {
    k.rod([s * 5.5, 0, 0.3], [s * 7.3, 0, 0.3], 0.16, { seg: 5, paint: 'dark' });
    k.rod([s * 5.5, 2.4, 0.3], [s * 5.5, -2.4, 0.3], 0.17, { seg: 5, paint: 'dark' });
    // The masts: stepped, with yards across them, a lamp at the head of each.
    k.rod([0, s * 1.8, 0.3], [0, s * 6.6, 0.3], 0.3, { r1: 0.22, seg: 6, paint: 'metal' });
    k.rod([0, s * 6.6, 0.3], [0, s * 11.2, 0.3], 0.16, { r1: 0.06, seg: 5, paint: 'metal' });
    for (const [y, w] of [[7.7, 2.6], [8.7, 1.9], [9.6, 1.2]]) k.box([w, 0.11, 0.18], [0, s * y, 0.3], { paint: 'metal', cut: 0, both: false });
    k.box([0.3, 0.42, 0.3], [0, s * 11.2, 0.3], { paint: LANTERN, cut: 0.08, both: false });
  }
}

/**
 * The last command drone: a command drone's works in a shell of armour. Four deep shields stand off its engines, a wedge of a prow
 * splits round its gun, and heavy frames tie them fore and aft; between them its lantern shows on every side.
 */
export function drawFlag(k) {
  drawHeart(k);
  for (const s of [1, -1]) k.rod([-1.62, s * 1.6, 0], [1.62, s * 1.6, 0], 0.26, { seg: 6, paint: 'metal' }); // its lantern's collars, held by the posts
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 4) * (2 * i + 1), cos = Math.cos(a), sin = Math.sin(a);
    k.turned(([x, y, z]) => [x * cos - y * sin, x * sin + y * cos, z], () => {
      // A shield: three plates, each a step further out, bevelled, a band of the side's paint round its middle.
      const shield = k.hull([[-5.4, 1.3, 0.35, 0.3, 0, 7.1], [-4.2, 2.7, 0.55, 0.45, 0, 7.7], [-1.2, 3.3, 0.6, 0.5, 0, 8.1], [2.6, 3.3, 0.6, 0.5, 0, 8.1], [4.9, 2.5, 0.5, 0.4, 0, 7.7]], { section: 'block', paint: (z) => (z > 0.2 && z < 1.5 ? 'accent' : z > 3.4 ? 'patch' : 'body'), cuts: [0.2, 1.5, 3.4], ends: ['dark', 'dark'] });
      k.plate(shield, [-3.9, -0.4], [0, 0.85], { rise: 0.22, paint: 'patch', both: true });
      k.plate(shield, [1.8, 4.3], [0, 0.85], { rise: 0.2, paint: 'patch', both: true });
      for (const t of [-1.9, 1.9]) k.box([0.32, 0.5, 2.2], [t, 8.5, 0.9], { paint: 'dark', both: false });
      for (const z of [-2.4, 2.2]) k.rod([0, 5.4, z * 0.6], [0, 7.7, z], 0.42, { r1: 0.55, seg: 6, paint: 'metal' }); // the struts that hold it off
    });
  }
  // The prow: two cheeks either side of its gun, and the ribs that carry them.
  for (const s of [1, -1]) k.turned(([x, y, z]) => [s * x, s * y, z], () => {
    const c = k.hull([[-8.6, 0.3, 0.35, 0.35, 1.35, 0], [-7.0, 0.5, 0.95, 0.95, 1.7, 0], [-4.4, 0.6, 1.7, 1.7, 2.4, 0], [-2.6, 0.6, 1.9, 1.9, 2.75, 0]], { section: 'block', ends: ['dark', 'dark'] });
    k.plate(c, [-6.6, -3.2], [0.3, 0.95], { rise: 0.16, paint: 'patch', both: true });
    k.rod([2.4, 0, -3.0], [1.6, 0, -2.2], 0.45, { seg: 6, paint: 'metal' });
  });
}

// ---------- the launch ship ----------

const CELL_R = 0.59, STEP = CELL_R * Math.sqrt(3), HIGH = CELL_R * 1.5; // a cell's width, and how far apart the columns and the rows are
const RACKS = 3, COLS = 9, ROWS = 5, RIB = 0.75;                        // three racks a flank, nine columns of five in each, a rib between
const RACK_L = (COLS + 0.5) * STEP, FIRST = -15.2;                      // a rack's length, and where the first begins
const INNER = 1.62, OUTER = 2.62;                                       // half the width of the ship behind the cells, and to their mouths
/** Every cell of the ship, bow to stern, a side after the other: 270. */
export const CELLS = RACKS * COLS * ROWS * 2;
const cellAt = (j) => {
  const c = Math.floor(j / (2 * ROWS)), row = j % ROWS, side = Math.floor(j / ROWS) % 2 ? -1 : 1, rack = Math.floor(c / COLS);
  return { side, rack, x: side * OUTER, y: (row - (ROWS - 1) / 2) * HIGH, z: FIRST + rack * (RACK_L + RIB) + ((c % COLS) + (row % 2 ? 1 : 0.5)) * STEP };
};
/** Where the drone in cell `j` (0 the bow's first) sits, in the ship's own frame and the world's units, and the flank it looks out of (1 right, -1 left). */
export function cellOf(j) {
  const { side, x, y, z } = cellAt(j);
  return { side, at: [(x - side * 0.42) * LAUNCH_UNIT, y * LAUNCH_UNIT, z * LAUNCH_UNIT] };
}
/** Where the command drones ride, on its back over a rack each, bow to stern. */
export const CRADLES = Object.freeze([0, 1, 2].map((r) => Object.freeze([0, 48, (FIRST + r * (RACK_L + RIB) + RACK_L / 2) * LAUNCH_UNIT])));
const MIDDLE = FIRST + (3 * RACK_L + 2 * RIB) / 2;

/** The flank's cells: a honeycomb of six-sided tubes, a rib between the racks, a rail along their heads and their feet. */
function* flanks(k, rig) {
  const long = 3 * RACK_L + 2 * RIB;
  for (let r = 0; r <= RACKS; r++) {
    const z = r === 0 ? FIRST - 0.32 : r === RACKS ? FIRST + long + 0.32 : FIRST + r * RACK_L + (r - 0.5) * RIB;
    k.box([5.5, 5.9, r % RACKS ? RIB : 0.64], [0, 0, z], { paint: 'body', cut: 0.14, both: false });
    if (r % RACKS) k.box([5.56, 1.5, 0.3], [0, 1.2, z], { paint: 'accent', cut: 0, both: false });
  }
  for (const s of [1, -1]) {
    k.box([5.42, 0.42, long], [0, s * 2.58, FIRST + long / 2], { paint: 'patch', both: false, cut: 0.1 });
    for (let r = 0; r < RACKS; r++) for (let i = 0; i < 3; i++) k.box([0.12, 0.2, RACK_L / 3 - 0.35], [2.72, s * 2.58, FIRST + r * (RACK_L + RIB) + ((i + 0.5) * RACK_L) / 3], { paint: 'dark', cut: 0 });
  }
  yield;
  for (let j = 0; j < CELLS; j++) {
    const { side, x, y, z } = cellAt(j), column = Math.floor(j / (2 * ROWS)), depth = OUTER - INNER;
    k.turned(([a, b, c]) => [x + side * c, y + b, z - side * a], () => {
      k.drum([0, 0], [[-0.14, 0.56, 0.56, 'dark'], [-0.02, 0.56, 0.56, 'metal'], [0, 0.52, 0.52, 'metal'], [0, 0.46, 0.46, 'dark'], [-0.1, 0.44, 0.44, 'soot'], [0.05 - depth, 0.44, 0.44, 'soot']], { seg: 6, both: false });
      rig.act(`column-${column + 1}`, { when: 'always' }, () => k.drum([0, 0], [[0.12 - depth, 0.44, 0.44, 'lamp'], [0.05 - depth, 0.38, 0.38, 'lamp'], [0.05 - depth, 0.02, 0.02, 'lamp']], { seg: 6, both: false }));
    });
    if (j % 27 === 26) yield;
  }
}

function* drawLauncher(k, rig) {
  const long = 3 * RACK_L + 2 * RIB, aft = FIRST + long;
  // The keel of it all: one plain slab from end to end, deep between the racks' floors.
  k.hull([[FIRST - 0.4, INNER, 2.7, 2.7], [aft + 0.4, INNER, 2.7, 2.7]], { section: [[0, 1], [1, 1], [1, -1], [0, -1]], paint: 'soot' });
  // The bow: a blunt armoured chisel, no gun and no door in it.
  const bow = k.hull([[-20.3, 1.0, 0.5, 0.9, 0, -0.2], [-19.4, 1.75, 1.2, 1.5, 0, -0.1], [-17.4, 2.55, 2.35, 2.5, 0, 0], [FIRST - 0.55, 2.75, 2.8, 2.8, 0, 0]], { section: 'block', ends: ['dark', 'dark'] });
  armour(k, bow, [-19.2, FIRST - 0.7], 3, [0.25, 0.92], { rise: 0.09, paint: (i) => (i % 2 ? 'body' : 'patch') });
  armour(k, bow, [-19.2, FIRST - 0.7], 2, [2.08, 2.92], { rise: 0.1, paint: 'patch' });
  k.plate(bow, [-17.1, -16.5], [1.05, 2.95], { rise: 0.12, paint: 'accent', both: true });
  for (const x of [-0.7, 0, 0.7]) k.box([0.34, 0.24, 0.5], [x, -0.25, -20.3], { paint: 'dark', cut: 0, both: false });
  yield;
  yield* flanks(k, rig);
  // The back and the belly: long plates, a spine of pipes and tanks between the cradles, nothing that opens.
  for (const s of [1, -1]) {
    for (let i = 0; i < 9; i++) k.box([1.7, 0.2, long / 9 - 0.14], [1.35, s * 2.86, FIRST + ((i + 0.5) * long) / 9], { paint: (i + (s > 0 ? 0 : 1)) % 3 ? 'body' : 'patch', cut: 0.06 });
    k.box([0.8, 0.5, long], [0, s * 2.85, FIRST + long / 2], { paint: 'dark', both: false, cut: 0.1 });
    for (const x of [-0.22, 0.22]) k.rod([x, s * 3.12, FIRST + 0.4], [x, s * 3.12, aft - 0.4], 0.1, { seg: 6, paint: 'metal' });
  }
  clutter(k, [0.75, 2.2], 2.98, [FIRST, aft], 34, 3, 0.2);
  clutter(k, [0.75, 2.2], -2.98, [FIRST, aft], 20, 8, 0.16);
  // The cradles the command drones ride in: a pad with four arms up to where its lower engines sit.
  for (const [, y, z0] of CRADLES) {
    const z = z0 / LAUNCH_UNIT, top = y / LAUNCH_UNIT;
    k.box([1.9, 0.3, 1.5], [0, 3.05, z], { paint: 'patch', both: false });
    for (const s of [1, -1]) for (const t of [1, -1]) {
      k.rod([s * 0.8, 3.1, z + t * 0.5], [s * 0.72, top - 0.7, z + t * 0.26], 0.09, { seg: 6, paint: 'metal' });
      k.box([0.3, 0.12, 0.36], [s * 0.68, top - 0.68, z + t * 0.26], { paint: 'dark', both: false, cut: 0 });
    }
  }
  yield;
  // The stern: the engine house, stepped down to four great bells behind a heat shield.
  const house = k.hull([[aft + 0.4, 2.75, 2.8, 2.8], [aft + 1.6, 2.75, 2.9, 2.8], [aft + 4.4, 2.5, 2.6, 2.6], [aft + 4.9, 2.2, 2.3, 2.3]], { section: 'block', ends: ['dark', 'dark'] });
  armour(k, house, [aft + 0.6, aft + 4.2], 3, [2.08, 2.92], { rise: 0.1, paint: (i) => (i === 1 ? 'patch' : 'body') });
  armour(k, house, [aft + 1.7, aft + 4.2], 2, [0.3, 0.92], { rise: 0.1, paint: 'patch' });
  for (let i = 0; i < 6; i++) k.box([0.16, 1.7, 0.18], [2.72 - i * 0.03, -1.0, aft + 1.0 + i * 0.52], { paint: 'dark', cut: 0 });
  windows(k, house, aft + 0.7, aft + 3.9, 1.3, { tall: 0.07, gap: 0.22, on: 0.5, salt: 5, off: 0.05 });
  k.box([5.3, 5.3, 0.4], [0, 0, aft + 5.0], { paint: 'dark', both: false, cut: 0.12 });
  for (const y of [1.25, -1.25]) k.bell([1.25, y, aft + 6.9], 1.12, 1.12, { still: true, seg: 16, both: true, long: 1.4 });
  yield;
  // The bridge, small and far aft, and the one mast.
  const z = aft + 1.9, tower = k.hull([[z - 1.5, 0.75, 0.55, 0.9, 0, 3.7], [z - 1.0, 1.0, 0.95, 0.9, 0, 3.7], [z + 1.2, 1.0, 0.95, 0.9, 0, 3.7], [z + 1.7, 0.8, 0.6, 0.9, 0, 3.7]], { section: 'block' });
  k.plate(tower, [z - 0.9, z + 1.0], [0, 0.8], { rise: 0.1, paint: 'patch', both: true });
  windows(k, tower, z - 0.9, z + 1.1, 1.15, { tall: 0.35, gap: 0.24, on: 0.8, salt: 2, off: 0.02 });
  const brow = face([0, 4.05, z - 1.42], [-1, 0, 0], [0, 1, 0]);
  for (let i = 0; i < 6; i++) brow.box(k, [-0.66 + i * 0.225, -0.5 + i * 0.225], [0, 0.17], [-0.05, 0.05], 'vein');
  k.box([1.9, 0.1, 0.5], [0, 4.36, z - 1.2], { paint: 'dark', both: false, cut: 0 });
  k.rod([0, 4.5, z + 0.4], [0, 7.2, z + 0.7], 0.13, { r1: 0.08, seg: 7, paint: 'metal' });
  k.rod([0, 7.2, z + 0.7], [0, 9.0, z + 0.85], 0.06, { r1: 0.03, seg: 5, paint: 'metal' });
  for (const [y, w] of [[5.6, 1.7], [6.4, 1.2], [7.1, 0.8]]) k.box([w, 0.07, 0.1], [0, y, z + 0.4 + (y - 4.5) * 0.11], { paint: 'metal', cut: 0, both: false });
  for (const s of [1, -1]) k.rod([s * 0.6, 4.55, z + 1.0], [0, 6.2, z + 0.58], 0.04, { seg: 5, paint: 'dark' });
  clutter(k, [0.2, 0.8], 4.66, [z - 0.7, z + 1.4], 5, 12, 0.22);
}

const freeze = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && freeze(v)); return Object.freeze(o); };
/** The steel, the one band of paint and the lights of all three: ochre for nobody's, and each side's own over it. */
const PAINT = { body: 0xa9b1bb, accent: 0x9c7a28, patch: 0x858e9a, dark: 0x4a525e, metal: 0x9aa3ae, glass: 0x0a1118, soot: 0x0c0d10, fire: 0xd8ecff, lamp: 0xff8a30, flesh: 0x888888, vein: 0xf4f8ff, mark: 0xffffff, bar: 0xffffff, heat: 0x333333 };
export const SWARM_PAINTS = freeze({ compact: { accent: 0x2f6db5, fire: 0x9fd8ff }, hegemony: { accent: 0x94683a, fire: 0xffcf96 } });
export const SWARM_PAINT = freeze(PAINT);

const fitting = (i) => { const z = cellAt(i * 2 * ROWS).z * LAUNCH_UNIT; return { name: `column-${i + 1}`, kind: 'column', at: [0, 0, z], normal: [1, 0, 0], size: [40, 10], wound: null }; };
/** The launch ship's design: nothing of it can be shot off, and nothing hurts it. A `column` of its cells is a fitting for its lamps alone: they light as its drones go. */
export const LAUNCH_SHIP = freeze({
  id: 'launchship', name: 'Launch ship', unit: LAUNCH_UNIT, length: 402,
  fittings: Array.from({ length: RACKS * COLS }, (_, i) => fitting(i)), scars: [], cuts: [], soot: [],
  draw: drawLauncher,
  look: { paints: { ...PAINT, lamp: 0xdcecff, vein: 0xffe2b0 }, fill: 0.4, window: 0.7, lamp: 1.2, worn: 1, flame: { color: 0xd8ecff, long: 34, radius: 150, burn: 0.5 } },
});
