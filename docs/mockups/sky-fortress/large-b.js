// Look B, large: `npm run round -- docs/mockups/sky-fortress/large-b.js <out>`.
import { burst, large } from './large.js';

export { MODELS } from './models.js';
const YOU = [-150, -10, -300];
export const ROUND = large('fire', 'compact', {
  place: 'lava', up: 270, eye: [-172, -14, -365], look: [14, -28, 0], ship: { ahead: 44, under: 13, aside: -8, roll: -0.35 }, fov: 50, turn: { yaw: 0.3 },
  more: [{ model: 'beam', at: [0, -318, 0] }], lights: [{ at: [0, -12.4, 0], color: 0xb080ff, size: 90 }, { at: [0, -17, 0], color: 0x9a60ff, size: 60 }, { at: [0, -22, 0], color: 0x9a60ff, size: 60 }, { at: [0, -26.4, 0], color: 0xc890ff, size: 190 }],
  raiders: [['dart', [-70, 12, -240], 0.5, 0.4], ['strafer', [-60, 60, -270], 0.2, -0.4]],
  bolts: [...burst([-33, 55, -20], YOU, 5), ...burst([0, 55, -60], YOU, 5)],
});
