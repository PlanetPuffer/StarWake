// SCRATCH: the Switchblade's record against every band with the wings' measured worth as `held`.
import { SHIPS } from '../../src/sim/progress.js';
import { armedCost, flying } from '../curvekit.js';
import { figures } from '../sidebands.js';
for (const [pool, held] of JSON.parse(process.argv[2])) {
  Object.assign(SHIPS.switchblade, { hull: pool, shield: pool });
  for (const side of ['compact', 'hegemony', 'bloom', null]) {
    const gain = armedCost(12, flying('wayfarer', 5, 1, side)).attrition / armedCost(12, flying('switchblade', 5, 1, side, [], { held })).attrition;
    const f = figures(side, 'switchblade', 0, [], () => held);
    console.log(pool, held, side, 'x' + gain.toFixed(3), f.holds ? 'HOLDS' : 'breaks', Object.entries({ ...f.worst, ...f.least }).map(([k, [v]]) => `${k} ${v.toFixed(3)}`).join('  '));
  }
}
