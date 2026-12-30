// What was approved beside what was built, from the same place in the same light: each shelled creature as its sheet drew it, then as the
// game builds it, at rest, about to act and struck.  npm run round -- docs/mockups/still-creatures/built.js <out folder>
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { BLOOM_PAINT, pickPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { NESTLINGS, NEST_SHELL, SHELLED as BUILT } from '../../../src/gen/shipkit/bloomshells.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { shellShares } from '../../../src/render/groundlook.js';
import { shipMaterial } from '../../../src/render/kitship.js';
import { shellMaterial, shellPaints, strike } from '../../../src/render/shellcoat.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { SHELLED } from './shelled.js';

/** Where each is struck, in the world's units, as the sheets have it. */
const HIT = { spitter: [-2.3, 4.4, 1.0], eggsac: [-3.36, 7.6, -6.14], hive: [-7.4, 6.6, -6.6], tallhive: [-2.26, 8.4, -3.3], pod: [-1.49, 3.6, -2.72], spire: [-2, 12, -2], spore: [-0.4, 0.4, -0.4] };
/** A creature with a plan, as buildShipMesh makes it, at the size its drawing is. */
function creature(id, { open = 0, hurt = 0, dead = 0 }) {
  const def = BUILT[id], role = id === 'tallhive' ? 'hive' : id, radius = { spitter: 7.75, spore: 0.8, eggsac: 14 }[id] ?? 15;
  let plan = null;
  for (let seed = 1; !plan; seed++) { const p = planShip(createRng(seed), role); if (role !== 'hive' || (p.design === 'spire') === (id === 'tallhive')) plan = p; }
  const mesh = buildShipMesh(plan, pickPalette(createRng(3), 'creature', role), { ground: !def.afloat, far: false }), to = radius / plan.radius, up = def.afloat ? 0 : (def.foot / def.reach) * radius;
  mesh.position.y = up; mesh.scale.setScalar(to);
  const u = mesh.userData, c = u.state;
  u.fly?.(9, c); c.charge = open; u.setDead?.(dead); c.time = 0;
  if (hurt) { const [x, y, z] = HIT[id]; u.setStruck(new THREE.Vector3(x, y - up, z).divideScalar(to)); u.fly(0.12, c); }
  u.setEngines(0);
  return new THREE.Group().add(mesh);
}
/** What stands in a nest, in the nest's own light. */
function structure(id, { hurt = 0 }) {
  const k = createKit(), paints = shellPaints(BLOOM_PAINT[NEST_SHELL.inner]), { u } = shipMaterial(paints, { moves: createMoves([]) }).userData;
  NESTLINGS[id](k);
  u.uShare.value = shellShares(paints); u.uVein.value = NEST_SHELL.beat(0, 0);
  const material = shellMaterial(u, { inner: BLOOM_PAINT[NEST_SHELL.inner], size: NEST_SHELL.size });
  if (hurt) { strike(material.userData.u, new THREE.Vector3(...HIT[id])); material.userData.u.uStruck.value.w = 0.1; }
  return new THREE.Mesh(k.finish(), material);
}
/** One as the game builds it, made once for each state it is asked in. */
function built(id, size, ground) {
  const made = new Map(), make = id in NESTLINGS ? structure : creature;
  return {
    name: `built ${id}`, size, ...(ground === null ? { origin: true } : { ground }), pieces: { body: { object: () => new THREE.Group() } },
    pose({ open = 0, hurt = 0, dead = 0 }, { body }) {
      const key = `${open} ${hurt} ${dead}`, stand = body.children[0];
      if (!made.has(key)) made.set(key, make(id, { open, hurt, dead }));
      stand.clear(); stand.add(made.get(key));
    },
  };
}
export const MODELS = [...SHELLED, built('spitter', [13, 10, 13], 0.4), built('eggsac', [27, 16, 27], 0.8), built('hive', [29, 18, 29], 0.8), built('tallhive', [21, 20, 21], 0.8), built('pod', [8, 7.3, 8], 0.3), built('spire', [12, 40, 12], 1), built('spore', [1.8, 1.8, 2], null)];
/** [as the sheets call it, as the game does, its name, what it does, near by, the usual distance, the place, turned] */
const SEVEN = [
  ['spitter', 'spitter', 'The spitter', 'About to spit', { eye: [-10, 8, -17.5], look: [0, 4.2, 0], fov: 38 }, { eye: [-50, 40, -75], look: [0, 4, 0], fov: 26 }, 'alien', 0],
  ['sac', 'eggsac', 'The hatching sac', 'About to hatch', { eye: [-19, 15, -32], look: [0, 7, 0], fov: 38 }, { eye: [-80, 58, -130], look: [0, 6, 0], fov: 26 }, 'alien', 0.3],
  ['hive', 'hive', 'The broad hive', 'About to send its young', { eye: [-25, 21, -40], look: [0, 7, 0], fov: 38 }, { eye: [-90, 64, -145], look: [0, 6, 0], fov: 26, clear: true }, 'rocky', 0],
  ['tall', 'tallhive', 'The tall hive', 'About to send its young', { eye: [-21, 18, -35], look: [0, 9, 0], fov: 38 }, { eye: [-90, 64, -145], look: [0, 8, 0], fov: 26, clear: true }, 'rocky', 0.3],
  ['pod', 'pod', 'The acid sac', null, { eye: [-7.6, 6.6, -13], look: [0, 3.4, 0], fov: 38 }, { eye: [-50, 40, -75], look: [0, 4, 0], fov: 20 }, 'alien', 0.3],
  ['spire', 'spire', 'The spire', null, { eye: [-25, 24, -50], look: [0, 19.5, 0], fov: 46 }, { eye: [-80, 58, -130], look: [0, 18, 0], fov: 30 }, 'alien', 0],
  ['spore', 'spore', 'The spore', null, { eye: [-2.9, 1.9, -4.6], look: [0, 0, 0], fov: 30 }, { eye: [-17, 11, -27], look: [0, 0, 0], fov: 14 }, 'space', 0],
];
export const ROUND = {
  place: 'alien', wide: 2100,
  rows: SEVEN.flatMap(([old, id, name, act, near, far, place, yaw]) => {
    const pair = (state, how, label, turned = yaw) => [[`${old} A`, 'the sheet'], [`built ${id}`, 'built']].map(([model, by]) => ({ things: [{ model, at: [0, 0, 0], yaw: turned, state }], label: `${label}, ${by}`, place, ...how }));
    const row = (title, ...pairs) => ({ title, height: 300, font: 22, shots: pairs.flat() });
    return [
      row(name, pair({}, near, 'At rest'), act ? pair({ open: 1 }, near, act) : pair({}, near, 'From behind', yaw + Math.PI), pair({ hurt: 1 }, near, 'Struck')),
      { ...row(`${name}, from where you fight it`, pair({}, far, 'At rest'), pair({ hurt: 1 }, far, 'Struck'), pair({}, near, 'From behind', yaw + Math.PI * 0.8)), height: 240 },
    ];
  }),
};
