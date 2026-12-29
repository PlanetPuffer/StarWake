// What is being drawn, in tiles, to look at.  npm run round -- docs/mockups/bloom-army/try.js <out>
import { SKY } from './sky.js';
import { MOVERS } from './movers.js';
import { PODS } from './pod.js';
export const MODELS = [...SKY, ...MOVERS, ...PODS];
const H = 120, one = (label, model, eye, state = {}, more = [], fov = 40) => ({ label, things: [{ model, at: [0, H, 0], state }, ...more.map((m) => ({ ...m, at: [m.at[0], m.at[1] + H, m.at[2]] }))], eye: [eye[0], eye[1] + H, eye[2]], look: [0, H - (more.length ? 9 : 0), 0], fov });
const POD = [{ model: 'pod', at: [0, -34.5, 0], state: {} }], SIX = [-15, 0, 15].flatMap((z) => [-5.6, 5.6].map((x) => ({ model: 'runner', at: [x, -8.6, z], state: {} })));
const Q = (d) => [-0.62 * d, 0.2 * d, -0.75 * d];
export const ROUND = { place: 'desert', wide: 1500, rows: [
  { height: 420, shots: [one('a pod', 'yoke', Q(120), {}, POD), one('six runners', 'yoke', Q(110), {}, SIX), one('let go', 'yoke', Q(110), { open: 1 }, SIX)] },
  { height: 420, shots: [one('side', 'yoke', [115, 4, 0], {}, POD), one('below', 'yoke', [-40, -80, -70], {}, SIX), one('behind', 'yoke', [55, 34, 85], { tilt: 1 }, POD)] },
  { height: 420, shots: [one('shut', 'visor', Q(92)), one('half', 'visor', Q(92), { shut: 0.5 }), one('lean', 'visor', [92, 8, -20], { lean: 0.6 })] },
  { height: 420, shots: [one('brakes', 'hammerhead', [45, 24, 62], { cock: 1, brake: 1 }), one('brakes', 'hammerhead', [10, 6, -78], { cock: 1, brake: 1 }), one('from above', 'hammerhead', [2, 78, 6], { cock: -0.6 })] },
] };
