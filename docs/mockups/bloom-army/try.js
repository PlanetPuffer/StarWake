// What is being drawn, in tiles, to look at.  npm run round -- docs/mockups/bloom-army/try.js <out>
import { PODS } from './pod.js';
import { SKY } from './sky.js';
export const MODELS = [...SKY, ...PODS];
const H = 120, one = (label, model, [x, y, z], state = {}, more = [], down = 0) => ({ label, things: [{ model, at: [0, H, 0], state }, ...more.map((m) => ({ ...m, at: [m.at[0], m.at[1] + H, m.at[2]] }))], eye: [x, y + H, z], look: [0, H - down, 0], fov: 40 });
const POD = [{ model: 'pod', at: [0, -36.5, 0], state: {} }], Q = (d) => [-0.62 * d, 0.24 * d, -0.75 * d], all = (m, d, a, b, more, down) => [
  { height: 420, shots: [one('front', m, Q(d), a, more, down), one('side', m, [d, 2, 0], a, more, down), one('behind', m, [0.55 * d, 0.35 * d, 0.8 * d], a, more, down)] },
  { height: 420, shots: [one('below', m, [-0.3 * d, -0.75 * d, -0.6 * d], a), one('moved', m, Q(d), b), one('above', m, [0.05 * d, d, 0.12 * d], a)] }];
export const ROUND = { place: 'desert', wide: 1500, rows: [...all('cradle', 92, {}, { open: 1 }, POD, 12), ...all('shutter', 88, {}, { shut: 0 }), ...all('striker', 86, {}, { draw: 1 })] };
