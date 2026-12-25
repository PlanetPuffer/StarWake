// The Arsenal (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md, shape A): a stolen navy missile ship, a roof with
// engines behind it. One long slope runs down each flank from a narrow deck, and every slope is launch doors.
// `ARSENAL` is its design, as render/warship.js builds it and as the sim may read it: its places and sizes are in the
// world's units in its own frame, forward -z. `draw(k, rig)` draws it, in the ship kit's units, a section at a time. What the
// sim flies is planned from the same places (`arsenalPlan`).
import { part } from '../parts.js';
import { armour, bank, bankCells, clutter, face, hash, hatch, rocketBox, twinGun, windows } from './fittings.js';
import { TWIN } from './parts.js';

export const UNIT = 8; // the world's units to one of the kit's
const GABLE = [[0, 1], [0.34, 1], [1, -0.2], [1, -0.46], [0.5, -1], [0, -1]]; // a narrow deck, one long slope each side, a cut belt, a keel
const CORE = [[0, 1], [0.24, 1], [0.8, -0.32], [0.8, -0.5], [0.5, -0.96], [0, -0.96]]; // the same, narrower: what the doors stand on
const HOUSE = [[0, 1], [0.52, 1], [1, -0.8], [1, -1], [0, -1]]; // walls that lean in the way the flanks do
const W = 3.6, T = 3.0, B = 2.6; // its half width, and its height over and under its middle line
/** A station of its hull: these shares of its width and height, its middle at `y`. */
const shape = (z, w, t, b, y = 0) => [z, W * w, T * t, B * b, 0, y];

const SLOPE = [W * 0.66, T + 0.2 * B], LONG = Math.hypot(...SLOPE), OUT = [SLOPE[1] / LONG, SLOPE[0] / LONG]; // the flank's fall, and the way it faces
const SUNK = 1.24; // the doors' frames stand in the flank, their floors this far under it
/** The floor of the launch doors at `z` in flank `s` (1 right, -1 left). */
const flank = (s, z) => face([s * (W * 0.34 + SLOPE[0] * 0.49 - OUT[0] * SUNK), T - SLOPE[1] * 0.49 - OUT[1] * SUNK, z], [0, 0, -s], [-s * OUT[1], OUT[0], 0]);
/** The bow's cheek on side `s`, where its rockets are let in: a line along its belt, from aft forward. */
const cheek = (s) => {
  const a = [s * 3.26, -0.845, -10.0], b = [s * 2.185, -0.848, -13.2], long = Math.hypot(...b.map((v, i) => v - a[i]));
  return face(a.map((v, i) => (v + b[i]) / 2), b.map((v, i) => (s * (v - a[i])) / long), [0, 1, 0]);
};
const FRAME = { L: 4.4, H: 3.6, D: 1.22 }, HATCH = { L: 4.0, H: 2.1, D: 0.42 }, RELOAD = { L: 3.5, H: 1.5, D: 0.95 };
const SIDES = [1, -1], STERNWARD = [0, 0.64, 0.768];
const ROUND = 11; // a missile's sides: there are 56 of them, and most of its triangles are theirs
const DIP = -0.25; // its guns bear under their own decks (about 14°), so one level with it is never out of their reach

const FRAMES = SIDES.flatMap((s) => [-6.08, -1.15, 3.8].map((z) => flank(s, z))); // the right flank's from the bow, then the left's
const HATCHES = [-5.2, 1.2].map((z) => face([0, T + 0.02, z], [0, 0, -1], [-1, 0, 0]));
const CHEEKS = SIDES.map(cheek);
const RELOADS = face([0, 1.87, 13.73], [1, 0, 0], [0, STERNWARD[2], -STERNWARD[1]]); // in its stern, over the engines
/** Its twin guns: where each stands, its size, whether it hangs (-1), and the way it looks at rest. */
const GUNS = [
  { at: [0, 2.72, -10.3], r: 0.78, up: 1, yaw: 0 }, { at: [0, -2.5, -9.9], r: 0.66, up: -1, yaw: 0 },
  ...SIDES.map((s) => ({ at: [s * 2.55, -2.1, 8.4], r: 0.56, up: -1, yaw: -0.5 * s })),
  { at: [0, 4.6, 12.2], r: 0.66, up: 1, yaw: Math.PI, dip: -0.45 }, // behind the bridge, over the engines: it covers you astern
];

/** Where it breaks in two as it dies: this far along it, at the rib before each flank's last frame. */
export const CUTS = Object.freeze([1.32 * UNIT]);

const world = (p) => p.map((v) => v * UNIT);
/** What burns where a fitting was, `r` the reach of the wound in the plate (units), its flames `long` and its smoke `smoke`. */
const burns = (at, out, r, long, smoke = 0) => ({ at: world(at), out, r, long, smoke });
const standing = (kind, name, f, out, size, r, long, smoke) => ({ name, kind, at: world(f.at(0, 0, out)), normal: f.n, size: world(size), wound: burns(f.at(0, 0, out), f.n, r, long, smoke) });

const FITTINGS = [
  ...FRAMES.map((f, i) => ({ ...standing('frame', `frame-${i + 1}`, f, 0.9, [FRAME.L, FRAME.H], 20, 30, 260), door: i })), // the number its doors go by (sim/launchdoors.js)
  ...HATCHES.map((f, i) => standing('hatch', `hatch-${i + 1}`, f, 0.3, [HATCH.L, HATCH.H], 12, 22)),
  ...CHEEKS.map((f, i) => standing('rockets', `rockets-${i + 1}`, f, 0.2, [3.3, 1.26], 13, 18)),
  ...GUNS.map(({ at, r, up, yaw, dip = DIP }, i) => ({ name: `turret-${i + 1}`, kind: 'turret', at: world(at), normal: [0, up, 0], size: world([2 * r, 2 * r]), yaw, dip, wound: burns(at, [0, up, 0], 14 * r, 14) })),
  { ...standing('reload', 'reload', RELOADS, 0.9, [RELOAD.L, RELOAD.H]), wound: null }, // it cannot be shot off
  ...CUTS.map((z, i) => ({ name: `break-${i + 1}`, kind: 'break', at: [0, 0, z], normal: [0, 1, 0], size: [2 * W * UNIT, (T + B) * UNIT], wound: { at: [0, 14, z], out: [0, 1, 0], r: 28, long: 44, smoke: 300 } })),
];
/** Where the hull itself opens as it is worn down, on its right and on its left: the bow's brow, the engine house, the belt. */
const SCARS = Object.entries({ bow: [[1.5, 1.25, -12.5], [0.75, 0.65, 0], 13, 13], stern: [[1.75, 1.75, 9.75], [0.83, 0.56, 0], 15, 22, 250], belt: [[2.75, -1.25, 5], [0.9, -0.4, 0], 9, 10] })
  .flatMap(([name, [at, out, r, long, smoke]]) => SIDES.map((s) => ({ name: s > 0 ? name : `${name}-left`, wound: burns([s * at[0], at[1], at[2]], [s * out[0], out[1], 0], r, long, smoke) })));

// ---------- as the sim has it, in the world's units ----------

// Its hull: boxes, [x, y, z] and half as wide, tall and long. Its flanks are a roof, so they go up in steps.
const BODY = [
  [0, -4, -4, 28, 7, 66], [0, 7, 14, 21, 5, 92], [0, 18, 10, 13, 7, 82], [0, -16, -12, 20, 6, 60], [0, -14, 74, 12, 6.5, 26], [0, -24, -4, 5, 5, 48],
  [0, -7, -84, 25, 11.5, 16], [0, 10.5, -84, 13, 8, 15], [0, -7, -109, 17, 10, 11], [0, 5, -106, 8, 5, 12], [0, -8, -127, 8, 7, 10],
  [0, -2, 86, 25, 14, 24], [0, 14, 106, 14, 8, 10], [0, -1, 114, 26, 11, 12], [0, 25, 101, 7, 8, 7],
  [0, 29, 71, 11, 8, 23], [0, 40, 70, 7, 5, 15],
];
// The halves it falls into, bow first (sim/breakup.js): each its middle, and the spheres that stand for it.
const BREAKS = [
  { center: [0, -2, -58], spheres: [[0, -7, -118, 13], [0, -3, -88, 22], [0, -2, -48, 25], [0, -2, -10, 25]] },
  { center: [0, 2, 70], spheres: [[0, -2, 32, 25], [0, -2, 72, 25], [0, 0, 108, 23], [0, 34, 74, 11]] },
];
const REACHES = 141; // the ball that holds it, about its middle
const TUBE = 0.16;   // a missile leaves this far out of its door (kit units)
const PARTS = ['frame', 'hatch', 'rockets', 'turret']; // the kinds of fitting the sim has a part at, of that role
const RADIUS = { frame: 20, hatch: 14, rockets: 12 };

/** The mouths of bank `size` on face `f`, each missile's in the order they go, and the mount that holds them still, looking straight out of it: the plan's guns from `first`. */
function mouths(f, size, first) {
  const { w, h, cells } = bankCells(size), guns = cells.map(([a, b]) => world(f.at(a + w / 2, b + h / 2, size.D + TUBE)));
  return { guns, pivot: { at: world(f.at(0, 0, size.D)), face: f.n, up: f.u, guns: guns.map((_, i) => first + i), yaw: [0, 0], pitch: [0, 0], rate: [0, 0], kick: 0 } };
}

/** What it is planned from, for shipplan.js to finish: its mounts one to each fitting the sim has a part at, in their order; a gun for every missile, frame by frame as sim/launchdoors.js counts them and then the reload hatch's; `warship`, which the picture draws. */
export function arsenalPlan() {
  const banks = [...FRAMES.map((f, i) => mouths(f, FRAME, 8 * i)), mouths(RELOADS, { ...RELOAD, rows: 1 }, 8 * FRAMES.length)];
  const mounts = FITTINGS.filter((f) => PARTS.includes(f.kind)).map((f) => ({
    kind: f.kind, variant: f.kind === 'turret' ? 'deepturret' : 'warship', pos: [...f.at], normal: [...f.normal], ...(f.door !== undefined && { door: f.door }),
    size: (RADIUS[f.kind] ?? (TWIN.radius * f.size[0]) / (2 * TWIN.unit)) / REACHES, // a turret as big as it is drawn
    ...(f.kind === 'turret' && { cone: f.dip }),
  }));
  return {
    design: 'arsenal', reach: REACHES, warship: 1, mounts, boxes: BODY, breaks: BREAKS,
    parts: BODY.map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])),
    guns: banks.flatMap((b) => b.guns), pivots: banks.map((b) => b.pivot),
    engines: [[0, -0.1, 15.5, 0.9], [1.95, -0.3, 15.2, 0.74], [-1.95, -0.3, 15.2, 0.74]].map(world),
  };
}

// ---------- its drawing, in the kit's ----------

function* draw(k, rig) {
  // The bow: a blunt ram under a long brow, the deck coming down to it in one line.
  const bow = k.hull([shape(-17.0, 0.14, 0.16, 0.34, -0.62), shape(-16.1, 0.27, 0.32, 0.52, -0.5), shape(-12.4, 0.7, 0.76, 0.84, -0.1), shape(-8.7, 1, 1, 1)], { section: GABLE, cuts: [-9.3, -9.0], paint: (z, s) => (z > -9.3 && z < -9.0 ? 'accent' : z < -16.1 ? 'dark' : Math.abs(s) > 4 ? 'patch' : 'body') });
  armour(k, bow, [-15.9, -9.4], 3, [1.12, 1.88], { rise: 0.15, slant: 0.35, gap: 0.16 });
  armour(k, bow, [-15.9, -9.4], 3, [3.15, 3.9], { rise: 0.12, paint: 'patch' });
  armour(k, bow, [-15.2, -11.6], 3, [0.12, 0.86], { rise: 0.08, paint: (i) => (i % 2 ? 'patch' : 'body') });
  CHEEKS.forEach((f, i) => rocketBox(k, rig, `rockets-${i + 1}`, f, { salt: i }));
  yield;

  // Amidships: a narrower core, and round it the frames, the rail under the deck and the belt that the doors stand between.
  k.hull([shape(-8.8, 1, 0.96, 1), shape(6.6, 1, 0.96, 1)], { section: CORE, paint: (z, s) => (Math.abs(s) > 1 && Math.abs(s) < 2 ? 'soot' : 'dark') });
  k.box([2.7, 0.5, 15.4], [0, T - 0.2, -1.1], { both: false });
  const belt = k.hull([[-8.8, 0.62, 0.36, 0.56, 3.1, -1.12], [6.6, 0.62, 0.36, 0.56, 3.1, -1.12]], { section: 'belt', both: true, paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'body') });
  for (let i = 0; i < 9; i++) k.plate(belt, [-8.6 + i * 1.7, -7.05 + i * 1.7], [1.3, 3.3], { rise: 0.07, both: true });
  const keel = k.hull([[-8.8, 2.3, 0.5, 0.95, 0, -1.72], [6.6, 2.3, 0.5, 0.95, 0, -1.72]], { section: [[0, 1], [1, 1], [1, 0.1], [0.62, -1], [0, -1]], paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'body') });
  armour(k, keel, [-8.6, 6.4], 9, [2.1, 2.9], { rise: 0.08, gap: 0.12 });
  k.hull([[-7.5, 0.3, 0.2, 0.4, 0, -2.6], [-6, 0.55, 0.2, 0.75, 0, -2.6], [5, 0.55, 0.2, 0.75, 0, -2.6], [6.4, 0.3, 0.2, 0.3, 0, -2.6]], { paint: 'dark' });
  windows(k, belt, -7.6, 6, 2.5, { tall: 0.16, gap: 0.62, on: 0.2, salt: 3 });
  // The ribs between the doors stand proud of them.
  for (const z of [-8.55, -3.62, 1.32, 6.28]) {
    const rib = k.hull([shape(z - 0.24, 1.03, 1.04, 1.0), shape(z + 0.24, 1.03, 1.04, 1.0)], { section: GABLE });
    k.plate(rib, [z - 0.16, z + 0.16], [1.06, 1.94], { rise: 0.16, both: true });
    k.box([0.3, 0.56, 0.62], [3.66, -1.1, z], { paint: 'dark' });
  }
  yield;
  for (const [i, f] of FRAMES.entries()) {
    bank(k, rig, `frame-${i + 1}`, f, { ...FRAME, salt: i * 10 + 1, sides: ROUND });
    yield;
  }
  // The deck: two great hatches, a rail each side of them, and the crane that feeds them.
  HATCHES.forEach((f, i) => hatch(k, rig, `hatch-${i + 1}`, f, { ...HATCH, salt: i }));
  k.box([0.09, 0.16, 14.6], [1.24, T + 0.1, -1.1], { paint: 'metal', cut: 0 });
  k.box([0.34, 1.0, 0.5], [1.24, T + 0.55, -2.0], { nose: [0.8, 0.94] });
  k.box([2.9, 0.34, 0.6], [0, T + 1.14, -2.0]);
  k.box([0.8, 0.42, 0.9], [0.45, T + 1.06, -2.0], { paint: 'dark', both: false });
  clutter(k, [0.2, 1.0], T + 0.08, [-8.2, -7.4], 6, 4);
  clutter(k, [0.2, 1.0], T + 0.08, [3.6, 6.2], 10, 9);
  yield;

  // The stern: an engine house in the same roof, vents down its slope, and the bridge standing on it with the flanks' own lean.
  const stern = k.hull([shape(6.2, 1, 1, 1), shape(9.6, 1, 1, 1), shape(12.6, 0.86, 0.82, 0.86), shape(13.4, 0.8, 0.74, 0.8)], { section: GABLE, cuts: [6.9, 7.2], ends: ['dark', 'dark'], paint: (z, s) => (z > 6.9 && z < 7.2 ? 'accent' : Math.abs(s) > 4 ? 'patch' : 'body') });
  for (let i = 0; i < 6; i++) k.plate(stern, [7.6 + i * 0.4, 7.86 + i * 0.4], [1.3, 1.86], { rise: 0.05, lift: 0.24, both: true, paint: 'dark' });
  armour(k, stern, [10.2, 13.0], 2, [1.1, 1.9], { rise: 0.13, gap: 0.16, slant: -0.3 });
  armour(k, stern, [6.6, 13.0], 4, [2.1, 2.9], { rise: 0.14, gap: 0.14 });
  armour(k, stern, [7.4, 13.0], 4, [3.1, 3.9], { rise: 0.08, paint: 'patch' });
  const lower = k.hull([[5.6, 1.1, 0.2, 0.5, 0, 3.2], [7.1, 1.75, 1.35, 0.6, 0, 3.2], [10.8, 1.75, 1.35, 0.6, 0, 3.2], [13.0, 1.1, 0.1, 0.6, 0, 2.7]], { section: HOUSE });
  k.plate(lower, [7.3, 8.9], [1.14, 1.82], { rise: 0.1, both: true, paint: 'dark' }); // the plates that find you
  k.plate(lower, [7.5, 8.7], [1.24, 1.72], { rise: 0.13, both: true, paint: 'metal' });
  k.plate(lower, [9.2, 10.7], [1.14, 1.82], { rise: 0.08, both: true, paint: 'patch' });
  const upper = k.hull([[6.6, 0.7, 0.15, 0.3, 0, 4.7], [7.3, 1.15, 0.72, 0.3, 0, 4.7], [9.4, 1.0, 0.72, 0.3, 0, 4.7], [10.6, 0.6, 0.1, 0.3, 0, 4.6]], { section: HOUSE });
  k.plate(upper, [7.02, 7.26], [0.05, 1.7], { rise: 0.05, both: true, paint: 'glass' });
  k.hull([[11.3, 0.95, 0.05, 1.6, 0, 4.1], [13.1, 0.75, 0.05, 1.6, 0, 4.1]], { section: HOUSE }); // the barbette of the gun that looks aft
  windows(k, lower, 9.4, 11.4, 1.9, { tall: 0.07, gap: 0.36, on: 0.5, salt: 2 });
  windows(k, upper, 7.5, 9.6, 1.45, { tall: 0.12, gap: 0.3, on: 0.35, salt: 6 });
  for (const x of [-0.32, 0.32]) k.rod([x, 5.3, 8.4], [x * 0.25, 7.3, 9.3], 0.07, { r1: 0.05, seg: 6, paint: 'patch' }); // a mast on three legs
  k.rod([0, 5.2, 10.0], [0, 8.3, 9.3], 0.08, { r1: 0.03, seg: 6, paint: 'patch' });
  for (const [y, w] of [[6.2, 1.5], [7.0, 1.0]]) k.box([w, 0.08, 0.14], [0, y, 9.0 + (y - 6) * 0.2], { paint: 'patch', cut: 0 });
  yield;
  // Its engines: three broad mouths in one block, armoured cheeks either side; over them the doors it opens last.
  k.box([5.5, 3.2, 1.2], [0, -0.15, 13.5], { paint: 'dark', section: 'belt' });
  k.bell([0, -0.1, 15.5], 0.9, 1.12, { ring: 'square', still: true });
  k.bell([1.95, -0.3, 15.2], 0.74, 0.9, { ring: 'square', still: true });
  k.hull([[11.4, 0.2, 0.7, 0.9, 3.2, -0.35], [12.6, 0.36, 1.1, 1.2, 3.18, -0.35], [14.6, 0.32, 0.95, 1.05, 3.04, -0.35], [15.3, 0.14, 0.5, 0.6, 2.98, -0.35]], { both: true });
  k.hull([[12.3, 1.5, 0.25, 0.9, 0, 2.1], [13.0, 1.8, 0.65, 0.9, 0, 2.1], [14.4, 1.8, 0.06, 0.4, 0, 1.0]], { section: [[0, 1], [1, 1], [1, -1], [0, -1]], paint: 'patch' });
  bank(k, rig, 'reload', RELOADS, { ...RELOAD, rows: 1, lost: false, sides: ROUND });
  GUNS.forEach(({ at, r, up }, i) => twinGun(k, rig, `turret-${i + 1}`, at, r, up));
  CUTS.forEach((z, i) => rig.act(`break-${i + 1}`, { when: 'gone' }, () => bulkheads(k, z / UNIT, i)));
}

/** What shows where it breaks at `z`: a frame either side of the cut in its own shape, dark within, its decks and pipes torn off short. */
function bulkheads(k, z, n) {
  /** A plain box, a third of the triangles of the kit's own with its corners cut. */
  const plank = ([w, h, l], [x, y, at], paint, rot = null) => k.hull([at - l / 2, at + l / 2].map((v) => [v, w / 2, h / 2, h / 2, x, y]), { section: [[0, 1], [1, 1], [1, -1], [0, -1]], paint, rot, pivot: [x, y, at] });
  for (const d of [1, -1]) {
    const at = (t) => z - d * (0.25 - t), wall = [at(-0.08), at(0.08)].sort((a, b) => a - b);
    k.hull(wall.map((v) => shape(v, 0.97, 0.94, 0.97)), { section: CORE, paint: 'soot', ends: ['soot', 'soot'] });
    for (const [y, wide] of [[-1.6, 3.8], [-0.4, 4.8], [0.8, 3.8], [1.9, 2.4]]) plank([wide, 0.15, 0.5], [0, y, at(0.1)], 'dark');
    for (let i = 0; i < 5; i++) {
      const y = -1.9 + 4 * hash(i, n + d + 4), x = (hash(i, n + d) - 0.5) * (4.4 - Math.abs(y)), long = 0.4 + 1.5 * hash(i, n + d + 8), bent = (hash(i, n + d + 12) - 0.5) * 0.9;
      k.rod([x, y, at(0)], [x + bent, y + bent * 0.6, at(long)], 0.06 + 0.1 * hash(i, 3), { seg: 4, paint: i % 3 ? 'metal' : 'dark' });
    }
    for (const [i, [x, y, w, h]] of [[2.9, 0.4, 0.3, 1.2], [1.6, 2.3, 1.0, 0.24], [3.1, -1.2, 0.3, 1.0]].entries()) { // the ends of its flanks and its deck, peeled
      plank([w, h, 0.9 + hash(i, 21)], [(i + d) % 2 ? x : -x, y, at(0.3)], i % 2 ? 'body' : 'patch', [d * (hash(i, 22) - 0.5), (hash(i, 23) - 0.5) * 0.8, 0]);
    }
  }
}

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** Where it is blackened and where it is worn by hands (render/worn.js), on its right side; its engines' fans are their own. */
const SOOT = [
  ...FRAMES.slice(0, 3).map((f) => ({ at: world(f.at(0, FRAME.H * 0.5, 1.1)), r: 9, along: [0.5, -0.86, 0.1], long: 34, dark: 0.85 })), // what each launch door's salvoes wash down the flank
  ...HATCHES.flatMap((f) => [{ at: world(f.at(0, 0, 0.4)), r: 12, along: [0, 0, 1], long: 40, dark: 0.85 }, { at: world([1.6, T, f.at(0, 0, 0)[2] - 2.4]), r: 10, scuff: 1 }]),
  { at: world(RELOADS.at(0, 0, 0.9)), r: 14, scuff: 1 },
];

/** Its design: `length` its reach along z; `fittings` what works or can be shot off it ({ name, kind, at, normal, size, wound }, a turret's `yaw` at rest, a frame's `door`); `scars` where its hull itself opens; `cuts` where it breaks; `look` its paints and lights. */
export const ARSENAL = freeze({
  id: 'arsenal', name: 'Arsenal', unit: UNIT, length: 260, fittings: FITTINGS, scars: SCARS, cuts: CUTS, soot: SOOT, draw,
  look: { // a navy's grey-green gone dull, ochre on its door edges, pale warheads: nobody's colours
    paints: { body: 0x76837b, accent: 0xa07a38, patch: 0x59675f, dark: 0x2b3230, metal: 0x6f7678, glass: 0x0a1118, soot: 0x0b0b0c, fire: 0xffa35c, lamp: 0xff9a3a, flesh: 0xd9d4c6, vein: 0xffd9a4 },
    fill: 0.4, window: 0.9, lamp: 1.6, flame: { color: 0xffa35c, long: 24, radius: 120, burn: 0.55 }, worn: 1,
  },
});
