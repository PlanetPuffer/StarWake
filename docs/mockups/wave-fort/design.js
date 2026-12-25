// Sketches of a new boss, a heavy fort satellite that throws blasts of sound that go past shields to the hull. Three
// shapes to choose from: the Organ (a fortress faced with horns), the Hammerhead (a long hull with a wide head) and the
// Citadel (a length of city wall on a keel). Its satellites ride in berths; its guards drop from a bay underneath.
// Sheets and checks:  node scripts/studio/draw.mjs docs/mockups/wave-fort/design.js <out dir> --no-films
// The owner's pictures: node docs/mockups/wave-fort/pictures.mjs <out dir>
import { organ, BERTHS as ORGAN } from './organ.js';
import { hammerhead, BERTHS as HAMMER } from './hammerhead.js';
import { citadel, BERTHS as CITADEL } from './citadel.js';
import { satellite } from './satellite.js';
import { PAINTS } from './common.js';
import { sketch } from './shots.js';

const model = (name, draw, unit) => ({ name, draw, paints: PAINTS, palette: {}, unit, travel: {} });
export const FORTS = [
  { id: 'organ', draw: organ, unit: 5.6, berths: ORGAN },
  { id: 'hammerhead', draw: hammerhead, unit: 5.4, berths: HAMMER },
  { id: 'citadel', draw: citadel, unit: 5.6, berths: CITADEL },
];

export const MODELS = [
  ...FORTS.flatMap(({ id, draw, unit, berths }) => [
    model(id, (k) => draw(k), unit),
    model(`${id} out`, (k) => draw(k, { out: true }), unit),
    model(`${id} open`, (k) => draw(k, { open: true }), unit),
    ...berths.map((_, i) => model(`${id} satellite ${i + 1}`, (k) => satellite(k), unit * 1.05)),
  ]),
];

if (typeof window !== 'undefined') window.waveFort = { ...sketch, FORTS: FORTS.map(({ id, unit, berths }) => ({ id, unit, berths })) };
