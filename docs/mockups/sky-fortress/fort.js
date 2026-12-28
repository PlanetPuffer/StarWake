// The sky fortress as built, in both navies' colours: `npm run round -- docs/mockups/sky-fortress/fort.js <out>`.
import { FORTS } from '../../../src/gen/forts/index.js';

export const MODELS = Object.entries(FORTS).map(([side, warship]) => ({ name: side, warship }));
const lit = Object.fromEntries(['fan-1', 'fan-2', 'fan-3', 'fan-4', 'jaws', 'beam'].map((n) => [`heat ${n}`, 0.8]));
export const OPEN = { ...lit, jaws: 1, 'rack-1': 1, 'rack-2': 1, 'hatch-1': 1, 'hatch-2': 1, 'heat rack-1': 1, 'heat rack-2': 1, turretYaw: 0.35, turretPitch: 0.35 };
export const BROKEN = { ...lit, 'heat jaws': 0, gone: ['fan-3', 'fan-4', 'castle'], house: 1, 'heat core': 1, turretPitch: 0.3 };
const seen = (label, model, state, eye, look = [0, 0, 0], fov = 40, more = {}) => ({ label, model, state, eye, look, fov, ...more });
const both = (label, state, eye, look, fov) => [seen(`Hegemony${label}`, 'hegemony', state, eye, look, fov), seen(`Compact${label}`, 'compact', state, eye, look, fov)];
export const ROUND = {
  place: 'space', sky: ['blue', 1.0],
  rows: [
    { height: 470, shots: both('', lit, [-210, 120, -300]) },
    { height: 300, shots: both(', side', lit, [-520, 10, 0], [0, 10, 0], 34) },
    { height: 420, shots: both(', below, jaws open', OPEN, [-190, -190, -260]) },
    { height: 420, shots: both(', behind', OPEN, [230, 150, 280]) },
    { height: 420, shots: both(', two fans gone', BROKEN, [-280, 20, -240]) },
  ],
};
