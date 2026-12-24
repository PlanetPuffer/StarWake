// What the mock build puts in the place of src/gen/hiveparts.js: the ark's parts as machines that grew, each known by its
// shape and by what of it is lit: a sac a caged pod with light between its ribs, a spitter a gun on a drum, a veil gland
// a bright bead held up by claws, a nerve knot a hexagonal block with cables in it, a bladder a grate over a burning
// throat. Sizes, muzzles, mounts and the number of draws from the stream are today's (see finishPlan).
import { planHivePart as today } from '../../../src/gen/hiveparts.js?today';
import { part, tube } from '../../../src/gen/parts.js';
import { UPRIGHT, finishPlan, reachOf, spitterDesign } from '../../../src/gen/shipplan.js';

const reach = (parts) => Math.max(...parts.map((p) => (p.path ? Math.max(...p.path.map((v) => Math.hypot(...v.map((x, i) => x + p.pos[i])))) + p.girth / 2 : reachOf([p]))));
const built = (design, parts) => ({ design, parts, engines: [], guns: [], reach: reach(parts) });
const round = (n, on = 0) => Array.from({ length: n }, (_, k) => on + (k / n) * Math.PI * 2);

function sac(r) {
  const parts = [part('hull', 'sphere', [3.5, 3.5, 3.3], [0, 0, 0.1], { material: 'dark' }), part('root', 'ring', [3.4, 3.4, 0.7], [0, 0, 1.3], { material: 'accent' }), part('lip', 'ring', [1.5, 1.5, 0.55], [0, 0, -1.75])];
  const eggs = r.int(4, 5);
  for (let k = 0; k < eggs; k++) r.range(0, 1), r.range(0, 1);
  for (const a of round(6)) {
    const at = (d, z, on = 0) => [Math.cos(a + on) * d, Math.sin(a + on) * d, z];
    parts.push(tube('rib', [at(1.6, 1.4), at(2.05, 0.1), at(1.6, -1.2), at(0.75, -2)], 0.62, 0.5));
    parts.push(tube('glow', [at(1.45, 1.1, 0.52), at(1.78, 0, 0.52), at(1.35, -1.15, 0.52), at(0.7, -1.7, 0.52)], 0.42, 0.5, { material: 'glow' }));
  }
  return built('sac', parts);
}
function bladder() {
  // A grate over the fire: three dark hoops and a cross of bars, the light between them.
  const parts = [part('hull', 'ring', [2.9, 2.9, 0.9], [0, 0, 0.1], { material: 'dark' }), part('core', 'sphere', [2.5, 2.5, 0.5], [0, 0, 0.1], { material: 'glow' })];
  for (const d of [0.9, 1.8]) parts.push(part('grate', 'ring', [d, d, 0.35], [0, 0, 0.42], { material: 'dark' }));
  for (const a of round(6)) { const at = (d, z) => [Math.cos(a) * d, Math.sin(a) * d, z]; parts.push(tube('rib', [at(0.3, 0.5), at(0.9, 0.5), at(1.45, 0.35)], 0.3, 1, { material: 'dark' })); }
  return built('bladder', parts);
}
function gland(r) {
  const claws = r.chance(0.5) ? 3 : 4;
  const parts = [part('hull', 'cylinder', [2.2, 2.2, 0.8], [0, -0.3, 0], { rot: UPRIGHT, material: 'accent', taper: [0.75, 0.75] }), part('core', 'sphere', [1.35, 1.5, 1.35], [0, 0.95, 0], { material: 'glow' })];
  for (const a of round(claws)) { const at = (d, y) => [Math.sin(a) * d, y, Math.cos(a) * d]; parts.push(tube('horn', [at(0.9, -0.4), at(1.35, 0.5), at(1.2, 1.3), at(0.5, 1.95)], 0.5, 0.35, { material: 'chitin' })); }
  return built('crown', parts);
}
function knot(r) {
  const turn = r.chance(0.5) ? 0.26 : -0.26;
  const parts = [part('hull', 'cylinder', [2.5, 2.5, 1.5], [0, 0.2, 0], { rot: UPRIGHT, material: 'body', sides: 6, taper: [0.8, 0.8] }), part('lip', 'ring', [2, 2, 0.3], [0, 0.98, 0], { rot: UPRIGHT, material: 'dark' }), part('core', 'cylinder', [1.5, 1.5, 0.3], [0, 1, 0], { rot: UPRIGHT, material: 'glow', sides: 6 })];
  for (const a of round(6, turn)) { const at = (d, y) => [Math.sin(a) * d, y, Math.cos(a) * d]; parts.push(tube('cord', [at(1.05, 0.5), at(1.6, 0.7), at(2, -0.3)], 0.5, 0.9, { material: 'accent' })); }
  return built('tangle', parts);
}
function spitter(r) {
  const bare = spitterDesign(r), [x, y, z] = bare.guns[0], head = { pivot: 0, elevates: true };
  const parts = bare.parts.filter((p) => p.kind !== 'root' && p.material !== 'glow').map((p) => ({ ...p, material: p.kind === 'hull' ? 'accent' : 'dark' }));
  parts.push(part('gun', 'cylinder', [1.05, 1.05, 2.3], [x, y, z - 0.1], { material: 'accent', taper: [0.8, 0.8], ...head }), part('gun', 'ring', [1.4, 1.4, 0.4], [x, y, z + 0.5], { material: 'dark', ...head }), part('gun', 'ring', [1.1, 1.1, 0.3], [x, y, z - 1.1], { material: 'body', ...head }), part('gun', 'cylinder', [0.6, 0.6, 0.2], [x, y, z - 1.25], { material: 'dark', ...head }));
  for (const s of [-1, 1]) parts.push(part('hull', 'box', [0.4, 1.8, 2.4], [s * 1.2, y, z + 1.4], { material: 'body', pivot: 0 }));
  return { ...bare, parts, reach: reachOf(bare.parts) };
}
const DESIGNS = { pdturret: spitter, bay: sac, engine: bladder, emitter: gland, firenode: knot };
export const planHivePart = (rng, role) => (DESIGNS[role] ? finishPlan(rng, role, DESIGNS[role](rng)) : today(rng, role));
