// Look A, large: `npm run round -- docs/mockups/sky-fortress/large-a.js <out>`.
import { burst, large } from './large.js';

export { MODELS } from './models.js';
const YOU = [-160, 40, -270];
export const ROUND = large('blades', 'hegemony', {
  place: 'city', up: 215, eye: [-180, 88, -300], look: [6, -4, 0], ship: { ahead: 44, under: 13, aside: -9, roll: 0.35 },
  raiders: [['dart', [-62, 8, -205], 0.5, 0.4], ['strafer', [-70, 38, -238], 0.2, -0.4]],
  bolts: [...burst([-114, 20, -25], YOU, 5), ...burst([-30, 28, -90], YOU, 5)], effects: [{ do: 'explosion', at: [-62, 92, -190], size: 1.1, ago: 0.12 }, { do: 'explosion', at: [30, 104, -150], size: 1, ago: 0.3 }],
});
