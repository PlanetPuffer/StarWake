// The Hive-ark's parts (see hiveplan.js): the breakable ships pinned on it, machines that grew, each known by its
// shape and by what of it is lit: a sac a caged pod with light between its ribs, a spitter a gun on a drum, a veil
// gland a bright bead held up by tall claws, a nerve knot a flat six-sided pit with cables running out of it, a
// bladder a grate over a burning throat. Its roots are planned in shipplan.js. Each design draws from its stream
// exactly as often as the one it stands for did, so a part's size is the same seed's (see finishPlan): the sim's parts
// are these plans' radii.
import { part, tube } from './parts.js';
import { FLAK_MOUNT, UPRIGHT, finishPlan, reachOf, rootDesign, sink, spot } from './shipplan.js';

const glow = (d, pos, opts = {}) => part('core', 'sphere', [d, d, d], pos, { material: 'glow', ...opts });

/**
 * How far `parts` are drawn from their centre: a tube by the points it runs through (the box they fill, which a plain
 * part is measured by, reaches well past them, and would draw the whole part small).
 */
const drawnReach = (parts) => Math.max(...parts.map((p) => (p.path ? Math.max(...p.path.map((v) => Math.hypot(...v.map((x, i) => x + p.pos[i])))) + p.girth / 2 : reachOf([p]))));
const built = (design, parts) => ({ design, parts, engines: [], guns: [], reach: drawnReach(parts) });

/** `n` angles evenly round, from `on`. */
const round = (n, on = 0) => Array.from({ length: n }, (_, k) => on + (k / n) * Math.PI * 2);

/** A sac, its mouth toward -Z: a dark pod caged in six ribs, a strip of light between each two. */
function sacDesign(r) {
  const parts = [part('hull', 'sphere', [3.5, 3.5, 3.3], [0, 0, 0.1], { material: 'dark' }), part('root', 'ring', [3.4, 3.4, 0.7], [0, 0, 1.3], { material: 'accent' }), part('lip', 'ring', [1.5, 1.5, 0.55], [0, 0, -1.75])];
  const eggs = r.int(4, 5); // the draws of the clutch of eggs it stands for, so a sac keeps its seed's size
  for (let k = 0; k < eggs; k++) r.range(0, 1), r.range(0, 1);
  for (const a of round(6)) {
    const at = (d, z, on = 0) => [Math.cos(a + on) * d, Math.sin(a + on) * d, z];
    parts.push(tube('rib', [at(1.6, 1.4), at(2.05, 0.1), at(1.6, -1.2), at(0.75, -2)], 0.62, 0.5));
    parts.push(tube('glow', [at(1.45, 1.1, 0.52), at(1.78, 0, 0.52), at(1.35, -1.15, 0.52), at(0.7, -1.7, 0.52)], 0.42, 0.5, { material: 'glow' }));
  }
  return built('sac', parts);
}

/** A propulsion bladder, its vent toward -Z (aft, as it is mounted): a grate of hoops and bars over the fire. */
function bladderDesign() {
  const parts = [part('hull', 'ring', [2.9, 2.9, 0.9], [0, 0, 0.1], { material: 'accent' }), part('core', 'sphere', [2.5, 2.5, 0.5], [0, 0, 0.1], { material: 'glow' })];
  for (const d of [0.9, 1.8]) parts.push(part('grate', 'ring', [d, d, 0.35], [0, 0, 0.42], { material: 'dark' }));
  for (const a of round(6)) {
    const at = (d, z) => [Math.cos(a) * d, Math.sin(a) * d, z];
    parts.push(tube('rib', [at(0.3, 0.5), at(0.9, 0.5), at(1.45, 0.35)], 0.3, 1, { material: 'dark' }));
  }
  return built('bladder', parts);
}

/** A veil gland, its top facing out: a bright bead held up by tall claws that curve in over it. */
function glandDesign(r) {
  const claws = r.chance(0.5) ? 3 : 4;
  const parts = [part('hull', 'cylinder', [2.2, 2.2, 0.8], [0, -0.3, 0], { rot: UPRIGHT, material: 'accent', taper: [0.75, 0.75] }), part('core', 'sphere', [1.35, 1.5, 1.35], [0, 0.95, 0], { material: 'glow' })];
  for (const a of round(claws)) {
    const at = (d, y) => [Math.sin(a) * d, y, Math.cos(a) * d];
    parts.push(tube('horn', [at(0.9, -0.4), at(1.35, 0.7), at(1.2, 1.9), at(0.45, 2.75)], 0.5, 0.35, { material: 'chitin' }));
  }
  return built('crown', parts);
}

/** A nerve knot, its top facing out: a flat six-sided block, a lit pit in it, cables running out all round. */
function knotDesign(r) {
  const turn = r.chance(0.5) ? 0.26 : -0.26;
  const parts = [part('hull', 'cylinder', [2.7, 2.7, 0.7], [0, 0, 0], { rot: UPRIGHT, material: 'body', sides: 6, taper: [0.85, 0.85] }), part('lip', 'ring', [2.2, 2.2, 0.25], [0, 0.38, 0], { rot: UPRIGHT, material: 'dark' }), part('core', 'cylinder', [1.6, 1.6, 0.2], [0, 0.4, 0], { rot: UPRIGHT, material: 'glow', sides: 6 })];
  for (const a of round(6, turn)) {
    const at = (d, y) => [Math.sin(a) * d, y, Math.cos(a) * d];
    parts.push(tube('cord', [at(1.15, 0.2), at(1.75, 0.3), at(2.2, -0.3)], 0.5, 0.9, { material: 'accent' }));
  }
  return built('tangle', parts);
}

/** A bare rooted gun: a stalk on a mat of roots under a swollen head, its gullet its one gun, turning on a flak gun's mount. */
export function bareSpitter(r) {
  const tall = r.range(1.8, 2.6), y = 1.1 + tall + 0.7;
  const head = { pivot: 0 }, gullet = { pivot: 0, elevates: true };
  const parts = [
    part('hull', 'sphere', [3.8, 0.7, 3.8], [0, 0.25, 0]),
    part('stalk', 'cylinder', [1.3, 1.3, tall], [0, 0.6 + tall / 2, 0], { rot: UPRIGHT, taper: [0.7, 0.7] }),
    part('head', 'sphere', [2.1, 1.7, 2.3], [0, y, 0], head),
    part('mouth', 'ring', [0.9, 0.9, 0.25], [0, y, -1.05], { material: 'accent', ...gullet }),
    spot(0.6, [0, y, -1.0], gullet),
  ];
  const roots = r.int(3, 4);
  for (let k = 0; k < roots; k++) {
    const a = (k / roots) * Math.PI * 2 + r.range(-0.3, 0.3);
    parts.push(part('root', 'cone', [0.45, 0.45, 1.6], [Math.sin(a) * 1.7, 0.3, Math.cos(a) * 1.7], { rot: [0, a, 0], material: 'accent' }));
  }
  for (let k = 0; k < 2; k++) parts.push(spot(0.32, [0.7, y + 0.35 - k * 0.55, -0.75], { mirror: true, ...head })); // its eyes of light
  const guns = [[0, y, -1.15]];
  const foot = sink(parts, guns, 0.5);
  const pivots = [{ ...FLAK_MOUNT, at: [0, y - foot, 0], guns: [0] }];
  return { design: 'stalk', parts, engines: [], guns, foot, pivots };
}

/**
 * A spitter: the bare rooted gun on a dark drum between two armour cheeks, no light on it. It is sized by the bare
 * one's reach, so its muzzle and its mount stand where the sim has them.
 */
function hiveSpitterDesign(r) {
  const bare = bareSpitter(r), [x, y, z] = bare.guns[0], head = { pivot: 0, elevates: true };
  const parts = bare.parts.filter((p) => p.kind !== 'root' && p.material !== 'glow').map((p) => ({ ...p, material: p.kind === 'hull' ? 'accent' : 'dark' }));
  parts.push(part('gun', 'cylinder', [1.05, 1.05, 1.8], [x, y, z + 0.05], { material: 'accent', taper: [0.8, 0.8], ...head }), part('gun', 'ring', [1.4, 1.4, 0.4], [x, y, z + 0.5], { material: 'dark', ...head }), part('gun', 'ring', [1.1, 1.1, 0.3], [x, y, z - 0.85], { material: 'body', ...head }), part('gun', 'cylinder', [0.6, 0.6, 0.2], [x, y, z - 0.95], { material: 'dark', ...head }));
  for (const s of [-1, 1]) parts.push(part('hull', 'box', [0.4, 1.5, 1.9], [s * 1.1, y - 0.2, z + 1.3], { material: 'body', pivot: 0 }));
  return { ...bare, parts, reach: reachOf(bare.parts) };
}

/** Its heart, down the throat: a great knot of muscle, lit from within, upright (+Y out of the mouth). */
function heartDesign() {
  const parts = [
    part('hull', 'sphere', [2.4, 2, 2.4], [0, 0, 0]),
    part('lip', 'ring', [2.5, 2.5, 0.3], [0, -0.3, 0], { rot: UPRIGHT, material: 'accent' }),
    glow(1.1, [0, 0.6, 0]),
  ];
  for (const [x, z] of [[0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) parts.push(glow(0.35, [x, 0.55, z]));
  return built('heart', parts);
}

const DESIGNS = { pdturret: hiveSpitterDesign, bay: sacDesign, engine: bladderDesign, emitter: glandDesign, firenode: knotDesign, root: rootDesign, forge: heartDesign };

/** The plan of the Hive-ark's part of `role` from stream `rng`, sized by its role (see shipplan.js planShip). */
export const planHivePart = (rng, role) => finishPlan(rng, role, DESIGNS[role](rng));
