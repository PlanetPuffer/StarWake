// Look C, large: `npm run round -- docs/mockups/sky-fortress/large-c.js <out>`.
import { burst, large } from './large.js';

export { MODELS } from './models.js';
const YOU = [-215, 25, -245];
export const ROUND = large('gas', 'hegemony', {
  place: 'gas', up: 250, eye: [-262, 52, -285], look: [4, -8, 0], ship: { ahead: 44, under: 13, aside: -9, roll: 0.35 }, fov: 52,
  raiders: [['dart', [-105, -38, -215], 0.6, 0.4], ['strafer', [-92, -10, -262], 0.3, -0.3]],
  bolts: [...burst([-78, 20, -40], YOU, 5), ...burst([-78, 20, 30], YOU, 5)], effects: [{ do: 'explosion', at: [-96, 96, -190], size: 1.1, ago: 0.15 }],
});
