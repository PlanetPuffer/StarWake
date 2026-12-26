// Every part of the Organ as a model of the studio's, and the fort at rest (docked and shut) as one, so the studio's
// drawing check reads what the rig stands together. Its racked guards are checked as models of their own: at the fort's
// scale their plates are thinner than the check can read.
import * as THREE from 'three';
import { body, horn, driver, berthFrame, berthLeaf, bayDoor, rail } from './organ.js';
import { HORNS, BERTHS, MOUNTS, SEAT, LEAF, SAT, SATGUN, BAY, hornAt, berthAt, mountAt, stood, UNIT, GUARD } from './organ-layout.js';
import { turretRing, turretYoke, turretHead, turret, PIVOT } from './parts.js';
import { satellite } from './satellite.js';
import { fork, anvil, anvilGun } from './guards.js';
import { PAINTS, SIDES } from './common.js';

const model = (name, draw, unit = UNIT, paints = PAINTS) => ({ name, draw, paints, palette: {}, unit, travel: {} });
const v = new THREE.Vector3();
const moved = (k, at, s, draw) => k.turned((p) => v.set(...p).multiplyScalar(s).add(new THREE.Vector3(...at)).toArray(), draw);

/** A satellite in the fort's units, docked (`open` false) or flying. */
const sat = (open) => (k) => moved(k, [0, 0, 0], SAT, () => {
  satellite(k, open);
  for (const s of [-1, 1]) {
    k.rod([s * 1.4, -0.55, 2.2], [s * 1.75, -0.6, 2.25], 0.22, { seg: 6, paint: 'metal' });
    k.rod([s * 1.7, -0.6, 2.25], [s * 2.05, -0.62, 2.3], 0.16, { r1: 0.28, seg: 6, paint: 'dark' });
  }
});
/** Its two flank nozzles, in the fort's units, in its own frame. */
export const SAT_JETS = [-1, 1].map((s) => ({ at: [s * 2.1 * SAT, -0.62 * SAT, 2.3 * SAT], dir: [s, 0, 0], size: 0.7 }));
/** An Anvil with its belly turret. */
export const anvilWhole = (k) => { anvil(k); moved(k, [0, -1.45, -0.5], 1, () => anvilGun(k)); };

/** A berth's door leaf, drawn back along its wall (`shut` 0) or across the mouth (1): the turn about its hinge. */
export const leafTurn = (s, shut) => s * (1 - shut) * 1.52;

export function whole(k) {
  body(k);
  for (const h of HORNS) stood(k, hornAt(h), () => { horn(k, h); moved(k, [0, 0, h.deep - 1.2], Math.min(h.w, h.h) / 10, () => driver(k)); });
  for (const b of BERTHS) stood(k, berthAt(b), () => {
    berthFrame(k);
    moved(k, SEAT, 1, () => { sat(false)(k); turret(k, SATGUN.p.map((x) => x * SAT), SATGUN.n, 0, 0.3, SATGUN.s * SAT); });
    for (const s of [-1, 1]) stood(k, new THREE.Matrix4().makeRotationY(leafTurn(s, 0)).setPosition(s * LEAF.x, 0, LEAF.z), () => berthLeaf(k, s));
  });
  for (const m of MOUNTS) stood(k, mountAt(m), () => { turretRing(k); turretYoke(k); moved(k, [0, PIVOT, 0], 1, () => turretHead(k)); });
  for (const s of [-1, 1]) moved(k, [s * (BAY.half + 0.1), BAY.sill, (BAY.fore + BAY.aft) / 2], 1, () => bayDoor(k, s));
}

export const ORGAN = [
  model('organ', whole),
  model('organ body', body),
  ...HORNS.map((h, i) => model(`organ horn ${i}`, (k) => horn(k, h))),
  model('organ driver', driver),
  model('berth', berthFrame), model('leaf left', (k) => berthLeaf(k, -1)), model('leaf right', (k) => berthLeaf(k, 1)),
  model('sat docked', sat(false)), model('sat flying', sat(true)),
  model('turret ring', turretRing), model('turret yoke', turretYoke), model('turret head', turretHead),
  model('bay door left', (k) => bayDoor(k, -1)), model('bay door right', (k) => bayDoor(k, 1)), model('launch rail', rail),
  model('fork', fork, GUARD.fork), model('anvil', anvil, GUARD.anvil), model('anvil gun', anvilGun, GUARD.anvil), model('anvil whole', anvilWhole, GUARD.anvil),
  ...Object.entries(SIDES).flatMap(([side, paints]) => [['fork', fork], ['anvil', anvil], ['anvil gun', anvilGun]].map(([name, draw]) => model(`${name} ${side}`, draw, GUARD[name.split(' ')[0]], paints))),
];
