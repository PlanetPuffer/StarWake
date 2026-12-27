// The diving warship's drawing in its three sides' colours: `node scripts/studio/draw.mjs docs/mockups/diving-warship/diver.js <out>`,
// or as one sheet beside the Keep and the Arsenal, `npm run round -- docs/mockups/diving-warship/diver.js <out>`.
import { DIVERS } from '../../../src/gen/divers/index.js';
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';

const BESIDE = ['arsenal', 'walker keep'];
export const MODELS = [
  ...Object.entries(DIVERS).map(([side, warship]) => ({ name: side, warship })),
  ...ALL.filter((m) => BESIDE.includes(m.name)),
];
const OPEN = { lids: 1, 'heat core': 1, ...Object.fromEntries([1, 2, 3, 4, 5].flatMap((n) => [[`door-${n}`, 1], [`heat door-${n}`, 1]])) };
const FIRES = { 'heat fore': 1, 'heat aft': 1, turretYaw: 0.5, turretPitch: 0.35 }, LOST = { gone: ['fore', 'bow', 'tower'], lids: 1, 'heat core': 1, turretYaw: Math.PI };
const seen = (label, model, state, eye, look = [0, 8, 0], fov = 40) => ({ label, model, state, eye, look, fov });
export const ROUND = {
  place: 'space', sky: ['blue', 0.9],
  rows: [
    { height: 640, shots: [seen('Hegemony', 'hegemony', {}, [-128, 58, -190], [0, 8, -26], 46)] },
    { height: 330, shots: [seen('Its side', 'hegemony', {}, [-290, 22, 0], [0, 12, 0])] },
    { height: 420, shots: [seen('Compact, its vents open', 'compact', OPEN, [118, 72, 120], [0, 14, 18], 44), seen('Rogue, its guns coming round', 'rogue', FIRES, [-96, 40, -150], [0, 14, -34], 44)] },
    { height: 420, shots: [seen('From above', 'hegemony', OPEN, [-50, 230, 26], [0, 0, 4], 52), seen('Hurt: a gun house gone', 'compact', LOST, [-120, 60, -130], [0, 14, -20], 46)] },
    { height: 330, shots: [{ label: 'Beside the Keep and the Arsenal, at one scale', things: [{ model: 'rogue', at: [0, 0, 0], yaw: 1.2 }, { model: 'walker keep', at: [-230, -40, 0], yaw: 0.4 }, { model: 'arsenal', at: [270, 10, 0], yaw: 1.2 }], state: {}, eye: [0, 130, -640], look: [10, 30, 0], fov: 34 }] },
  ],
};
