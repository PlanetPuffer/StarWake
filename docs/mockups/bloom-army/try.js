// A quick look while drawing: edit the list of names
import { ARMY_A } from './army-a.js';
import { ARMY_B } from './army-b.js';
import { PODS } from './pod.js';
import { SKY } from './sky.js';
export const MODELS = [...ARMY_A, ...ARMY_B, ...PODS, ...SKY];
const pick = 'twinhorn,parasol,talon,crossguard'.split(','), HIGH = 115;
export const ROUND = { place: 'desert', wide: 1500, rows: pick.map((m) => {
  const size = MODELS.find((x) => x.name === m).size, r = Math.max(...size), y = SKY.some((x) => x.name === m) ? HIGH : 0, up = y ? 0 : size[1] * 0.45;
  const shot = (e, label, state = {}) => ({ things: [{ model: m, at: [0, y, 0], state }], label, eye: [e[0] * r, y + up + e[1] * r, e[2] * r], look: [0, y + up, 0], fov: 42 });
  return { title: m, height: 330, shots: [shot([-0.8, 0.35, -1.05], 'front'), shot([1.4, 0.1, 0.05], 'side'), shot([0.8, 0.6, 1.0], 'behind'), shot([-0.8, 0.2, -1.1], 'acting', { open: 1, shut: 1 })] };
}) };
