// The Dreadnought (docs/superpowers/specs/2026-12-24-warship-bosses-design.md, §6): a tall slab of a hull round one long
// gun, a gun deck down each flank with a row of great turrets on it, armour hung on frames below them, a tower aft. It
// flies in three forms, each with more fitted (§3). `DREADNOUGHTS` are their designs, as render/warship.js builds them,
// and what the sim flies is planned from the same places (`dreadnoughtPlan`): in the world's units, in its own frame,
// forward -z. `draw(k, rig)` draws one, in the ship kit's units, a section at a time.
import { Euler, Matrix4 } from 'three';
import { part } from '../parts.js';
import { armour, bank, clutter, face, hash, torn, twinGun, windows } from './fittings.js';
import { GUN, TWIN } from './parts.js';

export const UNIT = 10; // the world's units to one of the kit's
const SHELF = 1.5; // the gun deck's top (kit units)
const SIDES = [1, -1], DOWN = [0, -1, 0], UP = [0, 1, 0];

// Where its parts stand on its right side, bow to stern; the left's are their mirror.
const RINGS = [[41, 21, -92], [41, 21, -38], [41, 21, 16], [41, 21, 70], [41, 21, 122]];
const SLABS = [[39, -13, -78], [39, -13, -16], [39, -13, 46], [39, -13, 108]], SLAB_LONG = 62;
const RACKS = [[0, 36, -46], [0, 36, -16], [0, 36, 14]], RACK = { L: 2.6, H: 1.6, D: 0.87 };
const TURRETS = [{ at: [0, 32, 40], up: 1, yaw: Math.PI }, { at: [0, 32, -71], up: 1, yaw: 0 }, { at: [0, -52, -40], up: -1, yaw: 0 }, { at: [0, -54, 30], up: -1, yaw: Math.PI }];
/** Its roll jets: a nozzle in a housing at these places along each gun deck's edge, blowing down to bring that side up, and up to bring it down (render/actors.js). */
const JETS = { x: 55, y: 12, along: [-65, -11, 43, 97], size: 11, slim: 0.45 }, HOUSING = [3, 6, 11];
const CHEEK = [20, -4, -170];
const CORE = [0, -3, -205], EMITTER = [0, -3, -222];
/** Where it breaks in three as it dies: these far along it. */
export const CUTS = Object.freeze([-62, 44]);
/** What is fitted in each form: which rings carry a gun, and how many slabs a side, from the bow, can be shot off (the rest are riveted, and part of the hull). */
export const FITS = Object.freeze([null, { guns: [0, 2, 4], slabs: 2 }, { guns: [0, 1, 3, 4], slabs: 3 }, { guns: [0, 1, 2, 3, 4], slabs: 4 }]);

// Its hull as the sim has it: boxes, [x, y, z] and half as wide, tall and long. Its prow is shut over the beam till the last stage.
const BODY = [[0, -9, -62, 28, 30, 62], [0, -44, 20, 9, 8, 100], [0, -9, 50, 31, 34, 62], [0, -8, 138, 27, 26, 38], [0, 12, 12, 53, 5, 140], [0, 24, 14, 19, 8, 138], [0, 48, 100, 14, 18, 34], [0, 68, 96, 11, 12, 18]];
const SHUT = [[0, -3, -142, 28, 25, 22], [0, -3, -178, 20, 20, 18], [0, -3, -214, 11, 13, 20]];
const BARE = [[0, -3, -136, 21, 19, 14], [0, -3, -168, 12, 19, 26], [0, -3, -201, 9, 9, 15]];
// The pieces it falls into, bow first (sim/breakup.js): each its middle, and the spheres that stand for it.
const BREAKS = [
  { center: [0, -3, -130], spheres: [[0, -5, -185, 16], [0, -5, -145, 24], [0, -6, -98, 32]] },
  { center: [0, 4, -9], spheres: [[0, -2, -40, 36], [0, -2, 10, 36]] },
  { center: [0, 6, 118], spheres: [[0, -2, 70, 36], [0, -4, 118, 34], [0, -4, 160, 28], [0, 55, 98, 18]] },
];
const REACHES = 235; // as far as it does from its middle, to the tip of its bow

const mirror = ([x, y, z], s) => [s * x, y, z];
const side = (s) => (s > 0 ? 'r' : 'l');
const burns = (at, out, r, long, smoke = 0) => ({ at, out, r, long, smoke });

/** Its fittings in form `fit`: first what the sim mounts parts on, in the order of its mounts (`kind` gun, slab, rack, turret, core), then its prow's halves and the places it breaks at. */
function fittingsOf(fit) {
  const { guns, slabs } = FITS[fit];
  return [
    ...guns.flatMap((i) => SIDES.map((s) => {
      const at = mirror(RINGS[i], s);
      return { name: `gun-${side(s)}${i + 1}`, kind: 'gun', order: guns.indexOf(i), at, normal: [s, 0, 0], size: [30, 30], yaw: (-s * Math.PI) / 2, wound: burns(at, UP, 15, 22, i % 2 ? 0 : 170) };
    })),
    ...SLABS.slice(0, slabs).flatMap((p, i) => SIDES.map((s) => ({ name: `slab-${side(s)}${i + 1}`, kind: 'slab', at: mirror(p, s), normal: [s, 0, 0], size: [SLAB_LONG, 34], wound: burns([s * 32, -26, p[2] + 14], [s, 0, 0], 9, 9) }))),
    ...RACKS.map((at, i) => ({ name: `rack-${i + 1}`, kind: 'rack', order: i, at, normal: UP, size: [15, 26], wound: burns(at, UP, 13, 24, i === 1 ? 220 : 0) })),
    ...TURRETS.map(({ at, up, yaw }, i) => ({ name: `turret-${i + 1}`, kind: 'turret', at, normal: up > 0 ? UP : DOWN, size: [2 * TWIN.unit, 2 * TWIN.unit], yaw, wound: burns(at, up > 0 ? UP : DOWN, 11, 12) })),
    { name: 'core', kind: 'core', at: CORE, normal: [0, 0, -1], size: [24, 24], wound: null },
    ...SIDES.map((s) => ({ name: `prow-${side(s)}`, kind: 'prow', at: mirror(CHEEK, s), normal: [s, 0, 0], size: [122, 60], wound: burns([s * 21, 10, -130], [s * 0.8, 0.6, 0], 11, 18) })),
    ...CUTS.map((z, i) => ({ name: `break-${i + 1}`, kind: 'break', at: [0, 0, z], normal: UP, size: [106, 80], wound: burns([0, -4, z], UP, 41, 60, 320) })),
  ];
}
/** Where the hull itself opens as it is worn down, right and left: its citadel's wall, its stern, its tower. */
const SCARS = Object.entries({ citadel: [[18, 24, -20], [0.9, 0.44, 0], 12, 18, 180], stern: [[27, -4, 152], [1, 0, 0], 15, 24, 240], tower: [[13, 46, 104], [1, 0, 0], 9, 14] })
  .flatMap(([name, [at, out, r, long, smoke]]) => SIDES.map((s) => ({ name: s > 0 ? name : `${name}-left`, wound: burns(mirror(at, s), mirror(out, s), r, long, smoke) })));

/** Where it is blackened and where it is worn by hands (render/worn.js), on its right side, with guns on the rings `guns`; its engines' fans are their own. */
const sootOf = (guns) => [
  ...guns.map((i) => RINGS[i]).flatMap(([x, y, z]) => [
    { at: [x, y + GUN.high, z - GUN.long], r: 10, along: [0, 0, 1], long: 26, dark: 0.95, gun: true },
    { at: [49, 18, z], r: 11, along: [-0.05, -1, 0.2], long: 40, dark: 0.93 }, // its blast, down the deck's edge under its barrels
    { at: [45, 16, z + 19], r: 8, scuff: 1 },
  ]),
  ...TURRETS.map(({ at: [, y, z], up }) => ({ at: [0, y + up * 0.86, z - 24.7], r: 4, along: [0, 0, 1], long: 12, dark: 0.9, gun: true })),
  { at: [0, -3, -222], r: 9, along: [0, 0, 1], long: 34, dark: 0.9 },
  ...[-16, 108].map((z) => ({ at: [45.5, -4.5, z + 22], r: 6, along: [0.05, -0.2, 1], long: 44, dark: 0.95 })), // the slabs' louvres
  { at: [4.5, 70, 129], r: 4, along: [0, -0.1, 1], long: 22, dark: 0.9 },
  { at: [18, 27, -30], r: 4.5, along: [0, -0.1, 1], long: 34, dark: 0.85 },
  ...[-56, 18, 96].map((z) => ({ at: [54, 14, z], r: 10, scuff: 1 })), // by the hatches, under the warning strips
  ...RACKS.map(([, y, z]) => ({ at: [13, y - 6, z], r: 10, scuff: 0.9 })),
  { at: [14, 40, 92], r: 10, scuff: 1 },
];

/** Its hull number, 17: each digit's strokes, from and to [across, up], the way it is read. */
const NUMBER = [
  [[[0, -1], [0, 1]], [[-0.85, 0.45], [0, 1]], [[-0.8, -1], [0.8, -1]]],
  [[[-1, 1], [1, 1]], [[1, 1], [-0.3, -1]]],
];

// ---------- its drawing (lengths from here on are the kit's) ----------

const kit = (p) => p.map((v) => v / UNIT);
/** A lamp let into a floor or a wall. */
const lamp = (k, size, p, { both = false, paint = 'lamp' } = {}) => k.box(size, p, { paint, both, cut: 0 });

function* draw(k, rig, fit) {
  const { guns, slabs } = FITS[fit];
  belt(k);
  yield;
  gunDeck(k, guns);
  yield;
  citadel(k);
  RACKS.forEach(([, , z], i) => bank(k, rig, `rack-${i + 1}`, face([0, 2.77, z / UNIT], [0, 0, 1], [1, 0, 0]), { ...RACK, cols: 3, rows: 2, salt: 7 * i + 3 }));
  yield;
  brow(k);
  tower(k);
  keel(k);
  yield;
  lance(k, rig);
  stern(k);
  yield;
  for (const s of SIDES) {
    rig.act(`prow-${side(s)}`, {}, () => k.place(kit(mirror(CHEEK, s)), 1, () => cheek(k, s)));
    SLABS.forEach((p, i) => {
      const hung = () => k.place(kit(mirror(p, s)), 1, () => slab(k, s, i === 0, i % 2 === 1));
      if (i < slabs) rig.act(`slab-${side(s)}${i + 1}`, {}, hung); else hung();
    });
    yield;
    for (const i of guns) greatGun(k, rig, `gun-${side(s)}${i + 1}`, kit(mirror(RINGS[i], s)));
    yield;
  }
  TURRETS.forEach(({ at, up }, i) => twinGun(k, rig, `turret-${i + 1}`, kit(at), TWIN.unit / UNIT, up));
  CUTS.forEach((z, i) => rig.act(`break-${i + 1}`, { when: 'gone' }, () => bulkheads(k, z / UNIT, i)));
}

/** The lower hull: straight-sided, deep, its flanks bare frames where the armour hangs. */
function belt(k) {
  const H = k.hull([[-12.4, 1.7, 1.2, 2.2, 0, -0.9], [-10, 2.5, 1.7, 2.9, 0, -0.9], [-5, 3.0, 1.9, 3.3, 0, -0.9], [11, 3.1, 1.9, 3.4, 0, -0.9], [15.5, 2.7, 1.8, 2.8, 0, -0.8], [17.6, 2.3, 1.5, 2.2, 0, -0.7]], { section: 'belt', smooth: true, paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  armour(k, H, [-11.4, 16.6], 11, [4.06, 4.94], { rise: 0.12, gap: 0.16, paint: (i) => (i % 4 === 2 ? 'patch' : 'body') });
  for (const [s, on, salt] of [[2.9, 0.5, 1], [4.0, 0.25, 7]]) windows(k, H, -9, 16, s, { tall: 0.035, gap: 0.24, on, salt });
  // Behind the armour: frames, feed pipes, lit conduits, all of it soft.
  for (let z = -10.4, i = 0; z <= 13.6; z += 1.0, i++) {
    k.box([0.5, 3.6, 0.2], [2.95, -1.3, z], { paint: i % 3 ? 'dark' : 'metal', both: true, cut: 0 });
    if (hash(i, 2) > 0.4) k.box([0.3, 0.7 + hash(i, 3), 0.6], [2.95, -1.2 - 1.2 * hash(i, 4), z + 0.5], { paint: ['metal', 'dark', 'soot'][i % 3], both: true, cut: 0.03 });
    if (hash(i, 5) > 0.55) lamp(k, [0.06, 0.5, 0.12], [3.13, -1.0 - hash(i, 6), z + 0.5], { both: true, paint: 'vein' });
  }
  for (const [y, r] of [[-0.3, 0.17], [-2.2, 0.22]]) k.rod([3.08, y, -10.6], [3.08, y, 13.8], r, { seg: 8, paint: 'metal', both: true });
}

/** The gun decks: a shelf each side on brackets, a coaming, the rings of its guns let into it; one with no gun yet is lidded. */
function gunDeck(k, guns) {
  k.sheet([[-4.9, -12], [4.9, -12], [5.35, -9.5], [5.35, 13.4], [4.6, 15.6], [-4.6, 15.6], [-5.35, 13.4], [-5.35, -9.5]], SHELF - 0.3, 0.62, { paint: 'patch', edge: 'body', cut: 0.14 });
  for (let z = -11, i = 0; z <= 14.8; z += 1.29, i++) k.box([1.5, 0.75, 0.28], [4.1, 0.72, z], { paint: i % 2 ? 'dark' : 'body', both: true, cut: 0.05 });
  for (const [z0, z1] of [[-9.4, -1.8], [-1.6, 5.8], [6, 13.2]]) k.box([0.16, 0.3, z1 - z0], [5.32, SHELF - 0.08, (z0 + z1) / 2], { paint: 'body', both: true, cut: 0 });
  RINGS.map(kit).forEach(([x, , z], i) => {
    k.drum([x, 0], [[0.7, 1.0, 1.0, 'dark'], [1.4, 1.62, 1.62, 'dark'], [1.95, 1.62, 1.62, 'body'], [2.08, 1.5, 1.5, 'patch'], [2.08, 1.3, 1.3, 'dark'], [1.85, 1.28, 1.28, 'soot'], [1.85, 0.01, 0.01, 'soot']], { stand: [0, z], seg: 22, both: true });
    if (!guns.includes(i)) k.drum([x, 0], [[1.8, 1.26, 1.26, 'patch'], [2.14, 1.26, 1.26, 'patch'], [2.3, 0.8, 0.8, 'body'], [2.3, 0.01, 0.01, 'body']], { stand: [0, z], seg: 12, both: true });
  });
  for (const z of JETS.along) {
    k.box(kit(HOUSING), kit([JETS.x, JETS.y, z]), { paint: 'body', both: true, cut: 0.06 });
    k.box([0.2, HOUSING[1] / UNIT + 0.08, 0.6], kit([JETS.x, JETS.y, z]), { paint: 'soot', both: true, cut: 0 }); // its mouths, up and down
  }
  clutter(k, [2.6, 5.1], SHELF + 0.03, [-11, 15], 44, 5, 0.13, (x, z) => RINGS.every((g) => Math.hypot(x - g[0] / UNIT, z - g[2] / UNIT) > 1.75));
}

/** The citadel over the gun decks: two steps, sloped, armoured, its radiators either side of the spine raked back. */
function citadel(k) {
  const C = k.hull([[-12.6, 0.8, 0.3, 0.5, 0, 1.9], [-9.5, 1.7, 1.1, 0.7, 0, 1.9], [12.5, 1.9, 1.3, 0.7, 0, 1.9], [15.4, 1.3, 0.7, 0.6, 0, 1.9]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  armour(k, C, [-9, 12], 9, [2.08, 2.92], { rise: 0.11, gap: 0.13, slant: 0.14, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
  armour(k, C, [-9, 6], 7, [1.1, 1.9], { rise: 0.08, gap: 0.12, paint: 'patch' });
  windows(k, C, -8.6, 12, 2.96, { tall: 0.06, gap: 0.24, on: 0.55, salt: 4, off: 0.12 });
  for (let i = 0; i < 5; i++) k.fin([[0, -0.7], [1.0, -0.1], [1.0, 0.7], [0, 0.6]], 0.07, [1.0, 2.7, 7.7 - i * 1.05], 1.15, { paint: i % 2 ? 'metal' : 'dark', both: true });
}

/** A lower director house forward of the racks, so the ship has a brow. */
function brow(k) {
  const B = k.hull([[-12.2, 0.5, 0.3, 0.4, 0, 3.3], [-11.2, 1.0, 0.8, 0.6, 0, 3.3], [-9.2, 1.05, 0.9, 0.6, 0, 3.3], [-8.4, 0.7, 0.5, 0.5, 0, 3.3]], { section: 'belt' });
  windows(k, B, -11.1, -9.2, 2.5, { tall: 0.12, gap: 0.24, on: 0.8, salt: 3 });
  k.box([2.4, 0.3, 0.4], [0, 4.35, -10.2], { paint: 'dark', nose: [1, 0.7] });
  k.box([0.26, 0.42, 0.5], [1.2, 4.35, -10.24], { paint: 'metal' });
}

/** The tower aft: a slab of three steps, its bridge a slot, a director on top, a mast, its funnels behind. */
function tower(k) {
  const A = k.hull([[6.6, 0.9, 0.5, 0.6, 0, 3.9], [7.6, 1.35, 1.1, 0.8, 0, 3.9], [12.4, 1.35, 1.2, 0.8, 0, 3.9], [13.8, 0.9, 0.7, 0.7, 0, 3.8]], { section: 'belt' });
  for (const [z0, z1] of [[7.8, 10], [10.15, 12.3]]) k.plate(A, [z0, z1], [2.06, 2.94], { rise: 0.1, both: true });
  windows(k, A, 7.6, 13, 2.98, { tall: 0.13, gap: 0.24, on: 0.6, salt: 2, off: 0.13 });
  const B = k.hull([[7.4, 0.7, 0.5, 0.5, 0, 5.6], [8.3, 1.0, 0.9, 0.7, 0, 5.6], [11, 1.0, 1.0, 0.7, 0, 5.6], [12.2, 0.65, 0.6, 0.6, 0, 5.5]], { section: 'belt' });
  windows(k, B, 8.2, 11.4, 2.5, { tall: 0.12, gap: 0.24, on: 0.6, salt: 8, off: 0.04 });
  k.box([2.7, 0.2, 1.7], [0, 6.62, 8.7], { nose: [0.75, 1] });
  k.box([2.3, 0.5, 1.5], [0, 6.95, 8.75], { paint: 'dark', nose: [0.75, 0.9], cut: 0.05 });
  lamp(k, [1.75, 0.13, 0.06], [0, 6.96, 7.98], { paint: 'vein' });
  k.box([2.6, 0.24, 1.9], [0, 7.28, 8.85], { paint: 'accent', nose: [0.72, 0.7] });
  k.drum([0, 0], [[7.3, 0.62, 0.62, 'dark'], [7.6, 0.62, 0.62, 'metal'], [7.7, 0.5, 0.5, 'dark']], { stand: [0, 9.1], seg: 14 });
  k.box([3.3, 0.4, 0.5], [0, 7.9, 9.1], { nose: [1, 0.7] }); // the rangefinder
  k.box([0.3, 0.5, 0.62], [1.6, 7.9, 9.06], { paint: 'dark' });
  k.rod([0, 6.9, 10.6], [0, 9.9, 10.96], 0.11, { r1: 0.04, seg: 6, paint: 'metal' }); // a mast on two legs
  k.rod([0, 6.9, 11.05], [0, 8.7, 10.82], 0.077, { r1: 0.044, seg: 5 });
  for (const [t, w] of [[0.35, 1.0], [0.62, 0.7]]) k.box([w * 2, 0.05, 0.07], [0, 6.9 + 3 * t, 10.6 + 0.36 * t], { paint: 'metal', cut: 0 });
  lamp(k, [0.1, 0.1, 0.1], [0, 9.93, 10.96]);
  for (const x of [-0.45, 0.45]) {
    k.rod([x, 5.4, 12.4], [x, 7.0, 12.9], 0.36, { r1: 0.3, seg: 10 });
    k.rod([x, 7.0, 12.9], [x, 7.01, 12.903], 0.24, { paint: 'soot' });
  }
}

/** A blade under it with a sail behind, for something below the line. */
function keel(k) {
  k.hull([[-8, 0.5, 0.3, 0.6, 0, -4.2], [-5, 0.9, 0.5, 1.0, 0, -4.3], [8, 0.95, 0.5, 1.1, 0, -4.4], [12, 0.5, 0.4, 0.6, 0, -4.1]], { section: 'belt', paint: 'dark' });
  for (let i = 0; i < 8; i++) k.box([0.16, 0.8, 0.34], [0.93, -4.5, -4 + (i * 11.6) / 7], { cut: 0 });
  k.fin([[0, -1.6], [1.9, 0.2], [1.9, 1.2], [0, 1.7]], 0.3, [0, -5.2, 5.4], -Math.PI / 2);
}

/** Four great bells in a square, a frame round them. */
function stern(k) {
  k.box([5.6, 5.2, 2.2], [0, -0.6, 17.4], { section: 'belt', nose: [1.04, 1.02], tail: [0.9, 0.9] });
  k.box([4.9, 4.5, 0.4], [0, -0.6, 18.5], { paint: 'dark', section: 'belt' });
  for (const z of [16.9, 17.7]) k.box([5.8, 0.6, 0.28], [0, -0.6, z], { paint: 'dark' });
  for (const y of [0.55, -1.75]) k.bell([1.25, y, 20], 0.98, 0.98, { still: true });
}

/** The lance: a barrel of four rails from the hull's heart out past the bow, coils round it. As it charges its coils light ring by ring, from the breech out, and its bore last. */
function lance(k, rig) {
  const Y = -0.3;
  k.box([4.4, 4.0, 1.6], [0, Y, -12.8], { section: 'belt', nose: [0.84, 0.84] });
  k.box([3.3, 3.2, 1.7], [0, Y, -14.0], { paint: 'dark', section: 'belt', nose: [0.84, 0.84] });
  for (const s of SIDES) k.box([0.8, 0.5, 5.4], [0, Y + s * 1.5, -16.4], { nose: [0.7, 0.5], cut: 0.12 });
  k.box([0.42, 0.7, 5.0], [1.5, Y, -16.2], { paint: 'patch', nose: [0.6, 0.6], cut: 0.1 });
  for (const y of [0.62, -0.62]) k.box([0.34, 0.34, 9.0], [0.62, Y + y, -17.2], { paint: 'metal', cut: 0.08 });
  for (let i = 0; i < 6; i++) {
    const z = -14.9 - i * 1.17, w = 1.14 - i * 0.045, paint = i % 2 ? 'body' : 'dark';
    for (const s of SIDES) k.box([w * 1.5, 0.34, 0.5], [0, Y + s * w, z], { paint, cut: 0.08 });
    k.box([0.34, w * 1.5, 0.5], [w, Y, z], { paint, cut: 0.08 });
    rig.act('core', { when: 'always', delay: i / 6 }, () => {
      for (const s of SIDES) lamp(k, [0.5, 0.1, 0.16], [0, Y + s * (w + 0.18), z]);
      lamp(k, [0.1, 0.5, 0.16], [w + 0.18, Y, z], { both: true });
    });
  }
  rig.act('core', { when: 'always', delay: 1 }, () => {
    k.rod([0, Y, -12.8], [0, Y, -21.0], 0.3, { seg: 12, paint: 'lamp' });
    k.rod([0, Y, -22.0], [0, Y, -22.13], 0.4, { seg: 16, paint: 'lamp' });
  });
  k.box([1.9, 1.9, 0.7], [0, Y, -21.7], { section: 'belt', nose: [0.8, 0.8] });
  k.rod([0, Y, -22.05], [0, Y, -22.1], 0.62, { seg: 16, paint: 'soot' });
}

/** One half of the prow on side `s`: a wedge of armour that shuts over the lance, about its mount. */
function cheek(k, s) {
  const at = kit(CHEEK), p = ([x, y, z]) => [s * (x - at[0]), y - at[1], z - at[2]], lean = s * -0.2;
  // Three plates one behind another, each lapping the next, with a return over the top and the bottom: together a ram.
  for (const [z0, z1, w0, w1, h0, h1, paint] of [[-23.6, -19.2, 0.62, 1.6, 0.95, 1.95, 'body'], [-19.7, -15.6, 1.5, 2.3, 1.85, 2.65, 'patch'], [-16.1, -11.5, 2.2, 2.95, 2.55, 3.35, 'body']]) {
    const mz = (z0 + z1) / 2, l = z1 - z0, yaw = s * Math.atan2(w1 - w0, l), mx = (w0 + w1) / 2;
    k.box([0.55, h1 * 1.2, l], p([mx + 0.1, 0.2, mz]), { paint, both: false, rot: [0, yaw, lean], nose: [0.9, h0 / h1], cut: 0.16 });
    k.box([0.5, h1 * 0.95, l * 0.98], p([mx - 0.22, -h1 * 0.72, mz]), { paint: 'patch', both: false, rot: [0, yaw, s * -0.62], nose: [0.9, h0 / h1], cut: 0.14 });
    k.box([mx * 1.1, 0.42, l * 0.98], p([mx * 0.52, (h0 + h1) * 0.36 + 0.16, mz]), { both: false, rot: [-Math.atan2((h1 - h0) * 0.7, l), yaw * 0.5, s * -0.3], nose: [w0 / w1, 0.9], cut: 0.12 });
    for (const d of [-0.32, 0, 0.32]) k.box([0.16, 0.14, 0.5], p([mx + 0.36 + d * (w1 - w0), 0.55 * h1 * 0.6, mz + d * l]), { paint: 'dark', both: false, rot: [0, yaw, lean], cut: 0 });
    k.box([0.12, 0.12, l * 0.72], p([mx + 0.4, -0.05, mz]), { paint: 'dark', both: false, rot: [0, yaw, lean], cut: 0 });
  }
  for (const d of [0, 0.62]) k.box([0.12, 1.7 + d * 0.3, 0.26], p([1.42 + d * 0.22 + 0.36, 0.1, -20.4 + d]), { paint: 'accent', both: false, rot: [0.35, s * 0.22, lean], cut: 0 });
  lamp(k, [0.08, 0.1, 0.5], p([2.95, -0.3, -13.6]), { paint: 'vein' });
}

/** One slab of flank armour on side `s`, about its mount: overlapping sloped plates on a frame, their ends raked. */
function slab(k, s, number, vent) {
  const L = SLAB_LONG / UNIT, lean = s * -0.16, n = 3, l = L / n, put = (size, p, o) => k.box(size, p, { both: false, rot: [0, 0, lean], ...o });
  put([0.4, 3.3, L - 0.3], [0, 0, 0], { paint: 'patch', cut: 0 });
  for (let i = 0; i < n; i++) {
    const z = -L / 2 + (i + 0.5) * l;
    put([0.3, 1.5, l + 0.12], [s * (0.42 + 0.05 * (i % 2)), 0.86, z - 0.1], { nose: [0.8, 0.86], cut: 0.12 });
    put([0.3, 1.7, l - 0.05], [s * (0.2 + 0.06 * ((i + 1) % 2)), -0.8 - 0.14 * (i % 2), z + 0.12], { paint: 'patch', tail: [0.8, 0.84], cut: 0.12 });
    put([0.1, 0.14, l * 0.6], [s * 0.44, 0.02, z], { paint: 'dark', cut: 0 });
    for (const [x, y] of [[0.76, 1.36], [0.34, -1.4]]) for (const d of [-0.3, 0.3]) if (!(number && i === 1 && y > 0)) put([0.1, 0.12, 0.12], [s * x, y, z + d * l], { paint: 'metal', rot: null, cut: 0 }); // (none across the number)
  }
  if (number) NUMBER.forEach((strokes, n) => {
    for (const [from, to] of strokes) {
      const up = (to[1] - from[1]) * 0.48, along = -s * (to[0] - from[0]) * 0.26, y = (from[1] + to[1]) * 0.24;
      const z = -l * 0.02 - s * ((n - 0.5) * 0.85 + (from[0] + to[0]) * 0.13) - 0.1;
      // Turned in the plate first, then leant with it (the kit's turns go z first, so both are said as one).
      const turn = new Euler().setFromRotationMatrix(new Matrix4().makeRotationZ(lean).multiply(new Matrix4().makeRotationX(Math.atan2(along, up))));
      put([0.08, Math.hypot(up, along) + 0.12, 0.16], [s * (0.65 + 0.159 * y), 0.86 + y, z], { paint: 'mark', rot: [turn.x, turn.y, turn.z], cut: 0 });
    }
  });
  if (vent) for (const y of [-0.14, 0.14]) put([0.06, 0.12, 0.7], [s * (0.6 + 0.159 * y), 0.86 + y, 2.1], { paint: 'soot', cut: 0 }); // a louvre its exhaust streams from
  for (const d of [0, 0.42]) put([0.1, 0.9, 0.2], [s * 0.63, 0.8, L * 0.36 + d], { paint: 'accent', rot: [0.5, 0, lean], cut: 0 }); // two bars of paint at its aft end
  for (const y of [1.5, -1.5]) for (const z of [-L * 0.36, L * 0.36]) put([0.8, 0.34, 0.34], [s * -0.45, y, z], { paint: 'dark', rot: null, cut: 0 });
}

/**
 * Great gun `name` on its ring at `at`: a long low house, and three barrels, each in its own sleeve, through a mantlet that
 * rises and falls with them. Aimed as fittings.js twinGun is; lamps along its house light with its dial. Gone, the ring is left, torn.
 */
function greatGun(k, rig, name, at) {
  const y = GUN.high / UNIT, hinge = -GUN.trunnion / UNIT, mouth = -GUN.long / UNIT;
  k.place(at, 1, () => {
    rig.act(name, {}, () => k.move([0, 0, 0], ({ fittings }) => ({ turn: [0, fittings[name].yaw, 0] }), () => {
      const H = k.hull([[-1.75, 0.95, 0.22, 0.3, 0, 0.62], [-1.0, 1.42, 0.62, 0.45, 0, 0.62], [0.9, 1.5, 0.78, 0.45, 0, 0.62], [1.75, 1.05, 0.55, 0.42, 0, 0.62]], { section: 'belt', ends: ['dark', 'dark'] });
      k.plate(H, [-0.95, 0.85], [0.08, 0.96], { rise: 0.09, both: true, paint: 'patch' });
      k.box([0.24, 0.05, 1.7], [0.95, 1.36, -0.05], { paint: 'accent', rot: [0.05, 0, -0.3], cut: 0 });
      k.plate(H, [-0.9, 0.95], [2.04, 2.94], { rise: 0.1, both: true });
      k.box([3.5, 0.26, 0.36], [0, 1.02, 1.0], { paint: 'dark' }); // its own rangefinder, out both sides
      lamp(k, [0.05, 0.16, 0.5], [1.55, 0.86, -0.1], { both: true });
      lamp(k, [1.5, 0.12, 0.08], [0, 1.12, -1.16]);
      k.drum([0, 0], [[-0.7, 1.24, 1.24, 'dark'], [0.24, 1.24, 1.24, 'dark']], { stand: [0, 0], seg: 18 });
      k.move([0, y, hinge], ({ fittings }) => ({ turn: [fittings[name].pitch, 0, 0], slide: [0, 0, 0.5 * fittings[name].kick] }), () => {
        k.box([2.1, 0.6, 0.6], [0, y, hinge - 0.3], { paint: 'dark' });
        for (const x of [-1, 0, 1].map((i) => (i * GUN.abreast) / UNIT)) {
          k.rod([x, y, hinge - 0.4], [x, y, -2.5], 0.29, { r1: 0.25, seg: 10 });
          k.rod([x, y, -2.5], [x, y, mouth + 0.45], 0.17, { r1: 0.15, seg: 10, paint: 'metal' });
          k.rod([x, y, mouth + 0.5], [x, y, mouth], 0.24, { seg: 10 });
          k.rod([x, y, mouth + 0.01], [x, y, mouth - 0.01], 0.15, { paint: 'lamp' });
        }
      });
    }));
    rig.act(name, { when: 'gone' }, () => {
      const f = face([0, 0, 0], [1, 0, 0], [0, 0, -1]), salt = at[0] + at[2];
      torn(k, f, { L: 2.2, H: 2.2, D: 0.35, salt });
      f.box(k, [-1.0, 0.4], [-0.9, 0.5], [0, 0.5], 'dark', { top: 0.3, turn: 0.5 + salt });
      f.box(k, [0.1, 1.0], [-0.2, 0.9], [0.1, 0.8], 'body', { top: 0.25, turn: 1.1 + salt, tilt: 0.4 });
    });
  });
}

/** What shows where it breaks at `z`: the frames either side of the cut, their rooms dark, beams and pipes torn off short. */
function bulkheads(k, z, n) {
  for (const d of SIDES) {
    const at = (t) => z - d * (0.25 - t);
    k.box([5.7, 5.0, 0.16], [0, -0.95, at(0)], { paint: 'soot', section: 'belt' });
    k.box([3.4, 1.9, 0.16], [0, 2.2, at(0)], { paint: 'soot', section: 'belt' });
    for (const y of [-2.6, -1.3, 0, 1.2, 2.3]) k.box([y > 1 ? 3.3 : 5.4, 0.16, 0.5], [0, y, at(0.1)], { paint: 'dark', cut: 0 });
    for (const x of [0.9, 1.9]) k.box([0.14, 4.8, 0.4], [x, -0.9, at(0.05)], { paint: 'dark', cut: 0 });
    for (let i = 0; i < 16; i++) {
      const [x, y] = [(hash(i, n + d) - 0.5) * 5, -3 + 5.6 * hash(i, n + d + 4)], long = 0.4 + 1.5 * hash(i, n + d + 8), bent = (hash(i, n + d + 12) - 0.5) * 0.9;
      k.rod([x, y, at(0)], [x + bent, y + bent * 0.6, at(long)], 0.06 + 0.1 * hash(i, 3), { seg: 5, paint: i % 3 ? 'metal' : 'dark' });
    }
    for (let i = 0; i < 6; i++) { // the ends of its deck and its flanks, peeled
      const [x, y, w, h] = [[4.2, 1.5, 1.2, 0.3], [2.9, -0.4, 0.3, 1.4], [2.7, -2.4, 0.3, 1.0]][i % 3];
      k.box([w, h, 0.9 + hash(i, 21)], [(i < 3 ? 1 : -1) * x, y, at(0.3)], { paint: i % 2 ? 'body' : 'patch', both: false, rot: [d * (hash(i, 22) - 0.5), (hash(i, 23) - 0.5) * 0.8, 0], cut: 0 });
    }
  }
}

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const LOOK = { // one warm grey steel; only its stripe and its engines are its holder's
  paints: { body: 0x7d7b77, accent: 0x9c7a28, patch: 0x585857, dark: 0x2a2b2e, metal: 0x8c8a86, glass: 0x0a0d10, soot: 0x07080a, fire: 0xffc860, lamp: 0xffd9a0, flesh: 0x888888, vein: 0xffc880, mark: 0xdde1e6 },
  fill: 0.17, window: 0.9, lamp: 1.6, flame: { color: 0xffc860, long: 34, radius: 150, burn: 0.5 }, worn: 1,
};
/** Its holder's own over those, by the side that flies it: a rogue's are as built. */
export const DREADNOUGHT_PAINTS = freeze({ compact: { accent: 0x2f6db5, fire: 0x9fd8ff }, hegemony: { accent: 0x94683a, fire: 0xffb050 } });
/** Its designs by form (1 to 3), as ARSENAL is one; `cuts`, where it breaks. */
export const DREADNOUGHTS = freeze([null, 1, 2, 3].map((fit) => fit && {
  id: 'dreadnought', name: 'Dreadnought', unit: UNIT, length: 425, fittings: fittingsOf(fit), scars: SCARS, cuts: CUTS, soot: sootOf(FITS[fit].guns), draw: (k, rig) => draw(k, rig, fit), look: LOOK,
}));

const ROLE = { gun: 'broadside', slab: 'slab', rack: 'rack', turret: 'turret', core: 'core' }; // the role of the part mounted at each kind of fitting
const RADIUS = { gun: GUN.radius, slab: 24, rack: 13, turret: TWIN.radius, core: 14 };
/** What it is planned from in form `fit`, for shipplan.js to finish: its mounts one to each fitting the sim has a part at, in their order; its tubes over its racks; `warship` its form, which the picture draws. */
export function dreadnoughtPlan(fit) {
  const guns = RACKS.map(([x, y, z]) => [x, y + 3, z]);
  const mounts = DREADNOUGHTS[fit].fittings.filter((f) => f.kind in ROLE).map((f) => ({
    kind: ROLE[f.kind], variant: 'warship', pos: f.kind === 'gun' ? [f.at[0], f.at[1] + GUN.rise, f.at[2]] : [...f.at], normal: [...f.normal], size: RADIUS[f.kind] / REACHES,
    ...(f.kind === 'gun' && { cone: GUN.cone }), ...(f.order !== undefined && { order: f.order }),
  }));
  return {
    design: 'dreadnought', reach: REACHES, warship: fit, mounts, guns, emitter: EMITTER,
    parts: [...BODY, ...SHUT].map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])),
    boxes: [...BODY, ...SHUT], bared: [...BODY, ...BARE], breaks: BREAKS,
    pivots: [{ at: guns[1], face: UP, up: [0, 0, 1], guns: guns.map((_, i) => i), yaw: [0, 0], pitch: [0, 0], rate: [0, 0], kick: 0 }], // straight up out of its racks
    thrusters: SIDES.flatMap((s) => JETS.along.flatMap((z) => SIDES.map((up) => ({ at: [s * JETS.x, JETS.y + (up * HOUSING[1]) / 2, z], dir: [0, up, 0], size: JETS.size, slim: JETS.slim, axis: 2 })))),
    engines: SIDES.flatMap((s) => [5.5, -17.5].map((y) => [s * 12.5, y, 200, 9.8])),
  };
}
