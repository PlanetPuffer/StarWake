// The Carrier (docs/superpowers/specs/2026-12-24-warship-bosses-design.md, §5): a slim armoured hull under a flight
// deck on posts, two catapults in a forked bow, guns in tubs along the deck's edges, a stepped island aft to starboard,
// a bay in a sponson on each quarter and a bank of engines. It flies in three forms, each with more fitted (§3); a place
// with nothing fitted shows. `CARRIERS` are their designs, as render/warship.js builds them, and what the sim flies is
// planned from the same places (`carrierPlan`): in the world's units, in its own frame, forward -z. `draw(k, rig)` draws
// one, in the ship kit's units, a section at a time.
import { Quaternion, Vector3 } from 'three';
import { part } from '../parts.js';
import { armour, clutter, face, hash, torn, windows } from './fittings.js';
import { DECK_GUN, BAY, BRIDGE_ROUND } from './parts.js';

export const UNIT = 10; // the world's units to one of the kit's
const DECK = 2.1;       // the flight deck's top (kit units)
const SIDES = [1, -1], UP = [0, 1, 0], NOSE = [0, 0, -1], DEG = Math.PI / 180;

/** Its deck guns' rings, in the order they are fitted. */
const GUNS = [[-48, 21, -20], [50, 21, -20], [-48, 21, 90], [47, 21, 152], [48, 21, -95], [-46, 21, -95], [-46, 21, 152], [-48, 21, 38]];
/** Its bays' mouths, the two fitted first aft. */
const BAYS = [[43, -6, 62], [-43, -6, 62], [43, -6, -62], [-43, -6, -62]];
/** Its hull's flak guns: where each turns, and the way out of the hull it stands. */
const FLAK = [[34, -3, 176, 0.75, 0.66], [-34, -3, 176, -0.75, 0.66], [26, -30, -138, 0.6, -0.8], [-26, -30, -138, -0.6, -0.8]];
/** Its reserve's hatches in its belly. */
const HATCHES = [[17, -38, -20], [-17, -38, -20], [17, -38, 50], [-17, -38, 50]];
/** Its flare tubes, along each flank between the bays. */
const FLARES = [-21, -7, 7, 21];
/** The bridge: the middle of its band of glass. */
export const BRIDGE = Object.freeze([41, 56, 56]);
/** The size of its own fighters, on the deck and off it (a ship's radius, the world's units): twice a dart met alone, to be seen on a deck 420 long. */
const CRAFT = 4.5;
/** Where its fighters stand on the deck (x, y, z, and the way each is turned), the two lifts that bring up more, the catapults' starts, and how far forward a throw goes. */
// The first on the forward lift; the rest in two lines on the open deck ahead of it, where nothing hides them, nose to the bow.
export const DECK_SPOTS = Object.freeze([[12, 22.4, -33, 0], [29, 22.2, -29, 0], [3, 22.2, -52, 0], [29, 22.2, -52, 0], [3, 22.2, -74, 0], [29, 22.2, -74, 0], [3, 22.2, -96, 0], [29, 22.2, -96, 0]]);
const LIFTS = [[12, 22.4, -33], [12, 22.4, 14]];
const CATAPULTS = [[21, 22.2, -110], [-21, 22.2, -110]];
/** Where it breaks in three as it dies: these far along it. */
export const CUTS = Object.freeze([-92, 62]);
/** What is fitted in each form: how many deck guns, and how many bays; the rest are lidded or plated over. */
export const FITS = Object.freeze([null, { guns: 4, bays: 2 }, { guns: 6, bays: 4 }, { guns: 8, bays: 4 }]);

const FLAK_LONG = 19; // a flak gun's muzzle from where it turns
const REACHES = 222;  // as far as it does from its middle, to its engines' lips and the tips of its bow

// Its hull as the sim has it: boxes, [x, y, z] and half as wide, tall and long. The fore deck is apart, as it goes.
const HULL = [
  [0, -7, -178, 11, 11, 26], [0, -11, -126, 23, 18, 26], [0, -13, 24, 30, 24, 126], [0, -9, 169, 31, 19, 19], // bow to stern
  [0, 9, 8, 23, 9, 148], // the gallery under the deck
  [0, 19.5, 40, 45, 2, 144], [50, 19.5, 79, 6, 2, 45], // the flight deck, and its bulge by the island
  [41, 31, 78, 11, 11, 42], [41, 43, 72, 10, 8, 25], [41, 55, 60, 14, 8, 15], // the island: its foot, its house, its bridge
  [0, -45, -62, 10, 12, 32], [0, -39, 15, 8, 5, 115], // the tower under its bow, and its keel
  [36, -6, 62, 6, 13, 32], [-36, -6, 62, 6, 13, 32], [36, -6, -62, 6, 13, 32], [-36, -6, -62, 6, 13, 32], // the bays' sponsons
];
const FORE = [[0, 19.5, -158, 39, 2, 54]]; // the fore deck, its catapults on it
const TUBS = GUNS.map(([x, , z]) => [x, 13, z, 11, 8, 11]); // the gun tubs, all aft of where the fore deck tears off
const BODY = [...HULL, ...FORE, ...TUBS];
const BARED = [...HULL, ...TUBS]; // once the fore deck has gone
// The pieces it falls into, bow first (sim/breakup.js): each its middle, and the spheres that stand for it.
const BREAKS = [
  { center: [0, -6, -145], spheres: [[0, -6, -180, 14], [0, -10, -145, 24], [0, -12, -112, 28]] },
  { center: [0, -4, -15], spheres: [[0, -8, -62, 34], [0, -8, -12, 34], [0, -8, 34, 34]] },
  { center: [8, 4, 135], spheres: [[0, -8, 90, 32], [0, -8, 134, 32], [0, -8, 176, 30], [41, 40, 70, 16]] },
];

const side = (x) => (x > 0 ? 'r' : 'l');
const burns = (at, out, r, long, smoke = 0) => ({ at, out, r, long, smoke });
const kit = (p) => p.map((v) => v / UNIT);

/** Its fittings in form `fit`: first what the sim mounts parts on, in the order of its mounts (kinds turret, bay and bridge), then what else of it works, and the places it breaks at. */
function fittingsOf(fit) {
  const { guns, bays } = FITS[fit];
  return [
    ...GUNS.slice(0, guns).map((at, i) => ({ name: `gun-${i + 1}`, kind: 'turret', at, normal: UP, size: [28, 28], wound: burns(at, UP, 9, 13, i % 3 ? 0 : 130) })),
    ...BAYS.slice(0, bays).map((at, i) => ({ name: `bay-${i + 1}`, kind: 'bay', at, normal: [Math.sign(at[0]), 0, 0], size: [46, 22], wound: burns([at[0] + Math.sign(at[0]) * 4, at[1], at[2] + 8], [Math.sign(at[0]), 0, 0], 17, 20, 260) })),
    { name: 'bridge', kind: 'bridge', at: [...BRIDGE], normal: NOSE, size: [26, 8], wound: null },
    ...FLAK.map(([x, y, z, ox, oy], i) => ({ name: `flak-${i + 1}`, kind: 'flak', at: [x, y, z], normal: [ox, oy, 0], size: [16, 16], wound: null })),
    { name: 'foredeck', kind: 'prow', at: [0, 16, -152], normal: UP, size: [80, 120], wound: burns([0, 16, -96], [0, 0.5, -0.87], 24, 26, 240) },
    { name: 'strike', kind: 'strike', at: [0, 21, -140], normal: UP, size: [50, 140], wound: null },
    { name: 'reserve', kind: 'reserve', at: [0, -39, 15], normal: [0, -1, 0], size: [44, 90], wound: null },
    ...CUTS.map((z, i) => ({ name: `break-${i + 1}`, kind: 'break', at: [0, -6, z], normal: UP, size: [90, 60], wound: burns([0, -4, z], UP, 34, 52, 300) })),
  ];
}
/** Where the hull itself opens as it is worn down, right and left: its flank, its stern, its island. */
const SCARS = Object.entries({ belt: [[30, -16, -20], [1, -0.2, 0], 12, 18, 180], stern: [[31, -6, 160], [1, 0, 0], 14, 22, 240], island: [[48, 36, 96], [1, 0.2, 0], 9, 13] })
  .flatMap(([name, [at, out, r, long, smoke]]) => SIDES.map((s) => ({ name: s > 0 ? name : `${name}-left`, wound: burns([s * at[0], at[1], at[2]], [s * out[0], out[1], out[2]], r, long, smoke) })));

/** Where it is blackened and where it is worn by hands (render/worn.js), on its right side, with guns on the rings `guns` and `bays` bays; its engines' fans are their own. */
const sootOf = ({ guns, bays }) => [
  ...GUNS.slice(0, guns).filter(([x]) => x > 0).flatMap(([x, y, z]) => [
    { at: [x, y + 6, z - 2.7 * DECK_GUN.unit], r: 7, along: [0, 0, 1], long: 18, dark: 0.95, gun: true },
    { at: [x + 11, 17, z], r: 9, along: [-0.05, -1, 0.2], long: 28, dark: 0.9 }, // its blast, down the deck's edge
  ]),
  ...BAYS.slice(0, bays).filter(([x]) => x > 0).flatMap(([x, y, z]) => [
    { at: [x + 3, y - 9, z], r: 12, along: [0, -1, 0.3], long: 26, dark: 0.85 }, // spilled under its mouth
    { at: [x + 3, y - 10, z - 14], r: 8, scuff: 1 },
  ]),
  ...FLAK.filter(([x]) => x > 0).map(([x, y, z, ox, oy]) => ({ at: [x + ox * FLAK_LONG, y + oy * FLAK_LONG, z], r: 6, along: [-ox, -oy, 0.6], long: 18, dark: 0.9 })),
  ...[-170, -135].map((z) => ({ at: [5, 21, z], r: 14, along: [0, 0, 1], long: 46, dark: 0.8 })), // the catapults' wake
  ...[-60, 20, 100].map((z) => ({ at: [12, 21, z], r: 10, scuff: 1 })), // where they land and are turned round
  { at: [34, -8, 176], r: 12, along: [0, 0, 1], long: 34, dark: 0.9 }, // ahead of the engines
  { at: [32, -18, -20], r: 10, along: [0, -0.1, 1], long: 40, dark: 0.8 },
  { at: [46, 48, 82], r: 6, along: [0, -0.2, 1], long: 24, dark: 0.85 }, // the island's louvres
];

// ---------- its drawing (lengths from here on are the kit's) ----------

/** A lamp let into a floor or a wall. */
const lamp = (k, size, p, { both = false, paint = 'lamp' } = {}) => k.box(size, p, { paint, both, cut: 0 });
/** A box on the middle line or off it, one side only. */
const one = (k, size, p, o = {}) => k.box(size, p, { both: false, ...o });
/** A run of `n` posts from `a` to `b`, each `size`. */
function posts(k, a, b, n, size, { paint = 'metal', both = true } = {}) {
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; k.box(size, [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * t), { paint, both, cut: 0 }); }
}
/** A lattice mast on [x, y, z], `h` tall, with `arms` of crossbar and a tip light. */
function mast(k, [x, y, z], h, { r = 0.07, arms = [[0.55, 0.9], [0.8, 0.55]], rake = 0.12 } = {}) {
  k.rod([x, y, z], [x, y + h, z + h * rake], r, { r1: r * 0.35, seg: 6, paint: 'metal' });
  k.rod([x, y, z + 0.45], [x, y + h * 0.6, z + h * rake * 0.6], r * 0.7, { r1: r * 0.4, seg: 5, paint: 'dark' });
  for (const [t, w] of arms) {
    one(k, [w * 2, 0.05, 0.07], [x, y + h * t, z + h * rake * t], { paint: 'metal', cut: 0 });
    for (const s of SIDES) k.rod([x + s * w, y + h * t, z + h * rake * t], [x + s * w, y + h * t + 0.28, z + h * rake * t], 0.018, { seg: 4, paint: 'metal' });
  }
  lamp(k, [0.09, 0.09, 0.09], [x, y + h + 0.03, z + h * rake]);
}
/** A dish on a post, `r` across its half, looking `yaw` and `pitch`. */
function dish(k, [x, y, z], r, { yaw = 0, pitch = 0.5 } = {}) {
  const c = Math.cos(yaw), n = Math.sin(yaw), at = ([a, b, d]) => {
    const [b1, d1] = [b * Math.cos(pitch) - d * Math.sin(pitch), b * Math.sin(pitch) + d * Math.cos(pitch)];
    return [x + a * c + d1 * n, y + b1 + r * 0.75, z - a * n + d1 * c];
  };
  k.rod([x, y, z], [x, y + r * 0.8, z], r * 0.14, { seg: 6, paint: 'metal' });
  k.rod(at([0, 0, 0]), at([0, 0, -r * 0.4]), r * 0.35, { r1: r, seg: 16, paint: 'body' });
  k.rod(at([0, 0, -r * 0.4]), at([0, 0, -r * 0.42]), r * 0.94, { seg: 16, paint: 'dark' });
  k.rod(at([0, 0, -r * 0.4]), at([0, 0, -r * 1.05]), r * 0.05, { seg: 5, paint: 'metal' });
}
/** A small craft standing parked, nose to -z turned `turn`, `s` its size: a body, a canopy, swept wings, two tail fins and its gear. */
function parked(k, [x, y, z], s, turn = 0) {
  const c = Math.cos(turn), n = Math.sin(turn), at = ([a, b, d]) => [x + (a * c + d * n) * s, y + b * s, z + (-a * n + d * c) * s];
  k.rod(at([0, 0.16, -0.68]), at([0, 0.18, -0.1]), 0.04 * s, { r1: 0.13 * s, seg: 7, paint: 'metal' });
  k.rod(at([0, 0.18, -0.1]), at([0, 0.18, 0.44]), 0.13 * s, { r1: 0.15 * s, seg: 7, paint: 'body' });
  k.rod(at([0, 0.18, 0.44]), at([0, 0.18, 0.54]), 0.11 * s, { seg: 7, paint: 'soot' });
  k.rod(at([0, 0.27, -0.34]), at([0, 0.31, -0.02]), 0.05 * s, { r1: 0.07 * s, seg: 6, paint: 'glass' });
  for (const m of [1, -1]) {
    const wing = [[0.08 * m, 0.15, -0.14], [0.56 * m, 0.13, 0.3], [0.56 * m, 0.13, 0.46], [0.08 * m, 0.15, 0.4]].map(at);
    quad(k, wing, 'patch');
    k.rod(at([0.52 * m, 0.14, 0.22]), at([0.52 * m, 0.14, 0.52]), 0.028 * s, { seg: 5, paint: 'accent' });
    k.rod(at([0.11 * m, 0.24, 0.24]), at([0.24 * m, 0.46, 0.5]), 0.026 * s, { r1: 0.012 * s, seg: 4, paint: 'body' });
    k.rod(at([0.22 * m, 0.14, 0.16]), at([0.22 * m, 0, 0.16]), 0.022 * s, { seg: 4, paint: 'dark' });
  }
  k.rod(at([0, 0.14, -0.42]), at([0, 0, -0.42]), 0.022 * s, { seg: 4, paint: 'dark' });
}
/** A flat wing's face in one paint: a thin sheet through its four corners, seen from above and below. */
const quad = (k, [a, b, c, d], paint) => k.sheet([a, b, c, d].map(([x, , z]) => [x, z]), (a[1] + b[1]) / 2, 0.028, { paint, cut: 0.008 });

const wide = (z) => (z < -17 ? 3.3 + (0.7 * (z + 21)) / 4 : z < -11 ? 4 + (0.5 * (z + 17)) / 6 : 4.5);
const FORE_Z = -10.4;          // where the fore deck tears off: clear of the gun tubs behind it
// The deck's outline from the bow: two catapult horns with a notch between, broader to starboard for the island. [x, z].
const BOWLINE = [[-3.3, -21], [-0.9, -21], [-0.55, -19.6], [0.55, -19.6], [0.9, -21], [3.3, -21], [4.0, -17]];
const AFTLINE = [[4.4, -11], [4.4, 2.2], [5.6, 3.4], [5.6, 12.4], [4.5, 13.8], [4.3, 18.6], [-4.3, 18.6], [-4.6, 12], [-4.6, -11], [-4.0, -17]];

/** The lower hull: a ram bow, sloped flanks, an armour belt and pipes along it, a keel, a second tower hung under the bow. */
function lowerHull(k) {
  const H = k.hull([[-20.3, 0.3, 0.5, 0.8, 0, -0.55], [-18.6, 1.15, 0.85, 1.5, 0, -0.65], [-14, 2.2, 1.05, 2.3, 0, -0.8], [-8, 2.9, 1.15, 2.8, 0, -0.9], [5, 3.1, 1.15, 3.0, 0, -0.9], [13, 2.9, 1.15, 2.6, 0, -0.85], [17.4, 2.45, 1.05, 2.0, 0, -0.75]], {
    section: 'belt', smooth: true, cuts: [-19.4, -19.0], ends: ['dark', 'dark'],
    paint: (z, s) => (z < -19.4 ? 'dark' : z < -19 ? 'accent' : Math.abs(s) > 3 && Math.abs(s) < 4 ? 'patch' : 'body'),
  });
  armour(k, H, [-17.8, 16.6], 14, [3.05, 3.98], { rise: 0.13, gap: 0.14, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
  armour(k, H, [-16.8, 16.4], 9, [4.08, 4.92], { rise: 0.09, gap: 0.16, paint: 'patch' });
  armour(k, H, [-16, 16], 12, [2.08, 2.8], { rise: 0.07, gap: 0.12, slant: 0.12 });
  for (const [s, on, salt] of [[2.93, 0.34, 5], [4.02, 0.16, 9]]) windows(k, H, -15.6, 16.2, s, { tall: 0.035, gap: 0.24, on, salt });
  // Plates bolted over the bow, and its anchors' wells.
  for (const [z0, z1] of [[-18.3, -17], [-16.8, -15.4]]) k.plate(H, [z0, z1], [1.15, 1.85], { rise: 0.08, both: true, paint: 'patch' });
  for (const [y, r] of [[-1.75, 0.1], [-2.25, 0.07]]) k.rod([3.02, y, -9.5], [3.02, y, 12], r, { seg: 6, paint: 'metal', both: true });
  posts(k, [3.04, -2, -9], [3.04, -2, 11.5], 12, [0.16, 0.66, 0.14], { paint: 'dark' });
  // The keel: a dark fin of plate under it, its ribs, a ventral sensor.
  k.hull([[-10, 0.35, 0.4, 0.3, 0, -3.7], [-7, 0.7, 0.5, 0.6, 0, -3.9], [9, 0.75, 0.5, 0.75, 0, -4.0], [13, 0.4, 0.4, 0.3, 0, -3.7]], { section: 'block', paint: 'dark' });
  posts(k, [0.86, -4.1, -6], [0.86, -4.1, 9], 9, [0.14, 0.7, 0.3], { paint: 'body' });
  k.fin([[0, -1.4], [1.3, 0.1], [1.3, 1.0], [0, 1.5]], 0.14, [0, -4.6, 9.4], Math.PI, { paint: 'patch' });
  // Under the bow a second, smaller tower hangs: steps, windows, a mast pointing down.
  const V = k.hull([[-9.4, 0.5, 0.5, 0.5, 0, -4.4], [-8.4, 0.95, 0.9, 1.0, 0, -4.4], [-4.6, 0.95, 0.9, 1.1, 0, -4.4], [-3.0, 0.5, 0.6, 0.6, 0, -4.3]], { section: 'belt', paint: 'body' });
  for (const [z0, z1] of [[-8.3, -6.6], [-6.4, -4.7]]) k.plate(V, [z0, z1], [2.1, 2.95], { rise: 0.08, both: true, paint: 'patch' });
  windows(k, V, -8.2, -4, 3.4, { tall: 0.12, gap: 0.26, on: 0.45, salt: 11, off: 0.03 });
  one(k, [1.7, 0.6, 1.5], [0, -5.7, -7.2], { paint: 'dark', nose: [0.8, 0.8], tail: [0.9, 0.9] });
  lamp(k, [1.3, 0.1, 0.05], [0, -5.68, -7.96], { paint: 'vein' });
  k.rod([0, -5.8, -6.4], [0, -8.4, -5.9], 0.08, { r1: 0.03, seg: 6, paint: 'metal' });
  for (const [y, w] of [[-6.9, 0.7], [-7.6, 0.4]]) one(k, [w * 2, 0.05, 0.07], [0, y, -6.2], { paint: 'metal', cut: 0 });
  for (const s of SIDES) dish(k, [s * 1.0, -5.55, -4.6], 0.34, { yaw: -s * 1.3, pitch: -0.5 });
}

/** The hangar gallery between hull and deck: a dark lit wall behind a colonnade, craft and stores in it, braces out to the deck's edge. */
function gallery(k) {
  one(k, [4.6, 1.45, 32.5], [0, 0.95, -0.6], { paint: 'soot', cut: 0 });
  for (let z = -16.4, i = 0; z <= 15.4; z += 0.92, i++) {
    k.box([0.2, 1.4, 0.22], [Math.min(3.5, wide(z) - 0.85), 0.95, z], { paint: i % 4 ? 'metal' : 'body', both: true, cut: 0 });
    if (hash(i, 3) > 0.6) lamp(k, [0.05, 0.13, 0.4], [2.33, 1.35, z + 0.46], { both: true, paint: 'vein' });
    if (hash(i, 4) > 0.45) k.box([0.5, 0.3 + 0.4 * hash(i, 6), 0.5], [2.65, 0.55, z + 0.46], { paint: ['patch', 'metal', 'dark'][i % 3], both: true, cut: 0 });
    if (i % 5 === 2 && z > -8) k.detail(() => { for (const s of SIDES) parked(k, [s * 2.9, 0.34, z + 0.4], 0.8, s * Math.PI / 2); });
  }
  k.box([0.16, 0.12, 31.8], [3.36, 0.42, -0.5], { paint: 'body', both: true, cut: 0 });
  k.box([0.3, 0.16, 32], [3.2, 0.2, -0.5], { paint: 'patch', both: true, cut: 0.03 });
  for (let z = -15; z < 16; z += 2.3) {
    k.rod([2.75, -0.5, z], [wide(z) - 0.25, 1.6, z], 0.13, { r1: 0.1, seg: 6, paint: 'dark', both: true });
    k.rod([2.9, -0.4, z + 1.15], [3.3, 0.4, z + 1.15], 0.07, { seg: 5, paint: 'metal', both: true });
  }
  k.rod([3.0, -0.35, -15.5], [3.0, -0.35, 15.5], 0.12, { seg: 8, paint: 'metal', both: true });
}

/** The flight deck aft of where it tears: plate on girders, its landing strip, lifts, parked craft, stores, lights. */
function deck(k) {
  const cut = [[4.35, FORE_Z], ...AFTLINE.slice(1, -2), [-4.6, FORE_Z]];
  k.sheet(cut, 1.82, 0.56, { paint: 'patch', edge: 'body', cut: 0.12 });
  plating(k, FORE_Z, 18);
  // The strip it lands on: dark, edged, dashed down the middle, its arresting wires across it.
  one(k, [2.5, 0.06, 18.4 - FORE_Z - 0.4], [-2.2, DECK + 0.03, (18.2 + FORE_Z) / 2], { paint: 'dark', cut: 0.02 });
  for (const x of [-3.42, -0.98]) one(k, [0.1, 0.07, 18.4 - FORE_Z - 0.4], [x, DECK + 0.05, (18.2 + FORE_Z) / 2], { paint: 'accent', cut: 0 });
  for (let z = -6.6; z < 17.4; z += 2.1) one(k, [0.16, 0.07, 1.15], [-2.2, DECK + 0.05, z], { paint: 'accent', cut: 0 });
  for (let i = 0; i < 7; i++) one(k, [0.17, 0.07, 1.3], [-3.1 + i * 0.3, DECK + 0.05, 17.3], { paint: 'accent', cut: 0 });
  for (const z of [9.6, 11.4, 13.2, 15]) {
    k.rod([-3.42, DECK + 0.13, z], [-0.98, DECK + 0.13, z], 0.022, { seg: 4, paint: 'metal' });
    for (const x of [-3.5, -0.9]) one(k, [0.18, 0.12, 0.22], [x, DECK + 0.08, z], { paint: 'dark', cut: 0 });
  }
  deckEdge(k, [[FORE_Z, 2], [4, 12], [14, 18.4]], FORE_Z);
  // Two lifts, one down; tractors and stores (the fighters parked here are the game's, see sim/carrierfight.js).
  for (const [x, z, down] of [[1.2, -3.4, 0], [1.2, 1.4, 1]]) {
    one(k, [2.1, 0.05, 2.5], [x, DECK + 0.03, z], { paint: 'accent', cut: 0 });
    one(k, [1.86, 0.06, 2.26], [x, DECK + 0.045, z], { paint: down ? 'soot' : 'mark', cut: 0 });
    for (const [a, b] of [[-0.95, -1.15], [0.95, -1.15], [-0.95, 1.15], [0.95, 1.15]]) lamp(k, [0.12, 0.06, 0.12], [x + a, DECK + 0.07, z + b]);
  }
  pads(k);
  k.detail(() => {
    for (const [x, z] of [[2.7, 3], [2.5, 14.2], [0.1, -1.2]]) { // tractors
      one(k, [0.34, 0.18, 0.56], [x, DECK + 0.14, z], { paint: 'accent' });
      one(k, [0.26, 0.16, 0.22], [x, DECK + 0.3, z + 0.12], { paint: 'glass' });
      for (const s of SIDES) one(k, [0.1, 0.14, 0.14], [x + s * 0.2, DECK + 0.08, z + 0.18], { paint: 'soot' });
    }
    for (const [x, z] of [[0.4, 5.2], [1.6, 8.4], [0.2, 12.6]]) { // deck hatches and what is stacked by them
      one(k, [1.0, 0.07, 1.4], [x, DECK + 0.04, z], { paint: 'dark', cut: 0 });
      one(k, [0.84, 0.09, 1.2], [x, DECK + 0.05, z], { paint: 'body', cut: 0 });
      posts(k, [x + 0.75, DECK + 0.14, z - 0.4], [x + 0.75, DECK + 0.14, z + 0.4], 3, [0.3, 0.26, 0.3], { paint: 'patch', both: false });
    }
    for (let z = -7.6; z < 2; z += 0.5) for (const x of [-4.45]) one(k, [0.04, 0.3, 0.04], [x, DECK + 0.28, z], { paint: 'metal', cut: 0 }); // the port rail
    k.rod([-4.45, DECK + 0.43, -7.6], [-4.45, DECK + 0.43, 2], 0.02, { seg: 4, paint: 'metal' });
  });
  clutter(k, [-4.2, 4], DECK + 0.05, [FORE_Z + 0.5, 18], 34, 4, 0.1, (x, z) => Math.abs(x) < wide(z) - 0.5 && !(x > -3.7 && x < -0.7) && !(x > -0.2 && x < 2.4 && z > -5 && z < 3) && !(x > 2.6 && z > 2) && !(x < -2.6) && !PADS.some(([px, pz]) => Math.abs(x - px) < 0.9 && Math.abs(z - pz) < 1));
}

const PADS = DECK_SPOTS.slice(1).map(([x, , z]) => [x / UNIT, z / UNIT]); // every place but the lift's, which its own plate is under
/** A pale parking pad under each place, edged in its holder's paint, a small lamp at each corner: a dark fighter is seen against it, and an empty place reads as empty. */
function pads(k) {
  for (const [x, z] of PADS) {
    one(k, [1.34, 0.05, 1.44], [x, DECK + 0.045, z], { paint: 'accent', cut: 0 });
    one(k, [1.2, 0.06, 1.3], [x, DECK + 0.05, z], { paint: 'mark', cut: 0 });
    for (const [a, b] of [[-0.6, -0.65], [0.6, -0.65], [-0.6, 0.65], [0.6, 0.65]]) lamp(k, [0.07, 0.04, 0.07], [x + a, DECK + 0.09, z + b]);
  }
}

/** The deck's plating from `z0` to `z1`, a hair apart in tone. */
function plating(k, z0, z1) {
  k.detail(() => {
    for (let z = -20.4, i = 0; z < 18; z += 1.9, i++) for (let x = -3.6, j = 0; x < 4.2; x += 1.3, j++) {
      if (z < z0 - 0.05 || z > z1 || Math.abs(x) > wide(z) - 0.8 || hash(i, j) < 0.4) continue;
      one(k, [1.18, 0.05, 1.76], [x, DECK + 0.01, z + 0.95], { paint: ['body', 'patch', 'body', 'dark'][Math.floor(hash(j, i + 9) * 4)], cut: 0 });
    }
  });
}

/** The coamings and the edge lights of the deck, over `runs` ([z0, z1]), none forward of `from`. */
function deckEdge(k, runs, from, to = 18.4) {
  for (let z = -20.4; z < 18.2; z += 2.4) {
    if (z < from || z > to) continue;
    lamp(k, [0.06, 0.05, 0.22], [-(wide(z) - 0.24), DECK + 0.05, z]);
    if (z < 2.4) lamp(k, [0.06, 0.05, 0.22], [wide(z) - 0.3, DECK + 0.05, z]);
  }
  for (const [z0, z1] of runs) {
    const m = (z0 + z1) / 2, l = z1 - z0 - 0.1, x = wide(m) - 0.05, skew = (wide(z1) - wide(z0)) / (z1 - z0);
    one(k, [0.18, 0.3, l], [-x, 1.84, m], { paint: 'body', rot: [0, -skew, 0] });
    if (z1 < 3) one(k, [0.18, 0.3, l], [x - 0.05, 1.84, m], { paint: 'body', rot: [0, skew, 0] });
  }
}

/** The fore deck: what is torn off at its mark (the fitting `foredeck`), and what shows when it has gone. */
function foreDeck(k, rig) {
  rig.act('foredeck', {}, () => {
    k.sheet([...BOWLINE, [4.45, FORE_Z], [-4.45, FORE_Z]], 1.82, 0.56, { paint: 'patch', edge: 'body', cut: 0.12 });
    plating(k, -20.6, FORE_Z);
    deckEdge(k, [[-20.8, -17], [-16.8, -11], [-10.8, FORE_Z]], -20.6, FORE_Z);
    // The catapults: a slot between rails, its shuttle, a blast screen raised behind it.
    for (const x of [2.1, -2.1]) {
      one(k, [0.86, 0.06, 9.8], [x, DECK + 0.03, -15.7], { paint: 'dark', cut: 0.02 });
      for (const d of [-0.3, 0.3]) one(k, [0.09, 0.12, 9.8], [x + d, DECK + 0.06, -15.7], { paint: 'metal', cut: 0 });
      one(k, [0.14, 0.03, 9.6], [x, DECK + 0.065, -15.7], { paint: 'soot', cut: 0 });
      one(k, [0.5, 0.16, 0.6], [x, DECK + 0.13, -11.6], { paint: 'accent', nose: [0.6, 0.7] });
      one(k, [1.5, 0.95, 0.1], [x, DECK + 0.26, FORE_Z - 0.1], { paint: 'dark', rot: [0.95, 0, 0], cut: 0.03 });
      for (const d of [-0.5, 0, 0.5]) k.rod([x + d, DECK, FORE_Z + 0.5], [x + d, DECK + 0.4, FORE_Z + 0.1], 0.05, { seg: 5, paint: 'dark' });
      one(k, [1.7, 0.3, 0.5], [x, 1.8, -21.0], { paint: 'dark' });
      for (const d of [-0.9, 0.9]) one(k, [0.12, 0.34, 0.3], [x + d, DECK + 0.1, -20.5], { paint: 'body' });
    }
    // Chevrons at the horns, a control blister between the catapults, the bow's girders under it.
    for (const s of SIDES) for (const z of [-20.2, -19.4]) one(k, [0.9, 0.05, 0.16], [s * 2.1, DECK + 0.08, z], { paint: 'accent', rot: [0, s * 0.5, 0], cut: 0 });
    one(k, [0.9, 0.4, 1.3], [0, DECK + 0.16, -13.4], { paint: 'body', nose: [0.7, 0.5], cut: 0.1 });
    one(k, [0.72, 0.14, 0.5], [0, DECK + 0.38, -13.8], { paint: 'glass' });
    for (let z = -17.6; z < FORE_Z; z += 1.7) {
      for (const s of SIDES) k.rod([s * (wide(z) - 0.4), 1.6, z], [s * 2.5, 0.2, z + 0.5], 0.1, { seg: 5, paint: 'dark' });
      one(k, [2 * wide(z) - 1.0, 0.14, 0.18], [0, 1.48, z], { paint: 'dark', cut: 0 });
    }
    k.detail(() => {
      for (const [x, z] of [[0.2, -17.6], [-0.3, -11.4], [3.6, -13.6], [-3.5, -14.4]]) { one(k, [0.32, 0.18, 0.5], [x, DECK + 0.1, z], { paint: 'patch' }); }
    });
  });
  rig.act('foredeck', { when: 'gone' }, () => tornDeck(k));
  // The lamps that run forward as a strike is readied: along both catapults, each later the farther forward.
  for (let z = -11.2, i = 0; z > -20.6; z -= 1.3, i++) {
    rig.act('strike', { delay: i / 7 }, () => {
      for (const x of [2.1, -2.1]) for (const d of [-0.56, 0.56]) lamp(k, [0.09, 0.05, 0.42], [x + d, DECK + 0.08, z]);
    });
  }
}

/** Where the fore deck was: bent girders and the stumps of the catapults over the bare bow. */
function tornDeck(k) {
  for (let i = 0; i < 11; i++) {
    const x = -4 + i * 0.8, l = 0.8 + 2.4 * hash(i, 1), b = 0.5 - 1.3 * hash(i, 2);
    k.rod([x, 1.75, FORE_Z + 0.3], [x + 0.5 * (hash(i, 3) - 0.5), 1.75 + b, FORE_Z - l], 0.13, { r1: 0.05, seg: 5, paint: i % 3 ? 'dark' : 'metal' });
  }
  for (let i = 0; i < 7; i++) { const x = -3.7 + i * 1.2; one(k, [0.95, 0.09, 0.9 + hash(i, 6)], [x, 1.8 - 0.25 * hash(i, 7), FORE_Z - 0.4], { paint: i % 2 ? 'patch' : 'body', rot: [0.5 * (hash(i, 8) - 0.7), 0.3 * (hash(i, 9) - 0.5), 0.3 * (hash(i, 5) - 0.5)] }); }
  for (let z = -16.2, i = 0; z < FORE_Z - 0.4; z += 1.15, i++) one(k, [4.5, 0.1, 1.02], [0, 1.72, z], { paint: ['metal', 'patch', 'body', 'patch'][i % 4], cut: 0.02 }); // its floor, laid bare
  for (let z = -16; z < FORE_Z; z += 1.5) { k.rod([-2.4, 0.5, z], [-2.5, 1.2 + 0.8 * hash(z, 1), z - 0.3], 0.11, { seg: 5, paint: 'dark' }); k.rod([2.4, 0.5, z], [2.5, 1.1 + 0.9 * hash(z, 2), z + 0.2], 0.11, { seg: 5, paint: 'dark' }); }
}

/** The tubs of the gun rings, let into the deck's edge on brackets and girders; one the form has no gun for is lidded. */
function tubsOf(k, fitted) {
  GUNS.map(kit).forEach(([X, , Z], i) => {
    const s = Math.sign(X);
    k.drum([X, 0], [[0.55, 0.75, 0.75, 'body'], [1.05, 1.24, 1.24, 'body'], [1.5, 1.3, 1.3, 'patch'], [2.12, 1.3, 1.3, 'patch'], [2.26, 1.28, 1.28, 'patch'], [2.26, 1.08, 1.08, 'dark'], [2.02, 1.06, 1.06, 'soot'], [2.02, 0.01, 0.01, 'soot']], { stand: [0, Z], seg: 16, both: false });
    for (let a = 0; a < 8; a++) { const t = (a / 8) * 2 * Math.PI; one(k, [0.14, 0.12, 0.14], [X + Math.sin(t) * 1.19, 2.3, Z + Math.cos(t) * 1.19], { paint: 'metal', cut: 0 }); }
    if (i >= fitted) k.drum([X, 0], [[2.0, 1.02, 1.02, 'patch'], [2.3, 1.02, 1.02, 'patch'], [2.42, 0.7, 0.7, 'body'], [2.42, 0.01, 0.01, 'body']], { stand: [0, Z], seg: 14, both: false });
    // Its foot: a housing built out from the hull's side under it, on two raked girders.
    one(k, [2.3, 1.15, 2.0], [X - s * 0.95, 1.12, Z], { paint: 'body', nose: [0.9, 0.6], tail: [0.9, 0.6], cut: 0.14 });
    for (const dz of [-0.62, 0.62]) k.rod([s * 2.9, -1.0, Z + dz], [X - s * 0.1, 0.75, Z + dz], 0.24, { r1: 0.2, seg: 6, paint: 'patch' });
    one(k, [0.1, 0.3, 1.0], [X + s * 1.3, 1.7, Z], { paint: 'accent', cut: 0 });
  });
}

/**
 * Deck gun `name` on its ring at `at`: a sloped house on a turntable, its two barrels in sleeves through a mantlet that
 * rises and falls with them, a sight on its roof whose lamp lights before it fires. Gone, the ring is left, torn.
 */
function deckGun(k, rig, name, at) {
  const r = DECK_GUN.unit / UNIT;
  k.place(at, r, () => {
    rig.act(name, {}, () => k.move([0, 0, 0], ({ fittings }) => ({ turn: [0, fittings[name].yaw, 0] }), () => {
      k.drum([0, 0], [[0.04, 0.96, 0.96, 'dark'], [0.34, 0.96, 0.96, 'metal'], [0.34, 0.8, 0.8, 'dark']], { stand: [0, 0], seg: 16, both: false });
      const H = k.hull([[-1.12, 0.62, 0.2, 0.26, 0, 0.56], [-0.72, 0.94, 0.52, 0.34, 0, 0.56], [0.5, 1.02, 0.64, 0.34, 0, 0.56], [1.12, 0.74, 0.44, 0.32, 0, 0.56]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
      k.plate(H, [-0.62, 0.46], [0.05, 0.98], { rise: 0.07, both: true, paint: 'accent' });
      k.plate(H, [-0.62, 0.9], [2.05, 2.9], { rise: 0.07, both: true, paint: 'patch' });
      for (const x of [-0.92, 0.92]) one(k, [0.2, 0.34, 0.7], [x, 0.62, 0.34], { paint: 'dark', nose: [1, 0.6] }); // ammunition lockers
      one(k, [0.3, 0.24, 0.5], [0.52, 1.2, 0.1], { paint: 'dark' });
      lamp(k, [0.22, 0.11, 0.05], [0.52, 1.22, -0.17]);
      one(k, [0.34, 0.16, 0.34], [-0.45, 1.19, 0.4], { paint: 'metal' });
      one(k, [0.56, 0.32, 0.3], [0, 0.66, 1.16], { paint: 'metal' });
      for (const x of [-0.3, 0.3]) k.rod([x, 0.62, 1.2], [x, 0.5, 1.5], 0.08, { seg: 6, paint: 'dark' });
      const pivot = [0, 0.55, -DECK_GUN.trunnion / DECK_GUN.unit];
      k.move(pivot, ({ fittings }) => ({ turn: [fittings[name].pitch, 0, 0], slide: [0, 0, 0.35 * r * fittings[name].kick] }), () => {
        one(k, [1.22, 0.46, 0.34], [0, 0.55, -1.12], { paint: 'dark' });
        for (const x of [-0.36, 0.36]) {
          k.rod([x, 0.55, pivot[2]], [x, 0.55, -1.72], 0.23, { r1: 0.2, seg: 8, paint: 'dark' });
          k.rod([x, 0.55, -1.72], [x, 0.55, -2.4], 0.13, { r1: 0.11, seg: 8, paint: 'metal' });
          k.rod([x, 0.55, -2.35], [x, 0.55, -2.7], 0.18, { seg: 8, paint: 'dark' });
          k.rod([x, 0.55, -2.7], [x, 0.55, -2.71], 0.11, { seg: 6, paint: 'lamp' });
        }
      });
    }));
    rig.act(name, { when: 'gone' }, () => {
      const f = face([0, 0.05, 0], [1, 0, 0], [0, 0, -1]);
      torn(k, f, { L: 1.8, H: 1.8, D: 0.35, salt: at[0] + at[2] });
      f.box(k, [-0.75, 0.45], [-0.65, 0.55], [0.05, 0.45], 'dark', { top: 0.25, turn: 0.5 + at[2] });
      f.box(k, [0.05, 0.85], [-0.2, 0.7], [0.1, 0.62], 'body', { top: 0.2, turn: 1.1 + at[0], tilt: 0.4 });
    });
  });
}

/** The island: three steps of sloped armour, the bridge's band of glass behind its shutters, radiators, a mast, dishes, a fire-control drum. */
function island(k, rig) {
  const x = 4.15;
  const A = k.hull([[3.6, 0.8, 0.4, 0.4, x, 2.7], [4.6, 1.15, 1.0, 0.7, x, 2.7], [10.6, 1.15, 1.1, 0.7, x, 2.7], [12, 0.75, 0.6, 0.6, x, 2.6]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body') });
  for (const [z0, z1] of [[4.8, 6.6], [6.75, 8.6], [8.75, 10.5]]) { k.plate(A, [z0, z1], [2.1, 3.0], { rise: 0.09 }); k.plate(A, [z0, z1], [-3.0, -2.1], { rise: 0.09 }); }
  const B = k.hull([[4.7, 0.6, 0.4, 0.4, x, 4.2], [5.4, 0.95, 0.75, 0.6, x, 4.2], [8.6, 0.95, 0.85, 0.6, x, 4.2], [9.6, 0.62, 0.5, 0.5, x, 4.1]], { section: 'belt', paint: 'body' });
  for (const [h, z0, z1, s, salt] of [[A, 4.4, 11.2, 2.62, 2], [B, 5.4, 9, 2.6, 4]]) windows(k, h, z0, z1, s, { tall: 0.13, gap: 0.26, on: 0.45, salt, off: 0.12 });
  for (const s of SIDES) posts(k, [x + s * 1.28, 3.75, 4.8], [x + s * 1.28, 3.75, 10.6], 9, [0.04, 0.3, 0.04], { both: false });
  // The bridge: a broad visor that looks up the deck, wings out over both sides.
  const [bx, by] = [x - 0.1, BRIDGE[1] / UNIT];
  one(k, [3.1, 0.2, 2.1], [bx, 5.08, 5.9], { paint: 'body', nose: [0.8, 1], tail: [0.8, 1] });
  one(k, [2.6, 0.62, 1.7], [bx, by - 0.14, 5.9], { paint: 'glass', nose: [0.82, 0.92], tail: [0.86, 1], cut: 0.05 });
  for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) k.rod([bx + a * 0.82, 5.16, 5.0], [bx + a * 0.8, 5.79, 5.05], 0.05, { seg: 4, paint: 'dark' });
  lamp(k, [2.2, 0.05, 0.05], [bx, 5.22, 4.98], { paint: 'vein' });
  one(k, [2.9, 0.22, 2.3], [bx, 5.86, 6.0], { paint: 'accent', nose: [0.78, 0.8], tail: [0.8, 0.9] });
  for (const s of SIDES) { // the bridge's wings
    one(k, [0.8, 0.14, 0.7], [bx + s * 1.7, 5.14, 6.1], { paint: 'patch' });
    one(k, [0.34, 0.36, 0.5], [bx + s * 1.95, 5.38, 6.1], { paint: 'body', cut: 0.06 });
    lamp(k, [0.06, 0.06, 0.06], [bx + s * 2.14, 5.6, 6.1]);
  }
  // Its shutters, which drop by themselves and bare a band of lit windows.
  rig.act('bridge', { how: 'slide', way: [0, -0.62, 0] }, () => {
    for (const dy of [-0.2, 0, 0.2]) one(k, [2.66, 0.14, 0.06], [bx, by - 0.14 + dy, 4.99], { paint: 'dark', cut: 0.02 });
    one(k, [2.66, 0.14, 0.06], [bx, by + 0.2, 4.99], { paint: 'patch', cut: 0.02 });
  });
  rig.act('bridge', { when: 'always' }, () => { for (let i = -4; i <= 4; i++) lamp(k, [0.21, 0.3, 0.04], [bx + i * 0.25, by - 0.14, 5.03]); });
  one(k, [1.4, 0.7, 1.5], [x, 6.24, 6.6], { paint: 'body', nose: [0.7, 0.7] });
  // Radiators raked aft of it, a fire-control drum with its rangefinder, the mast and dishes.
  for (let i = 0; i < 4; i++) k.fin([[0, -0.9], [1.9 - i * 0.2, 0.1], [1.9 - i * 0.2, 0.9], [0, 0.8]], 0.09, [x - 0.66 + i * 0.44, 4.5, 9.7], Math.PI / 2, { paint: i % 3 ? 'dark' : 'metal', both: false });
  k.drum([x, 0], [[4.9, 0.5, 0.5, 'dark'], [5.5, 0.5, 0.5, 'patch'], [5.62, 0.36, 0.36, 'dark'], [5.62, 0.01, 0.01, 'dark']], { stand: [0, 8.1], seg: 12, both: false });
  one(k, [2.3, 0.3, 0.36], [x, 5.86, 8.1], { paint: 'body', nose: [1, 0.7] });
  mast(k, [x, 6.55, 7.1], 3.2, { r: 0.1, arms: [[0.35, 1.15], [0.6, 0.8], [0.82, 0.45]] });
  dish(k, [x - 0.1, 6.6, 6.2], 0.62, { yaw: 0.5, pitch: 0.35 });
  dish(k, [x + 0.3, 5.0, 10.2], 0.4, { yaw: 2.6, pitch: 0.4 });
  for (const [dx, z, h] of [[-0.9, 5.4, 1.3], [0.9, 5.6, 1.6], [0.8, 11.2, 1.8]]) k.rod([x + dx, z > 10 ? 3.3 : 5.9, z], [x + dx, (z > 10 ? 3.3 : 5.9) + h, z + 0.15], 0.035, { r1: 0.012, seg: 4, paint: 'metal' });
  // The funnel at its aft end.
  for (const dx of [-0.34, 0.34]) { k.rod([x + dx, 3.3, 11.1], [x + dx, 4.7, 11.6], 0.3, { r1: 0.25, seg: 10 }); k.rod([x + dx, 4.7, 11.6], [x + dx, 4.72, 11.61], 0.2, { paint: 'soot' }); }
}

/** A flank bay at `at` on side `s`: its sponson, and, fitted, the hangar behind shutters that roll up; else plates bolted over. */
function bay(k, rig, at, s, name) {
  const [, Y, Z] = kit(at), W = 4.6, H = 2.2;
  one(k, [1.5, 3.0, 6.4], [s * 3.5, Y, Z], { paint: 'body', section: 'block', nose: [0.5, 0.7], tail: [0.5, 0.7], cut: 0.5 });
  for (const dz of [-2.75, 2.75]) one(k, [1.7, 3.1, 0.4], [s * 3.62, Y, Z + dz], { paint: 'dark' });
  if (!name) { // blanked
    one(k, [0.3, 2.3, 4.8], [s * 4.2, Y, Z], { paint: 'patch' });
    for (const dz of [-1.6, 0, 1.6]) one(k, [0.36, 2.4, 0.2], [s * 4.24, Y, Z + dz], { paint: 'dark' });
    one(k, [0.36, 0.2, 4.9], [s * 4.24, Y + 0.5, Z], { paint: 'dark' });
    for (let i = 0; i < 10; i++) one(k, [0.1, 0.1, 0.1], [s * 4.4, Y - 0.95 + (i % 2) * 1.9, Z - 2.1 + Math.floor(i / 2) * 1.05], { paint: 'metal', cut: 0 });
    return;
  }
  // In its own frame: the mouth toward -z, along x to the ship's bow or stern. `out` further off the ship's side than its mount.
  const map = s > 0 ? ([x, y, z]) => [at[0] / UNIT - z, Y + y, Z + x] : ([x, y, z]) => [at[0] / UNIT + z, Y + y, Z - x];
  const mouth = (draw) => k.turned(map, draw);
  mouth(() => {
    for (const y of [H / 2 + 0.06, -H / 2 - 0.06]) one(k, [W + 0.7, 0.34, 0.9], [0, y, -0.2], { paint: 'body', nose: [0.96, 0.7] });
    for (const x of [-1, 1]) one(k, [0.42, H + 0.4, 0.9], [x * (W / 2 + 0.16), 0, -0.2], { paint: 'body', nose: [0.8, 0.96] });
    for (let i = 0; i < 9; i++) one(k, [0.26, 0.12, 0.04], [-2.2 + i * 0.55, H / 2 + 0.07, -0.66], { paint: 'accent', cut: 0 });
    one(k, [W, H, 0.1], [0, 0, 0.42], { paint: 'soot', cut: 0 }); // the hangar's back wall, its ribs and rails
    for (const x of [-1.6, -0.55, 0.55, 1.6]) one(k, [0.12, H, 0.3], [x, 0, 0.26], { paint: 'dark', cut: 0 });
    one(k, [W, 0.12, 0.9], [0, -H / 2 + 0.08, -0.1], { paint: 'dark' });
    k.rod([-W / 2, H / 2 - 0.2, 0.0], [W / 2, H / 2 - 0.2, 0.0], 0.05, { seg: 5, paint: 'metal' });
    k.detail(() => { parked(k, [-1.05, -H / 2 + 0.16, 0.04], 0.62, Math.PI / 2); parked(k, [1.05, -H / 2 + 0.16, 0.04], 0.62, -Math.PI / 2); });
    for (const x of [-1.9, 1.9]) lamp(k, [0.16, 0.16, 0.05], [x, -H / 2 - 0.06, -0.66], { paint: 'vein' });
    // Its lamps, which light before it launches.
    rig.act(name, { when: 'whole' }, () => {
      // Small ones along the sill and two under the head: enough to tell, never enough to hide what is in the bay.
      for (let i = 0; i < 8; i++) lamp(k, [0.1, 0.04, 0.06], [-2 + (i * 4) / 7, -H / 2 + 0.17, -0.54]);
      for (const x of [-1.05, 1.05]) lamp(k, [0.3, 0.04, 0.05], [x, H / 2 - 0.2, 0.3]);
    });
    // Its shutters: seven slats that roll up as it opens, the lowest last; blown, they hang twisted.
    for (let i = 0; i < 7; i++) {
      const y = -H / 2 + (i + 0.5) * (H / 7), way = map([0, H / 2 - y, 0]).map((v, c) => v - map([0, 0, 0])[c]);
      rig.act(name, { how: 'slide', way, delay: (6 - i) / 6 }, () => {
        one(k, [W - 0.06, H / 7 - 0.05, 0.2], [0, y, -0.34], { paint: i % 2 ? 'patch' : 'body', cut: 0.04 });
        for (const x of [-1.5, 1.5]) one(k, [0.2, H / 7 - 0.02, 0.26], [x, y, -0.35], { paint: 'dark', cut: 0 });
      });
    }
    rig.act(name, { when: 'gone' }, () => {
      for (let i = 0; i < 5; i++) one(k, [W * (0.3 + 0.4 * hash(i, at[2])), 0.24, 0.14], [(hash(i, 1) - 0.5) * 2, -H / 2 + 0.3 + i * 0.4, -0.4 - 0.3 * hash(i, 2)], { paint: i % 2 ? 'patch' : 'dark', rot: [0.6 * (hash(i, 3) - 0.5), 0, 0.7 * (hash(i, 4) - 0.5)], cut: 0.02 });
      for (let i = 0; i < 6; i++) k.rod([(hash(i, 5) - 0.5) * W, H / 2, -0.4], [(hash(i, 6) - 0.5) * W, -H / 2 * hash(i, 7), -0.9 * hash(i, 8)], 0.05, { seg: 4, paint: 'metal' });
    });
  });
}

/** The flare racks on its flanks, and the housings its hull flak stands on, each flak gun with them. */
function hullArms(k, rig) {
  for (const z of FLARES.map((v) => v / UNIT)) {
    k.box([0.34, 0.6, 1.0], [3.42, -0.05, z], { paint: 'dark', both: true });
    for (const d of [-0.3, 0, 0.3]) k.box([0.08, 0.3, 0.18], [3.58, -0.05, z + d], { paint: 'soot', both: true, cut: 0 });
    k.box([0.1, 0.07, 1.0], [3.56, 0.3, z], { paint: 'accent', both: true, cut: 0 });
  }
  FLAK.forEach(([x, y, z, ox, oy], i) => {
    const at = [x / UNIT, y / UNIT, z / UNIT], out = [ox, oy, 0], at_ = (d) => at.map((v, c) => v + out[c] * d), name = `flak-${i + 1}`;
    const s = Math.sign(x);
    one(k, [1.5, 1.2, 2.0], [at[0] - s * 0.55, at[1] - oy * 0.7, at[2]], { paint: 'body', nose: [0.6, 0.6], tail: [0.6, 0.6] });
    k.rod(at_(-1.2), at_(-0.3), 0.55, { r1: 0.7, seg: 12, paint: 'patch' });
    k.rod(at_(-0.3), at_(-0.2), 0.82, { seg: 14, paint: 'dark' });
    rig.act(name, {}, () => k.move(at, ({ fittings }) => ({ turn: fittings[name].turn ?? [0, 0, 0] }), () => {
      k.rod(at_(-0.25), at_(0.2), 0.62, { r1: 0.56, seg: 10, paint: 'body' });
      k.rod(at_(0.2), at_(0.55), 0.56, { r1: 0.24, seg: 10, paint: 'body' });
      k.rod(at_(0.4), at_(FLAK_LONG / UNIT - 0.2), 0.24, { r1: 0.2, seg: 10, paint: 'dark' });
      k.rod(at_(FLAK_LONG / UNIT - 0.36), at_(FLAK_LONG / UNIT), 0.31, { seg: 10, paint: 'accent' });
      k.rod(at_(FLAK_LONG / UNIT), at_(FLAK_LONG / UNIT + 0.01), 0.18, { seg: 8, paint: 'soot' });
    }));
  });
}

/** The reserve's hatches in its belly: dark doors framed in the holder's paint, their lamps lit as it sends its last. */
function hatches(k, rig) {
  for (const [x, , z] of HATCHES.map(kit)) {
    one(k, [1.3, 0.16, 2.1], [x, -3.86, z], { paint: 'accent' });
    one(k, [1.0, 0.2, 1.8], [x, -3.88, z], { paint: 'dark' });
    one(k, [0.06, 0.22, 1.8], [x, -3.9, z], { paint: 'soot', cut: 0 });
    rig.act('reserve', {}, () => { for (const d of [-0.62, 0.62]) lamp(k, [0.08, 0.06, 1.7], [x + d, -3.95, z]); });
  }
}

/** The stern: a stepped block, two great bells and four small, radiators over them. */
function stern(k) {
  one(k, [6.4, 3.6, 2.4], [0, -0.85, 17.6], { paint: 'body', section: 'belt', tail: [0.86, 0.88] });
  one(k, [5.6, 3.0, 0.4], [0, -0.85, 18.8], { paint: 'dark', section: 'belt' });
  for (const z of [17, 17.9]) one(k, [6.6, 0.5, 0.3], [0, -0.7, z], { paint: 'dark' });
  k.bell([1.45, -0.55, 20.3], 1.05, 1.05, { both: true, still: true });
  k.bell([0, -2.05, 19.7], 0.6, 0.6, { both: false, still: true });
  k.bell([2.55, -1.75, 19.4], 0.42, 0.42, { both: true, still: true });
  for (let i = 0; i < 6; i++) k.fin([[0, -0.9], [0.95, -0.5], [0.95, 0.7], [0, 0.9]], 0.08, [3.15, -0.5 - i * 0.34 + 0.5, 15.6], Math.PI / 2, { paint: i % 2 ? 'dark' : 'metal', both: true });
  for (const x of [-2.4, 2.4]) one(k, [0.9, 0.5, 1.4], [x, 1.1, 17.6], { paint: 'patch', nose: [0.8, 0.6], cut: 0.12 });
}

/** What shows where it breaks at `z`: the frames either side of the cut, their rooms dark, beams and pipes torn off short. */
function bulkheads(k, z, n) {
  for (const d of SIDES) {
    const at = (t) => z - d * (0.25 - t);
    one(k, [5.2, 3.2, 0.16], [0, -0.9, at(0)], { paint: 'soot', section: 'belt' });
    one(k, [4.4, 1.3, 0.16], [0, 1.1, at(0)], { paint: 'soot' });
    for (const y of [-2.3, -1.3, -0.3, 0.7, 1.6]) one(k, [y > 0.5 ? 4.3 : 5.0, 0.14, 0.5], [0, y, at(0.1)], { paint: 'dark', cut: 0 });
    for (const x of [-1.6, 0, 1.6]) one(k, [0.14, 4.0, 0.4], [x, -0.5, at(0.05)], { paint: 'dark', cut: 0 });
    for (let i = 0; i < 14; i++) {
      const [x, y] = [(hash(i, n + d) - 0.5) * 5, -2.6 + 4.2 * hash(i, n + d + 4)], long = 0.4 + 1.3 * hash(i, n + d + 8), bent = (hash(i, n + d + 12) - 0.5) * 0.9;
      k.rod([x, y, at(0)], [x + bent, y + bent * 0.6, at(long)], 0.05 + 0.09 * hash(i, 3), { seg: 5, paint: i % 3 ? 'metal' : 'dark' });
    }
  }
}

function* draw(k, rig, fit) {
  const { guns, bays } = FITS[fit];
  lowerHull(k);
  yield;
  gallery(k);
  yield;
  deck(k);
  yield;
  foreDeck(k, rig);
  tubsOf(k, guns);
  yield;
  island(k, rig);
  yield;
  for (const [i, at] of BAYS.entries()) {
    bay(k, rig, at, Math.sign(at[0]), i < bays ? `bay-${i + 1}` : null);
    yield;
  }
  hullArms(k, rig);
  hatches(k, rig);
  stern(k);
  yield;
  for (let i = 0; i < guns; i++) {
    deckGun(k, rig, `gun-${i + 1}`, kit(GUNS[i]));
    yield;
  }
  CUTS.forEach((z, i) => rig.act(`break-${i + 1}`, { when: 'gone' }, () => bulkheads(k, z / UNIT, i)));
}

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const LOOK = { // one blue-grey steel (`mark`, its pale one, under its parked fighters); only its stripe and its engines are its holder's
  paints: { body: 0x858f99, accent: 0x9c7a28, patch: 0x636b75, dark: 0x30353c, metal: 0x969ca2, glass: 0x0a1118, mark: 0xbcc4cc, soot: 0x07080a, fire: 0xffc860, lamp: 0xffe2b0, flesh: 0x888888, vein: 0xffd9a0 },
  fill: 0.16, window: 0.85, lamp: 1.5, flame: { color: 0xffc860, long: 34, radius: 150, burn: 0.5 }, worn: 1,
};
/** Its holder's own over those, by the side that flies it: a rogue's are as built. The Compact's fighters are ivory, so its pads are a middle steel-blue. */
export const CARRIER_PAINTS = freeze({ compact: { accent: 0x2f6db5, fire: 0x9fd8ff, mark: 0x66788f }, hegemony: { accent: 0x94683a, fire: 0xffb050 } });
/** Its designs by form (1 to 3); `cuts`, where it breaks. */
export const CARRIERS = freeze([null, 1, 2, 3].map((fit) => fit && {
  id: 'carrier', name: 'Carrier', unit: UNIT, length: 420, fittings: fittingsOf(fit), scars: SCARS, cuts: CUTS, soot: sootOf(FITS[fit]), draw: (k, rig) => draw(k, rig, fit), look: LOOK,
}));

const _from = new Vector3(), _to = new Vector3(), _q = new Quaternion();
/** The turn that carries flak gun `i`, as drawn, to point along `way` (the ship's own frame, of length 1), as a rotation vector. */
export function flakTurn(i, way) {
  const [, , , ox, oy] = FLAK[i];
  _q.setFromUnitVectors(_from.set(ox, oy, 0).normalize(), _to.copy(way));
  const angle = 2 * Math.acos(Math.min(1, Math.abs(_q.w))), s = Math.sqrt(Math.max(1e-12, 1 - _q.w * _q.w)) * Math.sign(_q.w || 1);
  return angle < 1e-6 ? [0, 0, 0] : [(_q.x / s) * angle, (_q.y / s) * angle, (_q.z / s) * angle];
}

/**
 * What it is planned from in form `fit`, for shipplan.js to finish: its mounts one to each fitting the sim has a part
 * at, in their order; its hull flak, four guns of its own on their mounts; its flare tubes and its reserve's hatches;
 * `warship` its form, which the picture draws.
 */
export function carrierPlan(fit) {
  const { guns, bays } = FITS[fit];
  const mounts = [
    ...GUNS.slice(0, guns).map((pos) => ({ kind: 'deckgun', variant: 'warship', pos: [...pos], normal: [0, 1, 0], size: DECK_GUN.radius / REACHES })),
    ...BAYS.slice(0, bays).map((pos) => ({ kind: 'hangar', variant: 'warship', pos: [...pos], normal: [Math.sign(pos[0]), 0, 0], size: BAY.radius / REACHES })),
    { kind: 'bridge', variant: 'warship', pos: [BRIDGE[0], BRIDGE[1] + 1, BRIDGE[2] - 6], normal: [0, 0, -1], size: BRIDGE_ROUND / REACHES },
  ];
  const ways = FLAK.map(([, , , ox, oy]) => new Vector3(ox, oy, 0).normalize().toArray());
  return {
    design: 'carrier', reach: REACHES, warship: fit, mounts,
    parts: [...HULL, ...FORE].filter(([x, , z]) => HULL.some((o) => o[0] === -x && o[2] === z) || x === 0).map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])),
    boxes: BODY, bared: BARED, bareAt: 2, breaks: BREAKS,
    guns: FLAK.map(([x, y, z]) => [x, y, z - FLAK_LONG]), // as their mounts stand at rest, facing forward (pivots.js)
    pivots: FLAK.map(([x, y, z], i) => ({ at: [x, y, z], up: ways[i], face: [0, 0, -1], guns: [i], yaw: null, pitch: [0, 90 * DEG], rate: [3, 2.5], kick: 3 })),
    launchers: SIDES.flatMap((s) => FLARES.map((z) => [s * 37, -0.5, z])),
    hatches: HATCHES.map(([x, y, z]) => [x, y - 3, z]),
    strip: { spots: DECK_SPOTS, lifts: LIFTS, catapults: CATAPULTS, bow: -206, craft: CRAFT },
    engines: [[14.5, -5.5, 203, 10.5], [-14.5, -5.5, 203, 10.5], [0, -20.5, 197, 6], [25.5, -17.5, 194, 4.2], [-25.5, -17.5, 194, 4.2]],
  };
}
