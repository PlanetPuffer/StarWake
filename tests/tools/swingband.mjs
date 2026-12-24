// SCRATCH: the Switchblade in the difficulty model, its stance as two measured terms: g on its damage, t on what lands.
import { SHIPS } from '../../src/sim/progress.js';
import { armedCost, flying } from '../curvekit.js';
import { figures } from '../sidebands.js';
const base = { ...SHIPS.switchblade };
const LIT = () => 0;
for (const [g, t] of JSON.parse(process.argv[2])) {
  Object.assign(SHIPS.switchblade, { damage: base.damage * g, hull: base.hull / t, shield: base.shield / t });
  for (const side of (process.argv[3] ?? 'compact,hegemony').split(',').map((s) => (s === 'none' ? null : s))) {
    const gain = armedCost(12, flying('wayfarer', 5, 1, side)).attrition / armedCost(12, flying('switchblade', 5, 1, side, [], { held: 0 })).attrition;
    const f = figures(side, 'switchblade', 0, [], LIT);
    console.log(g, t, side, 'x' + gain.toFixed(3), f.holds ? 'HOLDS' : 'breaks', Object.entries({ ...f.worst, ...f.least }).map(([k, [v]]) => `${k} ${v.toFixed(3)}`).join('  '));
  }
}
