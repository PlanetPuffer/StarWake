// The Ghost (docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §2): a fighter 54 long, three needles on thin drooping
// blades. The side hulls reach ahead beside the nose like claws; the nose is split round its long gun. `GHOST` is its
// design, as render/warship.js builds it: places and sizes in the world's units in its own frame, forward -z, up +y.
// `draw(k, rig)` draws it, in the ship kit's units. It moves as it flies: its side hulls, flaps, rudders, foreplanes and
// nozzles are the kit's moving parts, stood by how it is flying (shipkit/motion.js `pitch`, `yaw`, `roll`, `boost`,
// `brake`). What the sim flies is planned from the same places (`ghostPlan`).
import { Euler, Quaternion } from 'three';
import { part } from '../parts.js';
import { armour, face } from './fittings.js';

const LONG = 54;
export const UNIT = LONG / 22; // the world's units to one of the kit's
const KNIFE = [[0, 1], [0.3, 1], [0.86, 0.24], [1, -0.2], [0.74, -0.56], [0.26, -1], [0, -1]];
const WING = [[0, 0], [0.1, 0.75], [0.3, 1], [0.78, 0.9], [1, 0.2], [1, -0.2], [0.78, -0.9], [0.3, -1], [0.1, -0.7], [0, 0]];
const SIDES = [1, -1];
const world = (p) => p.map((v) => v * UNIT);

// ---------- where everything stands (the kit's units) ----------

const SIDE = [4.5, -1.62];            // a side hull's middle line, off the middle hull's (the right one's)
const NOSE_GUN = [0, -0.26, -9.5], CHEEK_GUN = [0.48, -0.78, -6.9]; // the mouths of its long gun and of the pair beside it
const TAIL = [0, 0.8, 9.9];           // its tail gun's panel
/** Its engines' mouths, left, middle and right: where, half as wide and tall, and the moving part each is on. */
const ENGINES = [
  { at: [-SIDE[0], SIDE[1] + 0.04, 6.6], w: 0.34, h: 0.5, rides: 'left engine' },
  { at: [0, 0.02, 10.9], w: 0.68, h: 0.5, rides: 'middle engine' },
  { at: [SIDE[0], SIDE[1] + 0.04, 6.6], w: 0.34, h: 0.5, rides: 'right engine' },
];
/** Its four veil masts, two down its back and one on each side hull: each a ribbed blade that stands up out of its slot, `lean` off upright. */
const MASTS = [
  { at: [0, 1.15, 3], tall: 1.05, long: 1.4, lean: 0 }, { at: [0, 1.04, 6], tall: 1.05, long: 1.4, lean: 0 },
  ...SIDES.map((s) => ({ at: [s * SIDE[0], SIDE[1] + 0.7, 0.4], tall: 0.95, long: 1.3, lean: 0.25 })),
];

/** What the sim has a part at, first and in its order: how big a circle each is hit in (`r`, wider than it looks), and where that is. */
const HIT = [
  { kind: 'nose', name: 'nose', at: [0, -0.24, -9.4], normal: [0, 0, -1], r: 1.2 },
  ...ENGINES.map(({ at, w }, i) => ({ kind: 'drive', name: `engine-${i + 1}`, at: [at[0], at[1], at[2] - (w > 0.5 ? 0.7 : 0.4)], normal: [0, 0, 1], r: w > 0.5 ? 1.85 : 2.05 })),
  ...MASTS.map(({ at }, i) => ({ kind: 'veilmast', name: `mast-${i + 1}`, at, normal: [0, 1, 0], r: 0.92 })),
  { kind: 'tailgun', name: 'tailgun', at: [0, 0.8, 9.6], normal: [0, 0, 1], r: 1.65 },
];
/** What burns where each kind of part was: which way, how far the wound reaches (units), how long its flames and its smoke. */
const BURNS = { nose: [[0, 0.4, -0.92], 2.2, 5, 26], drive: [[0, 0.3, 0.95], 2.4, 7, 34], veilmast: [[0, 1, 0], 1.3, 3, 0], tailgun: [[0, 0.6, 0.8], 1.6, 4, 0] };

const FITTINGS = [
  ...HIT.map(({ kind, name, at, normal, r }, i) => {
    const [out, reach, long, smoke] = BURNS[kind];
    return { name, kind, at: world(at), normal, size: [2 * r * UNIT, 2 * r * UNIT], wound: { at: world(at), out, r: reach, long, smoke }, ...(kind === 'drive' && { rides: ENGINES[i - 1].rides }) };
  }),
  { name: 'bays', kind: 'bays', at: world([0, -0.9, 1.4]), normal: [0, -1, 0], size: world([2.2, 2.3]), wound: null },
  { name: 'brakes', kind: 'brakes', at: world([0, 0.7, 5.6]), normal: [0, 1, 0], size: world([1.8, 1.9]), wound: null },
];
/** Where the hull itself opens as it is worn down: its back, a side hull, its belly. */
const SCARS = [
  { name: 'back', wound: { at: world([0.6, 0.9, 1]), out: [0.5, 0.86, 0], r: 2.2, long: 5, smoke: 0 } },
  { name: 'claw', wound: { at: world([SIDE[0], SIDE[1] + 0.3, -3]), out: [0.9, 0.4, 0], r: 1.8, long: 4, smoke: 22 } },
  { name: 'flank', wound: { at: world([-1, 0, 5]), out: [-0.96, 0.2, 0], r: 2.2, long: 5, smoke: 30 } },
];

// ---------- what the sim flies ----------

const PAD = 0.18; // a shot is let hit this far outside its thin hulls
/** Its hulls and blades as boxes: middle, and half as wide, tall and long. */
const BODY = [
  [0, -0.2, -7.39, 0.55, 0.42, 3.6], [0, 0.06, 2.8, 1.12, 1.1, 7], [0, 0.6, -2.2, 0.56, 0.7, 3.4],
  ...SIDES.flatMap((s) => [[s * 4.4, SIDE[1], -1.8, 0.5, 0.78, 7.6], [s * 2.4, -0.6, 3.3, 1.8, 0.6, 2.4]]),
].map(([x, y, z, w, h, l]) => world([x, y, z, w + PAD, h + PAD, l]));
const REACHES = LONG / 2;

/** Which of the three it breaks into the point [x, y, z] of it goes to: its left side hull, its middle, its right. */
const pieceOf = ([x]) => (x < -1.5 * UNIT ? 0 : x > 1.5 * UNIT ? 2 : 1);
const BREAKS = [
  { center: world([-4, -1.4, -0.4]), out: [-1.2, -0.2, 0.2], spheres: [world([-4.4, SIDE[1], -3, 1]), world([-4, -1.3, 2.4, 1.1])] },
  { center: world([0, 0.1, 0.6]), out: [0, 0.3, -0.6], spheres: [world([0, 0, -4, 1.2]), world([0, 0, 1.5, 1.5]), world([0, 0, 6.4, 1.5])] },
  { center: world([4, -1.4, -0.4]), from: 1.5, out: [1.2, -0.1, 0.4], spheres: [world([4.4, SIDE[1], -3, 1]), world([4, -1.3, 2.4, 1.1])] },
];
const FALLS = {
  runs: [[0.2, [4.4, SIDE[1], 4], 5], [0.8, [0, 0.6, 7], 6], [1.5, [2.4, -0.6, 3.3], 8], [1.7, [-4.4, SIDE[1], 3], 5], [2, [0, 0.4, -4], 6]].map(([when, at, size]) => [when, world(at), size]),
  at: [[0, 0, 2], [-2.4, -0.6, 3.3]].map(world), large: 9,
};

/** What the sim flies, in the world's units: `mounts` are its parts, in the order its first fittings are. */
export function ghostPlan() {
  return {
    design: 'ghost', reach: REACHES, warship: 1, boxes: BODY, breaks: BREAKS, falls: FALLS,
    mounts: HIT.map(({ kind, at, normal, r }) => ({ kind, variant: 'warship', pos: world(at), normal: [...normal], size: (r * UNIT) / REACHES })),
    parts: BODY.map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])),
    guns: [], engines: ENGINES.map(({ at, w }) => world([...at, w])),
  };
}

// ---------- how it is drawn ----------

const tone = (z, s) => { const a = Math.abs(s); return a > 3 && a < 4 ? 'accent' : a >= 4 ? 'patch' : 'body'; };
const clamp = (v) => Math.min(1, Math.max(-1, v));
const mirrored = (s) => (keys) => (s > 0 ? keys : keys.map(([x, ...r]) => [-x, ...r]));

const _q = new Quaternion(), _e = new Euler(0, 0, 0, 'YXZ');
/** A pose by its turns about x, y and z, yaw first, as the kit's one turn: an axis as long as the angle. */
const turned = (of) => (state) => {
  _q.setFromEuler(_e.set(...of(state)));
  const sin = Math.hypot(_q.x, _q.y, _q.z), k = sin > 1e-9 ? (2 * Math.atan2(sin, _q.w)) / sin : 0;
  return { turn: [_q.x * k, _q.y * k, _q.z * k] };
};

/** Mast `name`: its blade lies flush in its slot and stands up out of it as its fitting opens; gone, three stumps. */
function mast(k, rig, name, { at: [x, y, z], lean, tall, long }) {
  const s = Math.sign(x) || 1, f = face([x, y, z], [0, 0, -1], [-Math.cos(lean), Math.sin(lean) * s, 0]);
  f.box(k, [-long / 2 - 0.12, long / 2 + 0.12], [-0.17, 0.17], [-0.2, 0.05], 'patch', { top: 0.03 });
  f.box(k, [-long / 2, long / 2], [-0.07, 0.07], [-0.1, 0.06], 'soot');
  rig.act(name, { how: 'slide', way: f.n.map((v) => v * tall) }, () => {
    const swept = (a, b, c) => [a - 0.7 * (c + tall), b, c];
    f.box(k, [-long / 2 + 0.06, long / 2 - 0.06], [-0.055, 0.055], [-tall, 0.05], 'metal', { warp: swept });
    for (let i = 0; i < 5; i++) { const a = -long / 2 + 0.16 + (i * (long - 0.4)) / 4.4; f.box(k, [a, a + 0.09], [-0.075, 0.075], [-tall + 0.1, 0], 'vein', { warp: swept }); }
    f.box(k, [-long / 2 + 0.02, long / 2 - 0.02], [-0.08, 0.08], [0, 0.07], 'patch', { warp: swept, top: 0.02 });
  });
  rig.act(name, { when: 'gone' }, () => { for (let i = 0; i < 3; i++) f.box(k, [-long / 2 + i * 0.5, -long / 2 + i * 0.5 + 0.35], [-0.07, 0.06], [-0.05, 0.12 + 0.12 * i], 'dark', { top: 0.04, turn: 0.3 * (i - 1) }); });
}

/** A nose gun let into the hull: a trough, a sleeve, and a barrel whose mouth lights as it is laid; gone, it is bent aside and split. */
function gun(k, rig, [x, y, z], long, r) {
  const both = x > 0;
  k.box([r * 3.3, r * 3, long * 0.66], [x, y, z + long * 0.64], { paint: 'patch', both, nose: [0.62, 0.62], tail: [1.05, 0.9] });
  k.rod([x, y, z + long * 0.3], [x, y, z + long * 0.42], r * 1.3, { seg: 10, paint: 'dark', both });
  rig.act('nose', {}, () => {
    k.rod([x, y, z + long * 0.4], [x, y, z], r, { r1: r * 0.86, seg: 10, paint: 'metal', both });
    k.rod([x, y, z + 0.3], [x, y, z - 0.02], r * 1.25, { seg: 10, paint: 'dark', both });
    k.rod([x, y, z - 0.03], [x, y, z - 0.05], r * 0.7, { seg: 10, paint: 'lamp', both });
  });
  rig.act('nose', { when: 'gone' }, () => k.rod([x, y, z + long * 0.4], [x + r * 1.6, y + r, z + long * 0.16], r, { r1: r * 1.5, seg: 6, paint: 'dark', both }));
}

/** A low canopy: a wedge of dark glass in a frame, nothing standing over the back. */
function canopy(k, [z0, z1], w, y, tall) {
  const m = (t) => z0 + (z1 - z0) * t, sect = [[0, 1], [0.38, 0.92], [0.8, 0.34], [1, -0.3], [1, -1], [0, -1]];
  const C = k.hull([[m(0), 0.1, 0.03, 0.3, 0, y], [m(0.3), w * 0.72, tall * 0.62, 0.3, 0, y], [m(0.55), w, tall, 0.3, 0, y], [m(0.8), w * 0.86, tall * 0.78, 0.3, 0, y], [m(1), w * 0.4, 0.05, 0.3, 0, y - 0.05]], { section: sect, paint: (z, s) => (Math.abs(s) < 3 && z < m(0.6) ? 'dark' : 'body') });
  for (const t of [0.28, 0.45]) k.plate(C, [m(t), m(t) + 0.09], [0, 3], { rise: 0.035, both: true, paint: 'body' });
  k.plate(C, [m(0.04), m(0.62)], [0, 0.14], { rise: 0.04, both: true, paint: 'body' });
  k.plate(C, [m(0.6), m(0.94)], [0.1, 2.6], { rise: 0.05, both: true, paint: 'patch' });
}

/** A flat door of fitting `name` on face `f` that swings out: by its upper edge (`side` 1) or its lower (-1). */
function door(k, rig, name, f, [a0, a1], [b0, b1], side, paint = 'body', when = 'always') {
  rig.act(name, { when, how: 'turn', hinge: f.at((a0 + a1) / 2, side > 0 ? b1 : b0, 0.02), axis: side > 0 ? f.u.map((v) => -v) : f.u }, () => f.box(k, [a0, a1], [b0, b1], [0, 0.07], paint, { top: 0.02 }));
}

/** The tail gun, sunk in the hull over the middle engine: a flush panel in a low fairing, and two short barrels behind it. */
function tailGun(k, rig, [x, y, z], w) {
  k.hull([[z - 3, w * 0.5, 0.02, 0.5, x, y - 0.06], [z - 1.2, w + 0.1, 0.2, 0.5, x, y - 0.02], [z - 0.02, w + 0.08, 0.2, 0.5, x, y]], { section: 'block', ends: ['body', 'soot'], paint: 'body' });
  const f = face([x, y - 0.02, z + 0.13], [1, 0, 0], [0, 1, 0]); // looks aft
  rig.act('tailgun', {}, () => { for (const s of SIDES) { k.rod([x + s * w * 0.46, y, z - 0.3], [x + s * w * 0.46, y, z + 0.1], 0.075, { seg: 8, paint: 'metal' }); k.rod([x + s * w * 0.46, y, z + 0.1], [x + s * w * 0.46, y, z + 0.12], 0.06, { seg: 8, paint: 'lamp' }); } });
  door(k, rig, 'tailgun', f, [-w, w], [0.01, 0.17], 1, 'body', 'whole');
  door(k, rig, 'tailgun', f, [-w, w], [-0.17, -0.01], -1, 'body', 'whole');
  rig.act('tailgun', { when: 'gone' }, () => { for (const s of SIDES) k.rod([x + s * w * 0.4, y, z - 0.3], [x + s * w * 0.9, y + 0.12 * s, z + 0.16], 0.08, { r1: 0.05, seg: 5, paint: 'dark' }); });
}

/** Engine `i` on gimbals: its mouth swings against the turn. Shot off, the whole bell is gone and a torn collar is left. */
function engine(k, rig, i, lean = 0.42) {
  const { at: [x, y, z], w, h, rides } = ENGINES[i];
  k.move([x, y, z - h * 1.3], turned((s) => [-lean * s.pitch, lean * s.yaw, 0]), () => k.bell([x, y, z], w, h, { ring: 'slot', both: false, still: true, long: 1.5, petals: 'dark' }), { name: rides });
  rig.act(`engine-${i + 1}`, { when: 'gone' }, () => {
    for (let j = 0; j < 6; j++) { const a = j * 1.05 + 0.4, c = Math.cos(a) * w * 0.9, d = Math.sin(a) * h * 0.85; k.rod([x + c, y + d, z - 1.4], [x + c * (1.1 + 0.3 * (j % 2)), y + d * 1.2, z - 0.7 + 0.18 * (j % 3)], 0.09, { r1: 0.03, seg: 5, paint: j % 2 ? 'metal' : 'soot' }); }
  });
}

/** The torpedo doors in its belly and the brakes on its back. */
function doors(k, rig, [bx, by, bz], [tx, ty, tz], long = 1.15, wide = 0.23) {
  for (const s of SIDES) {
    const f = face([s * bx, by, bz], [0, 0, -s], [-s * 0.5, -0.87, 0]), g = face([s * tx, ty, tz], [0, 0, -s], [-s * 0.62, 0.78, 0]);
    f.box(k, [-long, long], [-wide, wide], [-0.2, 0.02], 'soot');
    door(k, rig, 'bays', f, [-long, long], [0.01, wide + 0.02], 1, 'patch');
    door(k, rig, 'bays', f, [-long, long], [-wide - 0.02, -0.01], -1, 'patch');
    door(k, rig, 'brakes', g, [-0.8 * long, 0.8 * long], [-wide, wide], s, 'patch');
  }
}

/** The side hull on side `s` (1 right) on its blade, and what rides it: the flap along the blade's back, a rudder, its engine. */
function sideHull(k, rig, s) {
  const X = s * SIDE[0], Y = SIDE[1], name = s > 0 ? 'right' : 'left', m = mirrored(s);
  const tip = ({ pitch, roll }) => clamp(pitch - s * roll);
  k.move([0.7 * s, 0.05, 4.4], turned((q) => [0.16 * tip(q), -s * (-0.13 * q.boost + 0.1 * q.brake), s * (0.1 * q.brake - 0.07 * q.boost) + 0.13 * q.roll]), () => {
    k.wing(m([[0.5, 0.08, 1.8, 6.8, 0.96], [2.2, -0.38, 1.2, 5.1, 0.64], [4.5, -1.57, -1.2, 2.3, 0.44]]), { section: WING, both: false, paint: (i, b) => (b < 0.12 ? 'accent' : b > 0.72 ? 'patch' : 'body') });
    const O = k.hull([[-10.2, 0.02, 0.04, 0.08, X - 0.55 * s, Y - 0.32], [-7.6, 0.19, 0.3, 0.42, X - 0.28 * s, Y - 0.2], [-2.6, 0.4, 0.64, 0.8, X, Y], [2.2, 0.5, 0.76, 0.86, X, Y], [5.6, 0.42, 0.56, 0.6, X, Y + 0.04]], { section: KNIFE, ends: ['body', 'dark'], paint: tone });
    for (const q of SIDES) {
      for (let i = 0; i < 3; i++) { const z = -6.8 + i * 3.7; k.plate(O, [z, z + 3.45], q > 0 ? [1.1, 1.94] : [-1.94, -1.1], { rise: 0.03, slant: 0.4 * q, paint: i % 2 ? 'patch' : 'body' }); }
      k.plate(O, [-5.4, 4.6], q > 0 ? [4.1, 4.9] : [-4.9, -4.1], { rise: 0.025 });
    }
    k.box([0.84, 0.98, 1.0], [X, Y + 0.04, 5.7], { paint: 'dark', both: false, tail: [0.86, 0.8] }); // the engine's housing
    mast(k, rig, s > 0 ? 'mast-3' : 'mast-4', MASTS[s > 0 ? 2 : 3]);
    k.move([2.2 * s, -0.36, 4.6], turned((q) => [0.55 * tip(q) - 0.6 * q.brake, 0, 0]), () => k.wing(m([[1.0, -0.05, 6.05, 7.3, 0.32], [3.9, -1.3, 3.0, 4.0, 0.22]]), { section: WING, both: false, paint: 'patch' }), { name: `${name} flap` });
    k.move([X, Y, 4.4], turned((q) => [0, -0.45 * q.yaw - s * 0.45 * q.brake, 0]), () => { // a long thin blade out of its tail, a short one under it
      k.fin([[0, 0], [2.0, 2.9], [2.0, 3.5], [0, 1.9]], 0.16, [X, Y + 0.38, 3.4], 0.55 * s, { both: false, paint: 'body' });
      k.fin([[0, 0], [-0.95, 1.5], [-0.95, 2.0], [0, 1.4]], 0.14, [X, Y - 0.38, 3.8], 0.5 * s, { both: false, paint: 'patch' });
    }, { name: `${name} rudder` });
    engine(k, rig, s > 0 ? 2 : 0);
  }, { name: `${name} side hull` });
}

function* draw(k, rig) {
  const H = k.hull([[-6.8, 0.36, 0.36, 0.38, 0, -0.2], [-4, 0.8, 0.78, 0.82, 0, -0.08], [0, 1.16, 1.12, 1.1, 0, 0], [4, 1.2, 1.18, 1.08, 0, 0], [8, 0.92, 0.94, 0.86, 0, 0.02], [9.8, 0.74, 0.72, 0.68, 0, 0.02]], { section: KNIFE, ends: ['soot', 'dark'], paint: tone });
  // The split nose: two long jaws with the gun between them.
  const J = k.hull([[-11, 0.02, 0.04, 0.07, 0.22, -0.44], [-9.2, 0.15, 0.2, 0.26, 0.33, -0.36], [-6.4, 0.27, 0.34, 0.41, 0.46, -0.2], [-3.4, 0.33, 0.4, 0.5, 0.54, -0.1]], { section: KNIFE, both: true, ends: ['body', 'body'], paint: tone });
  k.plate(J, [-9.4, -6.2], [1.1, 1.94], { rise: 0.03, both: true, paint: 'patch' });
  gun(k, rig, NOSE_GUN, 4.2, 0.16);
  gun(k, rig, CHEEK_GUN, 2.6, 0.12);
  armour(k, H, [-3.6, 9.4], 4, [1.08, 1.94], { rise: 0.035, gap: 0.12, slant: 0.5, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
  armour(k, H, [-3.4, 9.2], 3, [4.08, 4.92], { rise: 0.03, gap: 0.12, slant: -0.4 });
  armour(k, H, [2.4, 9.2], 2, [0.12, 0.9], { rise: 0.03, gap: 0.12, paint: (i) => (i % 2 ? 'body' : 'patch') });
  canopy(k, [-5.6, 1.2], 0.56, 0.56, 0.72);
  doors(k, rig, [0.93, -0.72, 1.4], [0.72, 0.68, 5.6]);
  mast(k, rig, 'mast-1', MASTS[0]);
  mast(k, rig, 'mast-2', MASTS[1]);
  k.box([1.48, 1.34, 0.8], [0, 0.02, 9.9], { paint: 'dark', both: false, tail: [0.88, 0.76] });
  tailGun(k, rig, TAIL, 0.38);
  engine(k, rig, 1);
  yield;
  for (const s of SIDES) {
    k.move([0.72 * s, -0.08, -3.2], turned((q) => [-0.5 * clamp(q.pitch + 0.4 * s * q.roll) + 0.65 * q.brake, 0, 0]), () => k.wing(mirrored(s)([[0.6, -0.08, -4.0, -2.6, 0.2], [2.05, 0.2, -2.5, -1.85, 0.1]]), { section: WING, both: false, paint: 'body' }), { name: `${s > 0 ? 'right' : 'left'} foreplane` });
  }
  for (const s of SIDES) { yield; sideHull(k, rig, s); }
}

/** The mouths of its nose guns in the order they fire, in the world's units: the long one, the right of the pair, the left. */
export const NOSE_MOUTHS = Object.freeze([NOSE_GUN, CHEEK_GUN, [-CHEEK_GUN[0], CHEEK_GUN[1], CHEEK_GUN[2]]].map((at) => Object.freeze(world(at))));
/** The two mouths of its tail gun, in the world's units. */
export const TAIL_MOUTHS = Object.freeze(SIDES.map((s) => Object.freeze(world([TAIL[0] + 0.17 * s, TAIL[1], TAIL[2] + 0.2]))));
/** Where its torpedoes drop from, in the world's units, and half as wide as they come out of. */
export const BAY = Object.freeze(world([0, -1.6, 1.4])), BAY_HALF = 1.1 * UNIT;
/** Where its engines' lines come from: each mouth, left, middle and right, in the world's units, and the moving part it is on. */
export const LINES = Object.freeze(ENGINES.map(({ at, rides }) => Object.freeze({ at: Object.freeze(world(at)), rides })));

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** Its design, as the others' (stormfort.js), and what a fighter's has more: `flies`, its hull moves by how it is flown; `veil`, it can go under one; an engine's `rides`, the moving part that goes with it. In `look`, `grain`: its wounds are so many times finer than a great warship's; `plates`: so many panels to one of theirs. */
export const GHOST = freeze({
  id: 'ghost', name: 'Ghost', unit: UNIT, length: LONG, fittings: FITTINGS, scars: SCARS, pieces: BREAKS.length, pieceOf, draw, flies: true, veil: true,
  look: { // slate in plates of slightly different greys: nobody's colours
    paints: { body: 0x606b78, accent: 0x8f9aa8, patch: 0x4e5864, dark: 0x232930, metal: 0x6b7580, glass: 0x0a1118, soot: 0x08090b, fire: 0xe0936a, lamp: 0xffa060, flesh: 0xb9bdc4, vein: 0x8f97cc },
    fill: 0.6, window: 0.5, lamp: 2.2, grain: 4, plates: 0.46, flame: { color: 0xe0936a, long: 46, radius: 11, burn: 0.25 },
  },
});
