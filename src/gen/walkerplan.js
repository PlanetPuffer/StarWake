// The great walkers, the planets' mini-bosses (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1): the
// siege gun, the keep and the gantry, as data the sim and the picture both read. Nothing here draws or moves:
// gen/walkergait.js stands one on the ground, gen/shipkit/walkers.js draws it, render/walker.js puts the two together.
//
// Lengths are the world's, in the body's own frame: forward -z, up +y, its middle `stand` over its feet.
import { Quaternion, Vector3 } from 'three';

const DEG = Math.PI / 180;
/** Places `r` out in pairs, each pair one of `angles` (degrees round from straight ahead), the right one first. */
const pairs = (angles, r, y = 0) => angles.flatMap((d) => [1, -1].map((s) => [s * Math.sin(d * DEG) * r, y, -Math.cos(d * DEG) * r]));
const ringOf = (n, r, y, off = 0) => Array.from({ length: n }, (_, i) => { const a = off + (i / n) * 2 * Math.PI; return [Math.sin(a) * r, y, -Math.cos(a) * r]; });
const box = (center, half, yaw = 0) => ({ type: 'box', center, half, yaw });
/** A cylinder standing on end. */
const drum = (center, radius, half) => ({ type: 'cylinder', center, radius, half, upright: true });

const KNEE_HULL = 160, CORE_HULL = 720, GUN_HULL = 60;
export const KNEES_TO_OPEN = 3; // this many knees gone, and the house over its core falls open

/**
 * What each is:
 * - `legs`: `hips` where they hang, `feet` where each foot stands ([x, z]), `thigh` and `shin` how long, `strut` how far the
 *   shin's ankle strut may run out or in, `sole` the ankle over the ground, `reach` a foot's toes, `bulk` the drawing's,
 *   `tight` how far a knee folds (radians: the drawing was checked to 2.5).
 * - `gait`: `stride` a foot's step, `swing` the share of it that foot is in the air, `order` when each goes, `lift` how high, `rise` how fast the body rides up where the ground does.
 * - `stand` the body's middle over its feet; `low` on its knees; `wreck` dead; `belly` how far under its middle it reaches,
 *   `girth` how far out, `crest` how far over it a tower's crown goes as drawn, `long` how far along x a bridge does; `fall` how it lies dead (radians). `slope`: the steepest ground it walks on (degrees), `rides` how
 *   much higher than it stands it may have to ride on its beat, for the ground under a hip (walkergait.js); `ways` how many ways round, over half a turn, its ground is tried: its feet are no ring, and stand elsewhere as it turns.
 * - `guns`: `at` the pivot, `mouths` from there with the gun level and ahead, `rest` the way it looks at rest, `arc` how far
 *   either side of that it turns, `dip` and `lift` how far down and up (radians). `dial`: the name render/walker.js moves it by.
 *   `hull`: it can be shot out, `size` round. `rail`: how far either way it slides along x. `under`: it hangs under its own bridge, and lifts no more than that along it (`liftOf`).
 * - `turns` how fast it turns on you, standing and on its knees (degrees a second); `far` the gun it fires over the horizon at its work.
 * - `core` what is hit once `KNEES_TO_OPEN` are gone; `body` its solids.
 */
export const WALKERS = deepFreeze({
  siege: {
    id: 'siege', name: 'Siege gun', side: 'hegemony',
    turns: [20, 9], far: 'gun', stand: 78, low: 27, wreck: 13, belly: 9, girth: 42, slope: 20, rides: 20, fall: { pitch: -0.13, roll: 0.16 },
    legs: { hips: pairs([42, 98, 154], 45, 5), feet: pairs([36, 96, 156], 92).map(([x, , z]) => [x, z]), thigh: 56, shin: 106, strut: 6, sole: 8, reach: 21, bulk: 1.15, knee: 11, tight: 2.3 },
    gait: { stride: 44, swing: 0.27, order: [0, 0.5, 0.34, 0.84, 0.67, 0.17], lift: 15, rise: 14 },
    guns: [
      { name: 'gun', kind: 'great', at: [0, 1, -14], mouths: [[0, 0, -157]], rest: 0, arc: 0.24, dip: 0.2, lift: 0.5 },
      ...pairs([41, 118], 46, 10.5).map((at, i) => ({ name: `turret-${i + 1}`, kind: 'turret', at, mouths: [[-2.7, 4.6, -26], [2.7, 4.6, -26]], rest: (i % 2 ? 1 : -1) * (i < 2 ? 0.55 : 1.75), arc: 1.7, dip: 0.3, lift: 1.25 })),
    ],
    hatches: [[24, 9.5, 36], [-24, 9.5, 36]],
    core: { at: [0, 19, 41], radius: 15 },
    body: [
      ...Array.from({ length: 10 }, (_, i) => { const a = (38 + (i + 0.5) * 28.4) * DEG; return box([Math.sin(a) * 43, 0, -Math.cos(a) * 43], [9.5, 7, 12], -a); }),
      box([0, 9, 42], [17, 13, 24]), box([15, 0, -2], [6, 9, 27]), box([-15, 0, -2], [6, 9, 27]),
    ],
    barrel: { gun: 'gun', from: 32, to: -156, radius: 9 },
  },
  keep: {
    id: 'keep', name: 'Keep', side: 'rogue',
    turns: [4, 3], far: 'flak', stand: 64, low: 31, wreck: 17, belly: 20, crest: 137, girth: 36, slope: 18, rides: 8, fall: { pitch: 0.12, roll: 0.6 },
    legs: { hips: ringOf(5, 33, 0, 0.3), feet: ringOf(5, 76, 0, 0.3).map(([x, , z]) => [x, z]), thigh: 68, shin: 88, strut: 6, sole: 10.5, reach: 24, bulk: 1.55, knee: 14, tight: 2.35 },
    gait: { stride: 36, swing: 0.2, order: [0, 0.4, 0.8, 0.2, 0.6], lift: 13, rise: 22 },
    guns: [
      ...ringOf(5, 44, 19, 0.3 + Math.PI / 5).map((at, i) => { const rest = -(0.3 + ((i + 0.5) / 5) * 2 * Math.PI); return { name: `turret-${i + 1}`, kind: 'turret', at, mouths: [[-4.3, 7.3, -40], [4.3, 7.3, -40]], rest: Math.atan2(Math.sin(rest), Math.cos(rest)), arc: 1.3, dip: 0.3, lift: 1.3, hull: GUN_HULL, size: 13 }; }),
      { name: 'flak', kind: 'flak', at: [0, 63, 0], mouths: [[-29.9, 0, -31], [-25.1, 0, -31], [25.1, 0, -31], [29.9, 0, -31]], rest: 0, arc: Math.PI, dip: 0.1, lift: 1.3 },
    ],
    missiles: Array.from({ length: 5 }, (_, i) => { const a = 0.3 + (i / 5) * 2 * Math.PI; return [Math.sin(a) * 15.5, 101, -Math.cos(a) * 15.5]; }),
    hatches: [1, 3].map((leg) => ringOf(5, 31, 21, 0.3)[leg]), // over two of its legs, between its guns
    core: { at: [0, 98, 0], radius: 15 },
    body: [drum([0, 1, 0], 40, 19), drum([0, 37, 0], 29, 18), drum([0, 62, 0], 32, 9), drum([0, 80, 0], 24, 10), ...ringOf(5, 44, 8, 0.3 + Math.PI / 5).map((at, i) => box(at, [12, 7, 13], -(0.3 + ((i + 0.5) / 5) * 2 * Math.PI)))],
  },
  gantry: {
    id: 'gantry', name: 'Gantry', side: 'compact',
    turns: [24, 12], far: 'beam', stand: 116, low: 58, wreck: 17, belly: 14, long: 84, girth: 56, slope: 15, rides: 10, ways: 8, fall: { pitch: 0.05, roll: -0.2 },
    legs: { hips: [[64, -4, -16], [-64, -4, -16], [64, -4, 16], [-64, -4, 16]], feet: [[86, -50], [-86, -50], [86, 50], [-86, 50]], thigh: 60, shin: 102, strut: 6, sole: 8, reach: 19, bulk: 1.15, knee: 11, tight: 2.3 },
    gait: { stride: 38, swing: 0.22, order: [0, 0.5, 0.75, 0.25], lift: 14, rise: 22 },
    guns: [
      { name: 'beam', kind: 'beam', at: [0, -40, 0], mouths: [[0, 0, -76]], rest: 0, arc: Math.PI, dip: 0.5, lift: 0.8, under: 0.1, rail: 30, hull: GUN_HULL, size: 14 },
      ...[1, -1].map((s, i) => ({ name: `turret-${i + 1}`, kind: 'turret', at: [s * 63, 21, 0], mouths: [[-2.9, 5, -28], [2.9, 5, -28]], rest: -s * 0.6, arc: Math.PI, dip: 0.25, lift: 1.3, hull: GUN_HULL, size: 13 })),
    ],
    rockets: Array.from({ length: 10 }, (_, i) => [(i % 5) * 7.6 - 15.2, i < 5 ? 5.2 : -1.8, -15]),
    curtain: { from: -39, to: 39, y: -11 },
    hatches: [[27, 14, -3], [-27, 14, -3]],
    core: { at: [0, 17, 0], radius: 13 },
    body: [box([0, 0, 0], [40, 13, 12]), box([62, 1, 0], [22, 13, 17]), box([-62, 1, 0], [22, 13, 17])],
  },
});
function deepFreeze(o) { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; }

/** How far `gun` dips, looking `yaw`: one under its bridge less to the sides, where its legs are. */
export const dipOf = (gun, yaw) => (gun.under === undefined ? gun.dip : gun.dip * (0.55 + 0.45 * Math.cos(yaw) ** 2));
/** How far it lifts. */
export const liftOf = (gun, yaw) => (gun.under === undefined ? gun.lift : gun.under + (gun.lift - gun.under) * Math.cos(yaw) ** 2);

/** Whose is which: each side's own in half its meetings, the other two a quarter each. */
export const OWN_WALKER = Object.freeze(Object.fromEntries(Object.values(WALKERS).map((w) => [w.side, w.id])));

const UP = new Vector3(0, 1, 0), TIPPED = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2); // a cylinder's length is its z
/** How thick a leg's two bones are to a shot and to a ship, by its `bulk`, the great knee between them as its `knee` says. */
export const legRadii = ({ bulk }) => ({ thigh: 5.6 * bulk, shin: 6.4 * bulk });

/**
 * What the sim starts walker `id` from: `radius` a ball about its middle that holds all of it standing, the barrel left
 * out; `targets` ({ name, role, leg, gun, hull, radius, at }), a knee's `at` null, its place its leg's `knee` as walkergait.js stands it, the core's and a gun's (`gun` its place in `guns`) in the
 * body's frame; `solids` the body's, as sim/solids.js makeSolid reads them; `legs` the radii of a leg's two bones, solid from
 * hip to knee and from knee to ankle; `barrel`, on the siege gun, a cylinder that lies along gun 0 from its pivot.
 */
export function planWalker(id) {
  const w = WALKERS[id];
  return {
    walker: id, name: w.name, radius: Math.hypot(w.stand, Math.max(...w.legs.feet.map((f) => Math.hypot(...f)))) + w.legs.reach,
    targets: [
      ...w.legs.hips.map((_, leg) => ({ name: `knee-${leg + 1}`, role: 'walkerknee', leg, gun: null, hull: KNEE_HULL, radius: w.legs.knee, at: null })),
      ...w.guns.flatMap((g, gun) => (g.hull ? [{ name: g.name, role: 'walkergun', leg: null, gun, hull: g.hull, radius: g.size, at: [g.at[0], g.at[1] + 5, g.at[2]] }] : [])),
      { name: 'core', role: 'walkercore', leg: null, gun: null, hull: CORE_HULL, radius: w.core.radius, at: w.core.at },
    ],
    solids: w.body.map(({ yaw, upright, ...s }) => ({ ...s, turn: upright ? TIPPED.clone() : yaw ? new Quaternion().setFromAxisAngle(UP, yaw) : null })),
    legs: legRadii(w.legs), barrel: w.barrel ?? null, guns: w.guns,
  };
}

/** The two legs of walker `w` (one of WALKERS) that its gun `i` stands between, `run` along its rail if it is on one: those that go with it when it is shot out. */
export function legsBeside(w, i, run = 0) {
  const { at, rail = 0 } = w.guns[i], along = at[0] + (run || 0.01) * rail; // (in the very middle of its rail: still both of one end)
  return w.legs.hips.map(([x, , z], leg) => [Math.hypot(x - along, z - at[2]), leg]).sort((a, b) => a[0] - b[0]).slice(0, 2).map(([, leg]) => leg);
}
