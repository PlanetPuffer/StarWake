// The second round's two beside the first Ray and Kraken and the Dreadnought, at one scale: npm run round -- docs/mockups/leviathan-look/second-line-up.mjs <out>
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';
import { BARREL, CLAW, RAY2, arms } from './d-ray.js';
import { KRAKEN2, stances } from './e-kraken.js';
import { KRAKEN } from './kraken.js';
import { RAY } from './ray.js';
import { SHIP, SKY, view } from './shots.js';

export const MODELS = [RAY, KRAKEN, RAY2, KRAKEN2, { name: 'Dreadnought', warship: DREADNOUGHTS[1], unit: 1 }];
const YAW = Math.PI / 2 + 0.45, at = (name, x, y, state = {}, yaw = YAW, pitch = 0) => ({ name, at: [x, y, 0], yaw, pitch, state });
const row = (things, says, wide) => ({ says, wide, shot: { ...view(things, [0, 420, 1450], [0, 0, 0], 23), fill: 0 } });
export const ROUND = {
  place: 'space', sky: SKY,
  pictures: [
    { title: 'At one scale: the first two, and the new two', tall: 330, cells: [row([at(RAY.name, -20, 0, {}, YAW + 0.3)], 'The first Ray'), row([at(RAY2.name, -20, 0, {}, YAW + 0.3)], 'D, flying'), row([at(RAY2.name, 0, 0, { ...arms(CLAW.guard, BARREL.level), lift: 0.5, flap: 0 }, Math.PI + 0.4, 1.0)], 'D, fighting')] },
    { tall: 330, cells: [row([at(KRAKEN.name, -45, 0, { open: 0.35 })], 'The first Kraken'), row([at(KRAKEN2.name, -45, 0)], 'E, swimming'), row([at(KRAKEN2.name, 0, 0, { ...stances('guard', 'guard', 'guard'), burn: 0.4 }, 0.5)], 'E, fighting')] },
    { tall: 330, cells: [row([at('Dreadnought', 0, 0), { name: SHIP, at: [-150, -60, 60], yaw: YAW }], 'The Dreadnought, and your ship under its bow')] },
  ],
};
