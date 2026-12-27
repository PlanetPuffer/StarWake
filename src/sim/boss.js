// The bosses' numbers and phases, and ship shapes. A boss (the carrier mothership, the dreadnought or the
// leviathan) is a hull with parts: separate ships mounted on it. A ship is hit as one sphere (its bounding radius,
// scaled) unless it has a hull: simple solids in its own frame (see solids.js), the boxes of its plan's `boxes` (each
// perhaps turned about its upright axis) and the solids of its `solids` (a capital ship's), held in a bounding box that
// is checked before any solid is. A mounted ship (a turret, a hangar bay, a vent, a body segment or a node) does not fly:
// each step it is pinned to its mount. A leviathan's segments are laid along its trail (the path its head flew),
// and its nodes ride on them; an ovarch's glands lie under its plates.
import { drawnUp } from './lunge.js';
import { OVARCH_GROWN } from '../gen/shipplan.js';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { reachesSphere, segmentSphereHit } from './collision.js';
import { FREE } from './staying.js';
import { boundsEntry, makeSolid, solidBounds, solidEntry, solidGap, solidOut, solidSpread } from './solids.js';
import { frameOpen } from './launchdoors.js';
import { work } from './work.js';

export const BOSS_ARMOR = 0.4;     // a boss's hull takes this share of the damage while one of its guards stands
export const GUARD_TEARS = 0.12;   // all of a boss's guards together tear this share of its maximum hull off it, each its even part; in a fight in stages (BOSS_FORMS) each stage's do
export const CARRIER_FIGHTERS = 6; // a carrier launches no more while this many of its fighters fly
/**
 * The swept beams (see beam.js) by the role that carries one: seconds it charges and sweeps a pass, how fast its arc's
 * centre turns after the player (a speed across the line), how far it reaches (it charges only at a player inside it),
 * what a pass that touches the player hurts (times the sector's damage scale; each beam of a fan once), how near its
 * line counts, and the angle between the beams of a fan (its pattern's `split` of them).
 */
export const BEAMS = Object.freeze({
  dreadnought: Object.freeze({ charge: 2, sweep: 3, track: 52, range: 1100, damage: 45, width: 6.4, fan: 0 }),
});

/** The Prism keeps its lance's mouth, 200 ahead of its middle, as far from you as it was when that stood 26 ahead of it: its range is that much more. */
const LANCE_LONGER = 174;
/**
 * Each boss's phases, from its hull fraction `at` down, with the turrets' fire-interval scale and the range it keeps
 * from the player. The carrier's: seconds between a bay's launches (in its second, the one its bays are open in; its
 * turrets are gone by then, and `fire` keeps its parts' fire interval a number), between its hull's flak shells and between its
 * side flares (it keeps no range: it flies a course, see course.js). The dreadnought's: its beam's pattern (seconds
 * between sweeps, `cooldown`, Infinity while it is not out, passes per sweep, the arc's width in radians and the beams
 * in its fan, `split`), seconds between its racks' missiles (Infinity: none) and what a phase adds to the seconds
 * between its broadsides (`reload`; in its last, its form's `last`); it flies a course too, and in a phase that `closes` it bears down on you for its
 * beam, to that near (see dreadnought.js). The Arsenal's are what its doors go by (see launchdoors.js). The leviathan's: seconds
 * between charges and between its spits (each a tenth shorter for each node it has lost), the spores its tail sheds as a charge starts, and whether it `coil`s round
 * the player between charges (it has no turrets; `fire` keeps its parts' fire interval a number). The
 * Storm Fort's and the Organ's: its range is how far off it lets the player be before it comes after them (stormfortfight.js, organfight.js). The ovarch's: seconds between the
 * shoals it births, between its clutches of eggs, between its acid
 * arrangements and between its bursts, and the part it
 * `shed`s as the phase begins (its plates, in the third); its range is how far off it hangs. The prism's: seconds
 * from one thick lance to the next (`lance`) and between the two volleys of crystals in each gap (`second`), and, come
 * apart, between the Splinter's volleys (`crystals`), the Lancer's lances (`thin`) and the shots the Guard sends on
 * (`boost`); its range is how far off it hangs; in a phase that `shatters` it comes apart into three ships and joins
 * again (see shatter.js and the world's stepSplit). The Ironmaw's: seconds its
 * railgun rests between shots, seconds between launching its shock machines and the most of them it has flying,
 * seconds between its shrapnel spits (`spew`), between each saw's blades (`blade`) and between its jaws' slams (`slam`,
 * Infinity: shut, until its third); its range is how far off it closes to. The maelstrom's: how long its arms stay
 * shut in a breath (`closed`) and how many orbs it flings at once (`orbs`, see maelstromfight.js); its range is how far
 * off it lets the player be before it drifts after them.
 */
export const BOSS_PHASES = Object.freeze({
  carrier: Object.freeze([
    Object.freeze({ at: 1, fire: 1, flak: 1 }),
    Object.freeze({ at: 0.65, launch: 6, fire: 1, flak: 0.8, flares: 8 }),
    Object.freeze({ at: 0.3, fire: 1, flak: 0.6 }),
  ]),
  arsenal: Object.freeze([
    Object.freeze({ at: 1, fire: 1 }),
    Object.freeze({ at: 0.6, fire: 1 }),
    Object.freeze({ at: 0.3, fire: 1 }),
  ]),
  dreadnought: Object.freeze([
    Object.freeze({ at: 1, cooldown: Infinity, salvo: Infinity, reload: 0, fire: 1 }),
    Object.freeze({ at: 0.65, cooldown: Infinity, salvo: 9, reload: -1, fire: 2 / 3 }),
    Object.freeze({ at: 0.3, cooldown: 4, passes: 2, arc: (120 * Math.PI) / 180, split: 1, salvo: Infinity, fire: 0.5, closes: 420 }),
  ]),
  leviathan: Object.freeze([
    Object.freeze({ at: 1, cooldown: 7, spores: 0, spit: 6, coil: false, fire: 1, range: 220 }),
    Object.freeze({ at: 0.6, cooldown: 5.5, spores: 0, spit: 5, coil: false, fire: 1, range: 200 }),
    Object.freeze({ at: 0.3, cooldown: 11, spores: 3, spit: 6, coil: true, fire: 1, range: 75 }),
  ]),
  prism: Object.freeze([
    Object.freeze({ at: 1, lance: 4.5, second: 1.4, fire: 1, range: 420 + LANCE_LONGER }),
    Object.freeze({ at: 0.6, lance: 4, second: 1.3, crystals: 0.8, thin: 3, boost: 7, fire: 1, range: 400 + LANCE_LONGER, shatters: true }),
    Object.freeze({ at: 0.3, lance: 3.5, second: 1.2, crystals: 0.7, thin: 2.5, boost: 6, fire: 1, range: 380 + LANCE_LONGER, shatters: true }),
  ]),
  ironmaw: Object.freeze([
    Object.freeze({ at: 1, rail: 8, launch: 12, machines: 1, spew: 7, blade: 5, slam: Infinity, fire: 1, range: 380 }),
    Object.freeze({ at: 0.6, rail: 6, launch: 9, machines: 2, spew: 6, blade: 4.5, slam: Infinity, fire: 0.7, range: 380 }),
    Object.freeze({ at: 0.3, rail: 4.5, launch: 7, machines: 2, spew: 5, blade: 4, slam: 6, fire: 0.5, range: 300 }),
  ]),
  ovarch: Object.freeze([
    Object.freeze({ at: 1, brood: 12, clutch: Infinity, acid: 5.0, burst: 14, fire: 1, range: 260 + OVARCH_GROWN }),
    Object.freeze({ at: 0.6, brood: 10, clutch: 8, acid: 1.8, burst: 11, fire: 1, range: 260 + OVARCH_GROWN }),
    Object.freeze({ at: 0.3, brood: 8, clutch: Infinity, acid: 1.4, burst: 9, shed: 'plate', fire: 1, range: 260 + OVARCH_GROWN }),
  ]),
  ghost: Object.freeze([{ at: 1, fire: 1 }, { at: 0.6, fire: 0.85 }, { at: 0.3, fire: 0.7 }].map(Object.freeze)), // (ghostfight.js)
  // The Swarm's stages are its command drones': `fallen` of them down, `at` its hull at the most then.
  droneswarm: Object.freeze([1, 2 / 3, 1 / 3].map((at, fallen) => Object.freeze({ at, fallen, fire: 1 }))),
  stormfort: Object.freeze([1, 2 / 3, 1 / 3].map((at) => Object.freeze({ at, fire: 1, range: 480 }))),
  organ: Object.freeze([1, 0.8, 0.5].map((at) => Object.freeze({ at, fire: 1, range: 600 }))),
  maelstrom: Object.freeze([
    Object.freeze({ at: 1, closed: 5, orbs: 2, fire: 1, range: 600 }),
    Object.freeze({ at: 0.6, closed: 5, orbs: 3, fire: 0.7, range: 600 }),
    Object.freeze({ at: 0.3, closed: 4, orbs: 4, fire: 0.5, range: 600 }),
  ]),
});
/** One of the Carrier's forms, `fit` of it fitted (gen/warships/carrier.js): `gun` and `bay` the hull of each deck gun and bay. */
const carrierForm = ({ from, fit, hull, knee, free, gun, bay, every, flak, mines = false, escort = null }) => ({ from, fit, hull, knee, free, flak, mines, escort, parts: {
  deckgun: { stage: 1, hull: gun, fire: every }, hangar: { stage: 2, hull: bay }, bridge: { stage: 3 },
} });
/** One of the Dreadnought's forms: its small turrets fire `small` times as slowly, its slabs' and racks' hull is `guard`; one that `rolls` does so in its second stage (dreadnought.js), and its great guns rest `last` seconds longer in its last: less where it rolls, for held level for its beam its small turrets seldom reach one off its side. */
const dreadnoughtForm = ({ from, fit, knee, free, guard, shell, every, small, last, rolls = false }) => ({ from, fit, hull: 1400, knee, free, rolls, last, parts: {
  slab: { stage: 1, hull: guard }, rack: { stage: 2, hull: guard }, core: { stage: 3 }, broadside: { damage: shell, every }, turret: { fire: small },
} });
/**
 * The bosses fought in stages (the warship bosses design, §4), each a list of its forms, in order: one is flown from
 * sector `from` on, with its own `hull`, `knee` and `free` (see staying.js) and its `parts`: by role, the `stage` a
 * part guards the hull in, which is the phase of that number, and its own `hull`. Until its stage comes a part is shut (see isShut); as the
 * stage ends, what is left of it goes (see the world's updatePhase). A role with no `stage` stands open from first to last
 * and guards nothing, and a part's `damage` (a bolt's) and `fire` (its fire interval's scale) are its form's. `fit`: which
 * of its hulls it flies (see shipplan.js planShip). The Dreadnought's great guns fire a side at a time, `every` so many
 * seconds (see dreadnought.js); its `core` is bare in its last stage, and no guard. Any other boss has no forms: its numbers are its role's, and so is who guards it (see stages.js).
 * (Not frozen, as ai.js ROLE_STATS is not: tests/tools/bossfights.mjs --set tries other numbers.)
 */
export const BOSS_FORMS = {
  carrier: [
    carrierForm({ from: 1, fit: 1, hull: 1200, knee: 0.011, free: 0.0127, gun: 55, bay: 112, every: 0.7, flak: 1.8 }),
    carrierForm({ from: 4, fit: 2, hull: 1380, knee: 0.008, free: 0.0075, gun: 55, bay: 120, every: 0.8, flak: 2, mines: true, escort: 'strafer' }),
    carrierForm({ from: 8, fit: 3, hull: 1380, knee: 0.0044, free: 0.0066, gun: 45, bay: 120, every: 1.11, flak: 2.15, mines: true, escort: 'gunboat' }),
  ],
  dreadnought: [
    dreadnoughtForm({ from: 1, fit: 1, knee: 0.014, free: 0.01, guard: 110, shell: 7.5, every: 6, small: 0.7, last: 2 }),
    dreadnoughtForm({ from: 4, fit: 2, knee: 0.008, free: 0.0075, guard: 110, shell: 6, every: 7, small: 0.8, last: -0.5, rolls: true }),
    dreadnoughtForm({ from: 8, fit: 3, knee: 0.0044, free: 0.0066, guard: 85, shell: 6, every: 8, small: 1.1, last: 1, rolls: true }),
  ],
  organ: [{ from: 1, fit: 1, hull: 2000, knee: 0.02, free: 0.006, parts: {} }, { from: 8, fit: 1, hull: 4000, knee: 0.019, free: 0.003, parts: {} }, { from: 12, fit: 1, hull: 3600, knee: 0.018, free: 0.0035, parts: {} }], // one hull; no part of it is a guard
};
export const SEAT = { pdturret: 0.35, deckgun: 0.35, terracegun: 0.35, bay: 0.3, engine: 0.3, emitter: 0.5, firenode: 0.3, coolant: 0.3, coupling: 0.3, forge: 0.3, root: 0.3, lampgun: 0.35, breech: 0.3, recoilram: 0.3, linewinch: 0.3, sterngate: 0, hornpeak: 0, sterndrive: 0, turret: 0.35, broadside: 0.35, hangar: 0.3, vent: 0.3, slab: 0, nose: 0, drive: 0, tailgun: 0, veilmast: 0.9, rack: 0.3, core: 0, bridge: 0, frame: 0, stormcoil: 0, speargun: 0, organgun: 0, organbay: 0, rail: 0, organsat: 0, hatch: 0, rockets: 0, node: 0.2, plate: 0.4, gland: 0.75, capacitor: 0.55, pulser: 0.45, launcher: 0, buzzblade: 0.05, gear: 0.25, clamp: 0.4, reflector: 0.05, aegisring: 0, scrap: 0.1, tetherarm: 0.9 }; // a part sits this many of its radii out from its mount, along the mount's normal
export const SPACING = 1.5;     // a leviathan's segments sit this many of its head's radii apart along its trail
export const TRAIL_STEP = 1.5;  // its trail keeps a point each time its head has moved this far

const Y = new Vector3(0, 1, 0);
const NOSE = new Vector3(0, 0, -1);
export const SQRT3 = Math.sqrt(3); // a solid grown by a pad along each of its axes reaches up to this many pads farther out
const _m = new Matrix4();
const _q = new Quaternion();
const _v = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _sa = new Vector3();
const _t = new Quaternion();

/**
 * The phase (1–3) a boss of `role` is in with `hull` left of `full` (a share, unless given): points against points, as
 * damage.js stops a hull at its mark, since the share a hull at 0.65 of its points gives back can round to over 0.65.
 */
export function bossPhase(role, hull, full = 1) {
  let phase = 1;
  BOSS_PHASES[role].forEach((p, i) => { if (hull <= p.at * full) phase = i + 1; });
  return phase;
}

/** The phase `boss` has come to: its hull's, or, where its stages are its bodies', one more for each body fallen. */
export const phaseReached = (boss) => (BOSS_PHASES[boss.role][0].fallen === undefined
  ? bossPhase(boss.role, boss.dmg.hull, boss.dmg.hullMax)
  : 1 + boss.split.bodies.filter((b) => !b.alive).length);

/** The form boss `role` flies at sector `s`: the last of its forms (`forms`) from there or before, or null with none. */
export const bossForm = (role, s, forms = BOSS_FORMS) => (Object.hasOwn(forms, role) ? forms[role].findLast((f) => f.from <= s) ?? forms[role][0] : null);

/** The stage the fight with `host` is in: its phase (its first while it has none, as phaseOf). */
export const stageOf = (host) => host.phase ?? 1;

/**
 * Whether ship `e` is a boss's part that is shut away: its stage has not come, or it is a frame of launch doors (its
 * mount's `door`, see launchdoors.js) that is not open, or a Ghost's veil mast that is not up, or an Organ's bay till its doors are open or a guard of its still above them, or a Crescent's gate while it is shut. It does nothing, nothing goes for it, and a shot on it lands on
 * the hull it is shut into (see the world's hurt).
 */
export function isShut(e) {
  const m = e.mount;
  if (!m) return false;
  return (Boolean(m.stage) && m.stage > stageOf(m.host)) || (m.kind === 'veilmast' && m.host.ai.up <= 0) || (m.kind === 'frame' && !frameOpen(m.host.ai.doors, m.door))
    || (m.kind === 'organbay' && m.host.ai.bay.open < 1) || (m.kind === 'rail' && m.offset.y > m.clear) || (m.kind === 'sterngate' && !m.host.gateOpen);
}

/** The ship a hit on `e` is a hit on: a shut part's boss, else `e` itself. */
export const shutInto = (e) => (isShut(e) ? e.mount.host : e);

/**
 * The phase of a host whose role has none (a small machine's, see the world's mountParts): its parts fire at their own
 * rate, turn by their own spin alone and throw nothing.
 */
const NO_PHASES = Object.freeze({ fire: 1 });

/**
 * The phase entry a ship is in now: a boss's by its `phase` (its first while it has none: a boss's role spawned as a
 * plain enemy, not by spawnBoss), or NO_PHASES for a role without phases.
 */
export const phaseOf = (ship) => BOSS_PHASES[ship.role]?.[(ship.phase ?? 1) - 1] ?? NO_PHASES;

/**
 * A ship's hull from its plan: its solids (see solids.js), from its `boxes` (a centre and half-sizes in its own frame,
 * and a yaw it is turned by about the ship's upright axis, 0 if left out) and its `solids` (specs), with `reach`, how
 * far from its centre they go, the box `min`–`max` in its own frame that holds them, and `spread`, how far a pad
 * grows a turned solid past that box along its axes (see solids.js solidSpread); null for a ship that is one sphere.
 */
export function hullOf(plan) {
  const specs = [
    ...(plan.boxes ?? []).map(([x, y, z, hx, hy, hz, yaw = 0]) => ({
      type: 'box', center: [x, y, z], half: [hx, hy, hz], turn: yaw ? new Quaternion().setFromAxisAngle(Y, yaw) : null,
    })),
    ...(plan.solids ?? []),
  ];
  if (specs.length === 0) return null;
  const solids = specs.map(makeSolid);
  const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const s of solids) solidBounds(s, min, max);
  return { solids, min, max, spread: Math.max(...solids.map(solidSpread)), reach: Math.max(...solids.map((s) => s.center.length() + s.extent)), clusters: null };
}

/** The most solids to a cluster (see clustersOf). */
export const CLUSTER_MOST = 6;
/** A cluster's box is grown by this in a test, so rounding never passes over a solid that would be met. */
export const CLUSTER_SLACK = 1e-6;

/**
 * A hull's solids in clusters of near ones, each held in a box, so a test far from a cluster's box passes its
 * solids over without measuring them (a capital's hull is 47 to 173 solids): `{ leaves, nodes }`, each leaf `{ min,
 * max, spread, solids, at }` (no more than CLUSTER_MOST), `at` its solids' places in the hull's list. Split in
 * halves along the way their centres spread most, until each half is small enough. `nodes`: every part of that splitting
 * in its own box, a whole (its `solids` null) before its halves, the leaves among them: a test that does not reach one
 * goes on at `nodes[past]`, over all it holds. Made when first asked for, and again once the hull's solids change (a door,
 * see capitaldoors.js, clears `hull.clusters`).
 */
export function clustersOf(hull) {
  if (hull.clusters) return hull.clusters;
  const leaves = [], nodes = [];
  const split = (list) => {
    const node = { min: null, max: null, spread: 1, solids: null, at: null, past: 0 };
    nodes.push(node);
    if (list.length > CLUSTER_MOST) {
      const [a, b] = halve(list);
      Object.assign(node, { min: a.min.clone().min(b.min), max: a.max.clone().max(b.max), spread: Math.max(a.spread, b.spread) });
    } else {
      Object.assign(node, leafOf(list));
      leaves.push(node);
    }
    node.past = nodes.length;
    return node;
  };
  const halve = (list) => {
    const lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const s of list) {
      lo.min(s.center);
      hi.max(s.center);
    }
    const size = hi.sub(lo), axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    const sorted = [...list].sort((p, q) => p.center[axis] - q.center[axis]), half = sorted.length >> 1;
    return [split(sorted.slice(0, half)), split(sorted.slice(half))];
  };
  split(hull.solids);
  const place = new Map(hull.solids.map((s, i) => [s, i]));
  for (const leaf of leaves) leaf.at = leaf.solids.map((s) => place.get(s));
  return (hull.clusters = { leaves, nodes });
}

/** Cluster `n`'s box and spread grown to hold a solid, a box or a round one, the spread returned: the turned box's half-widths, not its corners, as this is done every step. */
function growBy({ min, max, spread }, { center: c, half, outer, turn }) {
  const x = outer ?? half.x, y = outer ?? half.y, z = outer === undefined ? half.z : half, e = _turned.makeRotationFromQuaternion(turn ?? UNTURNED).elements;
  const a = Math.abs(e[0]), b = Math.abs(e[4]), d = Math.abs(e[8]), f = Math.abs(e[1]), g = Math.abs(e[5]), h = Math.abs(e[9]), i = Math.abs(e[2]), j = Math.abs(e[6]), k = Math.abs(e[10]);
  const wide = a * x + b * y + d * z, high = f * x + g * y + h * z, deep = i * x + j * y + k * z;
  min.set(Math.min(min.x, c.x - wide), Math.min(min.y, c.y - high), Math.min(min.z, c.z - deep));
  max.set(Math.max(max.x, c.x + wide), Math.max(max.y, c.y + high), Math.max(max.z, c.z + deep));
  return Math.max(spread, a + b + d, f + g + h, i + j + k);
}
const _turned = new Matrix4(), UNTURNED = new Quaternion();

/** A hull whose solids have moved (a great walker's legs, each step; boxes and round ones): its bounds, its reach and its clusters' boxes about them again, in place; which solids go together stays as it was. */
export function refitHull(hull) {
  const { nodes } = clustersOf(hull);
  for (let k = nodes.length - 1; k >= 0; k--) { // a whole's halves come after it
    const n = nodes[k];
    n.min.setScalar(Infinity);
    n.max.setScalar(-Infinity);
    n.spread = 1;
    if (n.solids) {
      for (let i = 0; i < n.solids.length; i++) n.spread = growBy(n, n.solids[i]);
      continue;
    }
    const a = nodes[k + 1], b = nodes[a.past];
    n.min.copy(a.min).min(b.min);
    n.max.copy(a.max).max(b.max);
    n.spread = Math.max(a.spread, b.spread);
  }
  hull.min.copy(nodes[0].min);
  hull.max.copy(nodes[0].max);
  hull.spread = nodes[0].spread;
  hull.reach = 0;
  for (const s of hull.solids) hull.reach = Math.max(hull.reach, s.center.length() + s.extent);
}

/** A cluster of `solids`: the box, in the hull's frame, that holds every one, and the most a pad grows one past it (see solids.js solidSpread). */
function leafOf(solids) {
  const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const s of solids) solidBounds(s, min, max);
  return { min, max, spread: Math.max(...solids.map(solidSpread)), solids };
}

/**
 * The solids of `hull` the segment a -> b (in its own frame; a point, where they are one) comes within `pad` of, each grown by it
 * along its own axes as shipHit grows it, by their places in the hull's list, lowest first (into `out`, a list kept for it, from its start): how
 * many. Every solid a point of it is within `pad` of is among them.
 */
export function solidsAlong(hull, a, b, pad, out) {
  const { nodes } = clustersOf(hull), grown = pad + CLUSTER_SLACK, grow = grown * SQRT3;
  let found = 0; // never out.length: a list emptied and pushed to is made again
  for (let k = 0; k < nodes.length;) {
    const node = nodes[k], { solids } = node, reached = boundsEntry(node.min, node.max, a, b, pad * node.spread + CLUSTER_SLACK);
    work.solids++;
    k = reached ? k + 1 : node.past; // nowhere near these: past all it holds
    if (!reached || !solids) continue;
    work.solids += solids.length;
    for (let n = 0; n < solids.length; n++) {
      const s = solids[n], at = node.at[n];
      if (!reachesSphere(a, b, s.center, s.extent + grow) || solidEntry(s, a, b, grown) === null) continue;
      let j = found++;
      for (; j > 0 && out[j - 1] > at; j--) out[j] = out[j - 1];
      out[j] = at;
    }
  }
  return found;
}

/** A point `local` of the ship's own frame, in the world (into `out`). */
export function hullPoint(ship, local, out) {
  return out.copy(local).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
}

/** The world box that holds a ship's hull's own box, however it is turned (into `min` and `max`). */
export function hullBounds(ship, min, max) {
  const h = ship.hull;
  min.set(Infinity, Infinity, Infinity);
  max.set(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < 8; i++) {
    hullPoint(ship, _v.set(i & 1 ? h.max.x : h.min.x, i & 2 ? h.max.y : h.min.y, i & 4 ? h.max.z : h.min.z), _v);
    min.min(_v);
    max.max(_v);
  }
}

/** A ship's maw (its plan's `maw`: where an intake pulls to, a spit leaves and jaws close) in the world, or its middle without one (into `out`). */
export const mawOf = (ship, out) => (ship.plan.maw ? hullPoint(ship, out.fromArray(ship.plan.maw), out) : out.copy(ship.flight.position));

/** A ship's beam emitter (its plan's `emitter`: a dreadnought's, a prism's or one of its three's) in the world (into `out`). */
export const emitterOf = (ship, out) => hullPoint(ship, out.fromArray(ship.plan.emitter), out);

/** A world point in the ship's own frame (into `out`). */
export function toLocal(ship, p, out) {
  return out.copy(p).sub(ship.flight.position).applyQuaternion(_q.copy(ship.flight.quaternion).invert());
}

/**
 * How far `p` is outside a ship with a hull (negative inside): from its nearest solid, or Infinity where that is `most` or
 * farther. A solid whose extent, or whose cluster's box, puts it no nearer than one already measured, or than `most`, is
 * not measured: ask with a `most` where only what is nearer matters.
 */
export function hullGap(ship, p, most = Infinity) {
  toLocal(ship, p, _v);
  const { nodes } = clustersOf(ship.hull), gap = nearestIn(nodes, 0, _v, most);
  return gap < most ? gap : Infinity;
}

/** How far `p`, in the hull's frame, is out of the nearest solid under `nodes[k]` (see clustersOf), or `gap` where none is nearer: its nearer half first, which most often leaves the other unmeasured. */
function nearestIn(nodes, k, p, gap) {
  const { solids } = nodes[k];
  if (solids) {
    for (const s of solids) if (p.distanceTo(s.center) - s.extent < gap) gap = Math.min(gap, solidGap(s, p, gap));
    return gap;
  }
  const one = k + 1, two = nodes[one].past, toOne = boxGap(nodes[one], p), toTwo = boxGap(nodes[two], p), oneFirst = toOne <= toTwo;
  if (Math.min(toOne, toTwo) <= Math.max(gap, 0) + CLUSTER_SLACK) gap = nearestIn(nodes, oneFirst ? one : two, p, gap);
  if (Math.max(toOne, toTwo) <= Math.max(gap, 0) + CLUSTER_SLACK) gap = nearestIn(nodes, oneFirst ? two : one, p, gap);
  return gap;
}

/** How far `p` is outside the box `min`-`max` (0 in it): nothing in it is nearer. */
function boxGap({ min, max }, p) {
  const x = Math.max(min.x - p.x, 0, p.x - max.x), y = Math.max(min.y - p.y, 0, p.y - max.y), z = Math.max(min.z - p.z, 0, p.z - max.z);
  return Math.sqrt(x * x + y * y + z * z);
}

/**
 * Whether `p` is within `pad` of a ship's hull's bounding box (it may touch a solid), checked before any solid is: the
 * cheap test that lets a ship far from a big hull pay nothing for it.
 */
export function nearHull(ship, p, pad) {
  const h = ship.hull;
  if (p.distanceTo(ship.flight.position) >= h.reach + pad) return false;
  toLocal(ship, p, _v);
  return _v.x >= h.min.x - pad && _v.x <= h.max.x + pad && _v.y >= h.min.y - pad && _v.y <= h.max.y + pad && _v.z >= h.min.z - pad && _v.z <= h.max.z + pad;
}

/**
 * How far `p` is outside one of a ship's hull solids (negative inside), with the way out of it at `p`, in the world,
 * into `normal`: straight away from the solid outside it, out through its nearest face inside it (see solids.js).
 * Infinity, unmeasured and `normal` untouched, when its extent, or the face `p` is furthest out of, puts it `within` or farther from `p`.
 */
export function solidContact(ship, solid, p, normal, within = Infinity) {
  toLocal(ship, p, _v);
  if (_v.distanceTo(solid.center) - solid.extent >= within) return Infinity;
  const gap = solidOut(solid, _v, normal, within);
  if (gap === Infinity) return gap;
  normal.applyQuaternion(ship.flight.quaternion);
  return gap;
}

const UPRIGHT = new Set(['organbay', 'turret', 'deckgun', 'veilmast', 'rack', 'frame', 'hatch', 'rockets', 'stormcoil', 'speargun', 'organgun', 'pdturret', 'terracegun', 'emitter', 'firenode', 'coolant', 'coupling', 'forge', 'lampgun', 'breech', 'recoilram', 'linewinch', 'node', 'buzzblade', 'gear', 'plate', 'gland', 'capacitor', 'clamp', 'reflector', 'aegisring', 'scrap', 'tetherarm']); // parts whose top (+Y) faces along their mount's normal

/**
 * A part's mount on `host` from the plan's `{ pos, normal }`: its rest turn on the host turns a turret's, a node's
 * or a gear's (its axis), a plate's, a gland's, a clamp's, a reflector's or a Reaver's scrap plate's top (+Y), or a hangar bay's, a vent's or a battery's face
 * (-Z), to face along the normal, then `roll`ed about it (radians). A node rides `on` a body segment (its mount is in that part's frame); a body segment
 * (`coil`) lies `dist` back along the host's trail. A saw ring is turned `spin` about its axis past its rest, and
 * the world turns it on in the way of `turn` (1 or -1; 0 holds it). A turret fires at a player
 * more than `cone` along its normal (the cosine of the widest angle off it: 0, its whole side of the hull; below 0, a
 * little under its deck too, and it fires past its hull, never through it: see ai.js turret). An ovarch's
 * gland lies `under` its plate (the plate's ship): covered while the plate stands (see the world). A capacitor bank
 * lights in its `order` (see charge.js). A part on a mount that can `detach` rides it until its host launches it;
 * then it is `free`, no longer pinned, and flies (see the world's launchPart). A gear `drives` a part (its ship) or an
 * act of its host's (its name), which it jams when a hit would break it (see the world's jamGear, and jammed). A body of a boss in several
 * has a mount of its host alone, free from its start. A capital ship's parts but its engines and
 * emitters lie in a `section`, an emitter `shields` one, a bay names its hangar slot, `bay`, and its `twin` group (those
 * that burn together), and a Bastion's terrace battery the bays whose doors it guards, `doors` (see gen/capitalplan.js, capitalraid.js and capitaldoors.js).
 * `door`: which of an Arsenal's frames of launch doors a frame is (see launchdoors.js and isShut), else null.
 * `stage`: the one a boss's part guards it in, as its form says (see BOSS_FORMS and the world's addPart), else null.
 */
/**
 * Whether ship `e` rides a host: a boss's part on its mount, pinned and held there, and marked by its host's mark; not
 * one its host has launched (`mount.free`), which flies, and is marked, as a ship of its own.
 */
export const riding = (e) => Boolean(e.mount) && !e.mount.free;

/**
 * Whether a boss has a body to bump into, fly round, target and mark: not while it is in several (`split`), when its own
 * ship is out of the fight and its `bodies`, parts of it flying free, are its bodies: a shattered one's ships (see
 * shatter.js), or all along a boss whose role has `bodies` (see the world's embody).
 */
export const bodily = (boss) => !boss.split;

/** Whether `sim`'s boss is a Swarm: marked at the middle of its drones (its place), as its command drones are mostly dark. */
export const swarming = (sim) => Boolean(sim.boss?.alive && sim.swarm?.boss === sim.boss);

/** The most parts a boss flies free at once: the Ironmaw's three sockets (see the world's launchPart). */
export const MOST_FREE_PARTS = 3;

/** Whether `host`'s act `act` is held: a gear of its that drives it is jammed (see the world's jamGear). */
export const jammed = (host, act) => host.parts.some((p) => p.alive && p.jam > 0 && p.mount.drives === act);

export function createMount(host, { kind, pos = [0, 0, 0], normal = [0, 0, -1], on = null, under = null, drives = null, dist = 0, spin = 0, turn = 0, cone = 0, order = 0, roll = 0, detach = false, section = null, shields = null, bay = null, doors = null, door = null, twin = null }) {
  const n = new Vector3(...normal);
  return {
    host, kind, on, under, drives, dist, offset: new Vector3(...pos), normal: n, spin, turn, cone, order, detach, free: false, section, shields, bay, doors, door, twin, stage: null,
    rest: new Quaternion().setFromUnitVectors(UPRIGHT.has(kind) ? Y : NOSE, n).multiply(_t.setFromAxisAngle(NOSE, roll)),
    up: new Vector3(), // the normal in the world, set by pin
  };
}

/**
 * Pin a mounted ship to its host: seated on its mount at its rest turn, moving with the host. A part that aims (a
 * turret, a dreadnought's battery) turns its guns on their own mount (see pivots.js), its base staying put.
 * A body segment lies on its host's trail, facing up it, nearer its head as it draws up to lunge (see lunge.js); a node is seated on its segment
 * (pinned after it).
 */
export function pin(part) {
  const m = part.mount, f = part.flight;
  if (m.kind === 'coil') {
    const h = m.host.flight;
    along(m.host.trail, h.position, m.dist * drawnUp(m.host.ai), f.position, _a);
    f.quaternion.setFromRotationMatrix(_m.lookAt(f.position, _b.copy(f.position).add(_a), m.up.copy(Y).applyQuaternion(h.quaternion)));
    f.velocity.copy(h.velocity);
    return;
  }
  const h = (m.on ?? m.host).flight;
  m.up.copy(m.normal).applyQuaternion(h.quaternion);
  f.position.copy(m.offset).applyQuaternion(h.quaternion).add(h.position).addScaledVector(m.up, part.radius * SEAT[m.kind]);
  f.velocity.copy(m.vel ?? h.velocity); // its own, of one that moves about its host (organfight.js)
  f.quaternion.copy(h.quaternion).multiply(m.rest);
  if (m.spin) f.quaternion.multiply(_t.setFromAxisAngle(Y, m.spin));
}

/**
 * A leviathan's trail: the points its head has passed, newest first, each TRAIL_STEP or more from the one before,
 * enough of them to reach `length` back. It starts straight behind the head (along its +Z).
 */
export function createTrail(flight, length) {
  const back = _v.set(0, 0, 1).applyQuaternion(flight.quaternion);
  const points = [];
  for (let i = 1; i <= Math.ceil(length / TRAIL_STEP) + 1; i++) points.push(flight.position.clone().addScaledVector(back, i * TRAIL_STEP));
  return { points };
}

/** The head is at `head`: once it is TRAIL_STEP from the newest point it becomes one, and the oldest goes. */
export function follow(trail, head) {
  const pts = trail.points;
  if (head.distanceTo(pts[0]) < TRAIL_STEP) return;
  pts.unshift(pts.pop().copy(head));
}

/**
 * The point `dist` back along the trail from the head at `head` (into `out`), and the way along it toward the
 * head there (into `dir`). Past the trail's end, its last point.
 */
export function along(trail, head, dist, out, dir) {
  const pts = trail.points;
  let from = head, left = dist;
  for (const to of pts) {
    const len = from.distanceTo(to);
    if (len > 1e-9) {
      dir.copy(from).sub(to).divideScalar(len);
      if (left <= len) return out.copy(from).addScaledVector(dir, -left);
      left -= len;
    }
    from = to;
  }
  return out.copy(from);
}

/** The radius of a ship with no hull as shots and blasts meet it: its own, or its `hitRadius` (the Switchblade's, by its wings). What it bumps into reads `radius`. */
export const shotRadius = (ship) => ship.hitRadius ?? ship.radius;

/** Where the line from `from` to the middle of a ship with hit boxes meets them; null for one hit as a sphere. */
export function hullEntry(ship, from) {
  if (!ship.hull) return null;
  const t = shipHit(ship, from, ship.flight.position, 0, 1);
  return t === null ? null : from.clone().lerp(ship.flight.position, t);
}

/**
 * Where (0–1) the segment p0 → p1 first comes within `pad` of the ship, or null. A ship with a hull is its solids
 * (each grown by `pad` along its own axes), tested only once the segment reaches the sphere its reach makes and its
 * bounding box, and each only once it reaches the sphere its extent makes, each sphere grown by the most a pad grows a
 * solid's corner; any other is its shotRadius times `scale`.
 */
export function shipHit(ship, p0, p1, pad, scale) {
  if (!ship.hull) return segmentSphereHit(p0, p1, ship.flight.position, shotRadius(ship) * scale + pad);
  const h = ship.hull;
  if (!reachesSphere(p0, p1, ship.flight.position, h.reach + pad * SQRT3)) return null;
  toLocal(ship, p0, _a);
  toLocal(ship, p1, _b);
  if (!boundsEntry(h.min, h.max, _a, _b, pad * h.spread)) return null;
  let best = null;
  const grow = pad * SQRT3;
  const { nodes } = clustersOf(h);
  for (let k = 0; k < nodes.length;) {
    const node = nodes[k], { solids } = node;
    work.solids++;
    const reached = boundsEntry(node.min, node.max, _a, _b, pad * node.spread + CLUSTER_SLACK);
    k = reached ? k + 1 : node.past; // nowhere near these: past all it holds
    if (!reached || !solids) continue;
    work.solids += solids.length;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (!reachesSphere(_a, _b, s.center, s.extent + grow)) continue; // nowhere near this one
      const t = solidEntry(s, _a, _b, pad);
      if (t !== null && (best === null || t < best)) best = t;
    }
  }
  return best;
}

/**
 * The way out of a ship at `p`, in the world, into `out`: through its nearest hull solid (see solidContact), or
 * straight out from its centre when it is one sphere.
 */
export function awayFrom(ship, p, out) {
  if (!ship.hull) return out.copy(p).sub(ship.flight.position).normalize();
  let best = Infinity;
  for (const s of ship.hull.solids) {
    const gap = solidContact(ship, s, p, _sa);
    if (gap < best) {
      best = gap;
      out.copy(_sa);
    }
  }
  return out;
}

/** How far `p` is outside the ship (negative inside): from its hull (`most` as for hullGap), or its shotRadius times `scale`. */
export function shipGap(ship, p, scale, most = Infinity) {
  return ship.hull ? hullGap(ship, p, most) : ship.flight.position.distanceTo(p) - shotRadius(ship) * scale;
}
