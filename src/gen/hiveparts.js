// The Hive-ark's parts (see hiveplan.js): the breakable ships pinned on it, grown of the Bloom, each known by its shape:
// a sac is a ribbed pear with a puckered mouth on a clutch of eggs, a veil gland a crown of ivory horns, a nerve knot a
// tangle of pale looping cords, a spitter a fanged head on a thorned stalk, a bladder a great ribbed balloon. Its roots
// are planned in shipplan.js. Each design draws from its stream exactly as often as the one it stands for did, so a
// part's size is the same seed's (see finishPlan): the sim's parts are these plans' radii.
import { part, tube } from './parts.js';
import { UPRIGHT, finishPlan, reachOf, rootDesign, spitterDesign } from './shipplan.js';

const glow = (d, pos, opts = {}) => part('core', 'sphere', [d, d, d], pos, { material: 'glow', ...opts });
/**
 * How far `parts` are drawn from their centre: a tube by the points it runs through (the box they fill, which a plain
 * part is measured by, reaches well past them, and would draw the whole part small).
 */
const drawnReach = (parts) => Math.max(...parts.map((p) => (p.path ? Math.max(...p.path.map((v) => Math.hypot(...v.map((x, i) => x + p.pos[i])))) + p.girth / 2 : reachOf([p]))));
const built = (design, parts) => ({ design, parts, engines: [], guns: [], reach: drawnReach(parts) });

/** A sac, its mouth toward -Z: one swollen pear, ribbed from root to lip, its mouth puckered, on a clutch of eggs. */
function sacDesign(r) {
  const parts = [
    part('root', 'sphere', [3, 3, 0.9], [0, 0, 1.3], { material: 'dark' }),
    part('hull', 'sphere', [3.9, 3.9, 3.3], [0, 0, -0.1]),
    part('neck', 'sphere', [1.7, 1.7, 1.5], [0, 0, -1.7]),
    part('bud', 'sphere', [2.1, 2.1, 2.3], [1.7, -0.9, -0.2]), // two smaller ones budding off it, so it is a cluster from any side
    part('bud', 'sphere', [1.7, 1.7, 1.9], [-1.4, 1.4, 0]),
    part('lip', 'ring', [1.5, 1.5, 0.5], [0, 0, -2.25], { material: 'accent' }),
    part('mouth', 'sphere', [0.9, 0.9, 0.4], [0, 0, -2.25], { material: 'dark' }),
    glow(0.35, [0, 0, -2.4]),
  ];
  for (let k = 0; k < 6; k++) { // its ribs
    const a = (k / 6) * Math.PI * 2, at = (d, z) => [Math.cos(a) * d, Math.sin(a) * d, z];
    parts.push(tube('rib', [at(1.45, 1.1), at(2.02, 0), at(1.55, -1.15), at(0.82, -1.8), at(0.62, -2.3)], 0.34, 0.6, { material: 'accent' }));
    parts.push(part('lobe', 'cone', [0.5, 0.5, 0.9], at(0.72, -2.45), { rot: [-Math.PI / 2 + 0.5 * Math.sin(a), -0.5 * Math.cos(a), 0], material: 'body' }));
  }
  const eggs = r.int(4, 5);
  for (let k = 0; k < eggs; k++) {
    const a = (k / eggs) * Math.PI * 2 + r.range(-0.25, 0.25), s = r.range(1, 1.4) * 0.75;
    parts.push(part('egg', 'sphere', [s, s, s * 1.15], [Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0.95], { material: 'chitin' }));
  }
  return built('sac', parts);
}

/** A propulsion bladder, its vent toward -Z (aft, as it is mounted): a swollen skin ribbed with muscle round a puckered vent. */
function bladderDesign() {
  const parts = [
    part('hull', 'sphere', [2.6, 2.6, 2.2], [0, 0, 0.3]),
    part('lip', 'ring', [1.3, 1.3, 0.45], [0, 0, -0.85], { material: 'accent' }),
    part('mouth', 'sphere', [0.8, 0.8, 0.4], [0, 0, -0.8], { material: 'dark' }),
    glow(0.35, [0, 0, -0.95]),
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, at = (d, z) => [Math.cos(a) * d, Math.sin(a) * d, z];
    parts.push(tube('rib', [at(0.65, -0.85), at(1.2, -0.3), at(1.34, 0.4), at(0.95, 1.15)], 0.22, 0.8, { material: 'accent' }));
  }
  return built('bladder', parts);
}

/** A veil gland, its top facing out: a raw swelling in a crown of ivory horns that curve in over it. */
function glandDesign(r) {
  const horns = r.chance(0.5) ? 3 : 4;
  const parts = [
    part('lip', 'ring', [2.2, 2.2, 0.45], [0, -0.3, 0], { rot: UPRIGHT, material: 'dark' }),
    part('hull', 'sphere', [1.5, 1.2, 1.5], [0, 0, 0], { material: 'accent' }),
    glow(0.55, [0, 0.55, 0]),
  ];
  for (let k = 0; k < horns; k++) {
    const a = (k / horns) * Math.PI * 2, at = (d, y) => [Math.sin(a) * d, y, Math.cos(a) * d];
    parts.push(tube('horn', [at(0.9, -0.3), at(1.45, 0.5), at(1.25, 1.4), at(0.5, 2.1)], 0.55, 0.15, { material: 'chitin' }));
  }
  return built('crown', parts);
}

/** A nerve knot, its top facing out: pale cords looping every way out of a dark lump, each ending in a swelling. */
function knotDesign(r) {
  const turn = r.chance(0.5) ? 0.5 : -0.5;
  const parts = [part('hull', 'sphere', [1.3, 1, 1.3], [0, 0, 0], { material: 'accent' }), glow(0.4, [0, 0.6, 0])];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, at = (d, y, on = 0) => [Math.sin(a + on) * d, y, Math.cos(a + on) * d];
    const high = k % 2 ? 1.3 : 0.75;
    parts.push(tube('cord', [at(0.3, 0.1), at(0.95, high, turn), at(1.55, high * 0.55, turn * 1.6), at(1.85, -0.15, turn)], 0.36, 0.55, { material: 'chitin' }));
    parts.push(part('knob', 'sphere', [0.46, 0.4, 0.46], at(1.85, -0.15, turn), { material: 'body' }));
  }
  return built('tangle', parts);
}

/**
 * A spitter: the Bloom's rooted one (see shipplan.js) with fangs round its mouth and thorns round its stalk. It is sized
 * by the bare one's reach, so its muzzle and its mount stand where the sim has them.
 */
function hiveSpitterDesign(r) {
  const bare = spitterDesign(r), muzzle = bare.guns[0], head = { pivot: 0, elevates: true };
  const extra = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2, at = (d, z) => [muzzle[0] + Math.sin(a) * d, muzzle[1] + Math.cos(a) * d, muzzle[2] + z];
    extra.push(tube('fang', [at(0.75, 0.5), at(1.05, -0.4), at(0.45, -1.1)], 0.42, 0.15, { material: 'chitin', ...head }));
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3, at = (d, y) => [Math.sin(a) * d, y, Math.cos(a) * d];
    extra.push(tube('thorn', [at(1.3, -0.2), at(2.3, 0.9), at(2.1, 2.2)], 0.5, 0.12, { material: 'chitin' }));
  }
  return { ...bare, parts: [...bare.parts, ...extra], reach: reachOf(bare.parts) };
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
