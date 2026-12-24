// Scratch: the dead ship's plan by seed: solids, tightest gap on the line through it, the share of points inside with sky in view.
import { Vector3 } from 'three';
import { deadShip } from '../../../src/gen/deadshipplan.js';
import { createCapital } from '../../../src/sim/capital.js';
import { shipHit, hullGap } from '../../../src/sim/boss.js';
const orders = new Set(); let worst = Infinity;
for (let seed = 1; seed <= 40; seed++) {
  const plan = deadShip(seed), cap = createCapital(1, plan, new Vector3(), new (await import('three')).Quaternion(), 'compact');
  orders.add(plan.rooms.map((r) => r.kind + r.flip).join());
  let least = Infinity, blocked = 0; const p = new Vector3();
  for (let i = 0; i + 1 < plan.line.length; i++) for (let k = 0; k < 40; k++) { p.lerpVectors(plan.line[i], plan.line[i + 1], k / 40); const g = hullGap(cap, p); if (g < least) least = g; }
  let sky = 0, all = 0, far = 0;
  for (const r of plan.rooms) for (const nd of r.nodes) { let seen = 0; for (let j = 0; j < 200; j++) { const u = -1 + (2 * (j + 0.5)) / 200, a = j * 2.39996; const d = new Vector3(Math.sqrt(1 - u * u) * Math.cos(a), u, Math.sqrt(1 - u * u) * Math.sin(a)); if (shipHit(cap, nd, nd.clone().addScaledVector(d, 1200), 0, 1) === null) seen++; } all++; if (seen >= 6) sky++; far += seen / 200; }
  worst = Math.min(worst, least);
  if (seed <= 8) console.log(seed, plan.solids.length, 'solids, length', plan.length, 'least gap on the line', least.toFixed(1), `sky from ${sky}/${all} rooms, mean ${(100 * far / all).toFixed(0)}% of view`, plan.rooms.map((r) => r.kind).join(' '));
}
console.log('least of 40:', worst.toFixed(1), 'different orders', orders.size);
