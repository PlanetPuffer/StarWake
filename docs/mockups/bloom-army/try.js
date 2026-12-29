// A quick look while drawing: edit the list of names
import { ARMY_A } from './army-a.js';
import { PODS } from './pod.js';
import { ARMY_B } from './army-b.js';
export const MODELS = [...ARMY_A, ...ARMY_B, ...PODS];
const S = { pod: 50, crater: 40, leaper: 12, breaker: 26, howitzer: 31, crown: 31, fin: 27, colossus: 330, hound: 11, bulwark: 24, mortar: 26, quills: 22, digger: 26, hive: 260 };
const pick = 'pod,step hound,step bulwark,digger'.split(',');
export const ROUND = { place: 'desert', wide: 1800, rows: pick.map((m) => { const r = S[m], state = {}; const shot = (e, label, k = 1) => ({ model: m, state, label, eye: [e[0] * r * k, e[1] * r * k, e[2] * r * k], look: [0, r * 0.27, 0], fov: 40 }); if (m === 'pod') return { title: m, height: 420, shots: [{ hot: 1 }, {}, { open: 0.5 }, { open: 1 }].map((state, i) => ({ ...shot([-0.8, 0.5, -1.0], ['falling', 'landed', 'opening', 'open'][i]), state })) };
  if (m.startsWith('step ')) return { title: m, height: 300, shots: [0, 2, 4, 6, 8, 10].map((step) => ({ model: m.slice(5), state: { step }, label: String(step), eye: [S[m.slice(5)] * 1.4, 5, 0], look: [0, 3, 0], fov: 40 })) };
  return { title: m, height: 420, shots: [shot([-0.8, 0.45, -1.1], 'front'), shot([1.35, 0.35, 0.05], 'side'), shot([0.75, 0.7, 1.0], 'behind')] }; }) };
