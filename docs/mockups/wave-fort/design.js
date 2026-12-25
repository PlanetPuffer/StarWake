// First sketches of a new boss, a fort satellite that attacks with waves of sound that go past shields to the hull.
// Three ideas, each a different machine: the Bell (one great dish of petals), the Choir (a fort and three satellites it
// sends out to sing round you) and the Stack (a mast of emitter discs). Sheets and checks:
//   node scripts/studio/draw.mjs docs/mockups/wave-fort/design.js <out dir> --no-films
// The owner's pictures:  node docs/mockups/wave-fort/pictures.mjs <out dir>
import { bell } from './bell.js';
import { choir, satellite } from './choir.js';
import { stack } from './stack.js';
import { PAINTS } from './common.js';
import { sketch } from './shots.js';

const model = (name, draw, unit = 10) => ({ name, draw, paints: PAINTS, palette: {}, unit, travel: {} });

export const MODELS = [
  model('bell', (k) => bell(k, true)),
  model('bell shut', (k) => bell(k, false)),
  model('choir', (k) => choir(k, true)),
  model('choir out', (k) => choir(k, false)),
  model('satellite 1', satellite),
  model('satellite 2', satellite),
  model('satellite 3', satellite),
  model('stack', (k) => stack(k, false), 8),
  model('stack open', (k) => stack(k, true), 8),
];

if (typeof window !== 'undefined') window.waveFort = sketch;
