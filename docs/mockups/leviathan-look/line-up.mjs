// The three beside today's Leviathan and the Dreadnought, at one scale: npm run round -- docs/mockups/leviathan-look/line-up.mjs <out>
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { pickPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { SPACING } from '../../../src/sim/boss.js';
import { BREACHER } from './breacher.js';
import { KRAKEN } from './kraken.js';
import { RAY } from './ray.js';
import { SHIP, SKY, view } from './shots.js';

/** Today's, its body on the curve it flies. */
function today() {
  const plan = planShip(createRng(2), 'leviathan'), g = new THREE.Group(), way = (d) => new THREE.Vector3(26 * Math.sin(d / 55), 14 * Math.sin(d / 70 + 1), d);
  const put = (mesh, d, up = 0) => { const p = way(d); mesh.position.copy(p); mesh.lookAt(p.clone().multiplyScalar(2).sub(way(d - 4))); mesh.translateY(up); g.add(mesh); };
  const paint = (role) => pickPalette(createRng(3), 'raider', role);
  put(buildShipMesh(plan, paint('leviathan')), 0);
  const step = SPACING * plan.radius;
  for (let i = 1; i <= 12; i++) { const coil = planShip(createRng(i), 'coil'), mesh = buildShipMesh(coil, paint('coil')), wide = plan.radius * (1.42 - 0.055 * i); mesh.scale.setScalar(wide / coil.radius); put(mesh, i * step); if (i % 3 === 0) put(buildShipMesh(planShip(createRng(i), 'node'), paint('node')), i * step, wide); }
  return g;
}
const OLD = { name: 'today', origin: true, unit: 1, pieces: { all: { object: today } }, pose() {} };
export const MODELS = [RAY, KRAKEN, BREACHER, OLD, { name: 'Dreadnought', warship: DREADNOUGHTS[1], unit: 1 }];

const YAW = Math.PI / 2 + 0.45, at = (name, x, y, state = {}, yaw = YAW) => ({ name, at: [x, y, 0], yaw, state });
const row = (things, says, wide) => ({ says, wide, shot: view(things, [0, 620, 1370], [0, 0, 0], 17) });
export const ROUND = {
  place: 'space', sky: SKY,
  pictures: [
    { title: 'At one scale: the three, then today\'s Leviathan and the Dreadnought', tall: 330, cells: [row([at(RAY.name, -20, 0, {}, YAW + 0.3)], 'A, the Ray'), row([at(KRAKEN.name, -45, 0, { open: 0.35 })], 'B, the Kraken'), row([at(BREACHER.name, -20, 0)], 'C, the Breacher')] },
    { tall: 330, cells: [row([at('today', -110, 0)], 'Today\'s Leviathan'), row([at('Dreadnought', 0, 0), { name: SHIP, at: [-150, -60, 60], yaw: YAW }], 'The Dreadnought, your ship under its bow', 1.5)] },
  ],
};
