// The Ray of the fourth round in black beside the first round's, D1 and a stag beetle:
//   node tests/tools/quicklook.mjs docs/mockups/leviathan-look/outlines4.mjs <out.png> 260
// A row each: from above shut, half open and wide; three quarters open at 300; the front open at 300; three quarters at 800.
import { RAY1 } from './d1-ray.js';
import { INSECTS } from './insects.js';
import { RAY } from './ray.js';
import { RAY4 } from './ray4.js';

const above = { from: [0, 1, 0.01], up: [0, 0, -1] };
const row = (model, half, wide) => [{ model, ...above }, { model, ...above, state: half }, { model, ...above, state: wide }, { model, from: [0.7, 0.45, -1], state: half, off: 340 }, { model, from: [0.01, 0.12, -1], state: half, off: 340 }, { model, from: [0.7, 0.45, -1], off: 800 }].map((c) => ({ ...c, black: true }));
export const LOOKS = { cols: 6, tall: 0.8, cells: [...row(RAY4, { open: 0.5, bend: 0.4 }, { open: 1, bend: -0.3 }), ...row(RAY1, { open: 0.5, bend: 0.4 }, { open: 1, bend: -0.4 }), ...row(RAY, {}, {}), ...Object.values(INSECTS).map((outline) => ({ outline }))] };
