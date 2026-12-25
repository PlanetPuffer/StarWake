// Sketches of a new boss, a tower satellite that attacks with walls and fronts of sound that go past shields to the
// hull. Two looks: the Spire (a mast with six satellites on folding arms) and the Split Tower (six wedges that are
// the tower). Sheets and checks:  node scripts/studio/draw.mjs docs/mockups/wave-fort/design.js <out dir> --no-films
// The owner's pictures:           node docs/mockups/wave-fort/pictures.mjs <out dir>
import { spire, satellite as spireSatellite } from './spire.js';
import { split, satellite as splitSatellite } from './split.js';
import { PAINTS } from './common.js';
import { sketch } from './shots.js';

const UNIT = 7.7, ALL = [0, 1, 2, 3, 4, 5], AWAY = 2, PAIR = [1, 4]; // the heights whose satellites are away in the attacks
const model = (name, draw) => ({ name, draw, paints: PAINTS, palette: {}, unit: UNIT, travel: {} });

export const MODELS = [
  model('spire', (k) => spire(k)),
  model('spire bare', (k) => spire(k, ALL)),
  model('split', (k) => split(k)),
  model('split bare', (k) => split(k, ALL)),
  model('split away', (k) => split(k, [AWAY])),
  model('split two away', (k) => split(k, PAIR)),
  ...ALL.map((i) => model(`spire satellite ${i + 1}`, (k) => spireSatellite(k))),
  ...ALL.map((i) => model(`split satellite ${i + 1}`, (k) => splitSatellite(k, i))),
];

if (typeof window !== 'undefined') window.waveFort = sketch;
