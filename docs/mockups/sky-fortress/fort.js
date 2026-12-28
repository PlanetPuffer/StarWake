// The sky fortress as built, in both navies' colours: `npm run round -- docs/mockups/sky-fortress/fort.js <out>`; with PLAY=<a folder of hegemony.jpg and compact.jpg, 697 by 440, out of `npm run shot -- fort --gpu`>, those too.
import { FORTS } from '../../../src/gen/forts/index.js';

const PLAY = globalThis.process?.env.PLAY;
export const MODELS = Object.entries(FORTS).map(([side, warship]) => ({ name: side, warship }));
const lit = Object.fromEntries(['fan-1', 'fan-2', 'fan-3', 'fan-4', 'jaws', 'beam'].map((n) => [`heat ${n}`, 0.8]));
export const OPEN = { ...lit, jaws: 1, 'rack-1': 1, 'rack-2': 1, 'hatch-1': 1, 'hatch-2': 1, 'heat rack-1': 1, 'heat rack-2': 1, turretYaw: 0.35, turretPitch: 0.35 };
export const BROKEN = { ...lit, 'heat jaws': 0, gone: ['fan-3', 'fan-4', 'castle'], house: 1, 'heat core': 1, turretPitch: 0.3 };
const seen = (label, model, state, eye, look = [0, 0, 0], fov = 40) => ({ label, model, state, eye, look, fov });
const both = (label, state, eye, look, fov) => ['hegemony', 'compact'].map((side) => seen(label.replace('*', side === 'hegemony' ? 'Hegemony' : 'Compact'), side, state, eye, look, fov));
export const ROUND = {
  place: 'space', sky: ['blue', 1.05],
  rows: [
    { height: 560, font: 34, shots: both('The *\u2019s', lit, [-205, 118, -290], [0, 4, 0]) },
    { height: 330, font: 34, shots: both('From the side', lit, [-520, 10, 0], [0, 6, 0], 34) },
    { height: 470, font: 34, shots: both('From below', { ...OPEN, turretPitch: 0.15 }, [-190, -190, -260], [0, -5, 0]) },
    { height: 470, font: 34, shots: both('Two fans shot out', BROKEN, [-270, -40, -190], [0, -10, 0]) },
    ...(PLAY ? [{ height: 440, font: 34, shots: ['hegemony', 'compact'].map((side) => ({ label: 'In play, over a city', picture: `${PLAY}/${side}.jpg` })) }] : []),
  ],
};
