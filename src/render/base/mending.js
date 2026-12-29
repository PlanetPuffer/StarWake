// What is broken at Cairn, the dearest first, and where those who mend it hang over it.
import { LEVEL, LOTS, SECTIONS, SPOTS, sideOf } from '../../gen/baseplan.js';
import { GARAGE, garageAt, hallEnd } from '../../gen/garageplan.js';
import { worth } from '../../sim/base.js';

/** What is broken in `state`, the dearest first: [x, z, half its width]. */
export function broken({ tower, lots, spots, walls }) {
  const mid = (i) => { const [a, b] = sideOf(i); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, out = [];
  if (tower.hurt) out.push([Infinity, 0, 0, 125]);
  for (const { id, x, z } of LOTS) if (lots[id]?.broken) out.push([worth(lots[id]), x, z, 28]);
  if (lots[GARAGE.id]?.broken) out.push([worth(lots[GARAGE.id]), ...garageAt([(hallEnd(lots[GARAGE.id].level) - 22) / 2, -3]), 30]);
  for (const { id, x, z, zone } of SPOTS) if (spots[id]?.broken && zone !== 'wall') out.push([worth(spots[id]), x, z, 14]);
  for (const { id, sides } of SECTIONS) if (walls[id]?.broken) out.push([worth({ id: 'wall', level: walls[id].level }), ...mid(sides[0]), 16]);
  return out.sort((a, b) => b[0] - a[0]).map(([, ...at]) => at);
}
/** Where a repair craft hangs over each of the `MOST` dearest: [x, y, z], over the highest thing under it by `top`; at the tower, by its side. */
export function menders(state, top) {
  const over = ([x, z]) => { let y = LEVEL; for (let a = -12; a <= 12; a += 2) for (let b = -12; b <= 12; b += 2) y = Math.max(y, top(x + a, z + b)); return y; };
  return broken(state).slice(0, MOST).map(([x, z, wide]) => { const at = wide > 100 ? [44, 58] : [x, z]; return [at[0], over(at) + 15, at[1]]; });
}
export const MOST = 2;
