// The Hive-ark's parts (see hiveplan.js): the breakable ships pinned on it, grown of the Bloom. Its spitters, veil
// glands and nerve knots are the Bloom's own (a rooted spitter, an ovarch's gland, a leviathan's node); its sacs,
// bladders, roots and heart are drawn here.
import { part, tube } from './parts.js';
import { UPRIGHT, finishPlan, glandDesign, nodeDesign, spitterDesign } from './shipplan.js';

const glow = (d, pos) => part('core', 'sphere', [d, d, d], pos, { material: 'glow' });
const built = (design, parts) => ({ design, parts, engines: [], guns: [] });

/** A sac, its mouth toward -Z: a cluster of swollen egg skins on a root mat, a few lit by what grows in them. */
function sacDesign(r) {
  const parts = [
    part('root', 'sphere', [3.4, 3.4, 0.9], [0, 0, 0.9], { material: 'accent' }),
    part('hull', 'sphere', [2.6, 2.6, 2.4], [0, 0, 0]),
    part('lip', 'ring', [1.2, 1.2, 0.3], [0, 0, -1.15], { material: 'accent' }),
    glow(0.9, [0, 0, -0.95]),
  ];
  const eggs = r.int(4, 5);
  for (let k = 0; k < eggs; k++) {
    const a = (k / eggs) * Math.PI * 2 + r.range(-0.25, 0.25), s = r.range(1, 1.4);
    parts.push(part('egg', 'sphere', [s, s, s * 1.15], [Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0.2]));
    if (k % 2 === 0) parts.push(glow(s * 0.4, [Math.cos(a) * 1.6, Math.sin(a) * 1.6, -0.25]));
  }
  return built('sac', parts);
}

/** A propulsion bladder, its vent toward -Z (aft, as it is mounted): a swollen skin ribbed with muscle round a puckered vent. */
function bladderDesign() {
  const parts = [
    part('hull', 'sphere', [2.6, 2.6, 2.2], [0, 0, 0.3]),
    part('lip', 'ring', [1.3, 1.3, 0.35], [0, 0, -0.75], { material: 'accent' }),
    glow(0.6, [0, 0, -0.65]),
  ];
  for (const z of [-0.1, 0.45]) parts.push(part('rib', 'ring', [2.55, 2.55, 0.18], [0, 0, z], { material: 'dark' }));
  return built('bladder', parts);
}

/** A sac's root, laid bare, standing out toward -Z: a knotted stalk in the torn socket, its tip glowing. */
function rootDesign(r) {
  const parts = [
    part('lip', 'ring', [2.8, 2.8, 0.5], [0, 0, 0.8], { material: 'dark' }),
    part('stalk', 'cylinder', [0.9, 0.9, 2.2], [0, 0, -0.1], { taper: [0.6, 0.6], material: 'accent' }),
    glow(0.85, [0, 0, -1.3]),
  ];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + r.range(-0.2, 0.2);
    parts.push(tube('cord', [[0, 0, -0.9], [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0], [Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0.8]], 0.18, 0.5, { material: 'chitin' }));
  }
  return built('root', parts);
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

const DESIGNS = { pdturret: spitterDesign, bay: sacDesign, engine: bladderDesign, emitter: glandDesign, firenode: nodeDesign, root: rootDesign, forge: heartDesign };

/** The plan of the Hive-ark's part of `role` from stream `rng`, sized by its role (see shipplan.js planShip). */
export const planHivePart = (rng, role) => finishPlan(rng, role, DESIGNS[role](rng));
