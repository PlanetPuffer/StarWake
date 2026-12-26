// The Compact's own stalker, three ways (G, H, J), and the Hegemony's with its jets (F), as the studio and the drawing check
// take them: node tests/tools/modelcheck.mjs --from docs/mockups/vehicle-look/round-3/design.js
import { PAINT } from '../round-2/design.js';
import { walker } from './walkers.js';

export const NAMES = { G: 'G compact stalker', H: 'H compact stalker', J: 'J compact stalker', F: 'F hegemony leaper' };
export const MODELS = Object.entries(NAMES).map(([way, name]) => ({
  name, draw: (k) => walker(k, way), palette: PAINT[name.split(' ')[1]], unit: 1, ground: 0, allow: [],
  travel: { act: [0, 1], kick: [0, 1], turretYaw: [-0.5, 0.5], turretPitch: [-0.25, way === 'G' ? 0.14 : 0.4] }, poses: { Folded: { act: 0 }, Standing: { act: 1 } },
}));
