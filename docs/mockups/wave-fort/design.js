// Sketches of a new boss, a heavy fort satellite that throws blasts of sound that go past shields to the hull. Three
// shapes were drawn. The Organ (a fortress that is a bank of horns) was chosen and is developed here (organ*.js,
// guards.js). The Hammerhead (a long hull with a wide head) and the Citadel (a city wall on a keel) stay as sketched.
// Sheets and checks:  node scripts/studio/draw.mjs docs/mockups/wave-fort/design.js <out dir> --no-films
// The Organ's pictures: node docs/mockups/wave-fort/organ-pictures.mjs <out dir>    its film: .../organ-film.mjs <out dir>
// The other two:        node docs/mockups/wave-fort/pictures.mjs <out dir>
import { ORGAN } from './organ-parts.js';
import { organFort, guard, lone, anvilJets, burst } from './organ-rig.js';
import { UNIT, GUARD } from './organ-layout.js';
import { blasts, blastMeshes, radiusAt } from './organ-waves.js';
import { hammerhead, BERTHS as HAMMER } from './hammerhead.js';
import { citadel, BERTHS as CITADEL } from './citadel.js';
import { satellite } from './satellite.js';
import { PAINTS } from './common.js';
import { sketch } from './shots.js';

const model = (name, draw, unit) => ({ name, draw, paints: PAINTS, palette: {}, unit, travel: {} });
export const FORTS = [
  { id: 'hammerhead', draw: hammerhead, unit: 5.4, berths: HAMMER },
  { id: 'citadel', draw: citadel, unit: 5.6, berths: CITADEL },
];

export const MODELS = [
  ...ORGAN,
  ...FORTS.flatMap(({ id, draw, unit, berths }) => [
    model(id, (k) => draw(k), unit),
    model(`${id} out`, (k) => draw(k, { out: true }), unit),
    model(`${id} open`, (k) => draw(k, { open: true }), unit),
    ...berths.map((_, i) => model(`${id} satellite ${i + 1}`, (k) => satellite(k), unit * 1.05)),
  ]),
];

if (typeof window !== 'undefined') window.waveFort = { ...sketch, organFort, guard, lone, anvilJets, burst, UNIT, GUARD, blasts, blastMeshes, radiusAt, FORTS: FORTS.map(({ id, unit, berths }) => ({ id, unit, berths })) };
