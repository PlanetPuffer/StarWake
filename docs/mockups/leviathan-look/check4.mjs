// The fourth round's Ray for the drawing check, through the whole of every move it makes, one move a model:
//   node tests/tools/modelcheck.mjs --from docs/mockups/leviathan-look/check4.mjs [--no-tones] [name ...]
import { through } from './check.mjs';
import { RAY4 } from './ray4.js';

const MOVES = [
  ['its beat', [{ flap: 0.5, beat: 0 }, { flap: 0.5, beat: 6.28 }]],
  ['its horns open and shut', [{}, { open: 0.6, bend: 0.5 }, { open: 1, bend: -0.3 }, { open: 0.3, bend: 1 }, {}]],
  ['its wings up, down, back and forward', [{ lift: 0 }, { lift: 1 }, { lift: -0.9 }, { sweep: 1 }, { fold: 1 }]],
  ['it shuts round you', [{ open: 1, bend: -0.3, lift: 0.7 }, { open: 0.35, bend: 1, cup: 1 }]],
  ['its tail over its back', [{}, { cock: 1, spread: 1 }, { cock: 1, spread: 1, sway: 1 }, { cock: 1, spread: 1, sway: -1 }]],
  ['its tail aside', [{ sway: -1, spread: 1 }, { sway: 1, spread: 1 }]],
];
export const MODELS = MOVES.map((m) => through(RAY4, ...m));
