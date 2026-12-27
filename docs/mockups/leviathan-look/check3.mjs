// The third round's three for the drawing check, each through the whole of every move it makes, one move a model:
//   node tests/tools/modelcheck.mjs --from docs/mockups/leviathan-look/check3.mjs --no-tones [name ...]
import { through } from './check.mjs';
import { DART, RAY1 } from './d1-ray.js';
import { ARMED, CLOSED, SHUT, WIDE } from './d1-scenes.js';
import { LOOSE, RAY2B } from './d2-ray.js';
import { CRUSH, FLYER, KRAKEN3, LONG } from './e2-kraken.js';

const E = (crush, long) => ({ crush: CRUSH[crush], long: LONG[long] });
const MOVES = [
  [RAY1, 'its beat', [{ flap: 0.4, beat: 0 }, { flap: 0.4, beat: 6.28 }]],
  [RAY1, 'its horns open and shut', [SHUT, ARMED, WIDE, CLOSED, SHUT]],
  [RAY1, 'its wings up, down and shut round', [{ lift: 0 }, { lift: 1 }, { lift: -0.9 }, { cup: 1, ...CLOSED }]],
  [RAY1, 'its tail', [{}, { cock: 1, sway: 0.7 }, { cock: -0.1, sway: -1 }, { cock: 0.3, thrust: 1 }]],
  [RAY2B, 'its beat', [{ flap: 0.4, beat: 0 }, { flap: 0.4, beat: 6.28 }]],
  [RAY2B, 'its blades open and shut', [{ open: 0, flap: 0 }, { open: 0.42, flap: 0 }, { open: 0.98, flap: 0 }]],
  [RAY2B, 'one blade out, its wings up', [{ openR: 0, flap: 0, lift: 0.5 }, { openR: 0.66, flap: 0, lift: 0.5 }]],
  [KRAKEN3, 'its fins', [{ wave: 1, beat: 0 }, { wave: 1, beat: 6.28 }]],
  [KRAKEN3, 'opens', [E('shut', 'shut'), E('ready', 'ready'), E('wide', 'wide')]],
  [KRAKEN3, 'the clap', [E('ready', 'ready'), E('wide', 'back'), E('clap', 'back'), E('ready', 'ready')]],
  [KRAKEN3, 'the closing', [E('wide', 'wide'), E('hug', 'hug'), E('shut', 'shut')]],
];
export const MODELS = [...MOVES.map((m) => through(...m)), DART, LOOSE, FLYER];
