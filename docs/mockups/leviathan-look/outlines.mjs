// The third round's three as black outlines, beside an insect's:
//   node tests/tools/quicklook.mjs docs/mockups/leviathan-look/outlines.mjs <out.png> 260
// A row each: from above shut, from above open, three quarters open at 300, the front open at 300, three quarters and front at 800; then the insects.
import { RAY1 } from './d1-ray.js';
import { RAY2B } from './d2-ray.js';
import { CRUSH, KRAKEN3, LONG } from './e2-kraken.js';
import { INSECTS } from './insects.js';

const above = { from: [0, 1, 0.01], up: [0, 0, -1] }, black = true;
const row = (model, open, face) => [{ model, ...above }, { model, ...above, state: open }, { model, from: [0.7, 0.45, face], state: open, off: 340 }, { model, from: [0.01, 0.12, face], state: open, off: 340 }, { model, from: [0.7, 0.45, face], off: 800 }, { model, from: [0.01, 0.12, face], state: open, off: 800 }].map((c) => ({ ...c, black }));
export const LOOKS = { cols: 6, tall: 0.8, cells: [
  ...row(RAY1, { open: 0.8, bend: 0.5 }, -1), ...row(RAY2B, { open: 0.62 }, -1), ...row(KRAKEN3, { crush: CRUSH.ready, long: LONG.ready }, 1),
  ...Object.values(INSECTS).map((outline) => ({ outline })),
] };
